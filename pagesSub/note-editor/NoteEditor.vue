<template>
  <view class="editor-page" :style="{ paddingTop: metrics.topInset + 'px' }">
    <view class="editor-header" :style="{ height: metrics.headerHeight + 'px' }">
      <view class="header-action" @click="goBack"><u-icon name="arrow-left" color="#7e1e16" size="19"></u-icon></view>
      <view class="editor-title">新建记事本</view>
      <view class="header-action"></view>
    </view>
    <view class="paper">
      <input v-model="title" class="title-input" :maxlength="-1" :disabled="submitting || saved"
        placeholder="写下标题（最多50字）" placeholder-class="placeholder" />
      <view class="paper-line"></view>
      <textarea v-model="content" class="content-input" :maxlength="-1" :disabled="submitting || saved"
        placeholder="开始记录今天的想法..." placeholder-class="placeholder" :cursor-spacing="80" />
      <view class="paper-footer">
        <text class="draft-tip">{{ draftMessage }}</text>
        <text class="word-count" :class="{ warning: contentLength > 1000 }">{{ contentLength }}/1000</text>
      </view>
    </view>
    <view class="save-bar">
      <button class="save-button" :disabled="submitting || saved || !categoryId" :loading="submitting" @click="save">保存记事本</button>
    </view>
  </view>
</template>

<script>
import { createNote } from '@/api/request/note'
import { requireLogin } from '@/utils/session'
import { getPageMetrics, backToHome } from '@/utils/page'
import { textLength, validateNote } from '@/utils/note'
import { readDraft, writeDraft, removeDraft } from '@/utils/draft'

export default {
  data() {
    return {
      metrics: getPageMetrics(),
      categoryId: '',
      title: '',
      content: '',
      submitting: false,
      saved: false,
      ready: false,
      draftMessage: '未保存内容会自动保留为本地草稿'
    }
  },
  computed: {
    contentLength() { return textLength(this.content) }
  },
  watch: {
    title() { this.scheduleDraft() },
    content() { this.scheduleDraft() }
  },
  onLoad(options) {
    if (!requireLogin()) return
    const id = String(options.categoryId || '')
    if (!/^[1-9]\d*$/.test(id)) {
      uni.showToast({ title: '分类链接无效，请返回重新选择', icon: 'none' })
      return
    }
    this.categoryId = id
    const draft = readDraft(id)
    if (draft) {
      this.title = draft.title
      this.content = draft.content
      this.draftMessage = '已恢复上次未保存的草稿'
    }
    this.ready = true
  },
  onShow() { requireLogin() },
  onHide() { this.persistDraft() },
  onUnload() {
    this.persistDraft()
    clearTimeout(this.draftTimer)
  },
  methods: {
    scheduleDraft() {
      clearTimeout(this.draftTimer)
      if (this.ready && !this.saved) this.draftTimer = setTimeout(this.persistDraft, 300)
    },
    persistDraft() {
      if (!this.ready || this.saved || !this.categoryId) return
      if (!this.title && !this.content) {
        removeDraft(this.categoryId)
        return
      }
      if (writeDraft(this.categoryId, null, this.title, this.content)) this.draftMessage = '草稿已保存在本机'
      else this.draftMessage = '本地草稿保存失败，请及时保存记事本'
    },
    goBack() {
      if (this.submitting) return
      this.persistDraft()
      backToHome()
    },
    async save() {
      if (this.submitting || this.saved || !this.categoryId) return
      const message = validateNote(this.title, this.content)
      if (message) {
        uni.showToast({ title: message, icon: 'none' })
        return
      }
      this.submitting = true
      this.persistDraft()
      try {
        await createNote({ categoryId: this.categoryId, title: this.title.trim(), content: this.content })
        this.saved = true
        clearTimeout(this.draftTimer)
        removeDraft(this.categoryId)
        uni.showToast({ title: '已保存', icon: 'success' })
        backToHome()
      } catch (error) {
        this.persistDraft()
        if (!error.silent) uni.showToast({ title: error.message, icon: 'none' })
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style scoped lang="scss">
.editor-page {
  min-height: 100vh; box-sizing: border-box; display: flex; flex-direction: column;
  background: linear-gradient(145deg,#fee6e2,#fbd3d8); font-family: MyCustomFont,sans-serif;
}
.editor-header { flex-shrink: 0; margin: 0 30rpx 24rpx; display: flex; align-items: center; justify-content: space-between; color: #7e1e16; }
.editor-title { font-size: 36rpx; font-weight: bold; }
.header-action { width: 92rpx; min-height: 60rpx; display: flex; align-items: center; }
.paper { position: relative; flex: 1; margin: 0 28rpx; padding: 28rpx 36rpx 24rpx; box-sizing: border-box; background: #fffdf9; border-radius: 40rpx; box-shadow: 0 18rpx 55rpx rgba(163,76,84,.14); }
.title-input { height: 90rpx; font-size: 34rpx; font-weight: bold; color: #652822; }
.paper-line { height: 2rpx; margin: 8rpx 0 26rpx; background: linear-gradient(to right,#f6cac7,transparent); }
.content-input { width: 100%; min-height: 360rpx; height: calc(100vh - 700rpx); box-sizing: border-box; font-size: 30rpx; line-height: 1.8; color: #5f3b37; white-space: pre-wrap; }
.placeholder { color: #c9a5a6; }
.paper-footer { display: flex; justify-content: space-between; padding: 20rpx 0 12rpx; gap: 12rpx; }
.draft-tip { color: #b68d94; font-size: 21rpx; }
.word-count { flex-shrink: 0; color: #b68d94; font-size: 23rpx; }
.warning { color: #d64f63; }
.save-bar { padding: 26rpx 60rpx calc(28rpx + env(safe-area-inset-bottom)); }
.save-button { border-radius: 32rpx; font-size: 30rpx; line-height: 1.5; padding: 24rpx 0; background: #ed858d; color: #fff; }
.save-button::after { border: none; }
</style>
