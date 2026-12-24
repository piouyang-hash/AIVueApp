<template>
  <div class="chat-container">
    <div class="chat-box">
      <div class="message-box" ref="messageBoxRef">
        <div v-if="aiReply" class="ai-message">{{ aiReply }}</div>
        <div v-if="loading" class="loading">AI 思考中...</div>
        <div v-if="connectStatus" class="status">{{ connectStatus }}</div>
      </div>

      <div class="input-box">
        <input
            v-model="userMessage"
            @keyup.enter="sendMessage"
            placeholder="输入消息，按回车发送..."
            :disabled="loading"
        />
        <button @click="sendMessage" :disabled="loading || !userMessage.trim()">
          {{ loading ? "发送中..." : "发送" }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import {parseChatChunk, sendChatMessage} from "@/services/ai_chat.service.js";
import {useWebSocketConnectionStore} from "@/stores/websocket-connection.js";

// 业务数据
const userMessage = ref('')
const aiReply = ref('')
const loading = ref(false)
const connectStatus = ref('')
const messageBoxRef = ref(null)

const wsConnStore = useWebSocketConnectionStore()

// 当前会话 / 任务ID
let sessionUuid = ''
let taskId = ''

// 全局 WebSocket 消息分发（复用登录后建立的唯一长连接，不再自己连 8086）
const handleWsMessage = (rawData) => {
  if (!taskId) return
  let data = null
  try {
    data = JSON.parse(rawData)
  } catch (e) {
    return
  }
  if (data.msgType !== 'AI_PUSH' || !data.message) return

  parseChatChunk(
      data.message,
      // 首帧元数据
      (chunkSessionUuid, meta) => {
        if (chunkSessionUuid !== sessionUuid) return
        if (meta?.taskId && meta.taskId !== taskId) return
        if (meta.aiReplyContent) {
          aiReply.value += meta.aiReplyContent
          nextTick(() => {
            if (messageBoxRef.value) messageBoxRef.value.scrollTop = messageBoxRef.value.scrollHeight
          })
        }
      },
      // 文本帧
      (chunkSessionUuid, content) => {
        if (chunkSessionUuid !== sessionUuid) return
        if (content?.taskId && content.taskId !== taskId) return
        aiReply.value += content.aiReplyContent || ''
        nextTick(() => {
          if (messageBoxRef.value) messageBoxRef.value.scrollTop = messageBoxRef.value.scrollHeight
        })
      },
      // 结束帧
      (chunkSessionUuid, endTaskId) => {
        if (chunkSessionUuid !== sessionUuid || endTaskId !== taskId) return
        connectStatus.value = '✅ 回复完成'
        loading.value = false
      },
      // 错误帧
      (chunkSessionUuid, errorContent) => {
        if (chunkSessionUuid !== sessionUuid) return
        if (errorContent?.taskId && errorContent.taskId !== taskId) return
        connectStatus.value = `❌ AI生成失败：${errorContent?.errorMsg || '未知错误'}`
        loading.value = false
        console.error('AI 生成错误：', errorContent)
      },
      // 解析异常
      (err) => console.warn('WebSocket消息解析失败', err)
  )
}

// 发送消息
const sendMessage = async () => {
  if (!userMessage.value.trim()) return
  const msg = userMessage.value.trim()

  const frontSessionUuid = "3b9e4f9a-8346-4b0f-9d1e-8f7c6a5b4d3e"

  aiReply.value = ''
  loading.value = true
  connectStatus.value = '正在启动 AI 任务...'

  try {
    const result = await sendChatMessage(msg, frontSessionUuid)
    const parts = String(result || '').split(':')
    sessionUuid = parts[0] || frontSessionUuid
    taskId = parts[1] || ''
    if (!taskId) throw new Error('后端未返回 taskId')
    connectStatus.value = '任务已启动，等待 AI 回复...'
  } catch (err) {
    connectStatus.value = '请求失败，请重试！'
    loading.value = false
    console.error('接口调用失败：', err)
  }
}

onMounted(() => {
  wsConnStore.subscribeMessage(handleWsMessage)
})

onUnmounted(() => {
  wsConnStore.unsubscribeMessage(handleWsMessage)
})
</script>

<style scoped>
.chat-container {
  max-width: 800px;
  margin: 50px auto;
  padding: 0 20px;
}
.chat-box {
  border: 1px solid #e5e7eb;
  border-radius: 12px;
  overflow: hidden;
  background: #f9fafb;
}
.message-box {
  height: 500px;
  padding: 20px;
  overflow-y: auto;
  border-bottom: 1px solid #e5e7eb;
}
.ai-message {
  font-size: 16px;
  line-height: 1.6;
  color: #111827;
  white-space: pre-wrap;
}
.loading, .status {
  font-size: 14px;
  color: #6b7280;
  margin-top: 10px;
}
.input-box {
  display: flex;
  gap: 10px;
  padding: 15px;
  background: white;
}
input {
  flex: 1;
  padding: 12px 15px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  font-size: 14px;
  outline: none;
}
input:disabled {
  background: #f3f4f6;
}
button {
  padding: 12px 20px;
  background: #4f46e5;
  color: white;
  border: none;
  border-radius: 8px;
  cursor: pointer;
}
button:disabled {
  background: #a5b4fc;
  cursor: not-allowed;
}
</style>