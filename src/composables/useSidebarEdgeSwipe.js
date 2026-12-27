import { ref } from 'vue'

/**
 * 聊天页左右滑动控制左侧抽屉
 *
 * 交互：
 * - 收起状态：从任意非横向滚动区域右滑，抽屉跟手滑入
 * - 展开状态：在抽屉/遮罩上左滑，抽屉跟手滑出；中途反向拖动可拉回
 * - 松手时按当前进度更靠近哪一侧吸附到完全打开/完全收起，
 *   同时支持快速轻扫（flick）直接切换
 *
 * @param {Object} options
 * @param {() => boolean} options.isOpen 当前抽屉是否已经打开
 * @param {() => void} options.onOpen 判定为打开时回调
 * @param {() => void} options.onClose 判定为收起时回调
 * @param {() => number} [options.getDrawerWidth] 抽屉宽度（用于换算拖动进度）
 */
export function useSidebarEdgeSwipe({ isOpen, onOpen, onClose, getDrawerWidth }) {
  const DIRECTION_LOCK_DISTANCE = 5
  const SNAP_THRESHOLD = 0.5      // 以抽屉宽度中点为界：哪边过半就归哪边
  const FLICK_VELOCITY = 0.35     // px/ms，快速轻扫可以直接切换

  const dragging = ref(false)
  const progress = ref(0)

  let startX = 0
  let startY = 0
  let startProgress = 0
  let tracking = false
  let directionLocked = false
  let gestureMode = null // 'open' | 'close'
  let lastMoveX = 0
  let lastMoveTime = 0
  let velocityX = 0

  const getWidth = () => {
    const width = getDrawerWidth?.() || Math.min(window.innerWidth * 0.82, 320)
    return width > 0 ? width : 1
  }

  // 触摸起点在可横向滚动的元素里（代码块、宽表格等）时，让给它自己横向滚动
  const isInsideHorizontalScroller = (target, boundary) => {
    let el = target
    while (el && el !== boundary) {
      if (el.nodeType === 1) {
        const overflowX = window.getComputedStyle(el).overflowX
        if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1) {
          return true
        }
      }
      el = el.parentElement
    }
    return false
  }

  const reset = () => {
    tracking = false
    directionLocked = false
    gestureMode = null
    startProgress = 0
    lastMoveX = 0
    lastMoveTime = 0
    velocityX = 0
    dragging.value = false
    progress.value = 0
  }

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return
    // 输入框内不抢手势（移动光标）
    if (e.target?.closest?.('input, textarea, [contenteditable="true"]')) return
    // 横向滚动区域（代码块等）内的手势交给元素自己处理
    if (isInsideHorizontalScroller(e.target, e.currentTarget)) return

    const open = isOpen?.()
    // 展开时，角色卡/会话项内部的左滑交给它们自己处理
    if (open && e.target?.closest?.('.role-swipe-area, .session-item-wrapper')) return

    const touch = e.touches[0]
    startX = touch.clientX
    startY = touch.clientY
    tracking = true
    directionLocked = false
    gestureMode = open ? 'close' : 'open'
    startProgress = open ? 1 : 0
    lastMoveX = startX
    lastMoveTime = performance.now()
    velocityX = 0
    dragging.value = false
    progress.value = startProgress
  }

  const handleTouchMove = (e) => {
    if (!tracking) return
    if (!e.cancelable) return

    const currentX = e.touches[0].clientX
    const currentY = e.touches[0].clientY
    const deltaX = currentX - startX
    const deltaY = currentY - startY

    if (!directionLocked) {
      if (Math.abs(deltaX) <= DIRECTION_LOCK_DISTANCE && Math.abs(deltaY) <= DIRECTION_LOCK_DISTANCE) return

      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        // 收起时只接管右滑打开；展开时只接管左滑关闭
        if (gestureMode === 'open' && deltaX <= 0) {
          reset()
          return
        }
        if (gestureMode === 'close' && deltaX >= 0) {
          reset()
          return
        }
        directionLocked = true
        dragging.value = true
        lastMoveX = currentX
        lastMoveTime = performance.now()
        velocityX = 0
      } else {
        // 纵向滑动：让给页面/抽屉列表滚动
        reset()
        return
      }
    }

    e.preventDefault()

    const now = performance.now()
    const dt = now - lastMoveTime
    if (dt > 0) {
      const instantVelocity = (currentX - lastMoveX) / dt
      velocityX = velocityX === 0
          ? instantVelocity
          : velocityX * 0.6 + instantVelocity * 0.4
      lastMoveX = currentX
      lastMoveTime = now
    }

    const width = getWidth()
    const nextProgress = startProgress + deltaX / width
    progress.value = Math.min(1, Math.max(0, nextProgress))
  }

  const handleTouchEnd = () => {
    if (!tracking) return

    const didDrag = directionLocked && dragging.value
    const finalProgress = progress.value
    const finalVelocity = velocityX

    tracking = false
    directionLocked = false
    gestureMode = null
    dragging.value = false
    velocityX = 0
    progress.value = 0

    if (!didDrag) return

    // 默认按当前位置归边：超过一半算打开，否则算收起
    let shouldOpen = finalProgress >= SNAP_THRESHOLD
    // 快速轻扫时按滑动方向切换，不要求一定拖过半
    if (finalVelocity > FLICK_VELOCITY) {
      shouldOpen = true
    } else if (finalVelocity < -FLICK_VELOCITY) {
      shouldOpen = false
    }

    if (shouldOpen) {
      onOpen?.()
    } else {
      onClose?.()
    }
  }

  const handleTouchCancel = () => {
    reset()
  }

  return {
    dragging,
    progress,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel
  }
}