<template>
  <!-- 合并版：通用消息项，通过 role 自动区分用户/AI -->
  <div
      ref="rootRef"
      class="message-item"
      :class="[
      item.role === 'USER' ? 'user-message' : 'ai-message',
      {
        'long-press': activeMessageId === item.messageId && isPressing,
        'active': activeMessageId === item.messageId
      }
    ]"
      :data-message-id="item.messageId"
  >
    <!-- 通用头像 -->
    <img
        class="message-avatar"
        :src="item.role === 'USER' ? `${SERVICE_URLS.USER_SERVICE}${userInfo.avatarUrl}` : getAiAvatarUrl()"
        :alt="item.role === 'USER' ? '用户' : 'AI角色'"
        @click="handleAvatarClick(item)"
        style="cursor: pointer"
        @click.stop
    />

    <!-- 通用消息气泡 -->
    <div
        ref="bubbleRef"
        class="message-bubble"
        @pointerdown="onPointerDown($event, item)"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
        @contextmenu.prevent
        @click.stop
    >
      <div class="message-content" style="cursor: pointer">
        <!-- 用户消息：纯文本 -->
        <template v-if="item.role === 'USER'">
          {{ item.content }}
        </template>
        <!-- AI消息：Markdown渲染 -->
        <LatexMarkdownViewer
            v-else
            :markdown="item.content"
            :render-block="true"
        />
      </div>

      <!-- AI消息专属按钮：🔥 改用 item.index 判断最后一条 -->
      <div
          class="message-actions"
          v-if="item.role === 'ASSISTANT' && item.content && item.index === currentMessages.length - 1"
      >
        <hr class="action-divider" />
        <div class="action-buttons">
          <button @click="handleCopy(item)" class="action-btn">
            <SvgIcon icon-class="copy" size="20px" className="action-icon" />
          </button>
          <button
              @click="handleCollect(item)"
              class="action-btn"
              :class="{ collected: item.collected }"
          >
            <SvgIcon
                icon-class="favorite"
                size="20px"
                className="action-icon"
            />
          </button>
          <button
              @click="handleRegenerate(item)"
              class="action-btn regenerate-btn"
          >
            <SvgIcon
                icon-class="regenerate"
                size="20px"
                className="action-icon"
            />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { ElMessage } from 'element-plus'
import { SERVICE_URLS } from '@/api/constants/serviceUrls'
import { useUserStore } from '@/stores/user'
import { useAiSoftwareConfigStore } from '@/stores/aiSoftwareConfig'
import { useModalStore } from '@/stores/modalStore.js'
import { useMessageStore } from '@/stores/messageStore'
import {useBaseSessionStore} from "@/stores/AiChat/baseSessionStore.js";
import {useAiMessageStore} from "@/stores/AiChat/session-related/aiMessageStore.js";
import {useAiRoleStore} from "@/stores/AiChat/aiRoleStore.js";
import LatexMarkdownViewer from "@/components/LatexMarkdownViewer.vue";

// 1. Props 定义：🔥 已删除 index，只保留 item
const props = defineProps({
  item: {
    type: Object,
    required: true
  }
})

// 2. 仓库
const userStore = useUserStore()
const { userInfo } = storeToRefs(userStore)
const baseSessionStore = useBaseSessionStore()
const aiMessageStore = useAiMessageStore()
const aiRoleStore = useAiRoleStore()
const { aiRoleList } = storeToRefs(aiRoleStore)
const modalStore = useModalStore()
const messageStore = useMessageStore()
const { activeMessageId } = storeToRefs(messageStore)
const { setActiveMessageId } = messageStore

// 3. 从 Pinia 读取当前消息列表
const currentMessages = computed(() => {
  return aiMessageStore.getCurrentMergedMessages
})

// 1.创建根dom引用
const rootRef = ref(null)
// 绑定 bubble DOM
const bubbleRef = ref(null)

