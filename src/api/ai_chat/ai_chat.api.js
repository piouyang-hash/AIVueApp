import {aiChatRequest, withAuth} from "@/utils/request.js";

/**
 * 发送AI对话消息（提交异步流式任务）
 * 对应后端：POST /ai/chat/send
 * 需携带JWT Token，入参包含用户消息、会话UUID、角色ID
 * @param {Object} params - 对话请求参数
 * @param {string} params.message - 用户输入的对话消息
 * @param {string} params.sessionUuid - 会话UUID
 * @param {number} [params.roleId] - 角色ID
 * @returns {Promise<string>} - 返回 会话UUID:任务ID:用户消息ID
 */
export function sendChatMessageApi(params) {
    return withAuth(aiChatRequest, {
        url: '/ai/chat/send',
        method: 'POST',
        data: params
    });
}

/**
 * 重新生成最后一轮AI回复（覆盖式，不新增消息）
 * 对应后端：POST /ai/chat/regenerate
 * @param {Object} params
 * @param {string} params.sessionUuid - 会话UUID
 * @param {string} params.assistantMessageId - 要重新生成的AI消息ID
 * @returns {Promise<string>} - 返回 会话UUID:任务ID:用户消息ID
 */
export function regenerateChatMessageApi(params) {
    return withAuth(aiChatRequest, {
        url: '/ai/chat/regenerate',
        method: 'POST',
        data: params
    });
}