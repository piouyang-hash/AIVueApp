<template>
  <!-- 🔥 新增根节点外容器，包裹所有组件 -->
  <div class="my-home-container">
    <div class="header-wrap">
      <MyHomeHeader/>
    </div>
    <div class="profile-wrap">
      <UserProfile/>
    </div>
    <FunctionButton/>
  </div>
</template>

<script setup>
import UserProfile from "@/components/MyPage/MyHomePageComponents/MyHomePageMainComponents/UserProfile.vue";
import FunctionButton from "@/components/MyPage/MyHomePageComponents/MyHomePageMainComponents/FunctionButton.vue";
import MyHomeHeader from "@/components/MyPage/MyHomePageComponents/MyHomePageMainComponents/MyHomeHeader.vue";

import MyPageLayout from "@/components/MyPage/MyPageLayout.vue";
defineOptions({
  name: 'MyHomePageMain'
})
</script>

<style scoped>
/* 外容器样式：15px内边距 + 统一项目背景 */
.my-home-container {
  padding: 15px;
}

/* 头部与下方内容间隔用 padding 撑开，不依赖 margin（聊天页会全局清零 margin） */
.header-wrap, .profile-wrap {
  padding-bottom: 15px;
}
</style>