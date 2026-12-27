<template>
  <nav class="sidebar-nav">
    <button
        v-for="entry in entries"
        :key="entry.label"
        class="nav-item"
        @click="$emit('select', entry)"
    >
      <SvgIcon :icon-class="entry.icon" size="1.15rem" color="var(--text-primary)"/>
      <span class="nav-label">{{ entry.label }}</span>
    </button>
  </nav>
</template>

<script setup>
defineProps({
  entries: {
    type: Array,
    default: () => []
  }
})
defineEmits(['select'])
</script>

<style scoped>
.sidebar-nav {
  display: flex;
  flex-direction: column;
  padding: 8px 0 12px;
  flex-shrink: 0;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  height: 50px;
  padding: 0 10px;
  border: none;
  border-radius: 12px;
  background-color: transparent;
  color: var(--text-primary);
  cursor: pointer;
  text-align: left;
  transition: background-color 0.2s ease;
}

.nav-item:active {
  background-color: var(--btn-active-bg);
}

.nav-label {
  font-size: 16px;
  font-weight: 500;
  color: var(--text-primary);
}
</style>