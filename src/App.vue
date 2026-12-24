<template>
  <router-view />
  <QuitLogin />
</template>

<script setup>
import { onMounted, onBeforeUnmount } from 'vue'
import QuitLogin from '@/components/modals/QuitLogin.vue'

// 移动端软键盘弹出时，visualViewport 才是真正可见区域；
// 把它同步到 CSS 变量，避免固定 100vh 被键盘遮挡。
const syncViewport = () => {
  const vv = window.visualViewport
  const height = vv ? vv.height : window.innerHeight
  const top = vv ? vv.offsetTop : 0
  const root = document.documentElement
  root.style.setProperty('--app-height', `${Math.round(height)}px`)
  root.style.setProperty('--app-top', `${Math.round(top)}px`)
}

onMounted(() => {
  syncViewport()
  const vv = window.visualViewport
  vv?.addEventListener('resize', syncViewport)
  vv?.addEventListener('scroll', syncViewport)
  window.addEventListener('resize', syncViewport)
  window.addEventListener('orientationchange', syncViewport)
})

onBeforeUnmount(() => {
  const vv = window.visualViewport
  vv?.removeEventListener('resize', syncViewport)
  vv?.removeEventListener('scroll', syncViewport)
  window.removeEventListener('resize', syncViewport)
  window.removeEventListener('orientationchange', syncViewport)
})
</script>

<style scoped>

</style>