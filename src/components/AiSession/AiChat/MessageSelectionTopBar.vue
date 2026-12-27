<template>
  <div
      class="selection-top-bar"
      :class="{ 'is-active': visible }"
      :aria-hidden="!visible"
  >
    <button
        type="button"
        class="selection-action selection-delete-btn"
        disabled
        title="删除功能暂未开放"
    >
      删除
    </button>
    <button
        type="button"
        class="selection-action selection-cancel-btn"
        @click="handleCancel"
    >
      取消
    </button>
  </div>
</template>

<script setup>
const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['cancel'])

const handleCancel = () => {
  if (!props.visible) return
  emit('cancel')
}
</script>

<style scoped>
.selection-top-bar {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 60px;
  padding: 12px 20px;
  background-color: var(--card-hover);
  border-bottom: 1px solid var(--border-color);
  transform: translateY(-100%);
  transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
  pointer-events: none;
}

.selection-top-bar.is-active {
  transform: translateY(0);
  box-shadow: 0 2px 8px var(--shadow-color);
  pointer-events: auto;
}

.selection-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 12px;
  margin: 0 -12px;
  border: none;
  border-radius: 8px;
  background-color: transparent;
  font-size: 16px;
  line-height: 1.2;
  cursor: pointer;
  transition: background-color 160ms ease, color 160ms ease;
  -webkit-tap-highlight-color: transparent;
}

.selection-action:active:not(:disabled) {
  background-color: var(--btn-active-bg);
}

.selection-delete-btn {
  color: var(--error-color);
}

.selection-delete-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.selection-cancel-btn {
  color: var(--text-primary);
  font-weight: 500;
}
</style>