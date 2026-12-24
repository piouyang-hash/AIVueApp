<template>
  <transition name="attach-pop">
    <div
        v-if="modalStore.componentModals.attachSelectModal.visible"
        ref="modalRef"
        class="attach-select-modal"
        role="menu"
    >
      <button
          class="option-item"
          v-for="(option, index) in modalStore.componentModals.attachSelectModal.options"
          :key="index"
          type="button"
          role="menuitem"
          @click="handleSelectOption(option)"
      >
        <span class="option-icon-wrap">
          <!-- 占位图标：后续替换为各选项对应图标 -->
          <img class="option-icon" :src="AddIcon" alt="" />
        </span>
        <span class="option-label">{{ option }}</span>
      </button>
    </div>
  </transition>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useModalStore } from '@/stores/modalStore.js'
import AddIcon from '@/static/icons/add-icon.svg'

const modalStore = useModalStore()
const modalRef = ref(null)

const handleCloseModal = () => {
  modalStore.componentModals.attachSelectModal.visible = false
}

const handleSelectOption = (option) => {
  console.log('当前选中附加物：', option)
  handleCloseModal()
}

const handleDocumentPointerDown = (e) => {
  if (!modalStore.componentModals.attachSelectModal.visible) return
  if (modalRef.value?.contains(e.target)) return
  if (e.target?.closest?.('.input-add-btn')) return
  handleCloseModal()
}

onMounted(() => {
  document.addEventListener('pointerdown', handleDocumentPointerDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
})
</script>

<style scoped>
/* ChatGPT 风格上浮菜单：覆盖输入框，右侧露出发送按钮，无全屏遮罩 */
.attach-select-modal {
  position: absolute;
  left: -16px;
  bottom: -12px;
  z-index: 10000;
  width: min(240px, calc(100% - 60px));
  padding: 8px;
  box-sizing: border-box;
  background-color: var(--card-hover, #ffffff);
  border: 1px solid var(--border-color, rgba(0, 0, 0, 0.08));
  border-radius: 24px;
  box-shadow: 0 12px 32px var(--shadow-color, rgba(0, 0, 0, 0.16)),
  0 2px 8px rgba(0, 0, 0, 0.06);
  /* 以加号按钮中心为缩放锚点：展开从这里长出，收起缩回加号里 */
  transform-origin: 36px calc(100% - 32px);
  will-change: transform, opacity;
}

.option-item {
  width: 100%;
  height: 52px;
  padding: 0 12px;
  border: none;
  border-radius: 16px;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 14px;
  color: var(--text-primary, var(--gray-800, #212529));
  font-family: inherit;
  font-size: 15px;
  font-weight: 500;
  line-height: 1.2;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.18s ease, transform 0.12s ease;
}

.option-item:hover {
  background-color: var(--gray-100, #e9ecef);
}

.option-item:active {
  background-color: var(--gray-200, #dee2e6);
  transform: scale(0.99);
}

.option-icon-wrap {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background-color: var(--gray-100, #e9ecef);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.option-icon {
  width: 18px;
  height: 18px;
  object-fit: contain;
  display: block;
}

.option-label {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.attach-pop-enter-active {
  transition: opacity 0.18s ease, transform 0.28s cubic-bezier(0.2, 0.85, 0.3, 1);
}

.attach-pop-leave-active {
  transition: opacity 0.16s ease, transform 0.24s cubic-bezier(0.4, 0, 0.75, 0.5);
  pointer-events: none;
}

.attach-pop-enter-from,
.attach-pop-leave-to {
  opacity: 0;
  transform: scale(0.08);
}
</style>