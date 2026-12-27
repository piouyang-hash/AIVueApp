<template>
  <span
      class="selection-check"
      :class="{ 'is-visible': visible, 'is-checked': checked }"
      aria-hidden="true"
  >
    <svg
        class="selection-check-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  </span>
</template>

<script setup>
defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  checked: {
    type: Boolean,
    default: false
  }
})
</script>

<style scoped>
.selection-check {
  position: absolute;
  left: 0;
  top: 7px;
  z-index: 2;
  width: 22px;
  height: 22px;
  box-sizing: border-box;
  border-radius: 50%;
  border: 1.5px solid var(--text-tertiary);
  background-color: var(--card-hover);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transform: translateX(-10px) scale(0.86);
  transition:
      opacity 220ms ease,
      transform 260ms cubic-bezier(0.22, 1, 0.36, 1),
      background-color 180ms ease,
      border-color 180ms ease;
  pointer-events: none;
}

.selection-check.is-visible {
  opacity: 1;
  transform: translateX(0) scale(1);
  pointer-events: auto;
  cursor: pointer;
}

.selection-check.is-checked {
  background-color: var(--success-color);
  border-color: var(--success-color);
}

.selection-check-icon {
  width: 14px;
  height: 14px;
  opacity: 0;
  transform: scale(0.55);
  transition: opacity 160ms ease, transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.selection-check.is-checked .selection-check-icon {
  opacity: 1;
  transform: scale(1);
}
</style>