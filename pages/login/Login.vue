<template>
  <view class="login-page">
    <view class="decoration decoration-one"></view>
    <view class="decoration decoration-two"></view>
    <view class="login-card">
      <view class="book-mark"><u-icon name="edit-pen" color="#bd777e" size="44"></u-icon></view>
      <view class="login-title">那个小本本</view>
      <view class="login-subtitle">把心事和日常，写进自己的小天地</view>
      <view class="welcome">欢迎回来</view>
      <view class="welcome-tip">登录后，继续收藏你的每一个片段</view>
      <view v-if="loginError" class="login-error">{{ loginError }}</view>
      <button class="login-button" :disabled="loggingIn" :loading="loggingIn" @click="loginBtn">
        <image v-if="!loggingIn" src="/static/login/wechat-white.png" class="wechat-icon"></image>
        <text>{{ loggingIn ? '登录中...' : '微信登录' }}</text>
      </button>
      <view class="login-note">使用微信账号登录，记事本将与你的账号关联</view>
      <!-- #ifndef MP-WEIXIN -->
      <view class="platform-tip">请在微信开发者工具或微信中体验登录</view>
      <!-- #endif -->
    </view>
    <view class="page-footer">慢慢记录，认真生活</view>
  </view>
</template>

<script>
import { getUserInfo, login } from '@/api/request/user'
import { clearSession, saveSession, sessionUser } from '@/utils/session'

export default {
  name: 'Login',
  data() { return { loggingIn: false, loginError: '' } },
  onShow() {
    const user = sessionUser()
    if (uni.getStorageSync('token') && user && user.id) this.openHome()
  },
  methods: {
    openHome() {
      uni.switchTab({
        url: '/pages/index/Index',
        fail: () => { this.loginError = '打开首页失败，请重新点击登录' }
      })
    },
    wechatCode() {
      return new Promise((resolve, reject) => {
        // #ifdef MP-WEIXIN
        uni.login({
          provider: 'weixin',
          success: result => {
            if (result.code) resolve(result.code)
            else reject(new Error('未获取到微信登录凭证，请重试'))
          },
          fail: () => reject(new Error('微信登录失败，请重试'))
        })
        // #endif
        // #ifndef MP-WEIXIN
        reject(new Error('请在微信开发者工具或微信中登录'))
        // #endif
      })
    },
    async loginBtn() {
      if (this.loggingIn) return
      const existingUser = sessionUser()
      if (uni.getStorageSync('token') && existingUser && existingUser.id) {
        this.openHome()
        return
      }
      this.loggingIn = true
      this.loginError = ''
      uni.showLoading({ title: '登录中...', mask: true })
      try {
        const code = await this.wechatCode()
        const result = await login(code)
        const token = result.data
        if (!token || typeof token !== 'string') throw new Error('登录结果异常，请重试')
        clearSession()
        saveSession(token, null)
        const profile = await getUserInfo()
        if (!profile.data || !profile.data.id) throw new Error('未获取到个人资料，请重试')
        saveSession(token, profile.data)
        this.openHome()
      } catch (error) {
        clearSession()
        this.loginError = error.message || '登录失败，请重试'
      } finally {
        this.loggingIn = false
        uni.hideLoading()
      }
    }
  }
}
</script>

<style scoped lang="scss">
.login-page { position: relative; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 70rpx 40rpx 130rpx; overflow: hidden; box-sizing: border-box; background: linear-gradient(145deg, #fff2e9, #fbd4d9 75%); font-family: MyCustomFont, sans-serif; color: #6f2d28; }
.decoration { position: absolute; width: 420rpx; height: 420rpx; border-radius: 50%; pointer-events: none; }
.decoration-one { left: -190rpx; top: -100rpx; background: rgba(255, 255, 255, .35); }
.decoration-two { right: -250rpx; bottom: 30rpx; width: 550rpx; height: 550rpx; background: rgba(239, 160, 174, .17); }
.login-card { position: relative; width: 100%; padding: 54rpx 32rpx 42rpx; border: 2rpx solid rgba(255, 255, 255, .9); border-radius: 42rpx; background: rgba(255, 253, 249, .94); box-shadow: 0 24rpx 70rpx rgba(180, 101, 115, .14); text-align: center; box-sizing: border-box; }
.book-mark { width: 128rpx; height: 142rpx; margin: 0 auto 26rpx; display: flex; align-items: center; justify-content: center; background: linear-gradient(145deg, #fff4ee, #fbd6d6); border: 3rpx solid #f0c7c6; border-radius: 12rpx 28rpx 28rpx 12rpx; box-shadow: -8rpx 6rpx 0 #f3d5d1; transform: rotate(-7deg); }
.login-title { margin-top: 34rpx; font-size: 46rpx; font-weight: bold; }
.login-subtitle { margin-top: 16rpx; font-size: 24rpx; color: #bb8b91; line-height: 1.7; }
.welcome { margin-top: 54rpx; font-size: 33rpx; font-weight: bold; }
.welcome-tip { margin-top: 16rpx; font-size: 24rpx; line-height: 1.7; color: #b48d91; }
.login-error { margin-top: 26rpx; padding: 18rpx; color: #bb6676; background: #fff0f0; border-radius: 18rpx; line-height: 1.6; font-size: 24rpx; }
.login-button { display: flex; align-items: center; justify-content: center; margin-top: 38rpx; padding: 24rpx 16rpx; line-height: 1.5; color: #fff; font-size: 29rpx; border-radius: 34rpx; background: linear-gradient(to right, #f2a0a2, #ea838e); box-shadow: 0 10rpx 28rpx rgba(232, 128, 140, .25); }
.login-button::after { border: none; }
.login-button[disabled] { opacity: .65; color: #fff; background: #eea3aa; }
.wechat-icon { width: 40rpx; height: 40rpx; margin-right: 14rpx; }
.login-note { margin-top: 26rpx; color: #bc989e; font-size: 21rpx; line-height: 1.8; }
.platform-tip { margin-top: 18rpx; color: #b67883; font-size: 22rpx; }
.page-footer { position: absolute; bottom: calc(44rpx + env(safe-area-inset-bottom)); left: 0; width: 100%; text-align: center; font-size: 23rpx; letter-spacing: 4rpx; color: #bc8993; }
</style>
