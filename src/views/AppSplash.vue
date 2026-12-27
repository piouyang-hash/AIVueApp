<template>
  <!-- 🔥 根容器：全屏弹性布局，接管所有滚动 -->
  <div class="app-splash-layout">
    <!-- 路由容器：自动占满剩余空间，内部滚动 -->
    <div class="page-container">
      <router-view v-slot="{ Component }">
        <Transition
          :name="transitionName"
          :css="isSheetTransition"
          :duration="isSheetTransition ? 320 : undefined"
        >
          <KeepAlive :include="['AIChat']">
            <component v-if="Component" :is="Component" />
          </KeepAlive>
        </Transition>
      </router-view>
    </div>
  </div>
</template>

<script setup>
import {ref, onBeforeUnmount} from 'vue'
import { useRouter } from 'vue-router'

const router = useRouter()

const transitionName = ref('')
const isSheetTransition = ref(false)

// 只在「聊天页 ↔ 个人中心」这一对路由上启用转场，其他路由切换不进入 CSS 过渡
const removeBeforeEach = router.beforeEach((to, from) => {
  if (from.name === 'AiChat' && to.name === 'MyHomePageMain') {
    transitionName.value = 'sheet-up'
    isSheetTransition.value = true
  } else if (from.name === 'MyHomePageMain' && to.name === 'AiChat') {
    transitionName.value = 'sheet-down'
    isSheetTransition.value = true
  } else {
    transitionName.value = ''
    isSheetTransition.value = false
  }
})

onBeforeUnmount(() => {
  removeBeforeEach()
})
</script>

<style scoped>
/* 🔥 根布局：占满整个屏幕，垂直弹性布局 */
.app-splash-layout {
  width: 100%;
  position: fixed;
  top: var(--app-top, 0px);
  left: 0;
  right: 0;
  height: var(--app-height, 100dvh);
  display: flex;
  flex-direction: column;
  overflow: hidden; /* 禁止全局页面滚动 */
}

/* 🔥 页面容器：自动填充整个布局空间，内部独立滚动 */
.page-container {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* 个人中心页本身保持不透明并压在上层，避免转场结束瞬间旧聊天页盖回来 */
.my-home-container {
  position: relative;
  z-index: 20;
  min-height: 100%;
  box-sizing: border-box;
  background-color: var(--bg-color);
}

/* ========== 聊天页 → 个人中心：个人中心从底部升起覆盖聊天页 ========== */
.sheet-up-enter-active,
.sheet-up-leave-active,
.sheet-down-enter-active,
.sheet-down-leave-active {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100%;
  height: var(--app-height, 100dvh);
  box-sizing: border-box;
}

.sheet-up-enter-active {
  z-index: 20;
  overflow-y: auto;
  background-color: var(--bg-color);
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}

.sheet-up-enter-from {
  transform: translateY(100%);
}

.sheet-up-enter-to {
  transform: translateY(0);
}

/* 聊天页留在下层，和 enter 使用同一个 320ms 计时，一起结束 */
.sheet-up-leave-active {
  z-index: 10;
  pointer-events: none;
}

/* ========== 个人中心 → 聊天页：个人中心从上往下收回，露出聊天页 ========== */
.sheet-down-enter-active {
  z-index: 10;
}

.sheet-down-leave-active {
  z-index: 20;
  overflow-y: auto;
  background-color: var(--bg-color);
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

.sheet-down-leave-from {
  transform: translateY(0);
}

.sheet-down-leave-to {
  transform: translateY(100%);
}
</style>