// 导入Pinia创建仓库的方法 + Vue响应式API
import { defineStore } from 'pinia'
import {ref} from 'vue'
import {getUserNormalSessions} from "@/services/ai_chat.session.service.js";

// 创建会话仓库
export const useBaseSessionStore = defineStore('baseSession', () => {
    // 会话列表缓存有效期：超过该时间后，命中缓存时在后台刷新一次
    const SESSION_LIST_CACHE_TTL = 30 * 1000

    // 1. 会话列表（原有）
    const chatList = ref([])

    // 2. 当前选中的会话UUID（原有）
    const currentSessionUuid = ref('')

    // ✅【你要的新数据结构】会话UUID => 最后一条消息 键值对映射
    const sessionLastMessage = ref({})

    // 会话列表最后一次成功加载时间
    const sessionListLoadedAt = ref(0)

    // 同一时间只允许一个列表请求，避免连续进入页面重复发请求
    let sessionListFetchPromise = null

    const toTimestamp = (value) => {
        if (!value) return 0
        const num = Number(value)
        if (!Number.isNaN(num)) return num
        const parsed = Date.parse(value)
        return Number.isNaN(parsed) ? 0 : parsed
    }

    // 服务端历史数据可能残留多个 ACTIVE；前端保持与 activateOnlyOneSession 一致：只保留一个激活会话
    const normalizeSingleActiveSession = (list) => {
        const activeList = list.filter(item => item?.status === 'ACTIVE')
        if (activeList.length <= 1) return

        const currentActive = activeList.find(item => item.sessionUuid === currentSessionUuid.value)
        const keep = currentActive || activeList.slice().sort((a, b) => {
            const timeA = toTimestamp(a.lastChatTimestamp || a.updateTime)
            const timeB = toTimestamp(b.lastChatTimestamp || b.updateTime)
            return timeB - timeA
        })[0]

        list.forEach(item => {
            if (item && item.status === 'ACTIVE' && item.sessionUuid !== keep?.sessionUuid) {
                item.status = 'CLOSED'
            }
        })
        console.warn(`会话列表存在 ${activeList.length} 个 ACTIVE 会话，已保留 ${keep?.sessionUuid}，其余归为 CLOSED`)
    }

    const applyUserSessions = (realSessionData) => {
        const list = Array.isArray(realSessionData) ? realSessionData : []
        normalizeSingleActiveSession(list)
        chatList.value = list

        const nextLastMessage = {}
        list.forEach(item => {
            if (!item?.sessionUuid) return
            const serverLastMessage = item.lastMessageContent ?? ''
            const existingLastMessage = sessionLastMessage.value[item.sessionUuid]
            // 服务端为空时保留本地刚发出的临时内容，其余以服务端为准
            nextLastMessage[item.sessionUuid] = serverLastMessage || existingLastMessage || ''
        })
        sessionLastMessage.value = nextLastMessage
        sessionListLoadedAt.value = Date.now()
    }

    // 请求服务端最新会话列表并更新缓存；失败时保留旧列表
    const refreshUserSessions = () => {
        if (sessionListFetchPromise) return sessionListFetchPromise

        const requestPromise = getUserNormalSessions()
            .then(realSessionData => {
                applyUserSessions(realSessionData)
                return realSessionData
            })
            .catch(error => {
                console.error('获取会话列表失败，保留本地缓存：', error)
                return null
            })
            .finally(() => {
                sessionListFetchPromise = null
            })

        sessionListFetchPromise = requestPromise
        return requestPromise
    }

    // 原有：获取会话列表
    // 默认缓存优先：命中直接返回；缓存过期时后台刷新；force=true 时强制等待最新结果
    const fetchUserSessions = async (options = {}) => {
        const { force = false } = options
        const hasCache = Array.isArray(chatList.value) && chatList.value.length > 0

        if (hasCache && !force) {
            const isStale = Date.now() - sessionListLoadedAt.value > SESSION_LIST_CACHE_TTL
            if (isStale) {
                void refreshUserSessions()
            }
            return
        }

        await refreshUserSessions()
    }

    /**
     * 更新指定会话的最后一条消息
     * @param {string} sessionUuid - 会话唯一ID
     * @param {string} content - 新的最后消息内容
     */
    const updateSessionLastMessage = (sessionUuid, content) => {
        // 校验：必须传入会话UUID，否则不执行
        if (!sessionUuid) {
            console.warn('更新失败：缺少会话UUID');
            return;
        }

        // ✅ 修复2：ref 对象赋值必须加 .value
        sessionLastMessage.value[sessionUuid] = content;
    };

    // 删除单个会话的最后消息缓存
    const removeSessionLastMessage = (sessionUuid) => {
        if (!sessionUuid) return
        delete sessionLastMessage.value[sessionUuid]
        sessionLastMessage.value = { ...sessionLastMessage.value }
    }

    // 清理全部会话缓存（退出登录/切换账号时用）
    const resetSessionStore = () => {
        chatList.value = []
        currentSessionUuid.value = ''
        sessionLastMessage.value = {}
        sessionListLoadedAt.value = 0
        sessionListFetchPromise = null
        console.log('✅ 已清空会话列表缓存')
    }

    // 原有：设置当前会话UUID
    const setCurrentSessionUuid = (uuid) => {
        currentSessionUuid.value = uuid
        console.log('已设置当前会话UUID：', uuid)
    }

    // ====================== 🔥 新增三个核心方法 ======================
    /**
     * 1. 关闭所有会话
     * 将所有会话的状态统一修改为 CLOSED
     */
    const closeAllSessions = () => {
        if (!chatList.value.length) return
        chatList.value.forEach(item => {
            item.status = 'CLOSED'
        })
        console.log('✅ 已关闭所有会话')
    }

    /**
     * 2. 激活单个会话
     * @param {string} sessionUuid - 要激活的会话UUID
     */
    const activateSingleSession = (sessionUuid) => {
        if (!sessionUuid) {
            console.warn('激活失败：缺少会话UUID')
            return
        }
        const targetSession = chatList.value.find(item => item.sessionUuid === sessionUuid)
        if (targetSession) {
            targetSession.status = 'ACTIVE'
            console.log(`✅ 已激活会话：${sessionUuid}`)
        } else {
            console.warn(`激活失败：未找到会话 ${sessionUuid}`)
        }
    }

    /**
     * 3. 仅激活指定一个会话（关闭全部 + 激活当前）
     * @param {string} sessionUuid - 要唯一激活的会话UUID
     */
    const activateOnlyOneSession = (sessionUuid) => {
        if (!sessionUuid) {
            console.warn('唯一激活失败：缺少会话UUID')
            return
        }
        // 先关闭所有
        closeAllSessions()
        // 再激活指定会话
        activateSingleSession(sessionUuid)
        console.log(`✅ 已唯一激活会话：${sessionUuid}`)
    }

    // ====================== 🔥 新增：置顶/取消置顶 专用方法 ======================
    /**
     * 更新单个会话的信息（支持置顶、修改属性等）
     * @param {string} sessionUuid - 会话ID
     * @param {object} updateData - 要更新的数据 { isTop: 1, topAt: 'xxx' }
     */
    const updateSession = (sessionUuid, updateData) => {
        // 找到 Pinia 里的源会话对象
        const targetSession = chatList.value.find(item => item.sessionUuid === sessionUuid)
        if (targetSession) {
            // 批量更新属性（响应式更新，切页不会丢失）
            Object.assign(targetSession, updateData)
            console.log(`✅ Pinia 会话已同步更新：${sessionUuid}`, updateData)
        }
    }

    // 暴露所有数据和方法
    return {
        chatList,
        currentSessionUuid,
        sessionLastMessage,
        sessionListLoadedAt,
        fetchUserSessions,
        refreshUserSessions,
        resetSessionStore,
        setCurrentSessionUuid,
        updateSessionLastMessage,
        removeSessionLastMessage,
        // 🔥 新增导出
        closeAllSessions,
        activateSingleSession,
        activateOnlyOneSession,
        updateSession,
    }
})