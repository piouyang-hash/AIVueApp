// 导入Pinia创建仓库的方法 + Vue响应式API
import { defineStore } from 'pinia'
import {computed, ref} from 'vue'
import {useBaseSessionStore} from "@/stores/AiChat/baseSessionStore.js";
import {getChatMessages} from "@/services/ai_chat.message.service.js";

// 创建会话仓库
export const useAiMessageStore = defineStore('aiMessage', () => {

    const baseSessionStore = useBaseSessionStore()

    // 会话消息缓存有效期：超过该时间后，命中缓存时会在后台刷新一次
    const SESSION_MESSAGE_CACHE_TTL = 30 * 1000

    // 🔥 核心新增：会话消息映射
    const sessionMessages = ref({})

    // 会话缓存元信息：只有成功从服务端加载过，才算真正命中缓存
    // 结构：{ [sessionUuid]: { loadedAt: number } }
    const sessionCacheMeta = ref({})

    // 同一会话正在请求时复用 Promise，避免连续点击重复发请求
    const messageFetchPromises = new Map()

    // 🔥 最终正确结构：会话UUID → { 任务ID: AI正在回复的消息 }
    const streamingAiMessage = ref({})

    // 🔥 最终正确结构：会话UUID → { taskId: 等待回复的用户消息 }
    const waitingUserMessage = ref({})

    // 重新生成任务：sessionUuid -> { taskId, targetMessageId, requesting }
    // requesting=true 表示接口还没返回 taskId；taskId 为空时不隐藏旧回答
    const regeneratingTaskMap = ref({})

    // 已经结束的重新生成 taskId：用于处理 WS 帧比 HTTP 响应先到的竞态
    const settledRegenerateTaskMap = ref({})

    // 🔥 逆天核心：自动合并【历史消息 + 多任务等待用户消息 + 多任务流式消息】
    const mergedSessionMessages = computed(() => {
        const merged = {}

        const messageMap = sessionMessages.value || {}
        Object.keys(messageMap).forEach(sessionUuid => {
            const historyMessages = Array.isArray(messageMap[sessionUuid])
                ? messageMap[sessionUuid]
                : []

            const historyUserTaskIds = new Set(
                historyMessages
                    .filter(item => item.role === 'USER' && item.taskId)
                    .map(item => item.taskId)
            )

            const waitingTaskMap = waitingUserMessage.value[sessionUuid] || {}
            const userWaitingMessages = Object.values(waitingTaskMap).filter(msg => {
                return !historyUserTaskIds.has(msg.taskId)
            })

            const streamingTaskMap = streamingAiMessage.value[sessionUuid] || {}
            const streamingMessages = Object.values(streamingTaskMap)

            // 重新生成时：新流式气泡出现后，隐藏同 messageId 的旧历史 AI 消息，
            // 等结束再原地覆盖；首帧到达前旧消息继续显示，接口失败/空回复/报错都能自然回退。
            const regeneratingState = regeneratingTaskMap.value[sessionUuid]
            const hiddenHistoryMessageIds = new Set()
            if (
                regeneratingState?.targetMessageId &&
                regeneratingState?.taskId &&
                streamingTaskMap[regeneratingState.taskId]
            ) {
                hiddenHistoryMessageIds.add(String(regeneratingState.targetMessageId))
            }
            streamingMessages.forEach(message => {
                if (message?.isRegenerate && message?.messageId) {
                    hiddenHistoryMessageIds.add(String(message.messageId))
                }
            })

            const visibleHistoryMessages = hiddenHistoryMessageIds.size
                ? historyMessages.filter(item => {
                    if (item?.role !== 'ASSISTANT' || !item?.messageId) return true
                    return !hiddenHistoryMessageIds.has(String(item.messageId))
                })
                : historyMessages

            merged[sessionUuid] = [
                ...visibleHistoryMessages,
                ...userWaitingMessages,
                ...streamingMessages
            ]
        })

        return merged
    })

    // 🔥 便捷方法：获取【当前会话】合并后的完整消息数组
    const getCurrentMergedMessages = computed(() => {
        const uuid = baseSessionStore.currentSessionUuid
        // ✅ 修复：必须加 .value
        return mergedSessionMessages.value[uuid] || []
    })

    // 🔥 新增1：给指定会话 设置/覆盖 完整消息数组
    const setSessionMessages = (sessionUuid, messagesArray) => {
        // ✅ 修复：必须加 .value
        sessionMessages.value[sessionUuid] = messagesArray || []
        sessionCacheMeta.value[sessionUuid] = { loadedAt: Date.now() }
        // 替换对象引用，确保依赖 sessionMessages / sessionCacheMeta 的 computed 都会刷新
        sessionMessages.value = { ...sessionMessages.value }
        sessionCacheMeta.value = { ...sessionCacheMeta.value }
        console.log(`会话${sessionUuid} 消息数组已赋值：`, messagesArray)
    }

    // ===================== 重新生成状态与收尾 =====================
    const updateRegeneratingMap = (nextMap) => {
        regeneratingTaskMap.value = { ...nextMap }
    }

    // 点击按钮后、接口返回前先占位，防止连点；此时旧回答保持显示
    const beginRegenerateRequest = (sessionUuid, targetMessageId) => {
        if (!sessionUuid || !targetMessageId) return
        updateRegeneratingMap({
            ...regeneratingTaskMap.value,
            [sessionUuid]: {
                taskId: null,
                targetMessageId: String(targetMessageId),
                requesting: true
            }
        })
    }

    // 绑定后端返回/WS meta 里的 taskId；已结束的任务不会被重新激活
    const bindRegenerateTask = (sessionUuid, taskId, targetMessageId) => {
        if (!sessionUuid || !taskId) return false
        const current = regeneratingTaskMap.value[sessionUuid]
        if (!current) return false
        if (current.taskId && current.taskId !== taskId) return false
        updateRegeneratingMap({
            ...regeneratingTaskMap.value,
            [sessionUuid]: {
                taskId,
                targetMessageId: targetMessageId != null
                    ? String(targetMessageId)
                    : current.targetMessageId,
                requesting: false
            }
        })
        return true
    }

    const clearRegenerateState = (sessionUuid, taskId = null) => {
        if (!sessionUuid) return
        const current = regeneratingTaskMap.value[sessionUuid]
        if (!current) return
        if (taskId && current.taskId && current.taskId !== taskId) return
        const next = { ...regeneratingTaskMap.value }
        delete next[sessionUuid]
        updateRegeneratingMap(next)
    }

    const markRegenerateSettled = (sessionUuid, taskId) => {
        if (!sessionUuid || !taskId) return
        const list = settledRegenerateTaskMap.value[sessionUuid] || []
        if (list.includes(taskId)) return
        settledRegenerateTaskMap.value = {
            ...settledRegenerateTaskMap.value,
            [sessionUuid]: [...list, taskId].slice(-20)
        }
    }

    const isRegenerateTaskSettled = (sessionUuid, taskId) => {
        if (!sessionUuid || !taskId) return false
        const list = settledRegenerateTaskMap.value[sessionUuid] || []
        return list.includes(taskId)
    }

    // 判断某个流式 taskId 是否属于重新生成任务
    const isRegenerateTask = (sessionUuid, taskId) => {
        if (!sessionUuid || !taskId) return false
        if (isRegenerateTaskSettled(sessionUuid, taskId)) return true
        const state = regeneratingTaskMap.value[sessionUuid]
        if (state && (!state.taskId || state.taskId === taskId)) return true
        const streamingMessage = streamingAiMessage.value[sessionUuid]?.[taskId]
        return streamingMessage?.isRegenerate === true
    }

    // 判断会话是否有进行中的流式/等待回复任务（重新生成请求也算）
    const hasActiveStreamingTask = (sessionUuid) => {
        const hasStreaming = Object.keys(streamingAiMessage.value[sessionUuid] || {}).length > 0
        const hasWaiting = Object.keys(waitingUserMessage.value[sessionUuid] || {}).length > 0
        const hasRegenerating = !!regeneratingTaskMap.value[sessionUuid]
        return hasStreaming || hasWaiting || hasRegenerating
    }

    // 合并服务端历史和本地已完成的临时尾部消息，避免刷新时丢掉刚落地的消息
    const mergeServerMessages = (sessionUuid, serverMessages) => {
        const serverList = Array.isArray(serverMessages) ? serverMessages : []
        const localList = Array.isArray(sessionMessages.value[sessionUuid])
            ? sessionMessages.value[sessionUuid]
            : []

        const serverMessageIds = new Set(
            serverList
                .map(item => item?.messageId)
                .filter(Boolean)
        )

        const localExtras = localList.filter(item => {
            if (!item?.messageId || !item?.isComplete) return false
            return !serverMessageIds.has(item.messageId)
        })

        return localExtras.length ? [...serverList, ...localExtras] : serverList
    }

    // 请求服务端最新消息并更新缓存；有进行中的流式任务时，不覆盖本地实时消息
    const refreshSessionMessages = (sessionUuid) => {
        if (messageFetchPromises.has(sessionUuid)) {
            return messageFetchPromises.get(sessionUuid)
        }

        const requestPromise = getChatMessages(sessionUuid)
            .then(messageList => {
                console.log(`会话【${sessionUuid}】消息获取成功：`, messageList)

                // 请求返回时如果任务已开始，跳过后端旧快照覆盖，避免回退流式内容
                if (hasActiveStreamingTask(sessionUuid)) {
                    console.log(`会话【${sessionUuid}】存在进行中的任务，跳过缓存覆盖`)
                    return messageList
                }

                setSessionMessages(sessionUuid, mergeServerMessages(sessionUuid, messageList))
                return messageList
            })
            .catch(error => {
                console.error(`获取会话【${sessionUuid}】消息失败：`, error)
                // 请求失败时保留已有缓存，不能用空数组把缓存清掉
                return null
            })
            .finally(() => {
                messageFetchPromises.delete(sessionUuid)
            })

        messageFetchPromises.set(sessionUuid, requestPromise)
        return requestPromise
    }

    // 清理单个会话的消息缓存（删除会话时用）
    const clearSessionCache = (sessionUuid) => {
        if (!sessionUuid) return
        delete sessionMessages.value[sessionUuid]
        delete sessionCacheMeta.value[sessionUuid]
        delete streamingAiMessage.value[sessionUuid]
        delete waitingUserMessage.value[sessionUuid]
        delete regeneratingTaskMap.value[sessionUuid]
        delete settledRegenerateTaskMap.value[sessionUuid]
        messageFetchPromises.delete(sessionUuid)
        sessionMessages.value = { ...sessionMessages.value }
        sessionCacheMeta.value = { ...sessionCacheMeta.value }
        streamingAiMessage.value = { ...streamingAiMessage.value }
        waitingUserMessage.value = { ...waitingUserMessage.value }
        regeneratingTaskMap.value = { ...regeneratingTaskMap.value }
        settledRegenerateTaskMap.value = { ...settledRegenerateTaskMap.value }
    }

    // 清理全部聊天缓存（退出登录/切换账号时用）
    const resetAllCache = () => {
        sessionMessages.value = {}
        sessionCacheMeta.value = {}
        streamingAiMessage.value = {}
        waitingUserMessage.value = {}
        regeneratingTaskMap.value = {}
        settledRegenerateTaskMap.value = {}
        messageFetchPromises.clear()
        console.log('✅ 已清空所有会话消息缓存')
    }

    // 🔥 新增2：给指定会话 追加单条消息（发消息时用）+ 内部统一去重校验
    const pushMessageToSession = (sessionUuid, messageItem) => {
        // 基础参数防护，防止 undefined 报错
        if (!sessionUuid || !messageItem) return;

        // 构造消息（保留你的临时消息逻辑）
        const finalMessage = {
            ...messageItem,
            ...(!messageItem.messageId && { tempMessage: true })
        };

        // 初始化会话消息数组
        if (!sessionMessages.value[sessionUuid]) {
            sessionMessages.value[sessionUuid] = [];
        }

        // ===================== 🔥 统一去重：有 messageId 就校验 =====================
        if (finalMessage.messageId) {
            const isDuplicate = sessionMessages.value[sessionUuid].some(
                item => item.messageId === finalMessage.messageId
            );
            // 重复直接跳过，不 push
            if (isDuplicate) {
                console.log(`✅ push 去重：会话${sessionUuid} 消息ID${finalMessage.messageId} 已存在，跳过`);
                return;
            }
        }

        // 正常追加消息
        sessionMessages.value[sessionUuid].push(finalMessage);
        // 触发响应式更新
        sessionMessages.value = { ...sessionMessages.value };
    };

    // 按 messageId 原地覆盖历史消息（重新生成成功后用）
    // 未找到则追加，保证旧回答不会和新的流式消息并存
    const replaceMessageInSession = (sessionUuid, messageItem) => {
        if (!sessionUuid || !messageItem?.messageId) return false
        if (!sessionMessages.value[sessionUuid]) {
            sessionMessages.value[sessionUuid] = []
        }

        const list = sessionMessages.value[sessionUuid]
        const index = list.findIndex(item => String(item?.messageId) === String(messageItem.messageId))
        if (index === -1) {
            list.push(messageItem)
        } else {
            const old = list[index]
            const merged = {
                ...old,
                ...messageItem,
                // 后端覆盖式更新不会改原消息的创建时间/原 task_id；前端保持一致
                createTime: old.createTime ?? messageItem.createTime,
                taskId: old.taskId ?? messageItem.taskId,
                collected: old.collected,
                isRead: old.isRead
            }
            if (old.isRead === true && Array.isArray(merged.splitContent)) {
                merged.splitContent = merged.splitContent.map(item => ({ ...item, isRead: true }))
            }
            list[index] = merged
        }

        sessionMessages.value = { ...sessionMessages.value }
        return true
    }

    // 最终版：填充临时消息
    const fillTempMessage = (sessionUuid, meta, taskId) => {
        // ✅ 修复：必须加 .value
        if (!waitingUserMessage.value[sessionUuid]) return;
        const sessionTaskMap = waitingUserMessage.value[sessionUuid];
        const waitingMsg = sessionTaskMap[taskId];
        if (!waitingMsg) return;

        waitingMsg.messageId = meta.userMessageId ?? waitingMsg.messageId;
        waitingMsg.content = meta.userMessage || waitingMsg.content;
        // 后端 ChatStreamMetaDTO 不带 sessionUuid，会话标识以外层 WebSocket 帧为准
        waitingMsg.sessionUuid = sessionUuid || meta.sessionUuid;
        waitingMsg.userId = meta.userId;
        waitingMsg.taskId = taskId || meta.taskId || waitingMsg.taskId;
        waitingMsg.isComplete = true;
        delete waitingMsg.tempMessage;

        waitingUserMessage.value = { ...waitingUserMessage.value };
    };

    // 修正：创建等待中用户消息
    const createUserWaitingMessage = (sessionUuid, content, taskId, messageId) => {
        const userMessage = {
            content: content,
            role: 'USER',
            createTime: new Date().toLocaleString(),
            sortTimestamp: Date.now(),
            isComplete: false,
            taskId: taskId,
            messageId: messageId,
            sessionUuid: sessionUuid
        };

        // ✅ 修复：必须加 .value
        if (!waitingUserMessage.value[sessionUuid]) {
            waitingUserMessage.value[sessionUuid] = {};
        }
        waitingUserMessage.value[sessionUuid][taskId] = userMessage;
        waitingUserMessage.value = { ...waitingUserMessage.value };

        baseSessionStore.updateSessionLastMessage(sessionUuid, content);

        return `user_${Date.now()}`;
    };

    // 🔥 修正：创建AI回复消息
    const createAiReplyMessage = (sessionUuid, meta, taskId) => {
        const resolvedTaskId = taskId || meta.taskId
        const aiMessage = {
            content: meta.aiReplyContent || '',
            role: 'ASSISTANT',
            createTime: new Date().toISOString(),
            messageId: meta.aiMessageId,
            sessionUuid: sessionUuid,
            sortTimestamp: Date.now(),
            splitContent: meta.aiReplyContent
                ? [{
                    content: meta.aiReplyContent,
                    timestamp: Date.now(),
                    isRead: false
                }]
                : [],
            isComplete: false,
            taskId: resolvedTaskId,
            isRead: false,
            isRegenerate: meta.regenerate === true
        };

        // ✅ 修复：必须加 .value
        if (!streamingAiMessage.value[sessionUuid]) {
            streamingAiMessage.value[sessionUuid] = {};
        }
        streamingAiMessage.value[sessionUuid][resolvedTaskId] = aiMessage;
        streamingAiMessage.value = { ...streamingAiMessage.value };

        baseSessionStore.updateSessionLastMessage(sessionUuid, aiMessage.content);

        return meta.aiMessageId;
    };

    // 更新AI回复消息
    const updateAiReplyMessage = (sessionUuid, text, taskId) => {
        // ✅ 修复：必须加 .value
        const sessionTaskMap = streamingAiMessage.value[sessionUuid];
        if (!sessionTaskMap) return;

        const aiMessage = sessionTaskMap[taskId];
        if (!aiMessage) return;

        aiMessage.content += text;
        if (!aiMessage.sortTimestamp) {
            aiMessage.sortTimestamp = Date.now();
        }

        aiMessage.splitContent.push({
            content: text,
            timestamp: Date.now(),
            isRead: false
        });

        streamingAiMessage.value = { ...streamingAiMessage.value };

        baseSessionStore.updateSessionLastMessage(sessionUuid, aiMessage.content);
    };

    // 🔥 最终版：回写+清理流式消息（校验交给 push）
    const clearStreamingMessageByUuid = (sessionUuid, taskId) => {
        if (!sessionUuid || !taskId || !streamingAiMessage.value[sessionUuid]) return;

        const sessionTaskMap = streamingAiMessage.value[sessionUuid];
        const completeMessage = sessionTaskMap[taskId];

        if (!completeMessage) return;

        completeMessage.isComplete = true;
        // 直接调用 push，重复校验由 push 内部处理
        pushMessageToSession(sessionUuid, completeMessage);
        console.log(`✅ 流式消息[任务ID:${taskId}]已回写历史：会话【${sessionUuid}】`);

        // 清理流式缓存
        delete sessionTaskMap[taskId];
        streamingAiMessage.value = { ...streamingAiMessage.value };
    };

    // 重新生成正常结束：有有效内容才覆盖旧回答；空回复则丢弃，旧回答保留
    const finishRegenerateStream = (sessionUuid, taskId) => {
        if (!sessionUuid || !taskId) return
        const sessionTaskMap = streamingAiMessage.value[sessionUuid]
        const completeMessage = sessionTaskMap?.[taskId]

        if (completeMessage) {
            completeMessage.isComplete = true
            const hasContent = String(completeMessage.content || '').trim().length > 0
            if (hasContent) {
                replaceMessageInSession(sessionUuid, completeMessage)
                console.log(`✅ 重新生成回答[任务ID:${taskId}]已覆盖原消息：会话【${sessionUuid}】`)
            } else {
                console.log(`⚠️ 重新生成回答为空[任务ID:${taskId}]，保留原回答：会话【${sessionUuid}】`)
            }
            delete sessionTaskMap[taskId]
            streamingAiMessage.value = { ...streamingAiMessage.value }
        }

        clearRegenerateState(sessionUuid, taskId)
        markRegenerateSettled(sessionUuid, taskId)
    }

    // 重新生成失败：丢弃流式半成品，不写回历史；旧回答自然恢复显示
    const abortRegenerateStream = (sessionUuid, taskId) => {
        if (!sessionUuid || !taskId) return
        const sessionTaskMap = streamingAiMessage.value[sessionUuid]
        if (sessionTaskMap?.[taskId]) {
            delete sessionTaskMap[taskId]
            streamingAiMessage.value = { ...streamingAiMessage.value }
        }
        clearRegenerateState(sessionUuid, taskId)
        markRegenerateSettled(sessionUuid, taskId)
    }

    // 🔥 新增：回写+清理用户等待中消息（校验交给 push）
    const clearWaitingUserMessage = (sessionUuid, taskId) => {
        if (!sessionUuid || !taskId || !waitingUserMessage.value[sessionUuid]) return;

        const sessionTaskMap = waitingUserMessage.value[sessionUuid];
        const userMessage = sessionTaskMap[taskId];

        if (!userMessage) return;

        // 直接调用 push，重复校验由 push 内部处理
        pushMessageToSession(sessionUuid, userMessage);
        console.log(`✅ 用户等待消息[任务ID:${taskId}]已回写历史：会话【${sessionUuid}】`);

        // 清理等待中的消息缓存
        delete sessionTaskMap[taskId];
        waitingUserMessage.value = { ...waitingUserMessage.value };
    };

    // 🔥 新增：清空所有会话的流式AI消息
    const clearAllStreamingMessages = () => {
        streamingAiMessage.value = {};
        console.log('✅ 已清空所有会话的流式AI消息');
    }

    // 🔥 核心新增：无参数获取【当前会话】的消息列表
    // 默认缓存优先：命中直接返回；缓存过期时后台刷新；force=true 时强制等待最新结果
    const fetchCurrentSessionMessages = async (options = {}) => {
        const { force = false } = options
        const sessionUuid = baseSessionStore.currentSessionUuid

        if (!sessionUuid) {
            console.warn('未选中任何会话，无法获取消息');
            return;
        }

        const cachedMessages = sessionMessages.value[sessionUuid]
        const cacheMeta = sessionCacheMeta.value[sessionUuid]
        const hasCache = Array.isArray(cachedMessages) && !!cacheMeta

        if (hasCache && !force) {
            console.log(`会话【${sessionUuid}】命中消息缓存，跳过接口请求`);
            const isStale = Date.now() - (cacheMeta.loadedAt || 0) > SESSION_MESSAGE_CACHE_TTL
            const hasActiveTask = hasActiveStreamingTask(sessionUuid)

            // 缓存过期且当前没有流式任务时，后台刷新；不阻塞页面切换
            if (isStale && !hasActiveTask) {
                void refreshSessionMessages(sessionUuid)
            }
            return
        }

        console.log(`开始获取会话【${sessionUuid}】的消息...`);
        await refreshSessionMessages(sessionUuid)
    }

    return {
        sessionMessages,
        sessionCacheMeta,
        mergedSessionMessages,
        waitingUserMessage,
        streamingAiMessage,
        regeneratingTaskMap,
        settledRegenerateTaskMap,
        fetchCurrentSessionMessages,
        refreshSessionMessages,
        setSessionMessages,
        pushMessageToSession,
        replaceMessageInSession,
        getCurrentMergedMessages,
        clearStreamingMessageByUuid,
        clearWaitingUserMessage,
        clearSessionCache,
        resetAllCache,
        fillTempMessage,
        createUserWaitingMessage,
        createAiReplyMessage,
        updateAiReplyMessage,
        clearAllStreamingMessages,
        beginRegenerateRequest,
        bindRegenerateTask,
        clearRegenerateState,
        isRegenerateTaskSettled,
        isRegenerateTask,
        finishRegenerateStream,
        abortRegenerateStream
    }
})