<template>
  <view class="mine-page" :style="{ paddingTop: metrics.topInset + 'px' }">
    <view class="page-header" :style="{ height: metrics.headerHeight + 'px' }">我的小本本</view>
    <view class="page-content">
      <view class="profile-card" @click="editProfile">
        <image v-if="user.avatarUrl && !avatarBroken" class="avatar" :src="avatarSrc" mode="aspectFill" @error="avatarBroken = true"></image>
        <view v-else class="avatar avatar-placeholder"><u-icon name="account" color="#b9767c" size="38"></u-icon></view>
        <view class="profile-text">
          <view class="nickname">{{ user.nickname || '小本本的新朋友' }}</view>
          <view class="profile-tip">{{ joinedText }}</view>
          <view class="edit-tip">点击完善昵称和头像</view>
        </view>
        <u-icon name="arrow-right" color="#c08b90" size="16"></u-icon>
      </view>
      <view class="section-title">我的记录</view>
      <view class="stats-card">
        <view class="stat-item"><view class="stat-value">{{ statValue('categoryCount') }}</view><view class="stat-label">个分类</view></view>
        <view class="stat-item"><view class="stat-value">{{ statValue('noteCount') }}</view><view class="stat-label">篇记事本</view></view>
        <view class="stat-item"><view class="stat-value">{{ statValue('totalWords') }}</view><view class="stat-label">正文累计字数</view></view>
      </view>
      <view v-if="loading" class="status-text">正在整理你的记录...</view>
      <view v-else-if="loadError" class="error-card">
        <text>{{ loadError }}</text>
        <button class="retry-button" @click="loadData">重新加载</button>
      </view>
      <view class="menu-card">
        <view class="menu-row" hover-class="row-active" @click="editProfile">
          <view class="menu-title"><u-icon name="edit-pen" color="#bd747c" size="22"></u-icon><text>编辑个人资料</text></view>
          <u-icon name="arrow-right" color="#c6a0a4" size="15"></u-icon>
        </view>
        <view class="menu-row" hover-class="row-active" @click="openNotes">
          <view class="menu-title"><u-icon name="file-text" color="#bd747c" size="22"></u-icon><text>回到我的分类</text></view>
          <u-icon name="arrow-right" color="#c6a0a4" size="15"></u-icon>
        </view>
      </view>
      <view class="gentle-note"><view>把生活的小片段，慢慢写下来。</view><view>每一页，都有值得珍藏的日常。</view></view>
      <button class="logout-button" @click="confirmLogout">退出登录</button>
    </view>
  </view>
</template>

<script>
import { getUserInfo, getUserStats } from '@/api/request/user'
import { resolveAssetUrl } from '@/api/baseUrl'
import { clearSession, requireLogin, saveSession, sessionUser } from '@/utils/session'
import { getPageMetrics } from '@/utils/page'

export default {
  name: 'Mine',
  data() {
    return {
      metrics: getPageMetrics(),
      user: sessionUser() || {},
      stats: null,
      loading: false,
      loadError: '',
      avatarBroken: false
    }
  },
  computed: {
    avatarSrc() { return resolveAssetUrl(this.user.avatarUrl) },
    joinedText() {
      if (!this.user.createTime) return '收藏日常，记录心情'
      return '从 ' + String(this.user.createTime).slice(0, 10).replace(/-/g, '.') + ' 开始记录'
    }
  },
  onShow() {
    if (!requireLogin()) return
    this.user = sessionUser() || {}
    this.avatarBroken = false
    this.loadData()
  },
  methods: {
    statValue(key) { return this.stats ? this.stats[key] : '—' },
    async loadData() {
      if (this.loading || !requireLogin()) return
      const token = uni.getStorageSync('token')
      this.loading = true
      this.loadError = ''
      try {
        const results = await Promise.all([getUserInfo(), getUserStats()])
        if (token !== uni.getStorageSync('token')) return
        this.user = results[0].data || {}
        this.stats = results[1].data || { categoryCount: 0, noteCount: 0, totalWords: 0 }
        this.avatarBroken = false
        saveSession(token, this.user)
      } catch (error) {
        if (!error.silent) this.loadError = error.message || '资料加载失败，请重试'
      } finally {
        this.loading = false
      }
    },
    editProfile() {
      if (requireLogin()) uni.navigateTo({ url: '/pagesSub/update-info/UpdateInfo' })
    },
    openNotes() { uni.switchTab({ url: '/pages/index/Index' }) },
    confirmLogout() {
      uni.showModal({
        title: '退出登录',
        content: '确定退出吗？你的记事本会保留，再次登录后可以继续查看。',
        confirmText: '退出登录',
        confirmColor: '#dd7984',
        success: result => {
          if (!result.confirm) return
          clearSession()
          this.user = {}
          this.stats = null
          uni.reLaunch({ url: '/pages/login/Login' })
        }
      })
    }
  }
}
</script>

