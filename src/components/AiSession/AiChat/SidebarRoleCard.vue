<template>
  <!-- 角色卡片：带边框的紧凑卡片，上层内容 + 下层操作（删除 / 新对话） -->
  <div
      class="role-card"
      :class="{ 'role-card--expanded': expanded }"
  >
    <!-- 两层：下层操作 + 上层角色行（会话项同款结构） -->
    <div
        class="role-swipe-area"
        @touchstart="handleTouchStart"
        @touchmove="handleTouchMove"
        @touchend="handleTouchEnd"
        @touchcancel="handleTouchCancel"
      >
      <!-- 下层：左滑露出的操作按钮 -->
      <div
          class="role-bottom-actions"
          :style="{ pointerEvents: dragX < 0 || isDragging ? 'auto' : 'none' }"
      >
        <div class="role-action role-action--delete" @click.stop="handleDeleteRole">删除</div>
        <div class="role-action role-action--create" @click.stop="handleCreateNewChat">新对话</div>
      </div>

      <!-- 上层：角色行 -->
      <button
          class="role-row"
          :class="{ 'is-animating': !isDragging }"
          :style="{ transform: `translateX(${dragX}px)` }"
          @click="handleRowClick"
      >
        <img
            v-if="group.avatarPath"
            class="role-avatar"
            :src="SERVICE_URLS.AI_CHAT_SERVICE + group.avatarPath"
            alt="角色头像"
        />
        <span v-else class="role-avatar role-avatar-fallback">{{ (group.roleName || group.roleDesc || 'AI').slice(0, 1) }}</span>
        <span class="role-info">
          <span class="role-name">{{ group.roleName || group.roleDesc }}</span>
          <span class="role-desc">{{ group.subtitle }}</span>
        </span>
        <!-- 角色状态/未读徽章：ACTIVE 绿标（有未读显示数字，无未读显示绿点）；非 ACTIVE 有未读显示灰标 -->
        <span
            v-if="group.status === 'ACTIVE' || roleUnreadCount > 0"
            class="role-badge"
            :class="group.status === 'ACTIVE'
              ? (roleUnreadCount > 0 ? 'role-badge--active' : 'role-badge--active role-badge--dot')
              : 'role-badge--unread'"
        >
          {{ roleUnreadCount || '' }}
        </span>
        <SvgIcon
            icon-class="down"
            size="0.9rem"
            className="role-arrow"
            color="var(--text-tertiary)"
        />
      </button>
    </div>

    <!-- 展开的会话面板 -->
    <div
        class="role-collapse"
        :class="{ 'role-collapse--open': expanded }"
    >
      <div class="role-collapse-inner">
        <!-- 内缩放在内层，收起时 grid 轨道高度才是真正的 0，不会残留底部 padding -->
        <div class="role-collapse-content">
          <SidebarRoleDropdown
              :sessions="group.sessions"
              :expanded="expanded"
              @close="$emit('close')"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import {computed} from 'vue'
import {useRouter} from 'vue-router'
import {SERVICE_URLS} from '@/api/constants/serviceUrls'
import SidebarRoleDropdown from '@/components/AiSession/AiChat/SidebarRoleDropdown.vue'
import {useAiRoleStore} from '@/stores/AiChat/aiRoleStore.js'
import {useBaseSessionStore} from '@/stores/AiChat/baseSessionStore.js'
import {useModalStore} from '@/stores/modalStore.js'
import {useAiSoftwareConfigStore} from '@/stores/aiSoftwareConfig.js'
import {useSwipeReveal} from '@/composables/useSwipeReveal.js'
import generateUUID from '@/utils/uuid.js'

const props = defineProps({
  group: {
    type: Object,
    required: true
  },
  expanded: {
    type: Boolean,
    default: false
  }
})
const emit = defineEmits(['toggle', 'close'])

const router = useRouter()
const aiRoleStore = useAiRoleStore()
const baseSessionStore = useBaseSessionStore()
const modalStore = useModalStore()
const configStore = useAiSoftwareConfigStore()

// 当前模式下角色未读总数（跟随切分/普通模式切换）
const roleUnreadCount = computed(() => {
  if (configStore.isSplitMessageEnabled) {
    return props.group.roleTotalSplitUnreadCount || 0
  }
  return props.group.roleTotalNormalUnreadCount || 0
})

