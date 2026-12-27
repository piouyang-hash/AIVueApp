<template>
  <!-- 遮罩：拖动时跟手变淡/变深，非拖动时走 CSS 过渡 -->
  <div
      class="sidebar-mask"
      :class="{ 'is-dragging': dragging, 'is-open': open }"
      :style="maskStyle"
      @click="emit('close')"
  ></div>

  <!-- 左侧抽屉：只负责外壳与分区编排 -->
  <aside
      class="chat-sidebar"
      :class="{ 'is-dragging': dragging }"
      :style="sidebarStyle"
      :aria-hidden="!open && !dragging"
      @click.stop
  >
      <!-- 头部 -->
      <SidebarHeader
          @search="handleSearchClick"
          @update:query="searchQuery = $event"
      />

      <div class="sidebar-body">
        <!-- 正常内容：搜索时整体淡出 -->
        <div
            class="sidebar-normal"
            :class="{ 'is-hidden': isSearching }"
            :aria-hidden="isSearching"
        >
          <!-- 自定义功能区 -->
          <SidebarNav :entries="navEntries" @select="handleNavClick" />

          <div class="sidebar-divider"></div>

          <!-- AI 角色 / 会话区 -->
          <SidebarSessionSection
              :query="isSearching ? '' : searchQuery"
              @close="emit('close')"
          />

          <!-- 底部用户信息 -->
          <SidebarFooter />
        </div>

        <!-- 搜索态内容：头部以下全部替换为搜索提示 / 搜索结果 -->
        <div
            class="sidebar-search-panel"
            :class="{ 'is-visible': isSearching }"
            :aria-hidden="!isSearching"
        >
          <p v-if="!hasSearchQuery" class="search-placeholder">
            请输入想搜索的内容
          </p>
          <SidebarSessionSection
              v-else
              :query="searchQuery"
              :auto-load="false"
              @close="emit('close')"
          />
        </div>
      </div>
    </aside>
</template>

<script setup>
import SidebarHeader from '@/components/AiSession/AiChat/SidebarHeader.vue'
import SidebarNav from '@/components/AiSession/AiChat/SidebarNav.vue'
import SidebarSessionSection from '@/components/AiSession/AiChat/SidebarSessionSection.vue'
import SidebarFooter from '@/components/AiSession/AiChat/SidebarFooter.vue'

import { computed, ref } from 'vue'

const props = defineProps({
  open: {
    type: Boolean,
    default: false
  },
  // 边缘右滑拖动中：显示抽屉并跟随手指
  dragging: {
    type: Boolean,
    default: false
  },
  // 拖动进度 0~1（0 完全收起，1 完全展开）
  progress: {
    type: Number,
    default: 0
  }
})
const emit = defineEmits(['close'])

const searchQuery = ref('')
const isSearching = ref(false)
const hasSearchQuery = computed(() => searchQuery.value.trim().length > 0)
const visible = computed(() => props.open || props.dragging)
const clampedProgress = computed(() => Math.min(1, Math.max(0, props.progress)))

const maskStyle = computed(() => {
  if (props.dragging) {
    return {
      opacity: clampedProgress.value,
      pointerEvents: 'auto'
    }
  }
  return {
    opacity: props.open ? 1 : 0,
    pointerEvents: props.open ? 'auto' : 'none'
  }
})

const sidebarStyle = computed(() => {
  const ratio = props.dragging ? clampedProgress.value : (props.open ? 1 : 0)
  return {
    transform: `translateX(${-(1 - ratio) * 100}%)`,
    pointerEvents: visible.value ? 'auto' : 'none'
  }
})

// 功能入口（先占位，后续逐项接功能）
const navEntries = [
  {label: '图像', icon: 'camera'},
  {label: '定时任务', icon: 'time'},
  {label: '资料库', icon: 'library'},
  {label: '自定义', icon: 'settings'},
  {label: '探索', icon: 'agent'}
]

// 搜索框展开/收起
const handleSearchClick = (searching) => {
  isSearching.value = searching
}
const handleNavClick = (entry) => {
  console.log('【侧边栏】点击功能入口：', entry.label)
}
</script>

<style scoped>
/* ========== 遮罩 ========== */
.sidebar-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.25);
  z-index: 1900;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.25s ease;
}

.sidebar-mask.is-dragging {
  transition: none;
}

/* ========== 抽屉外壳 ========== */
.chat-sidebar {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: min(82vw, 320px);
  height: var(--app-height, 100dvh);
  z-index: 2000;
  display: flex;
  flex-direction: column;
  padding: 20px 16px 16px;
  background-color: var(--card-hover);
  color: var(--text-primary);
  border-radius: 0 24px 24px 0;
  border-right: 1px solid var(--border-color);
  box-shadow: 12px 0 36px rgba(0, 0, 0, 0.1);
  box-sizing: border-box;
  user-select: none;
  transform: translateX(-100%);
  transition: transform 0.28s cubic-bezier(0.25, 1, 0.5, 1);
}

.chat-sidebar.is-dragging {
  transition: none;
}

.sidebar-divider {
  height: 1px;
  background-color: var(--border-color);
  flex-shrink: 0;
}

/* 头部以下区域：正常内容和搜索态内容叠放，整块交叉淡入淡出 */
.sidebar-body {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.sidebar-normal {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  opacity: 1;
  transform: translateY(0);
  transition:
      opacity 0.22s ease,
      transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      visibility 0s linear 0s;
}

.sidebar-normal.is-hidden {
  opacity: 0;
  transform: translateY(8px);
  pointer-events: none;
  visibility: hidden;
  transition:
      opacity 0.2s ease,
      transform 0.24s cubic-bezier(0.22, 1, 0.36, 1),
      visibility 0s linear 0.2s;
}

.sidebar-search-panel {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  opacity: 0;
  transform: translateY(-6px);
  pointer-events: none;
  visibility: hidden;
  transition:
      opacity 0.2s ease,
      transform 0.26s cubic-bezier(0.22, 1, 0.36, 1),
      visibility 0s linear 0.2s;
}

.sidebar-search-panel.is-visible {
  opacity: 1;
  transform: translateY(0);
  pointer-events: auto;
  visibility: visible;
  transition:
      opacity 0.24s ease 0.04s,
      transform 0.3s cubic-bezier(0.22, 1, 0.36, 1) 0.04s,
      visibility 0s linear 0s;
}

.search-placeholder {
  flex: 1;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  text-align: center;
  font-size: 14px;
  line-height: 1.5;
  color: var(--text-tertiary);
  letter-spacing: 0.02em;
  animation: searchPlaceholderIn 0.28s ease both;
}

@keyframes searchPlaceholderIn {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>