<style scoped lang="scss">
.mine-page { min-height: 100vh; box-sizing: border-box; background: linear-gradient(145deg, #fee3df, #fbd0d6); color: #6f2d28; font-family: MyCustomFont, sans-serif; }
.page-header { display: flex; align-items: center; justify-content: center; font-size: 36rpx; font-weight: bold; }
.page-content { margin-top: 34rpx; padding: 42rpx 32rpx calc(50rpx + env(safe-area-inset-bottom)); border-radius: 54rpx 54rpx 0 0; min-height: calc(100vh - 200rpx); box-sizing: border-box; background: #fffaf8; }
.profile-card { display: flex; align-items: center; padding: 34rpx 26rpx; background: linear-gradient(130deg, #fff2ee, #ffe3e4); border: 2rpx solid #f9d7d4; border-radius: 34rpx; box-shadow: 0 10rpx 26rpx rgba(190, 111, 117, .08); }
.avatar { width: 116rpx; height: 116rpx; border: 5rpx solid #fff; border-radius: 50%; flex-shrink: 0; }
.avatar-placeholder { display: flex; align-items: center; justify-content: center; background: #fbd5d5; }
.profile-text { flex: 1; min-width: 0; margin: 0 20rpx; }
.nickname { font-size: 34rpx; font-weight: bold; overflow-wrap: break-word; word-break: break-all; }
.profile-tip { margin-top: 12rpx; font-size: 21rpx; color: #ac7b7e; }
.edit-tip { margin-top: 9rpx; font-size: 21rpx; color: #bc777f; }
.section-title { margin: 46rpx 8rpx 22rpx; font-size: 30rpx; font-weight: bold; }
.stats-card { display: flex; padding: 34rpx 8rpx; border-radius: 30rpx; background: #fff; border: 2rpx solid #f6e1df; }
.stat-item { flex: 1; text-align: center; min-width: 0; }
.stat-item + .stat-item { border-left: 2rpx solid #f8e9e7; }
.stat-value { color: #de8791; font-size: 39rpx; font-weight: bold; overflow-wrap: break-word; }
.stat-label { margin-top: 12rpx; color: #aa8284; font-size: 22rpx; }
.status-text { margin-top: 22rpx; text-align: center; color: #b78d91; font-size: 23rpx; }
.error-card { margin-top: 22rpx; padding: 22rpx; text-align: center; color: #ad6671; font-size: 24rpx; background: #fff0ef; border-radius: 24rpx; }
.retry-button { width: 180rpx; margin: 18rpx auto 0; padding: 12rpx; color: #ad6671; background: #fff; font-size: 24rpx; line-height: 1.5; border-radius: 30rpx; }
.retry-button::after, .logout-button::after { border: none; }
.menu-card { margin-top: 34rpx; padding: 0 28rpx; border: 2rpx solid #f6e1df; background: #fff; border-radius: 30rpx; }
.menu-row { display: flex; align-items: center; justify-content: space-between; min-height: 112rpx; }
.menu-row + .menu-row { border-top: 2rpx solid #faece9; }
.menu-title { display: flex; align-items: center; font-size: 28rpx; }
.menu-title text { margin-left: 20rpx; }
.row-active { opacity: .65; }
.gentle-note { margin: 42rpx 0; text-align: center; font-size: 23rpx; line-height: 1.9; color: #c19b9f; }
.logout-button { width: 100%; padding: 23rpx; color: #b77780; background: #fff1f0; border: 2rpx solid #f1cfce; border-radius: 30rpx; font-size: 27rpx; line-height: 1.5; }
</style>
