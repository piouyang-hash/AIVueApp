import {computed} from 'vue'
import {useUnReadMessageStore} from '@/stores/AiChat/session-related/combineMethod/unReadMessageStore.js'
import {useAiRoleStore} from '@/stores/AiChat/aiRoleStore.js'
import {useBaseSessionStore} from '@/stores/AiChat/baseSessionStore.js'
import {sortChatList} from '@/utils/softSession.js'

/**
 * 角色分组会话数据（侧边栏抽屉使用）
 * 返回：roleGroups（按角色分组的会话，含 ACTIVE 状态与未读汇总）、加载方法、展开状态与切换方法
 */
export function useRoleGroups() {
  const baseSessionStore = useBaseSessionStore()
  const aiRoleStore = useAiRoleStore()
  const unReadMessageStore = useUnReadMessageStore()

  const roleGroups = computed(() => {
    // 使用带未读数的会话列表（与旧 filteredRoleList 数据源一致）
    const sessionList = unReadMessageStore.fillSessionUnreadCount || []
    const roleMap = new Map((aiRoleStore.aiRoleList || []).map(role => [String(role.roleId), role]))
    const grouped = new Map()

    sessionList.forEach(session => {
      const key = String(session.roleId ?? 'other')
      if (!grouped.has(key)) {
        grouped.set(key, [])
      }
      grouped.get(key).push(session)
    })

    return Array.from(grouped.entries())
        .map(([key, sessions]) => {
          const role = roleMap.get(key)
          const sortedSessions = sortChatList(sessions)
          const hasActive = sortedSessions.some(session => session.status === 'ACTIVE')
          const rawRoleId = role?.roleId ?? sessions[0]?.roleId ?? null

          // 统计该角色所有会话的未读总数（普通 + 切分）
          let roleTotalNormalUnreadCount = 0
          let roleTotalSplitUnreadCount = 0
          sortedSessions.forEach(session => {
            roleTotalNormalUnreadCount += session.normalUnreadCount || 0
            roleTotalSplitUnreadCount += session.splitUnreadCount || 0
          })

          return {
            roleId: key,
            rawRoleId,
            roleName: role?.name || role?.roleDesc || 'AI 角色',
            roleDesc: role?.roleDesc || '',
            avatarPath: role?.avatarPath || '',
            subtitle: role?.roleDesc || `${sortedSessions.length} 个对话`,
            status: hasActive ? 'ACTIVE' : 'CLOSED',
            roleTotalNormalUnreadCount,
            roleTotalSplitUnreadCount,
            sessions: sortedSessions
          }
        })
        // 有 ACTIVE 会话的角色排前面，其余保持原顺序（与原 RoleList 一致）
        .sort((a, b) => {
          if (a.status === 'ACTIVE') return -1
          return 0
        })
  })

  const isRoleExpanded = (roleId) => String(aiRoleStore.expandedRoleId) === String(roleId)

  const toggleRole = (roleId) => {
    aiRoleStore.toggleExpandRole(roleId)
  }

  const loadRoleGroups = async () => {
    await Promise.all([
      baseSessionStore.fetchUserSessions(),
      aiRoleStore.fetchMyAiRoleList()
    ])
  }

  return {
    roleGroups,
    isRoleExpanded,
    toggleRole,
    loadRoleGroups
  }
}