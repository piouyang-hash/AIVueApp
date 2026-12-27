import {onBeforeUnmount, ref} from 'vue'

/**
 * 可左滑露出操作区的列表项手势
 *
 * - 方向锁定：先判断横向还是纵向，纵向让给外层列表滚动
 * - 跟手拖拽：拖动过程中禁用 transition，位移严格跟随手指
 * - 中途可反向：无论从收起还是展开状态开始，都能来回拖
 * - 松手吸附：进度过半按位置归边，快速轻扫按速度方向归边
 * - 同组互斥：触摸同组其他项时，自动收起当前展开项
 */
const groups = new Map()

const registerToGroup = (groupId, controller) => {
  if (!groupId) return () => {}
  let set = groups.get(groupId)
  if (!set) {
    set = new Set()
    groups.set(groupId, set)
  }
  set.add(controller)
  return () => {
    set.delete(controller)
    if (!set.size) groups.delete(groupId)
  }
}

const closeOtherInGroup = (groupId, self) => {
  if (!groupId) return
  const set = groups.get(groupId)
  if (!set) return
  set.forEach(controller => {
    if (controller !== self) controller.close()
  })
}

export function useSwipeReveal(options = {}) {
  const {
    maxDrag = 160,
    openThreshold = 0.5,
    flickVelocity = 0.35,
    directionThreshold = 6,
    groupId = null
  } = options

  const dragX = ref(0)
  const isDragging = ref(false)

  let tracking = false
  let direction = null // null | 'horizontal' | 'vertical'
  let startX = 0
  let startY = 0
  let lastX = 0
  let lastMoveTime = 0
  let velocityX = 0
  let suppressClickUntil = 0

  const close = () => {
    tracking = false
    direction = null
    isDragging.value = false
    velocityX = 0
    dragX.value = 0
  }

  const api = {close}
  const unregister = registerToGroup(groupId, api)
  onBeforeUnmount(unregister)

  const settle = (allowFlick) => {
    const now = performance.now()
    const wasDragging = isDragging.value
    const finalX = dragX.value
    const releaseVelocity = (now - lastMoveTime > 100) ? 0 : velocityX

    tracking = false
    direction = null
    isDragging.value = false
    velocityX = 0

    if (!wasDragging) return

    suppressClickUntil = now + 350

    const progress = Math.min(1, Math.max(0, -finalX / maxDrag))
    let shouldOpen
    if (allowFlick && releaseVelocity <= -flickVelocity) {
      shouldOpen = true
    } else if (allowFlick && releaseVelocity >= flickVelocity) {
      shouldOpen = false
    } else {
      shouldOpen = progress >= openThreshold
    }

    dragX.value = shouldOpen ? -maxDrag : 0
  }

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return

    // 触摸同组其他项时，把之前滑开的项收起（它没有 isDragging，会自动走过渡动画）
    closeOtherInGroup(groupId, api)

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
      if (Math.abs(deltaX) < directionThreshold && Math.abs(deltaY) < directionThreshold) return

      if (Math.abs(deltaX) > Math.abs(deltaY)) {
        direction = 'horizontal'
        isDragging.value = true
        closeOtherInGroup(groupId, api)
      } else {
        // 纵向滑动交给外层列表滚动，不改变当前项位置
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

  const handleTouchEnd = () => settle(true)
  const handleTouchCancel = () => settle(false)

  const shouldIgnoreClick = () => performance.now() < suppressClickUntil

  return {
    dragX,
    isDragging,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleTouchCancel,
    close,
    shouldIgnoreClick
  }
}