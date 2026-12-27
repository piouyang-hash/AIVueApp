<template>
  <div class="role-sessions">
    <div
        v-for="session in sessions"
        :key="session.sessionUuid"
        class="session-item-wrapper"
        :class="{
          'session-item-wrapper--top': Number(session.isTop) === 1,
          'session-item-wrapper--actived': session.status === 'ACTIVE',
          'session-item-wrapper--active': session.sessionUuid === baseSessionStore.currentSessionUuid
        }"
        @touchstart="handleTouchStart($event, session)"
        @touchmove="handleTouchMove"
        @touchend="handleTouchEnd"
        @touchcancel="handleTouchCancel"
      >
      <!-- 下层：左滑露出的操作按钮（删除 + 置顶） -->
      <div
          class="slide-bottom-actions"
          :style="{
            pointerEvents: dragX < 0 && activeSessionUuid === session.sessionUuid ? 'auto' : 'none'
          }"
      >
        <div
            class="action-btn delete-btn"
            :class="{ 'delete-btn--disabled': isSystemSession(session) }"
            @click.stop="handleDeleteSession(session)"
        >
          删除
        </div>
        <div class="action-btn top-btn" @click.stop="handleTopSession(session)">
          {{ Number(session.isTop) === 1 ? '取消置顶' : '置顶' }}
        </div>
      </div>

      <!-- 上层：会话内容（可左滑） -->
      <div
          class="session-item"
          :class="{
            'is-animating': !isDragging,
            'session-item--active': session.sessionUuid === baseSessionStore.currentSessionUuid,
            'session-item--top': Number(session.isTop) === 1
          }"
          :style="{ transform: `translateX(${activeSessionUuid === session.sessionUuid ? dragX : 0}px)` }"
          @click="handleSelectSession(session)"
      >
        <span class="session-text">
          {{ formatMarkdownText(baseSessionStore.sessionLastMessage[session.sessionUuid] || '暂无消息') }}
        </span>
        <span
            v-if="unReadMessageStore.getSessionUnread(session.sessionUuid) > 0"
            class="session-badge"
        >
          {{ unReadMessageStore.getSessionUnread(session.sessionUuid) }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import {ref, watch} from 'vue'
import {useRouter} from 'vue-router'
import {ElMessage} from 'element-plus'
import {useAiRoleStore} from '@/stores/AiChat/aiRoleStore.js'
import {useBaseSessionStore} from '@/stores/AiChat/baseSessionStore.js'
import {useAiMessageStore} from '@/stores/AiChat/session-related/aiMessageStore.js'
import {useUnReadMessageStore} from '@/stores/AiChat/session-related/combineMethod/unReadMessageStore.js'
import {useChatDomainStore} from '@/stores/AiChat/session-related/combineMethod/ChatDomainStore.js'
import {useModalStore} from '@/stores/modalStore.js'
import {activateChatSession, deleteChatSession, topChatSession, untopChatSession} from '@/services/ai_chat.session.service.js'
import {isSystemSession} from '@/utils/softSession.js'

const props = defineProps({
  sessions: {
    type: Array,
    default: () => []
  },
  expanded: {
    type: Boolean,
    default: false
  }
})
const emit = defineEmits(['close'])

const router = useRouter()
const baseSessionStore = useBaseSessionStore()
const aiRoleStore = useAiRoleStore()
const aiMessageStore = useAiMessageStore()
const unReadMessageStore = useUnReadMessageStore()
const chatDomainStore = useChatDomainStore()
const modalStore = useModalStore()

// 角色收起时关闭已滑开的会话项
watch(
    () => props.expanded,
    (expanded) => {
      if (!expanded) closeSlide()
    }
)

// 与 DropDownList 一致的 AI 消息文本格式化（去除 Markdown 符号）
const formatMarkdownText = (text) => {
  if (!text) return ''
  let formatted = text.replace(/^#{1,6}\s*/, '')
  formatted = formatted.replace(/\*\*/g, '')
  formatted = formatted.trim() === '---' ? '' : formatted
  return formatted.trim()
}

// ======================
// 会话项左滑：上层内容 + 下层操作按钮
// 方向锁定 / 跟手 / 中途反向 / 轻扫切换 / 同列表互斥
// ======================
const dragX = ref(0)
const activeSessionUuid = ref(null)
const isDragging = ref(false)
const maxDrag = 160
const OPEN_THRESHOLD = 0.5
const FLICK_VELOCITY = 0.35
const DIRECTION_THRESHOLD = 6

let tracking = false
let direction = null // null | 'horizontal' | 'vertical'
let startX = 0
let startY = 0
let lastX = 0
let lastMoveTime = 0
let velocityX = 0
let suppressClickUntil = 0

const closeSlide = () => {
  tracking = false
  direction = null
  isDragging.value = false
  velocityX = 0
  dragX.value = 0
  activeSessionUuid.value = null
}

const shouldIgnoreClick = () => performance.now() < suppressClickUntil

const settleSessionSwipe = (allowFlick) => {
  const now = performance.now()
  const wasDragging = isDragging.value
  const finalX = dragX.value
  const releaseVelocity = (now - lastMoveTime > 100) ? 0 : velocityX

  tracking = false
  direction = null
  isDragging.value = false
  velocityX = 0

  if (!wasDragging) {
    if (dragX.value === 0) activeSessionUuid.value = null
    return
  }

  suppressClickUntil = now + 350

  const progress = Math.min(1, Math.max(0, -finalX / maxDrag))
  let shouldOpen
  if (allowFlick && releaseVelocity <= -FLICK_VELOCITY) {
    shouldOpen = true
  } else if (allowFlick && releaseVelocity >= FLICK_VELOCITY) {
    shouldOpen = false
  } else {
    shouldOpen = progress >= OPEN_THRESHOLD
  }

  if (shouldOpen) {
    dragX.value = -maxDrag
  } else {
    activeSessionUuid.value = null
    dragX.value = 0
  }
}

const handleTouchStart = (e, session) => {
  if (e.touches.length !== 1) return

  const sessionUuid = session.sessionUuid
  // 触摸其他会话时，先把之前滑开的会话收起（它没有 isDragging，会自动走过渡动画）
  if (activeSessionUuid.value && activeSessionUuid.value !== sessionUuid) {
    closeSlide()
  }
  if (activeSessionUuid.value !== sessionUuid) {
    dragX.value = 0
  }

  activeSessionUuid.value = sessionUuid
  const touch = e.touches[0]
  tracking = true
  direction = null
  startX = touch.clientX
  startY = touch.clientY
  lastX = startX
  lastMoveTime = performance.now()
  velocityX = 0
  isDragging.value = false
}

const handleTouchMove = (e) => {
  if (!tracking) return
  if (!e.cancelable) return

  const touch = e.touches[0]
  const currentX = touch.clientX
  const currentY = touch.clientY
  const deltaX = currentX - startX
  const deltaY = currentY - startY

  if (direction === null) {
    if (Math.abs(deltaX) < DIRECTION_THRESHOLD && Math.abs(deltaY) < DIRECTION_THRESHOLD) return

    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      direction = 'horizontal'
      isDragging.value = true
    } else {
      // 纵向滑动交给 .role-sessions 自己滚动，不改变当前项位置
      direction = 'vertical'
      tracking = false
      return
    }
  }

  if (direction !== 'horizontal') return
  e.preventDefault()

  const now = performance.now()
  const dt = now - lastMoveTime
  const step = currentX - lastX
  if (dt > 0) {
    const instantVelocity = step / dt
    velocityX = velocityX === 0
        ? instantVelocity
        : velocityX * 0.6 + instantVelocity * 0.4
  }
  lastX = currentX
  lastMoveTime = now

  if (step !== 0) {
    let nextX = dragX.value + step
    if (nextX > 0) nextX = 0
    if (nextX < -maxDrag) nextX = -maxDrag
    dragX.value = nextX
  }
}

const handleTouchEnd = () => settleSessionSwipe(true)
const handleTouchCancel = () => settleSessionSwipe(false)

// 点击会话：切换当前会话并关闭抽屉
const handleSelectSession = async (session) => {
  if (!session?.sessionUuid) return
  if (shouldIgnoreClick()) return

  // 左滑面板打开时点击：先收起，不误触跳转
  if (dragX.value !== 0) {
    const isSameItem = activeSessionUuid.value === session.sessionUuid
    closeSlide()
    if (isSameItem) return
  }

  if (session.sessionUuid === baseSessionStore.currentSessionUuid) {
    emit('close')

    return
  }
  closeSlide()
  try {
    await activateChatSession(session.sessionUuid)
  } catch (err) {
    ElMessage.error('切换会话失败，请重试')
    console.error('激活会话接口报错：', err)
    return
  }

  baseSessionStore.activateOnlyOneSession(session.sessionUuid)
  baseSessionStore.setCurrentSessionUuid(session.sessionUuid)
  if (session.roleId != null) {
    aiRoleStore.setCurrentRoleId(session.roleId)
  }
  await aiMessageStore.fetchCurrentSessionMessages()
  await unReadMessageStore.clearSessionUnread(session.sessionUuid)
  emit('close')
  await router.replace({
    name: 'AiChat',
    params: {
      sessionUuid: session.sessionUuid
    }
  })
}

// 置顶 / 取消置顶（沿用 DropDownList 逻辑）
const handleTopSession = async (session) => {
  try {
    const sessionUuid = session.sessionUuid
    const isNowTop = Number(session.isTop) === 1

    if (isNowTop) {
      await untopChatSession(sessionUuid)
      baseSessionStore.updateSession(sessionUuid, {isTop: 0, topAt: null})
      ElMessage.success('已取消置顶')
    } else {
      await topChatSession(sessionUuid)
      const topTime = Date.now().toString()
      baseSessionStore.updateSession(sessionUuid, {isTop: 1, topAt: topTime})
      ElMessage.success('会话已置顶')
    }
  } catch (err) {
    ElMessage.error('操作失败，请重试')
    console.error('置顶接口报错：', err)
  } finally {
    closeSlide()
  }
}

// 删除会话（沿用 DropDownList 逻辑）
const handleDeleteSession = (session) => {
  if (isSystemSession(session)) {
    ElMessage({
      message: '初始会话不给删除',
      type: 'warning',
      duration: 3000
    })
    closeSlide()

    return
  }

  const sessionUuid = session.sessionUuid

  modalStore.showConfirmModal(
      '删除后，该对话将不可恢复',
      '由该对话生成的分享链接也将失效',
      async () => {
        try {
          await deleteChatSession(sessionUuid)
          session.isDeleted = 1
          chatDomainStore.deleteSessionByUuid(sessionUuid)
          ElMessage.success('删除成功')
        } catch (err) {
          ElMessage.error('删除失败，请重试')
          console.error('删除接口报错：', err)
        } finally {
          closeSlide()
        }
      },
      () => {
        closeSlide()
        console.log('用户取消删除会话')
      },
      false,
      '请输入内容',
      {
        variant: 'delete-session',
        confirmText: '删除该对话',
        cancelText: '取消'
      }
  )
}
</script>

<style scoped>
/* 展开的会话面板：有限高度 + 内部滚动（参考旧版 role-dropdown） */
.role-sessions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 6px;
  width: 100%;
  max-height: min(300px, 45vh);
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  border-radius: 12px;
  background-color: var(--bg-color);
  border: 1px solid var(--border-color);
  box-sizing: border-box;
}

