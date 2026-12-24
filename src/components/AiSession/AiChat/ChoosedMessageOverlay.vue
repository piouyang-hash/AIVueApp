<template>
  <Teleport to="body">
    <div
        v-if="isRendered"
        ref="overlayRef"
        class="chat-overlay"
        :class="{ 'is-closing': isClosing }"
        :style="overlayStyle"
        @click="handleOverlayClick"
    >
      <div class="overlay-stage" :style="stageStyle">
        <!-- 核心层级：消息本体（原 DOM，含头像）+ 下拉框，同一个纵向页面 -->
        <div
            ref="stackRef"
            class="overlay-stack"
            :class="[roleClass, { 'is-ready': isReady }]"
            :style="stackStyle"
        >
          <div ref="messageSlotRef" class="overlay-message"></div>

          <div ref="menuSlotRef" class="overlay-menu">
            <MessageOptionMenu ref="menuRef" embedded />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useModalStore } from '@/stores/modalStore'
import { useMessageStore } from '@/stores/messageStore'
import MessageOptionMenu from '../MessageOptionMenu.vue'

const modalStore = useModalStore()
const messageStore = useMessageStore()

const overlayRef = ref(null)
const stackRef = ref(null)
const messageSlotRef = ref(null)
const menuSlotRef = ref(null)
const menuRef = ref(null)

const isVisible = computed(() => modalStore.pageModals.ChatListPage.overlay.visible)
const displayRole = ref('ASSISTANT')
const roleClass = computed(() => displayRole.value === 'USER' ? 'user-message' : 'ai-message')

const isRendered = ref(false)
const isClosing = ref(false)
const isReady = ref(false)
const overlayStyle = ref({})
const stageStyle = ref({})
const stackStyle = ref({})

// 布局常量
const SIDE_INSET = 16
const TOP_INSET = 16
const BOTTOM_INSET = 24
const MENU_GAP = 10
const MENU_INDENT = 10
const MIN_MESSAGE_HEIGHT = 96
const CLOSE_DURATION = 180

// 运行时引用（不需要响应式）
let placeholder = null
let movedEl = null
let movedBubbleEl = null
let savedBubbleInline = null
let savedItemInline = null
let activeAnchor = null
let activeRole = 'ASSISTANT'
let activeAvatarOffset = 0
let openToken = 0
let closeTimer = null

const clearCloseTimer = () => {
  if (closeTimer) {
    clearTimeout(closeTimer)
    closeTimer = null
  }
}

const readViewport = () => {
  const vv = window.visualViewport
  return {
    width: vv?.width || window.innerWidth,
    height: vv?.height || window.innerHeight
  }
}

const restoreMovedElement = () => {
  if (!movedEl) return

  if (placeholder?.parentNode) {
    placeholder.parentNode.insertBefore(movedEl, placeholder)
    placeholder.remove()
  } else if (movedEl.parentNode) {
    movedEl.parentNode.removeChild(movedEl)
  }

  if (savedBubbleInline && movedBubbleEl) {
    movedBubbleEl.style.width = savedBubbleInline.width
    movedBubbleEl.style.maxWidth = savedBubbleInline.maxWidth
    movedBubbleEl.style.flex = savedBubbleInline.flex
    movedBubbleEl.style.maxHeight = savedBubbleInline.maxHeight
    movedBubbleEl.style.overflowY = savedBubbleInline.overflowY
    movedBubbleEl.style.overscrollBehavior = savedBubbleInline.overscrollBehavior
    movedBubbleEl.style.touchAction = savedBubbleInline.touchAction
    movedBubbleEl.scrollTop = 0
  }

  if (savedItemInline) {
    if (savedItemInline.marginLeft) {
      movedEl.style.setProperty('margin-left', savedItemInline.marginLeft, savedItemInline.marginLeftPriority)
    } else {
      movedEl.style.removeProperty('margin-left')
    }
    if (savedItemInline.marginRight) {
      movedEl.style.setProperty('margin-right', savedItemInline.marginRight, savedItemInline.marginRightPriority)
    } else {
      movedEl.style.removeProperty('margin-right')
    }
    movedEl.style.maxWidth = savedItemInline.maxWidth
    movedEl.style.flex = savedItemInline.flex
  }

  movedEl = null
  movedBubbleEl = null
  placeholder = null
  savedBubbleInline = null
  savedItemInline = null
  activeAnchor = null
  activeRole = 'ASSISTANT'
  activeAvatarOffset = 0
}