// ======================
// 角色项左滑：上层角色行 + 下层操作按钮
// 手势细节统一封装在 useSwipeReveal 中（方向锁定 / 跟手 / 回弹 / 轻扫切换）
// ======================
const {
  dragX,
  isDragging,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
  handleTouchCancel,
  close: closeSlide,
  shouldIgnoreClick
} = useSwipeReveal({
  maxDrag: 160,
  groupId: 'sidebar-roles'
})

// 点击角色行：左滑打开时先收起，不误触展开
const handleRowClick = () => {
  if (shouldIgnoreClick()) return
  if (dragX.value !== 0) {
    closeSlide()
    return
  }
  emit('toggle')
}

// 新对话（沿用旧 RoleList 的创建新会话逻辑）
const handleCreateNewChat = async () => {
  closeSlide()
  try {
    if (props.group.rawRoleId != null) {
      aiRoleStore.setCurrentRoleId(props.group.rawRoleId)
    }
    const sessionUuid = generateUUID()
    baseSessionStore.setCurrentSessionUuid(sessionUuid)
    emit('close')
    await router.push({name: 'AiChat'})
  } catch (error) {
    console.error('创建新对话并跳转失败：', error)
  }
}

// 删除角色（沿用旧 RoleList 的确认弹窗逻辑）
const handleDeleteRole = () => {
  modalStore.showConfirmModal(
      '确认删除该角色吗？',
      '会删除所有会话',
      async () => {
        // 真实删除接口后续在这里接入
        console.log('执行删除角色逻辑')
        closeSlide()
      },
      () => {
        closeSlide()
        console.log('取消删除角色')
      }
  )
}
</script>

<style scoped>
/* 角色卡片：带边框的紧凑卡片 */
.role-card {
  border: 1px solid var(--border-color);
  border-radius: 14px;
  background-color: var(--card-bg);
  overflow: hidden;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.role-card--expanded {
  border-color: var(--gray-300);
  box-shadow: 0 1px 4px var(--shadow-color);
}

/* 角色行两层容器：高度就是角色行高度，下层按钮在其中垂直居中 */
.role-swipe-area {
  position: relative;
  overflow: hidden;
}

/* 下层操作按钮 */
.role-bottom-actions {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 160px;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 0 10px;
  box-sizing: border-box;
  z-index: 1;
}

.role-action {
  width: 60px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 500;
  color: var(--card-hover);
}

.role-action--delete {
  background-color: var(--error-color);
}

.role-action--create {
  background-color: var(--primary-color);
}

/* 角色名称行（上层，不透明底色盖住下层按钮） */
.role-row {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 12px;
  border: none;
  background-color: var(--card-bg);
  color: var(--text-primary);
  cursor: pointer;
  text-align: left;
  box-sizing: border-box;
  transition: none;
}

.role-row.is-animating {
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.role-row:active .role-avatar,
.role-row:active .role-name {
  opacity: 0.85;
}

.role-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  background-color: var(--gray-200);
}

.role-avatar-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-secondary);
}

.role-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.role-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}

.role-desc {
  font-size: 11px;
  color: var(--text-tertiary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}

/* 角色状态/未读徽章 */
.role-badge {
  flex-shrink: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 500;
  line-height: 18px;
  color: var(--card-hover);
  box-sizing: border-box;
  white-space: nowrap;
}

.role-badge--active {
  background-color: var(--success-color);
}

.role-badge--dot {
  width: 10px;
  height: 10px;
  min-width: 10px;
  padding: 0;
  font-size: 0;
  border-radius: 50%;
}

.role-badge--unread {
  background-color: var(--secondary-color);
}

.role-arrow {
  flex-shrink: 0;
  transform: rotate(-90deg);
  transition: transform 0.22s ease;
}

.role-card--expanded .role-arrow {
  transform: rotate(0deg);
}

/* 展开/收起：grid 行高 0fr → 1fr，高度自适应且带缓动 */
.role-collapse {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  overflow: hidden;
  transition: grid-template-rows 0.3s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.22s ease;
}

.role-collapse--open {
  grid-template-rows: 1fr;
  opacity: 1;
}

/* grid 轨道里的这一层不能带 padding：padding 会撑出最小高度，
   导致收起状态残留 8px 空白。内缩交给里面的 .role-collapse-content。 */
.role-collapse-inner {
  min-height: 0;
  overflow: hidden;
}

.role-collapse-content {
  padding: 0 8px 8px;
  box-sizing: border-box;
}

</style>