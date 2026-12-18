<template>
  <view class="profile-page" :style="{ paddingTop: metrics.topInset + 'px' }">
    <view class="profile-nav" :style="{ height: metrics.headerHeight + 'px' }">
      <view class="nav-side" @click="cancel"><u-icon name="arrow-left" color="#7e1e16" size="19"></u-icon></view>
      <view class="nav-title">个人资料</view>
      <view class="nav-side"></view>
    </view>
    <view class="profile-heading">给小本本一个专属的你</view>
    <view class="profile-subtitle">换上喜欢的头像，写下你的名字</view>
    <view class="profile-form">
      <!-- #ifdef MP-WEIXIN -->
      <button class="avatar-button" open-type="chooseAvatar" :disabled="saving || loading" @chooseavatar="onChooseAvatar">
        <image v-if="avatarPreview && !avatarBroken" class="avatar-image" :src="avatarPreview" mode="aspectFill" @error="avatarBroken = true"></image>
        <view v-else class="avatar-placeholder"><u-icon name="account" color="#b9767c" size="48"></u-icon></view>
        <view class="avatar-badge"><u-icon name="camera" color="#fff" size="17"></u-icon></view>
      </button>
      <!-- #endif -->
      <!-- #ifndef MP-WEIXIN -->
      <button class="avatar-button" :disabled="saving || loading" @click="chooseImage">
        <image v-if="avatarPreview && !avatarBroken" class="avatar-image" :src="avatarPreview" mode="aspectFill" @error="avatarBroken = true"></image>
        <view v-else class="avatar-placeholder"><u-icon name="account" color="#b9767c" size="48"></u-icon></view>
        <view class="avatar-badge"><u-icon name="camera" color="#fff" size="17"></u-icon></view>
      </button>
      <!-- #endif -->
      <view class="avatar-tip">点击更换头像</view>
      <view class="field-label">昵称</view>
      <view class="nickname-field">
        <input v-model="nickname" type="nickname" :maxlength="-1" :disabled="saving || loading" placeholder="请输入昵称" confirm-type="done" @blur="onNicknameBlur" @confirm="saveProfile" />
        <text class="name-count" :class="{ warning: nicknameLength > 20 }">{{ nicknameLength }}/20</text>
      </view>
      <view class="field-hint">昵称最多 20 字，头像会在保存时上传。</view>
      <view v-if="loading" class="status-text">正在打开个人资料...</view>
      <view v-else-if="loadError" class="load-error"><text>{{ loadError }}</text><button class="retry-button" @click="loadProfile">重新加载</button></view>
      <view v-if="saveError" class="save-error">{{ saveError }}</view>
      <button class="save-button" :loading="saving" :disabled="saving || loading || !!loadError" @click="saveProfile">{{ saving ? savingText : '保存资料' }}</button>
      <button class="cancel-button" :disabled="saving" @click="cancel">返回</button>
    </view>
    <view class="bottom-note">在这里，每一次记录都属于你。</view>
  </view>
</template>

<script>
import { getUserInfo, updateInfo, uploadAvatar } from '@/api/request/user'
import { resolveAssetUrl } from '@/api/baseUrl'
import { requireLogin, saveSession, sessionUser } from '@/utils/session'
import { backToHome, getPageMetrics } from '@/utils/page'

export default {
  name: 'UpdateInfo',
  data() {
    return {
      metrics: getPageMetrics(),
      user: {},
      nickname: '',
      permanentAvatar: '',
      pendingAvatar: '',
      originalNickname: '',
      originalAvatar: '',
      avatarBroken: false,
      loading: false,
      saving: false,
      savingText: '保存中...',
      loadError: '',
      saveError: ''
    }
  },
  computed: {
    nicknameLength() { return Array.from(this.nickname || '').length },
    avatarPreview() {
      return this.pendingAvatar || (this.permanentAvatar ? resolveAssetUrl(this.permanentAvatar) : '')
    },
    dirty() {
      return this.nickname !== this.originalNickname || !!this.pendingAvatar || this.permanentAvatar !== this.originalAvatar
    }
  },
  onLoad() {
    if (requireLogin()) this.loadProfile()
  },
  methods: {
    async loadProfile() {
      if (this.loading || !requireLogin()) return
      const token = uni.getStorageSync('token')
      this.loading = true
      this.loadError = ''
      try {
        const result = await getUserInfo()
        if (token !== uni.getStorageSync('token')) return
        this.user = result.data || sessionUser() || {}
        this.nickname = this.user.nickname || ''
        this.permanentAvatar = this.user.avatarUrl || ''
        this.originalNickname = this.nickname
        this.originalAvatar = this.permanentAvatar
        this.pendingAvatar = ''
        this.avatarBroken = false
        saveSession(token, this.user)
      } catch (error) {
        if (!error.silent) this.loadError = error.message || '资料加载失败，请重试'
      } finally {
        this.loading = false
      }
    },
    onChooseAvatar(event) {
      if (this.saving || this.loading) return
      const path = event.detail && event.detail.avatarUrl
      if (!path) return
      this.pendingAvatar = path
      this.avatarBroken = false
      this.saveError = ''
    },
    chooseImage() {
      if (this.saving || this.loading) return
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        success: result => {
          this.pendingAvatar = result.tempFilePaths[0] || ''
          this.avatarBroken = false
          this.saveError = ''
        },
        fail: error => {
          if (!String(error.errMsg || '').includes('cancel')) {
            uni.showToast({ title: '无法选择图片，请重试', icon: 'none' })
          }
        }
      })
    },
    onNicknameBlur(event) {
      if (event.detail && typeof event.detail.value === 'string') this.nickname = event.detail.value
    },
    async saveProfile() {
      if (this.saving || this.loading || this.loadError || !requireLogin()) return
      const nickname = this.nickname.trim()
      if (!nickname) {
        uni.showToast({ title: '请填写昵称', icon: 'none' })
        return
      }
      if (Array.from(nickname).length > 20) {
        uni.showToast({ title: '昵称不能超过20字', icon: 'none' })
        return
      }
      const token = uni.getStorageSync('token')
      this.saving = true
      this.saveError = ''
      try {
        if (this.pendingAvatar) {
          this.savingText = '上传头像中...'
          const uploaded = await uploadAvatar(this.pendingAvatar)
          if (!uploaded.data || typeof uploaded.data !== 'string') throw new Error('头像上传结果异常，请重试')
          this.permanentAvatar = uploaded.data
          this.pendingAvatar = ''
          this.avatarBroken = false
        }
        if (token !== uni.getStorageSync('token')) return
        this.savingText = '保存中...'
        const result = await updateInfo(this.permanentAvatar, nickname)
        if (result.data !== true) throw new Error('资料保存失败，请重试')
        if (token !== uni.getStorageSync('token')) return
        const user = Object.assign({}, this.user, { nickname, avatarUrl: this.permanentAvatar })
        saveSession(token, user)
        this.user = user
        this.nickname = nickname
        this.originalNickname = nickname
        this.originalAvatar = this.permanentAvatar
        uni.showToast({ title: '资料已保存', icon: 'success' })
        backToHome()
      } catch (error) {
        if (!error.silent) this.saveError = error.message || '保存失败，请重试'
      } finally {
        this.saving = false
        this.savingText = '保存中...'
      }
    },
    cancel() {
      if (this.saving) return
      if (!this.dirty) {
        backToHome()
        return
      }
      uni.showModal({
        title: '还没有保存',
        content: '要放弃本次资料修改吗？',
        confirmText: '放弃修改',
        confirmColor: '#dd7984',
        success: result => { if (result.confirm) backToHome() }
      })
    }
  }
}
</script>