// 暴露出去
defineExpose({
  rootRef,
  bubbleRef
})

// 4. 事件
const emit = defineEmits(['avatar-click'])

// 5. 长按交互状态
// 按下后先短暂确认没有滑动，再持续缩小；缩到接近完成时交给遮罩接续上弹动画
const isPressing = ref(false)
const PRESS_FEEDBACK_DELAY = 90
const LONG_PRESS_DELAY = 340
const LONG_PRESS_MOVE_TOLERANCE = 10
const SCROLL_LISTENER_OPTIONS = { capture: true, passive: true }
let feedbackTimer = null
let pressTimer = null
let pressPointerId = null
let pressStartX = 0
let pressStartY = 0
let pressDom = null
let pressCommitted = false
let pressActiveId = null

function cancelLongPress(resetActive = true) {
  if (feedbackTimer) {
    clearTimeout(feedbackTimer)
    feedbackTimer = null
  }
  if (pressTimer) {
    clearTimeout(pressTimer)
    pressTimer = null
  }
  window.removeEventListener('scroll', handleScrollCancel, SCROLL_LISTENER_OPTIONS)
  pressPointerId = null
  pressCommitted = false
  pressDom = null
  isPressing.value = false
  if (resetActive && pressActiveId !== null) {
    if (activeMessageId.value === pressActiveId) {
      setActiveMessageId(null)
    }
    pressActiveId = null
  }
}

function commitLongPress(item) {
  if (feedbackTimer) {
    clearTimeout(feedbackTimer)
    feedbackTimer = null
  }
  pressTimer = null
  pressCommitted = true
  window.removeEventListener('scroll', handleScrollCancel, SCROLL_LISTENER_OPTIONS)
  const dom = pressDom
  pressDom = null
  pressPointerId = null
  pressActiveId = null
  isPressing.value = false
  if (!dom) return

  // 遮罩读取锚点前先还原未缩放的尺寸，避免按 0.96 的 transform 矩形定位
  dom.style.transition = 'none'
  dom.style.transform = 'none'
  modalStore.showOverlay(dom, item)
  nextTick(() => {
    dom.style.removeProperty('transition')
    dom.style.removeProperty('transform')
  })
}

function handleScrollCancel() {
  cancelLongPress(true)
}

// 6. 方法
const getAiAvatarUrl = () => {
  const sessionUuid = baseSessionStore.currentSessionUuid
  if (!sessionUuid) return ''
  const currentSession = baseSessionStore.chatList.find(s => s.sessionUuid === sessionUuid)
  if (!currentSession) return ''
  const roleId = currentSession.roleId
  if (!roleId) return ''
  const role = aiRoleList.value.find(r => String(r.roleId) === String(roleId))
  return role?.avatarPath ? SERVICE_URLS.AI_CHAT_SERVICE + role.avatarPath : ''
}

// 头像点击：🔥 只传 item，内部用 item.index
const handleAvatarClick = (item) => {
  emit('avatar-click', { item })
}

// 收藏
const handleCollect = (item) => {
  item.collected = !item.collected
  ElMessage.success(item.collected ? '收藏成功！' : '已取消收藏！')
}

// 重新生成
const handleRegenerate = (item) => {
  console.log('重新生成消息:', item)
}

// 复制
const handleCopy = (item) => {
  navigator.clipboard.writeText(item.content).then(() => {
    ElMessage.success('复制成功！')
  })
}

// 长按事件
const onPointerDown = (e, item) => {
  if (modalStore.pageModals.ChatListPage.messageOptionMenu.visible) return
  if (modalStore.pageModals.ChatListPage.overlay.visible) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (pressPointerId !== null) return

  cancelLongPress(true)
  pressPointerId = e.pointerId
  pressStartX = e.clientX
  pressStartY = e.clientY
  pressDom = e.currentTarget
  pressCommitted = false

  window.addEventListener('scroll', handleScrollCancel, SCROLL_LISTENER_OPTIONS)
  feedbackTimer = setTimeout(() => {
    feedbackTimer = null
    if (pressCommitted) return
    pressActiveId = item.messageId
    setActiveMessageId(item.messageId)
    isPressing.value = true
  }, PRESS_FEEDBACK_DELAY)

  pressTimer = setTimeout(() => {
    pressTimer = null
    commitLongPress(item)
  }, LONG_PRESS_DELAY)
}