const moveMessageIntoOverlay = (bubbleEl) => {
  restoreMovedElement()

  const itemEl = bubbleEl.closest('.message-item') || bubbleEl
  const parent = itemEl.parentNode
  const slot = messageSlotRef.value
  if (!parent || !slot) return

  const itemRect = itemEl.getBoundingClientRect()
  const bubbleRect = bubbleEl.getBoundingClientRect()
  const avatarEl = itemEl.querySelector('.message-avatar')
  let avatarOffset = 0
  if (avatarEl) {
    const avatarRect = avatarEl.getBoundingClientRect()
    const cssGap = parseFloat(getComputedStyle(itemEl).columnGap) || 0
    const measuredGap = activeRole === 'USER'
        ? avatarRect.left - bubbleRect.right
        : bubbleRect.left - avatarRect.right
    const gap = cssGap || Math.max(0, measuredGap)
    avatarOffset = avatarRect.width + gap
  }
  activeAvatarOffset = avatarOffset

  // 占位节点保持原消息在列表中的高度，背景列表不会跳动
  const holder = document.createElement('div')
  holder.style.height = `${itemRect.height}px`
  holder.style.flexShrink = '0'
  holder.style.pointerEvents = 'none'
  parent.insertBefore(holder, itemEl)
  placeholder = holder

  movedEl = itemEl
  movedBubbleEl = bubbleEl

  savedItemInline = {
    marginLeft: itemEl.style.getPropertyValue('margin-left'),
    marginLeftPriority: itemEl.style.getPropertyPriority('margin-left'),
    marginRight: itemEl.style.getPropertyValue('margin-right'),
    marginRightPriority: itemEl.style.getPropertyPriority('margin-right'),
    maxWidth: itemEl.style.maxWidth,
    flex: itemEl.style.flex
  }

  // 移动整条消息（头像 + 气泡），而不是只移动气泡
  itemEl.style.setProperty('margin-left', '0', 'important')
  itemEl.style.setProperty('margin-right', '0', 'important')
  itemEl.style.maxWidth = 'none'
  itemEl.style.flex = 'none'
  itemEl.style.animation = 'none'
  slot.appendChild(itemEl)

  savedBubbleInline = {
    width: bubbleEl.style.width,
    maxWidth: bubbleEl.style.maxWidth,
    flex: bubbleEl.style.flex,
    maxHeight: bubbleEl.style.maxHeight,
    overflowY: bubbleEl.style.overflowY,
    overscrollBehavior: bubbleEl.style.overscrollBehavior,
    touchAction: bubbleEl.style.touchAction
  }
}

