<template>
  <div class="chat-list-page">
    <!-- 顶部：返回 + 标题 -->
    <header class="page-header">
      <button class="back-btn" aria-label="返回" @click="handleBack">
        <img src="@/static/icons/back-arrow.svg" alt="返回" class="back-icon">
      </button>
      <h1 class="page-title">全部会话</h1>
    </header>

    <!-- 新设计：角色卡片 + 展开会话，与侧边栏共用组件 -->
    <div class="role-list">
      <SidebarRoleCard
          v-for="group in roleGroups"
          :key="group.roleId"
          :group="group"
          :expanded="isRoleExpanded(group.roleId)"
          @toggle="toggleRole(group.roleId)"
      />

      <p v-if="!roleGroups.length" class="empty-tip">暂无对话</p>
    </div>
  </div>
</template>

<script setup>
import {onMounted} from 'vue'
import {useRouter} from 'vue-router'
import {useRoleGroups} from '@/composables/useRoleGroups.js'
import SidebarRoleCard from '@/components/AiSession/AiChat/SidebarRoleCard.vue'

const router = useRouter()
const {roleGroups, isRoleExpanded, toggleRole, loadRoleGroups} = useRoleGroups()

onMounted(() => {
  void loadRoleGroups()
})

const handleBack = () => {
  if (window.history.state?.back) {
    router.back()
    return
  }
  router.replace({name: 'AiChat'})
}
</script>

<style scoped>
.chat-list-page {
  min-height: 100%;
  padding: 16px 16px 24px;
  background-color: var(--bg-color);
  box-sizing: border-box;
  user-select: none;
}

.page-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border-color);
}

.back-btn {
  padding: 6px;
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.back-btn:active {
  background-color: var(--btn-active-bg);
}

.back-icon {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
}

.role-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 16px;
}

.empty-tip {
  margin: 0;
  padding: 24px 0;
  text-align: center;
  font-size: 14px;
  color: var(--text-tertiary);
}
</style>