const onPointerMove = (e) => {
  if (e.pointerId !== pressPointerId || pressCommitted) return

  const moveX = Math.abs(e.clientX - pressStartX)
  const moveY = Math.abs(e.clientY - pressStartY)
  if (moveX > LONG_PRESS_MOVE_TOLERANCE || moveY > LONG_PRESS_MOVE_TOLERANCE) {
    cancelLongPress(true)
  }
}

const onPointerUp = (e) => {
  if (e.pointerId !== pressPointerId) return
  if (!pressCommitted) {
    cancelLongPress(true)
    return
  }
  pressPointerId = null
}

const onPointerCancel = (e) => {
  if (e.pointerId !== pressPointerId) return
  cancelLongPress(true)
}

onBeforeUnmount(() => cancelLongPress(true))
</script>

<style scoped>
.message-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  animation: fadeIn 0.25s ease-out;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.ai-message {
  margin-right: auto;
  max-width: 90%;
}

.user-message {
  flex-direction: row-reverse;
  margin-left: 30px !important;
}

.message-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
  background-color: #fff;
  border: 1px solid #ffffff;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
}

.message-bubble {
  position: relative;
  padding: 11px 15px;
  border-radius: 8px;
  line-height: 1.55;
  font-size: 15px;
  word-wrap: break-word;
  word-break: break-word;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
  max-width: 95%;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  transform-origin: center center;
  transition: transform 140ms ease-out;
}

.ai-message .message-bubble {
  background-color: #FFFBEF;
  color: #1d1d1f;
  border: 1px solid #f0f0f0;
}

.ai-message .message-bubble::before {
  content: "";
  position: absolute;
  width: 0;
  height: 0;
  left: -6px;
  top: 12px;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-right: 6px solid #ffffff;
  filter: drop-shadow(-1px 0 0 #f0f0f0);
}

.user-message .message-bubble {
  background-color: #07c160;
  color: #ffffff;
}

.user-message .message-bubble::after {
  content: "";
  position: absolute;
  width: 0;
  height: 0;
  right: -6px;
  top: 12px;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
  border-left: 6px solid #07c160;
}

.message-content {
  min-height: 24px;
  display: block;
  font-weight: 400;
}

.message-actions {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  width: 100%;
}

.action-divider {
  border: none;
  border-top: 1px solid #e5e7eb;
  margin: 0 0 8px 0;
  width: 100%;
}

.action-buttons {
  display: flex;
  gap: 16px;
  justify-content: flex-start;
  width: 100%;
}

.regenerate-btn {
  margin-left: auto;
}

.action-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 6px 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  transition: transform 0.1s ease, background-color 0.1s ease;
  touch-action: manipulation;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}

.action-btn:active {
  transform: scale(0.95);
  background-color: rgba(0, 0, 0, 0.04);
}

.action-icon {
  fill: #8b8b8b;
  transition: fill 0.2s ease;
}

.action-btn.collected .action-icon {
  fill: #ff4d4f !important;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.message-item.active .message-bubble {
  z-index: 8888;
}

.message-item.long-press .message-bubble {
  z-index: 10000;
  transform: scale(0.96);
  transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

@media (max-width: 480px) {
  .message-item {
    max-width: 92%;
    gap: 10px;
  }
  .message-avatar {
    width: 36px;
    height: 36px;
  }
  .message-bubble {
    padding: 10px 14px;
    font-size: 14px;
  }
}
</style>