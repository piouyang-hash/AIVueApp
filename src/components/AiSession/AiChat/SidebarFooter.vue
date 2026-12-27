<template>
  <!-- 底部用户信息 -->
  <footer class="sidebar-footer">
    <button class="user-row" @click="handleUserClick">
      <span class="user-avatar">
        <img
            v-if="userInfo?.avatarUrl"
            class="user-avatar-img"
            :src="SERVICE_URLS.USER_SERVICE + userInfo.avatarUrl"
            alt="用户头像"
        />
        <span v-else class="user-avatar-fallback">{{ displayName.slice(0, 1) }}</span>
      </span>
      <span class="user-meta">
        <span class="user-name">{{ displayName }}</span>
        <span class="user-sub">{{ subtitle }}</span>
      </span>
      <SvgIcon icon-class="settings" size="1rem" color="var(--text-tertiary)"/>
    </button>
  </footer>
</template>

<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {storeToRefs} from 'pinia'
import {useUserStore} from '@/stores/user.js'
import {SERVICE_URLS} from '@/api/constants/serviceUrls.js'

const router = useRouter()
const userStore = useUserStore()
const {userInfo} = storeToRefs(userStore)

const displayName = computed(() => userInfo.value?.nickname || userInfo.value?.username || '用户')
const subtitle = computed(() => userInfo.value?.email || '查看个人主页')

const handleUserClick = async () => {
  // 不关闭抽屉：抽屉开关存在 aiChatUiStore，从个人主页返回时保持展开
  await router.push({name: 'MyHomePageMain'})
}
</script>

<style scoped>
.sidebar-footer {
  flex-shrink: 0;
  padding-top: 10px;
  border-top: 1px solid var(--border-color);
}

.user-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px;
  border: none;
  border-radius: 12px;
  background-color: transparent;
  cursor: pointer;
  text-align: left;
  transition: background-color 0.2s ease;
}

.user-row:active {
  background-color: var(--btn-active-bg);
}

.user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  background-color: var(--gray-200);
}

.user-avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.user-avatar-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-secondary);
}

.user-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.user-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-sub {
  font-size: 11px;
  color: var(--text-tertiary);
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>