const applyLayout = () => {
  const item = movedEl
  const bubble = movedBubbleEl
  const menu = menuRef.value
  if (!item || !bubble || !menu || !activeAnchor) return

  const { width: viewportW, height: viewportH } = readViewport()
  overlayStyle.value = {
    width: `${viewportW}px`,
    height: `${viewportH}px`
  }

  const avatarOffset = activeAvatarOffset
  const maxStackWidth = Math.max(80, viewportW - SIDE_INSET * 2)
  const maxBubbleWidth = Math.max(80, maxStackWidth - avatarOffset)
  const bubbleWidth = Math.min(activeAnchor.width, maxBubbleWidth)

  // 恢复自然高度后按原宽度测量，保持和列表里同样的换行
  bubble.style.width = `${bubbleWidth}px`
  bubble.style.maxWidth = 'none'
  bubble.style.flex = 'none'
  bubble.style.maxHeight = 'none'
  bubble.style.overflowY = 'visible'
  bubble.style.overscrollBehavior = 'auto'
  bubble.style.touchAction = ''

  const naturalMessageHeight = item.offsetHeight
  const menuSize = menu.measure ? menu.measure() : {
    height: menu.menuEl?.offsetHeight || 0,
    width: menu.menuEl?.offsetWidth || 0
  }
  const menuHeight = menuSize.height
  const menuWidth = menuSize.width

  // 长消息：消息内部滚动，把剩余高度全部留给消息本体
  const availableMessageHeight = viewportH - TOP_INSET - BOTTOM_INSET - MENU_GAP - menuHeight
  const messageMaxHeight = Math.max(MIN_MESSAGE_HEIGHT, availableMessageHeight)
  if (naturalMessageHeight > messageMaxHeight) {
    bubble.style.maxHeight = `${messageMaxHeight}px`
    bubble.style.overflowY = 'auto'
    bubble.style.overscrollBehavior = 'contain'
    bubble.style.touchAction = 'pan-y'
  }

  const messageHeight = item.offsetHeight
  const stackHeight = messageHeight + MENU_GAP + menuHeight
  const stackWidth = Math.min(
      maxStackWidth,
      Math.max(bubbleWidth + avatarOffset, menuWidth + MENU_INDENT + avatarOffset)
  )

  // 先允许保持原位；只有下方放不下菜单时才抬到刚好放下，并保证底部留白
  const maxTop = Math.max(TOP_INSET, viewportH - BOTTOM_INSET - stackHeight)
  const stackTop = Math.max(TOP_INSET, Math.min(activeAnchor.top, maxTop))

  // AI 消息贴左 / 用户消息贴右；整体包含头像，但气泡本体保持原位
  let stackLeft = activeRole === 'USER'
      ? activeAnchor.right + avatarOffset - stackWidth
      : activeAnchor.left - avatarOffset
  const minLeft = SIDE_INSET
  const maxLeft = Math.max(minLeft, viewportW - SIDE_INSET - stackWidth)
  stackLeft = Math.min(Math.max(stackLeft, minLeft), maxLeft)

  // 下拉框永远贴在气泡下方（缩进避开头像宽度）
  if (menuSlotRef.value) {
    const menuIndent = avatarOffset + MENU_INDENT
    if (activeRole === 'USER') {
      menuSlotRef.value.style.paddingLeft = '0px'
      menuSlotRef.value.style.paddingRight = `${menuIndent}px`
    } else {
      menuSlotRef.value.style.paddingLeft = `${menuIndent}px`
      menuSlotRef.value.style.paddingRight = '0px'
    }
  }

  const liftY = activeAnchor.top - stackTop

  stackStyle.value = {
    top: `${stackTop}px`,
    left: `${stackLeft}px`,
    width: `${stackWidth}px`,
    '--lift-y': `${liftY}px`
  }
  // 极端小屏：消息 + 菜单作为一个整体页面，由遮罩层滚动
  stageStyle.value = {
    height: `${Math.max(viewportH, stackTop + stackHeight + BOTTOM_INSET)}px`
  }
}

const openOverlay = async () => {
  const token = ++openToken
  isReady.value = false

  const overlay = modalStore.pageModals.ChatListPage.overlay
  const bubbleEl = overlay.dom
  const item = overlay.item
  const anchor = overlay.anchor
  if (!bubbleEl || !item || !anchor) return

  activeAnchor = { ...anchor }
  activeRole = item.role || 'ASSISTANT'
  displayRole.value = activeRole

  // 让菜单在遮罩层内完成渲染；此时消息还在原列表里，位置读取仍准确
  modalStore.showMessageOptionMenu(bubbleEl, item)

  await nextTick()
  if (token !== openToken) return
  if (!messageSlotRef.value) return

  // 移动原消息节点（头像 + 气泡），而不是复制一个新的 MessageBubble
  moveMessageIntoOverlay(bubbleEl)

  await nextTick()
  if (token !== openToken) return

  if (overlayRef.value) overlayRef.value.scrollTop = 0
  applyLayout()
  if (token !== openToken) return
  isReady.value = true
}

const finishClose = () => {
  clearCloseTimer()
  isClosing.value = false
  restoreMovedElement()
  isRendered.value = false
  // 无论从哪个入口关闭，都把交互状态清干净，保证同一消息能再次长按
  if (modalStore.pageModals.ChatListPage.messageOptionMenu.visible) {
    modalStore.hideMessageOptionMenu()
  }
  messageStore.setActiveMessageId(null)
  isReady.value = false
  overlayStyle.value = {}
  stageStyle.value = {}
  stackStyle.value = {}
}

