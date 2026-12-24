import { aiChatRequest, withAuth } from "@/utils/request.js";

/**
 * 查询当前用户的所有正常会话（未删除）
 * 对应后端：GET /ai/chat/session/sessions/normal
 * @returns {Promise<Object>} - 响应：{success: boolean, data: Array<AiChatSession>, msg: string}
 */
export async function listUserNormalSessionsApi() {
    return withAuth(aiChatRequest, {
        url: '/ai/chat/session/sessions/normal',
        method: 'GET' // 对应后端@GetMapping
    })
}

/**
 * 置顶指定AI聊天会话
 * 对应后端：POST /ai/chat/session/{sessionUuid}/top
 * @param {string} sessionUuid - 会话UUID（标准UUIDv4格式）
 * @returns {Promise<Object>} - 响应：{success: boolean, data: null, msg: string}
 */
export async function topChatSessionApi(sessionUuid) {
    return withAuth(aiChatRequest, {
        url: `/ai/chat/session/${sessionUuid}/top`,
        method: 'POST'
    })
}

/**
 * 取消置顶指定AI聊天会话
 * 对应后端：POST /ai/chat/session/{sessionUuid}/untop
 * @param {string} sessionUuid - 会话UUID（标准UUIDv4格式）
 * @returns {Promise<Object>} - 响应：{success: boolean, data: null, msg: string}
 */
export async function untopChatSessionApi(sessionUuid) {
    return withAuth(aiChatRequest, {
        url: `/ai/chat/session/${sessionUuid}/untop`,
        method: 'POST'
    })
}

/**
 * 删除指定AI聊天会话（物理删除）
 * 对应后端：POST /ai/chat/session/{sessionUuid}/delete
 * @param {string} sessionUuid - 会话UUID（标准UUIDv4格式）
 * @returns {Promise<Object>} - 响应：{success: boolean, data: null, msg: string}
 */
export async function deleteChatSessionApi(sessionUuid) {
    return withAuth(aiChatRequest, {
        url: `/ai/chat/session/${sessionUuid}/delete`,
        method: 'POST'
    })
}
