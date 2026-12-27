<template>
  <header class="sidebar-header" :class="{ 'is-searching': isSearching }">
    <div class="header-title-area">
      <h1
          class="sidebar-title"
          :aria-hidden="isSearching"
      >
        AI 聊天
      </h1>

      <!-- 搜索输入框：从右侧搜索按钮处向左展开 -->
      <div
          class="search-shell"
          :aria-hidden="!isSearching"
      >
        <SvgIcon
            icon-class="search"
            size="1rem"
            className="search-input-icon"
            color="var(--text-tertiary)"
        />
        <input
            ref="searchInputRef"
            v-model="query"
            class="search-input"
            type="search"
            inputmode="search"
            enterkeyhint="search"
            placeholder="搜索角色或对话"
            autocomplete="off"
            :tabindex="isSearching ? 0 : -1"
            @keydown.esc.prevent="cancelSearch"
        />
      </div>
    </div>

    <button
        class="header-action"
        type="button"
        :aria-label="isSearching ? '取消搜索' : '搜索'"
        :aria-expanded="isSearching"
        @click="toggleSearch"
    >
      <span class="header-action-icon">
        <SvgIcon
            icon-class="search"
            size="1.1rem"
            color="var(--text-primary)"
        />
      </span>
      <span class="cancel-label">取消</span>
    </button>
  </header>
</template>

<script setup>
import {nextTick, ref, watch} from 'vue'

const emit = defineEmits(['search', 'update:query'])

const isSearching = ref(false)
const query = ref('')
const searchInputRef = ref(null)

watch(query, value => {
  emit('update:query', value)
})

const openSearch = async () => {
  isSearching.value = true
  emit('search', true)
  await nextTick()
  searchInputRef.value?.focus()
}

const cancelSearch = () => {
  isSearching.value = false
  query.value = ''
  emit('search', false)
  searchInputRef.value?.blur()
}

const toggleSearch = () => {
  if (isSearching.value) {
    cancelSearch()
  } else {
    openSearch()
  }
}
</script>

<style scoped>
.sidebar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 6px 8px 8px;
  flex-shrink: 0;
  box-sizing: border-box;
}

.header-title-area {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 40px;
  display: flex;
  align-items: center;
}

.sidebar-title {
  margin: 0;
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.2;
  white-space: nowrap;
  transform-origin: left center;
  transition:
      opacity 0.16s ease,
      transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}

.sidebar-header.is-searching .sidebar-title {
  opacity: 0;
  transform: translateX(-14px) scale(0.96);
  pointer-events: none;
}

/* 搜索框从右向左展开：clip-path 裁切，避免宽度动画挤压输入文字 */
.search-shell {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  box-sizing: border-box;
  border-radius: 20px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-color);
  opacity: 0;
  pointer-events: none;
  clip-path: inset(0 0 0 100% round 20px);
  transition:
      clip-path 0.32s cubic-bezier(0.22, 1, 0.36, 1),
      opacity 0.16s ease,
      border-color 0.2s ease;
}

.sidebar-header.is-searching .search-shell {
  opacity: 1;
  pointer-events: auto;
  clip-path: inset(0 0 0 0 round 20px);
}

.search-shell:focus-within {
  border-color: var(--gray-300);
}

.search-input-icon {
  flex-shrink: 0;
}

.search-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-family: inherit;
  font-size: 14px;
  line-height: 1.4;
}

.search-input::placeholder {
  color: var(--text-tertiary);
}

/* 隐藏 WebKit 原生搜索清除按钮，保持输入框干净 */
.search-input::-webkit-search-cancel-button {
  display: none;
}

.header-action {
  position: relative;
  width: 40px;
  height: 40px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 20px;
  border: 1px solid var(--border-color);
  background-color: var(--bg-color);
  color: var(--text-primary);
  font-family: inherit;
  cursor: pointer;
  overflow: hidden;
  transition:
      width 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      background-color 0.2s ease,
      border-color 0.2s ease,
      color 0.2s ease;
}

.header-action-icon,
.cancel-label {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
      opacity 0.16s ease,
      transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}

.cancel-label {
  font-size: 14px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  opacity: 0;
  transform: scale(0.82);
  pointer-events: none;
}

.header-action:active {
  background-color: var(--btn-active-bg);
}

.sidebar-header.is-searching .header-action {
  width: 48px;
  border-color: transparent;
  background-color: transparent;
  color: var(--text-secondary);
}

.sidebar-header.is-searching .header-action-icon {
  opacity: 0;
  transform: scale(0.82);
}

.sidebar-header.is-searching .cancel-label {
  opacity: 1;
  transform: scale(1);
}

.sidebar-header.is-searching .header-action:active {
  background-color: var(--btn-active-bg);
}
</style>