<template>
  <div
      class="ai-chat-container"
      @touchstart="handleTouchStart"
      @touchmove="handleTouchMove"
      @touchend="handleTouchEnd"
      @touchcancel="handleTouchCancel"
  >
    <!-- 顶部导航栏（父组件保留） -->
    <header class="chat-header">
      <button class="back-btn" @click="handleOpenSidebar" aria-label="会话列表" title="会话列表">
        <SvgIcon
            icon-class="list"
            size="1.15rem"
            className="back-icon"
            color="var(--text-primary)"
        />
      </button>

      <!-- 会话信息区 -->
      <div class="session-info">
        <div class="session-text">
          <h1
              class="ai-name"
              :style="{ color: isAiReplying ? 'rgb(55, 178, 77)' : 'var(--text-primary)' }"
              @click="handleRoleClick"
          >
            {{ isAiReplying ? '对方输入中...' : currentRoleName }}
          </h1>
        </div>
      </div>

      <!-- 修改为 → 包裹图标容器 -->
      <div class="header-icons">
        <heart-beat />
      </div>
    </header>

    <!-- 选择模式顶部栏：覆盖在原头部上方，滑入/收回 -->
    <MessageSelectionTopBar
        :visible="selectionMode"
        @cancel="handleCancelSelection"
    />

    <!-- 中间对话区域：替换为自治组件AiChatContent -->
    <AiChatContent
        :session-uuid="route.params.sessionUuid"
        @avatar-click="handleAvatarClick"
        @init-complete="handleInitComplete"
        @regenerate="handleRegenerate"
        ref="aiChatContentRef"
    />

    <!-- 引入独立的输入框组件 -->
    <!-- 核心修改：给AIInput绑定sendMessage事件 -->
    <AiInputSimple @sendMessage="handleAIInputSendMessage" />

    <!-- 左侧抽屉：会话列表 -->
    <ChatSidebar
        :open="isSidebarOpen"
        :dragging="sidebarDragging"
        :progress="sidebarProgress"
        @close="isSidebarOpen = false"
    />

    <!-- 全局确认弹窗：角色删除 / 会话删除等共用 -->
    <ConfirmModal />
  </div>
</template>

<script setup>
import {computed, ref} from 'vue'
import { storeToRefs } from 'pinia'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
// 导入资源（仅保留顶部导航/输入框相关）
import HeartBeat from "@/components/AiSession/AiChat/heart-beat.vue";
import AiChatContent from "@/components/AiSession/AiChat/AiChatContent.vue";
import {
  sendChatMessage,
  regenerateChatMessage
} from "@/services/ai_chat.service.js";
// 导入自治组件AiChatContent
import {useBaseSessionStore} from "@/stores/AiChat/baseSessionStore.js";
import {useChatDomainStore} from "@/stores/AiChat/session-related/combineMethod/ChatDomainStore.js";
import {useAiMessageTaskStore} from "@/stores/AiChat/session-related/aiMessageTaskStore.js";
import {useAiMessageStore} from "@/stores/AiChat/session-related/aiMessageStore.js";
import AiInputSimple from "@/components/Tiny/AiInputSimple.vue";
import ChatSidebar from "@/components/AiSession/AiChat/ChatSidebar.vue";
import MessageSelectionTopBar from "@/components/AiSession/AiChat/MessageSelectionTopBar.vue";
import ConfirmModal from "@/components/Tiny/ConfirmModal.vue";
import {useAiRoleStore} from "@/stores/AiChat/aiRoleStore.js";
import {useMessageStore} from "@/stores/messageStore.js";
import {useSidebarEdgeSwipe} from "@/composables/useSidebarEdgeSwipe.js";

defineOptions({
  name: 'AIChat'
})

// 初始化仓库实例
const aiRoleStore = useAiRoleStore()
// 初始化新仓库
const baseSessionStore = useBaseSessionStore()
const chatDomainStore = useChatDomainStore()
const aiMessageTaskStore = useAiMessageTaskStore()
const aiMessageStore = useAiMessageStore()
const messageStore = useMessageStore()
const { selectionMode } = storeToRefs(messageStore)

