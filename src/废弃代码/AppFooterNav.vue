<template>
  <!--
    已废弃的底部导航栏（归档保留，可复用）
    复用方式：<AppFooterNav :visible="true" />
    不再依赖 PageStore 的显隐字段，显隐由外部 visible prop 控制。
  -->
  <div class="app-footer-nav" v-if="visible">
    <FooterNavItem
        label="列表"
        :active="isListActive"
        icon-inactive="list"
        icon-active="list-active"
        @click="goToListPage"
    />

    <template v-if="!configStore.isAgentEnabled">
      <FooterNavItem
          label="微智能"
          :active="isWeAgentActive"
          icon-inactive="agent"
          icon-active="agent-active"
          icon-class-name="nav-icon we-agent-icon"
          @click="goToWeAgentPage"
      />
    </template>

    <template v-else>
      <FooterNavItem
          label="通讯"
          :active="isContactActive"
          icon-inactive="phone"
          icon-active="phone-active"
          icon-class-name="nav-icon phone-icon"
          @click="goToContactPage"
      />
      <FooterNavItem
          label="消息"
          :active="isMessageActive"
          icon-inactive="message"
          icon-active="message-active"
          @click="goToMessagePage"
      />
    </template>

    <FooterNavItem
        label="个人"
        :active="isMyPageActive"
        icon-inactive="profile"
        icon-active="profile-active"
        :avatar-url="userAvatar"
        @click="goToMyPage"
    />
  </div>
</template>

<script setup>
import {computed} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {useUserStore} from '@/stores/user'
import {SERVICE_URLS} from '@/api/constants/serviceUrls.js'
import {usePageStore} from '@/stores/PageStore'
import {useAiSoftwareConfigStore} from '@/stores/aiSoftwareConfig'
import FooterNavItem from '@/废弃代码/FooterNavItem.vue'

defineProps({
  visible: {
    type: Boolean,
    default: true
  }
})

const configStore = useAiSoftwareConfigStore()
const pageStore = usePageStore()
const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

const userAvatar = computed(() => {
  const avatarUrl = userStore.userInfo?.avatarUrl
  if (avatarUrl && avatarUrl.trim()) {
    return `${SERVICE_URLS.USER_SERVICE}${avatarUrl}`
  }
  return ''
})

const goToListPage = () => {
  router.push(pageStore.getNavLastPage('ChatListPage', {name: 'ChatListPage'}))
}
const goToWeAgentPage = () => {
  router.push(pageStore.getNavLastPage('WeAgentPage', {name: 'WeAgentPage'}))
}
const goToContactPage = () => {
  router.push(pageStore.getNavLastPage('ContactPage', {name: 'ContactPage'}))
}
const goToMessagePage = () => {
  router.push(pageStore.getNavLastPage('MessagePage', {name: 'MessagePage'}))
}
const goToMyPage = () => {
  router.push(pageStore.getNavLastPage('MyPage', {name: 'MyHomePageMain'}))
}

const isListActive = computed(() => route.meta.branch === 'ChatListPage')
const isWeAgentActive = computed(() => route.meta.branch === 'WeAgentPage')
const isContactActive = computed(() => route.meta.branch === 'ContactPage')
const isMessageActive = computed(() => route.meta.branch === 'MessagePage')
const isMyPageActive = computed(() => route.meta.branch === 'MyPage')
</script>

<style scoped>
.app-footer-nav {
  height: 60px;
  background-color: var(--card-bg);
  display: flex;
  justify-content: space-around;
  align-items: center;
  border-top: 1px solid var(--border-color);
  z-index: 10;
  transition: background-color 0.3s ease, border-color 0.3s ease;
  user-select: none;
  width: 100%;
}
</style>