.role-sessions::-webkit-scrollbar {
  width: 4px;
}

.role-sessions::-webkit-scrollbar-thumb {
  background: var(--gray-300);
  border-radius: 2px;
}

/* 会话项：整个条目共用一层背景（上层内容 + 下层操作按钮同底色） */
.session-item-wrapper {
  position: relative;
  flex-shrink: 0;
  border-radius: 10px;
  border: 1px solid var(--border-color);
  background-color: var(--card-hover);
  overflow: hidden;
}

.session-item-wrapper--top {
  background-color: var(--bg2-color);
  border-color: var(--gray-300);
}

.session-item-wrapper--active {
  background-color: var(--card-hover);
  box-shadow: 0 1px 3px var(--shadow-color);
}

/* ACTIVE 会话：淡绿底 */
.session-item-wrapper--actived {
  background-color: var(--green-soft);
  border-color: var(--green-border);
}

/* 置顶 + ACTIVE：沿用旧 DropDownList 的灰绿渐变 */
.session-item-wrapper--top.session-item-wrapper--actived {
  background: linear-gradient(90deg, var(--bg2-color), var(--green-line));
  border-color: var(--green-border);
}

/* 下层：侧滑操作按钮（不单独设底色，透出 wrapper 的统一背景） */
.slide-bottom-actions {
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
  background-color: transparent;
  z-index: 1;
}

.action-btn {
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

.top-btn {
  background-color: var(--primary-color);
}

.delete-btn {
  background-color: var(--error-color);
}

.delete-btn--disabled {
  background-color: var(--gray-300);
  color: var(--gray-600);
  border: 1px solid var(--gray-500);
  box-sizing: border-box;
  opacity: 1;
}

/* 上层：会话内容（可滑动；不透明继承 wrapper 背景，盖住下层按钮） */
.session-item {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  border-radius: 9px;
  /* 完整继承 wrapper 的背景（含置顶+ACTIVE 的渐变色）：
     否则只继承 background-color 时渐变为 transparent，上层透明会把下层删除/置顶按钮透出来 */
  background: inherit;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 14px;
  box-sizing: border-box;
  overflow: hidden;
  transition: none;
}

.session-item.is-animating {
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

/* 当前会话：左侧主色指示条 */
.session-item--active {
  box-shadow: inset 3px 0 0 var(--primary-color);
}

.session-text {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.session-item--active .session-text,
.session-item--top .session-text {
  color: var(--text-primary);
  font-weight: 600;
}

.session-badge {
  flex-shrink: 0;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background-color: var(--primary-color);
  color: var(--bg-color);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
}

</style>