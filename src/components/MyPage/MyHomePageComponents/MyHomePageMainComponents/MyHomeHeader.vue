<template>
  <!-- 新增头部区域 -->
  <header class="page-header">
    <!-- 返回按钮（替代原“个人主页”标题） -->
    <button class="back-btn" aria-label="返回" @click="handleBack">
      <img
          src="@/static/icons/back-arrow.svg"
          alt="返回"
          class="back-icon"
      >
    </button>
    <!-- 右侧按钮组：信封 + 设置紧挨着放右边 -->
    <div class="header-actions">
      <button class="message-btn" aria-label="消息" @click="handleMessageClick">
        <img
            src="@/static/icons/personal-message.svg"
            alt="消息"
            class="message-icon"
        >
      </button>
      <button class="setting-btn" aria-label="设置" @click="handleSettingClick">
        <img
            src="@/static/icons/my-home-settings.svg"
            alt="设置"
            class="setting-icon"
        >
      </button>
    </div>
  </header>
</template>

<script setup>
import { useRouter } from 'vue-router' // 导入路由

const router = useRouter() // 初始化路由实例

// 返回上一页；若是直接打开该地址（无历史记录），则回到主聊天页
const handleBack = () => {
  if (window.history.state?.back) {
    router.back()
    return
  }
  router.replace({ name: 'AiChat' })
}

// 设置按钮点击事件 - 跳转到MySettings页面
const handleSettingClick = () => {
  router.push({ name: 'MySettingMain' }) // 按路由名称跳转
}

// 新增信封按钮点击事件（先打印指定内容，逻辑可自行扩展）
const handleMessageClick = () => {
  console.log('用户点击了信封按钮')
  router.push({ name: 'MyMessagePage' })
}
</script>

<style scoped>
/* 头部样式 */
.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 0 15px; /* 与下方内容隔开 */
  border-bottom: 1px solid var(--border-color); /* 可选：加下划线分隔 */
  /* 与下方内容的间距由父级 .header-wrap 的 padding-bottom 撑开，避免 margin 被全局清零 */
  /* 给按钮组加间距，避免挤在一起 */
  gap: 12px;
}

/* 返回按钮：靠左 */
.back-btn {
  padding: 6px;
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 右侧按钮组：信封和设置贴在一起，整体靠右，不依赖 margin 撑开 */
.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
}

.back-btn:active,
.message-btn:active,
.setting-btn:active {
  background-color: var(--btn-active-bg);
}

.back-icon {
  width: 20px;
  height: 20px;
  object-fit: contain;
}

/* 信封按钮样式（与设置按钮保持视觉统一） */
.message-btn {
  padding: 6px; /* 调整内边距适配图标 */
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* 信封图标样式（与设置图标尺寸一致） */
.message-icon {
  width: 20px; /* 图标宽度，可根据需要调整 */
  height: 20px; /* 图标高度，保持宽高比 */
  object-fit: contain; /* 防止图标变形 */
}

.setting-btn {
  padding: 6px; /* 调整内边距适配图标 */
  background-color: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
  cursor: pointer;
  font-size: 14px;
  transition: background-color 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* SVG图标样式 */
.setting-icon {
  width: 20px; /* 图标宽度，可根据需要调整 */
  height: 20px; /* 图标高度，保持宽高比 */
  object-fit: contain; /* 防止图标变形 */
}
</style>