const handleCancelSelection = () => {
  messageStore.exitSelection()
}

// 初始化实例（仅保留核心依赖）
const route = useRoute()
const aiChatContentRef = ref(null) // 可选：获取AiChatContent组件实例

// 顶部标题：当前会话所属角色的展示名（兼容没有 name 的旧数据）
const currentRoleName = computed(() => {
  const roleId = aiRoleStore.currentRoleId
  if (roleId == null) return '智能助手'
  const role = (aiRoleStore.aiRoleList || []).find(item => String(item.roleId) === String(roleId))
  return role?.name || role?.roleDesc || '智能助手'
})

// AI是否正在回复（响应式状态，模板可用）
const isAiReplying = computed(() => {
  const currentSid = baseSessionStore.currentSessionUuid
  // 无当前会话 → 未回复
  if (!currentSid) return false
  // 获取当前会话的所有任务
  const taskList = aiMessageTaskStore.sessionTaskMap[currentSid] || []
  // 存在【进行中 pending】任务 → AI 正在回复
  return taskList.some(task => task.status === 'pending')
})

// AI角色名称点击事件（分支逻辑）🔥 修复：加 .value
const handleRoleClick = () => {
  // ✅ 正确写法：computed 属性必须用 .value 取值
  if (isAiReplying.value) {
    console.log('点击：AI正在输入中，暂不可操作');
  } else {
    console.log('点击：查看AI角色信息');
  }
};

// ==============================================
// 你的原有发送消息函数（仅替换流式请求部分）
// ==============================================
const handleAIInputSendMessage = async ({ content, sessionUuid }) => {

  try {
    chatDomainStore.setPlaceholderSession(sessionUuid)

    // 🔥 核心：发送消息时 → 仅激活当前会话（关闭所有其他）
    baseSessionStore.activateOnlyOneSession(sessionUuid)

    // 1. 获取任务ID（后端返回：sessionUuid:taskId:userMessageId）
    const uniqueKey = await sendChatMessage(content, sessionUuid)
    // 拆分出三个参数：会话ID、任务ID、用户消息ID
    const [resSessionUuid, taskId, userMessageId] = uniqueKey.split(':')

    // 核心：将 messageId 传给创建等待消息的方法
    // 创建后由 AiChatContent 监听当前会话用户消息数量增加并滚到底部
    aiMessageStore.createUserWaitingMessage(sessionUuid, content, taskId, userMessageId)

    // 2. 保存任务
    aiMessageTaskStore.addSessionTask(sessionUuid, taskId)

  } catch (err) {
    console.error('发送失败：', err)
  }
}

// ==============================================
// 重新生成最后一轮AI回复（覆盖式，不新增用户消息）
// ==============================================
const handleRegenerate = async (item) => {
  const sessionUuid = baseSessionStore.currentSessionUuid || route.params.sessionUuid
  if (!sessionUuid || !item?.messageId) return

  // 防止生成中点击、连点或重复请求
  const taskList = aiMessageTaskStore.sessionTaskMap[sessionUuid] || []
  if (taskList.some(task => task.status === 'pending')) {
    ElMessage.warning('当前正在生成回复，请稍后再试')
    return
  }
  if (aiMessageStore.regeneratingTaskMap[sessionUuid]) {
    ElMessage.warning('当前正在重新生成，请稍后再试')
    return
  }

  aiMessageStore.beginRegenerateRequest(sessionUuid, item.messageId)

  try {
    // 后端返回：sessionUuid:taskId:userMessageId
    const uniqueKey = await regenerateChatMessage(sessionUuid, item.messageId)
    const [resSessionUuid, taskId] = String(uniqueKey || '').split(':')
    if (!taskId) {
      throw new Error('重新生成任务返回格式错误')
    }

    const targetSessionUuid = resSessionUuid || sessionUuid
    if (targetSessionUuid !== sessionUuid) {
      aiMessageStore.clearRegenerateState(sessionUuid)
      aiMessageStore.beginRegenerateRequest(targetSessionUuid, item.messageId)
    }

    // WS 帧可能比 HTTP 响应先到：已结束的任务不再重新登记
    if (aiMessageStore.isRegenerateTaskSettled(targetSessionUuid, taskId)) {
      return
    }

    // 不创建用户等待消息：原用户消息已经在列表中
    aiMessageStore.bindRegenerateTask(targetSessionUuid, taskId, item.messageId)
    aiMessageTaskStore.addSessionTask(targetSessionUuid, taskId)
  } catch (err) {
    aiMessageStore.clearRegenerateState(sessionUuid)
    ElMessage.error(err?.message || '重新生成失败，请稍后重试')
    console.error('重新生成失败：', err)
  }
}


