<template>
  <!-- 🔥 合并版：通用消息项，自动区分 用户/AI分片消息 -->
  <div
      ref="rootRef"
      class="message-item"
      :class="[
      item.role === 'USER' ? 'user-message' : 'ai-message',
      {
        'long-press': activeMessageId === getActiveId(item) && isPressing,
        'active': activeMessageId === getActiveId(item),
        'is-selecting': selecting,
        'no-avatar': !configStore.isShowAvatarEnabled
      }
    ]"
      :data-message-id="item.messageId"
      :data-split-index="item.role === 'ASSISTANT' ? item.splitIndex : undefined"
  >
    <!-- 通用头像 -->
    <img
        v-if="configStore.isShowAvatarEnabled"
        class="message-avatar"
        :src="item.role === 'USER'
        ? `${SERVICE_URLS.USER_SERVICE}${userInfo.avatarUrl}`
        : getAiAvatarUrl(item)"
        :alt="item.role === 'USER' ? '用户' : 'AI角色'"
        @click="handleAvatarClick(item.source, index)"
        style="cursor: pointer"
        @click.stop
    />

    <!-- 通用消息气泡 + 触摸交互 -->
    <div
        ref="bubbleRef"
        class="message-bubble"
        @pointerdown="onPointerDown($event, item)"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerCancel"
        @contextmenu.prevent
        @click.stop="handleBubbleClick"
    >
      <div class="message-content" style="cursor: pointer">
        <!-- 🔥 用户消息：纯文本渲染 -->
        <template v-if="item.role === 'USER'">
          {{ item.source.content }}
        </template>
        <!-- 🔥 AI分片消息：Markdown渲染 -->
        <LatexMarkdownViewer
            v-else
            :markdown="item.split.content"
            style="cursor: pointer; display: block"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useUserStore } from '@/stores/user'
import { SERVICE_URLS } from '@/api/constants/serviceUrls'
import { useAiSoftwareConfigStore } from '@/stores/aiSoftwareConfig'
import { useModalStore } from '@/stores/modalStore.js'
import { storeToRefs } from 'pinia'
// 🔥 导入你的消息Pinia仓库
import { useMessageStore } from '@/stores/messageStore'
import {useBaseSessionStore} from "@/stores/AiChat/baseSessionStore.js";
import {useAiMessageStore} from "@/stores/AiChat/session-related/aiMessageStore.js";
import {useAiRoleStore} from "@/stores/AiChat/aiRoleStore.js";
import LatexMarkdownViewer from "@/components/LatexMarkdownViewer.vue";

// 1. 定义Props（补全规范定义）
const props = defineProps({
  item: {
    type: Object,
    required: true
  },
  selecting: {
    type: Boolean,
    default: false
  }
})

// 2. 仓库初始化
const baseSessionStore = useBaseSessionStore()
const aiMessageStore = useAiMessageStore()
const aiRoleStore = useAiRoleStore()
const { aiRoleList } = storeToRefs(aiRoleStore)
const modalStore = useModalStore()
const configStore = useAiSoftwareConfigStore()
const userStore = useUserStore()
const { userInfo } = storeToRefs(userStore)
const messageStore = useMessageStore()
const { activeMessageId, selectionMode } = storeToRefs(messageStore)
const { setActiveMessageId } = messageStore
const selectionKey = computed(() => messageStore.buildSelectionKey(props.item, true))

// 1.创建根dom引用
const rootRef = ref(null)
// 绑定 bubble DOM
const bubbleRef = ref(null)

// 暴露出去
defineExpose({
  rootRef,
  bubbleRef
})

// 3. 事件抛出
const emit = defineEmits(['avatar-click', 'init-complete'])

// 4. 工具函数：生成唯一激活ID（兼容用户+AI分片）
const getActiveId = (item) => {
  return item.role === 'ASSISTANT'
      ? `${item.messageId}-${item.splitIndex}`
      : `${item.messageId}-0`
}

// 5. AI头像获取（修复传参，适配原逻辑）
const getAiAvatarUrl = () => {
  const sessionUuid = baseSessionStore.currentSessionUuid

  if (!sessionUuid) {
    return ''
  }

  // 🔥 只打印一次关键信息
  const currentSession = baseSessionStore.chatList.find(
      session => session.sessionUuid === sessionUuid
  )

  // ✅ 极简打印：找不到才输出 1 行，绝不刷屏
  if (!currentSession) {
    console.log('[头像] 未找到会话:', sessionUuid)
    return ''
  }

  const roleId = currentSession.roleId
  if (!roleId) {
    return ''
  }

  const role = aiRoleList.value.find(
      r => String(r.roleId) === String(roleId)
  )

  if (!role || !role.avatarPath) {
    return ''
  }

  return SERVICE_URLS.AI_CHAT_SERVICE + role.avatarPath
}

