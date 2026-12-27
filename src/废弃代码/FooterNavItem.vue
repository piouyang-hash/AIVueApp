<template>
  <div class="nav-item" :class="{ active }" @click="$emit('click')">
    <div class="nav-icon-wrapper">
      <img
          v-if="showAvatar"
          :src="avatarUrl"
          alt="个人头像"
          class="avatar-icon"
          @error="avatarFailed = true"
      />
      <SvgIcon
          v-else
          :icon-class="active ? iconActive : iconInactive"
          :size="iconSize"
          :className="iconClassName"
          :color="active ? '#1890ff' : 'var(--text-tertiary)'"
      />
    </div>
    <span class="nav-text" v-if="!showAvatar">{{ label }}</span>
  </div>
</template>

<script setup>
import {computed, ref, watch} from 'vue'

const props = defineProps({
  label: {
    type: String,
    required: true
  },
  active: {
    type: Boolean,
    default: false
  },
  iconInactive: {
    type: String,
    required: true
  },
  iconActive: {
    type: String,
    required: true
  },
  iconClassName: {
    type: String,
    default: 'nav-icon'
  },
  iconSize: {
    type: String,
    default: '1rem'
  },
  avatarUrl: {
    type: String,
    default: ''
  }
})
defineEmits(['click'])

const avatarFailed = ref(false)
watch(() => props.avatarUrl, () => {
  avatarFailed.value = false
})

const showAvatar = computed(() => Boolean(props.avatarUrl) && !avatarFailed.value)
</script>

<style scoped>
.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-tertiary);
  text-decoration: none;
  font-size: 12px;
  flex: 1;
  height: 100%;
  transition: color 0.2s ease;
}

.nav-item.active {
  color: var(--primary-color);
}

.nav-item.active .avatar-icon {
  border-color: var(--primary-color);
  box-shadow: 0 2px 10px rgba(73, 80, 87, 0.15);
}

.nav-icon {
  width: 20px;
  height: 20px;
  flex-shrink: 0;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 32px;
}

.we-agent-icon {
  width: 28px !important;
  height: 28px !important;
}

.phone-icon {
  width: 25px !important;
  height: 25px !important;
}

.avatar-icon {
  width: 45px;
  height: 45px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid transparent;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition: all 0.2s ease;
}

.nav-text {
  margin-top: 2px;
  font-size: 12px;
}
</style>