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
 * 获取当前登录用户的系统级会话（纯查询，不创建、不切换活跃会话）
 * 对应后端：GET /ai/chat/session/system
 * @returns {Promise<Object>} - 响应：{success: boolean, data: AiChatSession, msg: string}
 */
export async function getSystemSessionApi() {
    return withAuth(aiChatRequest, {
        url: '/ai/chat/session/system',
        method: 'GET'
    })
}

/**
 * 清空当前用户的全部活跃会话状态（登录后进入空白新对话页使用）
 * 对应后端：POST /ai/chat/session/active/clear
 * @returns {Promise<Object>} - 响应：{success: boolean, data: number, msg: string}
 */
export async function clearActiveSessionsApi() {
    return withAuth(aiChatRequest, {
        url: '/ai/chat/session/active/clear',
        method: 'POST'
    })
}

/**
 * 切换当前活跃会话
 * 对应后端：POST /ai/chat/session/{sessionUuid}/activate
 * @param {string} sessionUuid - 会话UUID
 * @returns {Promise<Object>} - 响应：{success: boolean, data: AiChatSession, msg: string}
 */
export async function activateChatSessionApi(sessionUuid) {
    return withAuth(aiChatRequest, {
        url: `/ai/chat/session/${sessionUuid}/activate`,
        method: 'POST'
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
