import {
    listUserNormalSessionsApi,
    getSystemSessionApi,
    clearActiveSessionsApi,
    activateChatSessionApi,
    deleteChatSessionApi,
    untopChatSessionApi, topChatSessionApi,
} from "@/api/ai_chat/ai_chat.session.api.js";
import {handleApiResponse} from "@/api/constants/ApiFunctionCommon.js";

// ===================== 封装后的工具函数（组件可直接调用） =====================
/**
 * 查询当前用户的所有正常会话（未删除）
 * @returns {Array<AiChatSession>} - 成功返回会话列表，失败抛出错误
 */
export async function getUserNormalSessions() {
    return handleApiResponse(listUserNormalSessionsApi);
}

/**
 * 获取当前登录用户的系统级会话（纯查询，不创建、不切换活跃会话）
 * @returns {AiChatSession} - 成功返回系统级会话，失败抛出错误
 */
export async function getSystemSession() {
    return handleApiResponse(getSystemSessionApi);
}

/**
 * 清空当前用户的全部活跃会话状态（登录后进入空白新对话页使用）
 * @returns {number} - 被关闭的会话行数
 */
export async function clearActiveSessions() {
    return handleApiResponse(clearActiveSessionsApi);
}

/**
 * 切换当前活跃会话
 * @param {string} sessionUuid - 会话UUID
 * @returns {AiChatSession} - 成功返回激活后的会话，失败抛出错误
 */
export async function activateChatSession(sessionUuid) {
    return handleApiResponse(activateChatSessionApi, sessionUuid);
}

/**
 * 置顶指定AI聊天会话
 * @param {string} sessionUuid - 会话UUID（标准UUIDv4格式）
 * @returns {null} - 成功返回null，失败抛出错误
 */
export async function topChatSession(sessionUuid) {
    return handleApiResponse(topChatSessionApi, sessionUuid);
}

/**
 * 取消置顶指定AI聊天会话
 * @param {string} sessionUuid - 会话UUID（标准UUIDv4格式）
 * @returns {null} - 成功返回null，失败抛出错误
 */
export async function untopChatSession(sessionUuid) {
    return handleApiResponse(untopChatSessionApi, sessionUuid);
}

/**
 * 删除指定AI聊天会话（物理删除）
 * @param {string} sessionUuid - 会话UUID（标准UUIDv4格式）
 * @returns {null} - 成功返回null，失败抛出错误
 */
export async function deleteChatSession(sessionUuid) {
    return handleApiResponse(deleteChatSessionApi, sessionUuid);
}