<style scoped lang="scss">
.profile-page { min-height: 100vh; padding: 0 34rpx calc(50rpx + env(safe-area-inset-bottom)); box-sizing: border-box; background: linear-gradient(145deg, #fee3df, #fff9f5 70%); font-family: MyCustomFont, sans-serif; color: #6f2d28; }
.profile-nav { display: flex; align-items: center; justify-content: space-between; margin-bottom: 44rpx; }
.nav-side { display: flex; align-items: center; width: 88rpx; height: 100%; }
.nav-title { font-size: 36rpx; font-weight: bold; }
.profile-heading { text-align: center; font-size: 37rpx; font-weight: bold; }
.profile-subtitle { margin-top: 18rpx; text-align: center; font-size: 24rpx; color: #b28487; }
.profile-form { margin-top: 44rpx; padding: 42rpx 32rpx 32rpx; border-radius: 38rpx; border: 2rpx solid #f5d8d4; background: rgba(255, 255, 255, .9); box-shadow: 0 14rpx 36rpx rgba(185, 115, 120, .09); }
.avatar-button { position: relative; width: 178rpx; height: 178rpx; margin: 0 auto; padding: 0; overflow: visible; background: transparent; line-height: 1; }
.avatar-button::after, .save-button::after, .cancel-button::after, .retry-button::after { border: none; }
.avatar-image, .avatar-placeholder { width: 178rpx; height: 178rpx; border-radius: 50%; box-sizing: border-box; border: 6rpx solid #fff0ed; }
.avatar-placeholder { display: flex; align-items: center; justify-content: center; background: #fbd5d5; }
.avatar-badge { position: absolute; right: 0; bottom: 3rpx; width: 48rpx; height: 48rpx; display: flex; align-items: center; justify-content: center; border: 4rpx solid #fff; border-radius: 50%; background: #ee959f; }
.avatar-tip { margin-top: 18rpx; text-align: center; font-size: 23rpx; color: #b68289; }
.field-label { margin: 48rpx 0 18rpx; font-size: 28rpx; font-weight: bold; }
.nickname-field { display: flex; align-items: center; padding: 22rpx; border: 2rpx solid #f1d6d2; background: #fff9f7; border-radius: 22rpx; }
.nickname-field input { flex: 1; min-width: 0; height: 56rpx; font-size: 29rpx; color: #754743; }
.name-count { margin-left: 16rpx; font-size: 21rpx; color: #b99498; }
.name-count.warning { color: #d96e7c; }
.field-hint { margin-top: 14rpx; color: #bd9a9c; font-size: 21rpx; line-height: 1.7; }
.status-text, .load-error, .save-error { margin-top: 26rpx; text-align: center; font-size: 24rpx; line-height: 1.6; color: #b5727d; }
.retry-button { margin: 14rpx auto 0; padding: 12rpx; width: 200rpx; background: #fff0ef; border-radius: 30rpx; color: #b5727d; font-size: 24rpx; line-height: 1.5; }
.save-button { display: flex; align-items: center; justify-content: center; margin-top: 46rpx; padding: 24rpx 12rpx; line-height: 1.5; font-size: 28rpx; color: #fff; border-radius: 28rpx; background: linear-gradient(to right, #f4a1a2, #ec8088); box-shadow: 0 8rpx 22rpx rgba(236, 128, 136, .22); }
.save-button[disabled] { opacity: .6; color: #fff; background: #efaaaa; }
.cancel-button { margin-top: 20rpx; background: transparent; color: #b4848a; font-size: 25rpx; line-height: 1.6; }
.bottom-note { margin-top: 44rpx; color: #bd969b; text-align: center; font-size: 23rpx; }
</style>