// ========== 仅保留父组件专属逻辑 ==========
// 左侧抽屉开关：组件被 KeepAlive 缓存，去个人主页再返回状态保留
const isSidebarOpen = ref(false)
const handleOpenSidebar = () => {
  isSidebarOpen.value = true
}
const handleCloseSidebar = () => {
  isSidebarOpen.value = false
}

// 左侧边缘右滑打开抽屉：手势逻辑在 composable，页面只接状态
const {
  dragging: sidebarDragging,
  progress: sidebarProgress,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
  handleTouchCancel
} = useSidebarEdgeSwipe({
  isOpen: () => isSidebarOpen.value,
  onOpen: handleOpenSidebar,
  onClose: handleCloseSidebar
})

// 可选：接收AiChatContent组件的头像点击事件（按需扩展）
const handleAvatarClick = ({ item, index }) => {
// 父组件可在此扩展头像点击逻辑（比如删除消息、复制内容等）
// 基础日志保留（也可删除，子组件内部已打印）
  const roleText = item.role === 'USER' ? '用户' : 'AI助手'
  console.log(`父组件接收：点击了第${index+1}条${roleText}消息的头像`);
};

// 可选：监听AiChatContent初始化完成
const handleInitComplete = () => {
  console.log('AI聊天内容区初始化完成');
// 如需在初始化后执行额外逻辑，可在此处理
};
// 可选：父组件手动调用子组件的滚动方法（比如输入框发送消息后）
// 示例：const forceScroll = () => aiChatContentRef.value?.scrollToBottom()
</script>


<style scoped>
/* 保留原有的非输入框样式 */
.ai-chat-container {
  position: relative;
  width: 100%;
  height: var(--app-height, 100dvh);
  max-width: 100%;
  background-color: var(--bg-color);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 0;
  box-shadow: 0 0 12px var(--shadow-color);
  user-select: none;
}

.chat-header {
  padding: 12px 20px;
  border-bottom: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  gap: 16px;
  background-color: var(--card-hover);
  box-shadow: 0 2px 8px var(--shadow-color);
  position: relative;
  z-index: 10;
}

.back-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  background-color: transparent;
  border: none;
  border-radius: 8px;
  color: var(--text-primary);
  cursor: pointer;
  transition: all 0.25s ease;
  font-size: 14px;
}


.back-icon {
  flex-shrink: 0;
}

/* 文字父容器 - 核心修复 */
.session-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.session-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  /* 🔥 新增：嵌套flex必须加，否则文字无法收缩 */
  min-width: 0;
}

/* 🔥 强化文字省略样式，永久不重叠 */
.ai-name {
  margin: 0;
  font-size: 17px;
  color: var(--text-primary);
  font-weight: 500;
  line-height: 1.2;
  letter-spacing: 0.5px;
  transition: all 0.2s ease;
  font-family: -apple-system, "Segoe UI", "Microsoft YaHei", "PingFang SC", BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif;

  /* 核心修复：左对齐 + 强制尾部省略 */
  width: 100%;
  max-width: 100%;
  text-align: left; /* 👈 新增：文字左对齐，省略号在末尾 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 图标容器 - 固定间距+不缩小+不重叠 */
.header-icons {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  /* 文字和图标之间的间距，自行调整 */
  margin-left: 16px;
}

/* 输入中状态样式 */
.ai-name:has(> span.typing) {
  color: var(--text-secondary);
  font-weight: 400;
}
</style>