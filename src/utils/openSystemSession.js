// 兼容旧引用：登录后的默认入口已改为“当前活跃会话”，不再固定打开系统会话。
export { openInitialSession as openSystemSession } from '@/utils/openInitialSession.js'