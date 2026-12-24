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