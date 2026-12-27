import { useBaseSessionStore } from '@/stores/AiChat/baseSessionStore.js'
import { useAiRoleStore } from '@/stores/AiChat/aiRoleStore.js'
import generateUUID from '@/utils/uuid.js'

/**
 * 登录后进入空白新对话页
 * 流程：
 * 1. 强制刷新会话列表（不清空后端已有的活跃状态，保留上次聊天的 ACTIVE 会话）；
 * 2. 预加载 AI 角色列表并选默认角色；
 * 3. 本地生成一个尚未落库的新会话 UUID 作为当前输入目标；
 * 4. 跳转聊天页（不选中任何已有会话，消息区为空）。
 *
 * 用户发送第一条消息时，后端会根据这个新 UUID 创建新对话并设为活跃。
 * @param {import('vue-router').Router} router - 路由实例
 * @returns {Promise<void>}
 */
export async function openInitialSession(router) {
    const baseSessionStore = useBaseSessionStore()
    const aiRoleStore = useAiRoleStore()

    // 只拉取最新会话列表，不再清空后端 ACTIVE 状态
    await baseSessionStore.fetchUserSessions({ force: true })

    // 预加载 AI 角色列表，并默认选中第一个角色，保证新对话发送时带 roleId
    try {
        await aiRoleStore.fetchMyAiRoleList()
        if (aiRoleStore.aiRoleList?.length) {
            aiRoleStore.setCurrentRoleId(aiRoleStore.aiRoleList[0].roleId)
        }
    } catch (error) {
        console.error('获取 AI 角色列表失败：', error)
    }

    // 本地生成空白新对话 UUID：不在会话列表中，消息区自然为空
    baseSessionStore.setCurrentSessionUuid(generateUUID())

    await router.push({
        name: 'AiChat'
    })
}