// 6. 头像点击事件
const handleAvatarClick = (item, index) => {
  if (selectionMode.value) {
    messageStore.toggleSelection(selectionKey.value)
    return
  }
  emit('avatar-click', { item, index })
}

// 选择模式下点气泡切换选中；普通模式保持原来的点击无动作
const handleBubbleClick = () => {
  if (selectionMode.value) {
    messageStore.toggleSelection(selectionKey.value)
  }
}

// 7. 长按交互状态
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

function commitLongPress(item, activeId) {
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

const onPointerDown = (e, item) => {
  if (selectionMode.value) return
  if (modalStore.pageModals.ChatListPage.messageOptionMenu.visible) return
  if (modalStore.pageModals.ChatListPage.overlay.visible) return
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (pressPointerId !== null) return

  cancelLongPress(true)
  const activeId = getActiveId(item)
  pressPointerId = e.pointerId
  pressStartX = e.clientX
  pressStartY = e.clientY
  pressDom = e.currentTarget
  pressCommitted = false

  window.addEventListener('scroll', handleScrollCancel, SCROLL_LISTENER_OPTIONS)
  feedbackTimer = setTimeout(() => {
    feedbackTimer = null
    if (pressCommitted) return
    pressActiveId = activeId
    setActiveMessageId(activeId)
    isPressing.value = true
  }, PRESS_FEEDBACK_DELAY)

  pressTimer = setTimeout(() => {
    pressTimer = null
    commitLongPress(item, activeId)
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
/* 消息项核心布局：头像+气泡 */
.message-item {
  display: flex;
  align-items: flex-start;
  gap: 12px; /* 头像与气泡的间距 */
  box-sizing: border-box;
  animation: fadeIn 0.25s ease-out; /* 更自然的淡入动画 */
  transition:
      padding-left 260ms cubic-bezier(0.22, 1, 0.36, 1);
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

/* AI消息：靠左对齐 */
.ai-message.is-selecting {
  padding-left: 30px;
  box-sizing: border-box;
}

/* 切分模式下用户消息 margin 被重置，选择模式预留左侧勾选位 */
.user-message.is-selecting {
  padding-left: 30px;
  box-sizing: border-box;
}

/* 用户消息：靠右对齐 + 反向布局 */
.user-message {
  flex-direction: row-reverse;
  margin-left: 30px !important;
}

/* 头像样式：圆形+精致边框（主流聊天软件风格） */
.message-avatar {
  width: 38px;
  height: 38px;
  border-radius: 50%; /* 圆形头像更符合主流设计 */
  object-fit: cover;
  flex-shrink: 0;
  background-color: #fff;
  border: 1px solid #ffffff; /* 更细腻的边框 */
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03); /* 轻微阴影提升质感 */
}

/* 气泡基础样式：极简+高级感 */
.message-bubble {
  position: relative;
  padding: 11px 15px;
  border-radius: 8px; /* 更现代的圆角 */
  line-height: 1.55;
  font-size: 15px;
  word-wrap: break-word;
  word-break: break-word;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04); /* 更柔和的阴影 */
  flex: 0 1 auto;
  min-width: 0;
  max-width: 85%;
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  transform-origin: center center;
  transition: transform 140ms ease-out;
}

/* AI气泡样式：纯白+极简边框 */
.ai-message .message-bubble {
  background-color: #FFFBEF;
  color: #1d1d1f; /* 更舒适的文字色 */
  border: 1px solid #f0f0f0;
}

/* AI气泡左侧小三角：匹配气泡样式 */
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
  filter: drop-shadow(-1px 0 0 #f0f0f0); /* 三角带边框阴影，更精致 */
}

/* 用户气泡样式：微信绿+无边界（更高级） */
.user-message .message-bubble {
  background-color: #07c160;
  color: #ffffff;
}

/* 用户气泡右侧小三角 */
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

/* 隐藏头像时气泡不再需要小箭头 */
.message-item.no-avatar .message-bubble::before,
.message-item.no-avatar .message-bubble::after {
  display: none;
}

/* 消息内容：优化行高和对齐 */
.message-content {
  min-height: 24px;
  display: block; /* 改为块级，确保内部元素垂直排列 */
  font-weight: 400;
}

/* 淡入动画：更自然的过渡 */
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

/* 响应式适配：移动端优化 */
@media (max-width: 480px) {
  .chat-content {
    padding: 16px 12px;
  }

  .message-item {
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

/* 激活置顶（Z轴最高，防止被遮挡） */
.message-item.active .message-bubble {
  z-index: 8888;
}

/* 仅气泡执行动画 */
.message-item.long-press .message-bubble {
  z-index: 10000;
  transform: scale(0.96);
  transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

</style>