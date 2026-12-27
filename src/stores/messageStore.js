// 消息状态仓库（管理长按激活的消息ID + 多选状态）
import { defineStore } from 'pinia'
import { ref } from 'vue'

// 创建消息仓库
export const useMessageStore = defineStore('message', () => {
  // 长按激活的消息ID（唯一状态，默认无）
  const activeMessageId = ref(null)

  // ===================== 消息选择模式 =====================
  const selectionMode = ref(false)
  const selectedKeys = ref([])

  // 非切分：整条消息一个 key；切分：AI 分片按 messageId + splitIndex 单独选
  const buildSelectionKey = (item, splitMode = false) => {
    if (!item?.messageId) return ''
    if (splitMode && item.role === 'ASSISTANT') {
      return `split:${item.messageId}:${item.splitIndex ?? 0}`
    }
    return `msg:${item.messageId}`
  }

  const enterSelection = (key = '') => {
    selectionMode.value = true
    selectedKeys.value = key ? [String(key)] : []
  }

  const exitSelection = () => {
    selectionMode.value = false
    selectedKeys.value = []
  }

  const toggleSelection = (key) => {
    const target = String(key || '')
    if (!target) return
    if (!selectionMode.value) return
    const next = selectedKeys.value.includes(target)
        ? selectedKeys.value.filter(item => item !== target)
        : [...selectedKeys.value, target]
    selectedKeys.value = next
    // 取消掉最后一条选中后自动退出选择模式，让勾选条滑出
    if (next.length === 0) {
      selectionMode.value = false
    }
  }

  const isSelected = (key) => {
    const target = String(key || '')
    return !!target && selectedKeys.value.includes(target)
  }

  // 设置激活消息ID的方法（调用即可赋值）
  const setActiveMessageId = (id) => {
    activeMessageId.value = id
  }

  // 导出状态和方法
  return {
    activeMessageId,
    setActiveMessageId,
    selectionMode,
    selectedKeys,
    buildSelectionKey,
    enterSelection,
    exitSelection,
    toggleSelection,
    isSelected
  }
})