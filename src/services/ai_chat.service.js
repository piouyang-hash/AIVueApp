import {sendChatMessageApi, regenerateChatMessageApi} from "@/api/ai_chat/ai_chat.api.js";
import {handleApiResponse} from "@/api/constants/ApiFunctionCommon.js";
import {storeToRefs} from "pinia";
import {useAiRoleStore} from "@/stores/AiChat/aiRoleStore.js";

/**
 * 发送AI对话消息
 * 自动组装实体参数，适配sendChatMessageApi的入参要求
 * @param {string} msg - 用户输入的对话消息
 * @param {string} sessionUuid - 会话UUID（前端传入）
 * @returns {Promise<string>} - 成功返回 会话UUID:任务ID:用户消息ID
 */
export async function sendChatMessage(msg, sessionUuid) {
    const aiRoleStore = useAiRoleStore();
    const {currentRoleId} = storeToRefs(aiRoleStore);

    const requestParams = {
        message: msg,
        sessionUuid: sessionUuid,
        roleId: currentRoleId.value
    };

    return handleApiResponse(sendChatMessageApi, requestParams);
}

/**
 * 重新生成最后一轮AI回复
 * @param {string} sessionUuid - 会话UUID
 * @param {string} assistantMessageId - 要重新生成的AI消息ID
 * @returns {Promise<string>} - 成功返回 会话UUID:任务ID:用户消息ID
 */
export async function regenerateChatMessage(sessionUuid, assistantMessageId) {
    return handleApiResponse(regenerateChatMessageApi, {
        sessionUuid,
        assistantMessageId
    });
}

/**
 * 解析AI流式分片数据
 * @param {Object} chunk - 后端返回的ChatChunkDTO
 * @param {Function} onMeta - 首帧元数据回调
 * @param {Function} onText - 普通文本回调
 * @param {Function} onFinish - 结束帧回调
 * @param {Function} onError - 后端业务错误回调（isError=true）
 * @param {Function} onParseError - 解析异常回调（代码报错）
 */
export function parseChatChunk(chunk, onMeta, onText, onFinish, onError, onParseError) {
    try {
        if (!chunk) {
            throw new Error('流式分片数据为空');
        }

        const {sessionUuid, content, isFirst, isEnd, isError} = chunk;

        if (isError === true) {
            onError && typeof onError === 'function' && onError(sessionUuid, content);
            return;
        }

        if (isEnd === true) {
            onFinish && typeof onFinish === 'function' && onFinish(sessionUuid, content);
            return;
        }

        if (isFirst === true) {
            if (!content || typeof content !== 'object' || Array.isArray(content)) {
                throw new Error('首帧格式错误：非ChatStreamMetaDTO对象');
            }
            onMeta && typeof onMeta === 'function' && onMeta(sessionUuid, content);
            return;
        }

        if (content != null && typeof onText === 'function') {
            onText(sessionUuid, content);
        }

    } catch (err) {
        onParseError && typeof onParseError === 'function'
            ? onParseError(err)
            : console.warn('流式解析失败：', err);
    }
}