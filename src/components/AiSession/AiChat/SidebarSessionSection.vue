<template>
  <!-- AI 角色 / 会话分组区域 -->
  <section class="session-section">
    <div class="session-list">
      <div
          v-for="group in visibleRoleGroups"
          :key="group.roleId"
          class="role-group"
      >
        <SidebarRoleCard
            :group="group"
            :expanded="isGroupExpandedForView(group)"
            @toggle="toggleRole(group.rawRoleId ?? group.roleId)"
            @close="$emit('close')"
        />
      </div>

      <p v-if="!visibleRoleGroups.length" class="session-empty">
        {{ normalizedQuery ? '未找到相关内容' : '暂无对话' }}
      </p>
    </div>
  </section>
</template>

<script setup>
import {computed, onMounted} from 'vue'
import {useRoleGroups} from '@/composables/useRoleGroups.js'
import {useBaseSessionStore} from '@/stores/AiChat/baseSessionStore.js'
import SidebarRoleCard from '@/components/AiSession/AiChat/SidebarRoleCard.vue'

const props = defineProps({
  query: {
    type: String,
    default: ''
  },
  autoLoad: {
    type: Boolean,
    default: true
  }
})
const emit = defineEmits(['close'])
const baseSessionStore = useBaseSessionStore()
const {roleGroups, isRoleExpanded, toggleRole, loadRoleGroups} = useRoleGroups()

const normalizedQuery = computed(() => props.query.trim().toLowerCase())

// 搜索时过滤角色分组：匹配角色名称/简介，或角色下任意会话标题/最后一条消息
const visibleRoleGroups = computed(() => {
  const keyword = normalizedQuery.value
  if (!keyword) return roleGroups.value

  return roleGroups.value
      .map(group => {
        const roleMatched = [group.roleName, group.roleDesc, group.subtitle]
            .some(text => String(text || '').toLowerCase().includes(keyword))

        const matchedSessions = (group.sessions || []).filter(session => {
          const title = session.chatTitle || ''
          const lastMessage = baseSessionStore.sessionLastMessage?.[session.sessionUuid] || ''
          return `${title} ${lastMessage}`.toLowerCase().includes(keyword)
        })

        if (!roleMatched && !matchedSessions.length) return null

        return {
          ...group,
          sessions: roleMatched ? group.sessions : matchedSessions
        }
      })
      .filter(Boolean)
})

const isGroupExpandedForView = (group) => {
  // 搜索时展开命中的角色，直接展示匹配会话；正常状态沿用角色展开状态
  if (normalizedQuery.value) return true
  return isRoleExpanded(group.rawRoleId ?? group.roleId)
}

// 抽屉内该区域随抽屉打开而挂载，此时拉取会话与角色
onMounted(() => {
  if (props.autoLoad) void loadRoleGroups()
})
</script>

<style scoped>
.session-section {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.session-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px 2px 4px;
  -webkit-overflow-scrolling: touch;
}

.session-list::-webkit-scrollbar {
  width: 4px;
}

.session-list::-webkit-scrollbar-thumb {
  background: var(--border-color);
  border-radius: 2px;
}

.role-group {
  flex-shrink: 0;
}

.session-empty {
  margin: 0;
  padding: 24px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-tertiary);
}
</style>