const startClose = () => {
  const token = ++openToken
  clearCloseTimer()
  if (!isRendered.value || !movedEl || !isReady.value) {
    finishClose()
    return
  }
  isClosing.value = true
  closeTimer = setTimeout(() => {
    closeTimer = null
    if (token !== openToken) return
    finishClose()
  }, CLOSE_DURATION)
}

watch(
    () => modalStore.pageModals.ChatListPage.overlay.visible,
    async (visible) => {
      if (visible) {
        clearCloseTimer()
        isClosing.value = false
        isRendered.value = true
        await openOverlay()
      } else {
        startClose()
      }
    },
    { immediate: true }
)

const handleViewportChange = () => {
  if (!modalStore.pageModals.ChatListPage.overlay.visible || isClosing.value || !movedEl || !isReady.value) return
  applyLayout()
}

const handleCloseOverlay = () => {
  if (isClosing.value) return
  modalStore.hideOverlay()
  messageStore.setActiveMessageId(null)
}

// 只有点到真正的消息（头发/气泡）或下拉框本体才不关闭；周围的透明区域一律关闭
const handleOverlayClick = (event) => {
  const target = event.target
  if (target instanceof Element) {
    if (target.closest('.message-item') || target.closest('.context-menu')) return
  }
  handleCloseOverlay()
}

onMounted(() => {
  document.body.style.overflow = 'hidden'
  window.addEventListener('resize', handleViewportChange)
  window.visualViewport?.addEventListener('resize', handleViewportChange)
})

onBeforeUnmount(() => {
  openToken++
  clearCloseTimer()
  restoreMovedElement()
  if (modalStore.pageModals.ChatListPage.messageOptionMenu.visible) {
    modalStore.hideMessageOptionMenu()
  }
  window.removeEventListener('resize', handleViewportChange)
  window.visualViewport?.removeEventListener('resize', handleViewportChange)
  document.body.style.overflow = ''
})
</script>

<style scoped>
/* 全屏遮挡层：盖住顶部栏、消息列表和输入框 */
.chat-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  z-index: 9999;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  background: rgba(0, 0, 0, 0.15);
  backdrop-filter: blur(14px) brightness(1.05);
  -webkit-backdrop-filter: blur(14px) brightness(1.05);
  box-sizing: border-box;
}

.overlay-stage {
  position: relative;
  width: 100%;
  min-height: 100%;
}

/* 核心：消息 + 间距 + 下拉框，同一个纵向页面，整体只做一次位移 */
.overlay-stack {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
  visibility: hidden;
  transform-origin: center center;
  will-change: transform;
}

.overlay-stack.is-ready {
  visibility: visible;
  animation: overlay-lift 0.42s cubic-bezier(0.2, 1.28, 0.32, 1) both;
}

/* 从长按时的原始位置出发，整体往上弹到目标位置 */
@keyframes overlay-lift {
  0% {
    transform: translate3d(0, var(--lift-y, 0px), 0) scale(0.96);
  }
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
}

.chat-overlay.is-closing {
  pointer-events: none;
}

.chat-overlay.is-closing .overlay-stack {
  animation: overlay-drop 0.16s cubic-bezier(0.4, 0, 0.75, 0.25) forwards;
}

.chat-overlay.is-closing .overlay-menu {
  animation: menu-fade-out 0.12s ease-out forwards;
}

/* 关闭时整层收回原位，下拉框淡出 */
@keyframes overlay-drop {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  100% {
    transform: translate3d(0, var(--lift-y, 0px), 0) scale(0.96);
  }
}

@keyframes menu-fade-out {
  0% {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate3d(0, -6px, 0) scale(0.96);
  }
}

.overlay-stack.user-message {
  align-items: flex-end;
}

.overlay-message {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}

.overlay-stack.user-message .overlay-message {
  align-items: flex-end;
}

.overlay-menu {
  display: flex;
  padding-left: 10px;
  box-sizing: border-box;
}

.overlay-stack.user-message .overlay-menu {
  padding-left: 0;
  padding-right: 10px;
}
</style>