<template>
  <view class="note-page" :style="{ paddingTop: metrics.topInset + 'px' }">
    <view class="note-header" :style="{ minHeight: metrics.headerHeight + 'px' }">
      <view class="header-side" @click="goBack">
        <u-icon name="arrow-left" color="#7e1e16" size="19"></u-icon>
      </view>
      <view class="header-center">
        <view class="header-title">{{ categoryName }}</view>
        <view class="header-subtitle">{{ notes.length }} 个记事本</view>
      </view>
      <view class="header-side"></view>
    </view>
    <view class="note-content">
      <view class="search-row">
        <input v-model="keyword" :disabled="!!editingId" placeholder="搜索标题或正文" confirm-type="search" />
        <view v-if="keyword" class="clear-search" @click="keyword = ''">清除</view>
        <view v-else class="refresh" @click="loadNotes">刷新</view>
      </view>
      <view v-if="loading" class="state-text">正在翻找记事本...</view>
      <view v-else-if="loadError" class="state-text">
        <view>{{ loadError }}</view>
        <button class="retry" @click="loadNotes">重新加载</button>
      </view>
      <view v-else-if="visibleNotes.length === 0" class="empty-state">
        <view class="empty-paper"><u-icon name="edit-pen" color="#d79a9f" size="34"></u-icon></view>
        <view>{{ keyword ? '没有找到相关记事本' : '这里还是空白页' }}</view>
        <view class="empty-tip">{{ keyword ? '换个关键词试试吧' : '点下方按钮，写下第一篇记录吧' }}</view>
      </view>
      <scroll-view v-else scroll-y class="note-scroll" :scroll-top="scrollTop" scroll-with-animation>
        <view class="note-list">
          <view v-for="item in visibleNotes" :key="item.id" :id="'card-' + item.id"
            class="note-card"
            :class="{ expanded: expandedId === item.id, editing: editingId === item.id }"
            :style="{ height: cardHeight(item) + 'px' }">
            <view v-if="editingId === item.id" class="inline-editor">
              <input v-model="editTitle" class="edit-title" :maxlength="-1" placeholder="记事本标题（最多50字）" :disabled="saving" />
              <view class="card-divider"></view>
              <textarea v-model="editContent" class="edit-content" :maxlength="-1" :disabled="saving"
                placeholder="写下内容..." :adjust-position="true" :cursor-spacing="80" />
              <view class="edit-hint" :class="{ warning: editContentLength > 1000 }">
                <text>未保存内容会保留为本地草稿</text><text>{{ editContentLength }}/1000</text>
              </view>
              <view class="edit-actions">
                <button class="small-btn ghost" :disabled="saving" @click="cancelEdit">取消</button>
                <button class="small-btn primary" :disabled="saving" :loading="saving" @click="saveEdit(item)">保存</button>
              </view>
            </view>
            <view v-else class="read-card">
              <view class="card-heading" @click="toggleNote(item)">
                <view class="note-title">{{ item.title }}</view>
                <view class="expand-icon" :class="{ rotated: expandedId === item.id }">
                  <u-icon name="arrow-down" color="#be7479" size="15"></u-icon>
                </view>
              </view>
              <view class="note-time" @click="toggleNote(item)">{{ formatTime(item.updateTime) }} · {{ textLength(item.content) }} 字</view>
              <scroll-view class="body-scroll" :scroll-y="expandedId === item.id"
                :style="{ height: bodyHeight(item) + 'px' }" @click="toggleNote(item)">
                <text class="note-body" selectable>{{ item.content === '' ? '这篇记事本还没有正文' : item.content }}</text>
              </scroll-view>
              <view class="card-actions" :class="{ visible: expandedId === item.id }">
                <view class="text-action" @click="copyNote(item)">复制</view>
                <view class="text-action delete" @click="confirmDelete(item)">删除</view>
                <button class="small-btn primary" @click="startEdit(item)">编辑</button>
              </view>
            </view>
          </view>
        </view>
      </scroll-view>
      <button class="add-note" :disabled="saving || deleting" @click="createNewNote">
        <text class="plus">＋</text>新建记事本
      </button>
    </view>
    <!-- 测量正文的自然高度，让短卡片和长卡片都使用真实像素高度过渡。 -->
    <view class="measure-list">
      <view v-for="item in visibleNotes" :key="item.id" class="measure-body" :id="'measure-' + item.id">
        <text class="note-body">{{ item.content === '' ? '这篇记事本还没有正文' : item.content }}</text>
      </view>
    </view>
  </view>
</template>

<script>
import { deleteNote, getCategories, getNotes, updateNote } from '@/api/request/note'
import { requireLogin } from '@/utils/session'
import { getPageMetrics, backToHome } from '@/utils/page'
import { textLength, validateNote, sortNotes } from '@/utils/note'
import { readDraft, writeDraft, removeDraft } from '@/utils/draft'

export default {
  data() {
    const system = uni.getSystemInfoSync()
    return {
      metrics: getPageMetrics(),
      unit: system.windowWidth / 750,
      categoryId: '',
      categoryName: '我的记事本',
      notes: [],
      keyword: '',
      loading: false,
      loadError: '',
      expandedId: '',
      editingId: '',
      editTitle: '',
      editContent: '',
      saving: false,
      deleting: false,
      bodySizes: {},
      scrollTop: 0
    }
  },
  computed: {
    visibleNotes() {
      const keyword = this.keyword.trim().toLowerCase()
      return this.notes.filter(item => !keyword || (item.title + '\n' + item.content).toLowerCase().includes(keyword))
    },
    editContentLength() { return textLength(this.editContent) }
  },
  watch: {
    keyword() { this.$nextTick(this.measureBodies) },
    editTitle() { this.scheduleDraft() },
    editContent() { this.scheduleDraft() }
  },
  onLoad(options) {
    const id = String(options.categoryId || '')
    if (!/^[1-9]\d*$/.test(id)) {
      this.loadError = '分类链接无效，请返回首页重新选择'
      return
    }
    this.categoryId = id
  },
  onShow() {
    if (requireLogin() && this.categoryId && !this.editingId) this.loadNotes()
  },
  onHide() { this.persistEdit() },
  onUnload() {
    this.persistEdit()
    clearTimeout(this.draftTimer)
    clearTimeout(this.scrollTimer)
  },
  methods: {
    textLength,
    async loadNotes() {
      if (!this.categoryId || this.loading || this.saving || this.deleting || !requireLogin()) return
      if (this.editingId) {
        uni.showToast({ title: '请先保存或取消当前编辑', icon: 'none' })
        return
      }
      this.loading = true
      this.loadError = ''
      try {
        const [response, categories] = await Promise.all([getNotes(this.categoryId), getCategories()])
        const category = (categories.data || []).find(item => String(item.id) === this.categoryId)
        this.categoryName = category ? category.name : '我的记事本'
        this.notes = sortNotes((response.data || []).map(note => ({
          ...note, id: String(note.id), content: note.content || ''
        })))
        if (!this.notes.some(note => note.id === this.expandedId)) this.expandedId = ''
        this.$nextTick(this.measureBodies)
      } catch (error) {
        if (!error.silent) this.loadError = error.message
      } finally {
        this.loading = false
      }
    },
    measureBodies() {
      if (!this.visibleNotes.length) return
      const ids = this.visibleNotes.map(note => note.id)
      uni.createSelectorQuery().in(this).selectAll('.measure-body').boundingClientRect(rects => {
        const sizes = {}
        ;(rects || []).forEach((rect, index) => { sizes[ids[index]] = rect.height })
        this.bodySizes = sizes
      }).exec()
    },
    bodyHeight(item) {
      if (this.expandedId !== item.id) return 68 * this.unit
      return Math.min(Math.max(this.bodySizes[item.id] || 100 * this.unit, 160 * this.unit), 560 * this.unit)
    },
    cardHeight(item) {
      if (this.editingId === item.id) return 920 * this.unit
      if (this.expandedId === item.id) return this.bodyHeight(item) + 300 * this.unit
      return 238 * this.unit
    },
    toggleNote(item) {
      if (this.editingId || this.deleting) return
      this.expandedId = this.expandedId === item.id ? '' : item.id
      if (this.expandedId) this.bringCardIntoView(item.id)
    },
    bringCardIntoView(id) {
      clearTimeout(this.scrollTimer)
      this.scrollTimer = setTimeout(() => {
        const query = uni.createSelectorQuery().in(this)
        query.select('.note-scroll').boundingClientRect()
        query.select('#card-' + id).boundingClientRect()
        query.select('.note-scroll').scrollOffset()
        query.exec(result => {
          const [viewport, card, offset] = result || []
          if (!viewport || !card || !offset) return
          if (card.top < viewport.top + 16 || card.top > viewport.bottom - 100) {
            this.scrollTop = offset.scrollTop + card.top - viewport.top - 28 * this.unit
          }
        })
      }, 500)
    },
    startEdit(item) {
      if (this.editingId || this.deleting) return
      const draft = readDraft(this.categoryId, item.id)
      if (draft && (draft.title !== item.title || draft.content !== item.content)) {
        uni.showModal({
          title: '发现未保存的草稿',
          content: '要继续上次的编辑吗？',
          confirmText: '恢复草稿',
          cancelText: '使用原文',
          success: result => {
            if (result.confirm) this.openEditor(item, draft)
            else if (result.cancel) {
              removeDraft(this.categoryId, item.id)
              this.openEditor(item)
            }
          }
        })
      } else {
        this.openEditor(item)
      }
    },
    openEditor(item, draft) {
      this.expandedId = item.id
      this.editingId = item.id
      this.editTitle = draft ? draft.title : item.title
      this.editContent = draft ? draft.content : item.content
      this.bringCardIntoView(item.id)
    },
    scheduleDraft() {
      clearTimeout(this.draftTimer)
      if (this.editingId) this.draftTimer = setTimeout(this.persistEdit, 300)
    },
    persistEdit() {
      if (this.editingId) writeDraft(this.categoryId, this.editingId, this.editTitle, this.editContent)
    },
    closeEditor() {
      clearTimeout(this.draftTimer)
      this.editingId = ''
      this.editTitle = ''
      this.editContent = ''
    },
    cancelEdit() {
      if (this.saving) return
      const item = this.notes.find(note => note.id === this.editingId)
      if (item && (this.editTitle !== item.title || this.editContent !== item.content)) {
        uni.showModal({
          title: '放弃本次修改？',
          content: '未保存的修改和本地草稿将被清除，已保存的原文不变。',
          confirmText: '放弃修改',
          confirmColor: '#d76c79',
          success: result => {
            if (result.confirm) {
              removeDraft(this.categoryId, this.editingId)
              this.closeEditor()
            }
          }
        })
      } else {
        removeDraft(this.categoryId, this.editingId)
        this.closeEditor()
      }
    },
    async saveEdit(item) {
      if (this.saving) return
      const message = validateNote(this.editTitle, this.editContent)
      if (message) {
        uni.showToast({ title: message, icon: 'none' })
        return
      }
      this.saving = true
      this.persistEdit()
      try {
        const response = await updateNote({
          id: item.id, categoryId: this.categoryId,
          title: this.editTitle.trim(), content: this.editContent
        })
        removeDraft(this.categoryId, item.id)
        this.notes = sortNotes(this.notes.map(note => note.id === item.id
          ? { ...response.data, id: String(response.data.id), content: response.data.content || '' }
          : note))
        this.closeEditor()
        this.$nextTick(this.measureBodies)
        uni.showToast({ title: '已保存', icon: 'success' })
      } catch (error) {
        this.persistEdit()
        if (!error.silent) uni.showToast({ title: error.message, icon: 'none' })
      } finally {
        this.saving = false
      }
    },
    confirmDelete(item) {
      if (this.deleting || this.editingId) return
      uni.showModal({
        title: '删除记事本',
        content: '确定删除“' + item.title + '”吗？删除后不能在小程序中恢复。',
        confirmText: '删除',
        confirmColor: '#d76c79',
        success: async result => {
          if (!result.confirm || this.deleting) return
          this.deleting = true
          try {
            await deleteNote(item.id)
            this.notes = this.notes.filter(note => note.id !== item.id)
            removeDraft(this.categoryId, item.id)
            this.expandedId = ''
            uni.showToast({ title: '已删除', icon: 'success' })
          } catch (error) {
            if (!error.silent) uni.showToast({ title: error.message, icon: 'none' })
          } finally {
            this.deleting = false
          }
        }
      })
    },
    copyNote(item) {
      uni.setClipboardData({
        data: item.title + '\n' + item.content,
        fail: () => uni.showToast({ title: '复制失败，请重试', icon: 'none' })
      })
    },
    createNewNote() {
      if (this.editingId) {
        uni.showToast({ title: '请先保存或取消当前编辑', icon: 'none' })
        return
      }
      if (!this.categoryId) return
      uni.navigateTo({ url: '/pagesSub/note-editor/NoteEditor?categoryId=' + this.categoryId })
    },
    goBack() {
      if (this.saving) return
      this.persistEdit()
      backToHome()
    },
    formatTime(value) {
      return value ? String(value).replace('T', ' ').slice(0, 16) : ''
    }
  }
}
</script>

<style scoped lang="scss">
.note-page {
  height: 100vh; width: 100%; box-sizing: border-box; display: flex; flex-direction: column;
  background: linear-gradient(145deg, #fee3df, #fbd0d6); font-family: MyCustomFont, sans-serif; overflow: hidden;
}
.note-header { padding: 12rpx 36rpx 32rpx; display: flex; align-items: center; justify-content: space-between; flex-shrink: 0; color: #7e1e16; }
.header-side { width: 80rpx; height: 70rpx; display: flex; align-items: center; }
.header-center { text-align: center; max-width: 440rpx; }
.header-title { font-size: 38rpx; font-weight: bold; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.header-subtitle { margin-top: 8rpx; color: #bc7b80; font-size: 23rpx; }
.note-content {
  position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; box-sizing: border-box;
  padding: 28rpx 26rpx 160rpx; border-radius: 54rpx 54rpx 0 0; background: #fffaf8;
  padding-bottom: calc(160rpx + env(safe-area-inset-bottom));
}
.search-row { display: flex; align-items: center; background: #fceeea; border-radius: 26rpx; padding: 18rpx 26rpx; margin: 0 10rpx 8rpx; }
.search-row input { flex: 1; min-width: 0; color: #79514d; font-size: 26rpx; }
.clear-search, .refresh { margin-left: 16rpx; font-size: 24rpx; color: #b5757b; }
.note-scroll { width: 100%; flex: 1; min-height: 0; height: 0; }
.note-list { padding: 30rpx 12rpx 70rpx; }
.note-card {
  position: relative; margin-bottom: 28rpx; padding: 28rpx 28rpx; box-sizing: border-box; overflow: hidden;
  border: 2rpx solid #f5d5d0; border-radius: 32rpx; background: linear-gradient(145deg, #fffefa, #fff3f0);
  box-shadow: 0 10rpx 28rpx rgba(190, 111, 117, .1); transform-origin: center center;
  transition: height .48s cubic-bezier(.22,.8,.32,1), transform .48s cubic-bezier(.22,.8,.32,1), box-shadow .48s, margin .48s;
}
.note-card.expanded { z-index: 2; margin-top: -12rpx; margin-bottom: 40rpx; transform: scale(1.015) translateY(-8rpx); background: #fffdf9; box-shadow: 0 20rpx 48rpx rgba(179,87,95,.19); }
.note-card.editing { transform: scale(1.018) translateY(-12rpx); }
.card-heading { display: flex; align-items: center; justify-content: space-between; min-height: 48rpx; }
.note-title { flex: 1; min-width: 0; padding-right: 22rpx; color: #6f2d28; font-size: 34rpx; font-weight: bold; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.expand-icon { transition: transform .48s; }
.expand-icon.rotated { transform: rotate(180deg); }
.note-time { margin: 8rpx 0 20rpx; line-height: 32rpx; font-size: 22rpx; color: #b98f94; }
.body-scroll { transition: height .48s cubic-bezier(.22,.8,.32,1); overflow: hidden; }
.note-body { display: block; color: #79514d; font-size: 28rpx; line-height: 44rpx; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-all; }
.card-actions { display: flex; justify-content: flex-end; align-items: center; margin-top: 24rpx; padding-top: 20rpx; border-top: 2rpx solid #f6ded7; opacity: 0; pointer-events: none; transform: translateY(14rpx); transition: opacity .25s .1s, transform .35s .1s; }
.card-actions.visible { opacity: 1; pointer-events: auto; transform: translateY(0); }
.text-action { padding: 16rpx 20rpx; color: #b5757b; font-size: 25rpx; }
.text-action.delete { color: #bf6771; }
.small-btn { display: inline-flex; align-items: center; justify-content: center; min-width: 128rpx; font-size: 26rpx; line-height: 1.5; padding: 16rpx 26rpx; border-radius: 32rpx; box-sizing: border-box; margin: 0 0 0 16rpx; }
button::after { border: none; }
.primary { color: white; background: #ed858d; }
.ghost { color: #a65f64; background: #fff3f0; border: 2rpx solid #efc4c1; }
.inline-editor { animation: editor-in .38s ease both; }
@keyframes editor-in { from { opacity: 0; transform: translateY(18rpx); } to { opacity: 1; transform: translateY(0); } }
.edit-title { height: 76rpx; font-size: 32rpx; font-weight: bold; color: #652822; }
.card-divider { height: 2rpx; background: #f5d5d0; }
.edit-content { width: 100%; height: 410rpx; margin-top: 24rpx; font-size: 28rpx; line-height: 44rpx; color: #69433f; white-space: pre-wrap; }
.edit-hint { display: flex; justify-content: space-between; gap: 10rpx; color: #b88d93; font-size: 21rpx; margin: 16rpx 0 24rpx; }
.warning { color: #d64f63; }
.edit-actions { display: flex; justify-content: flex-end; }
.add-note { position: absolute; left: 10%; bottom: calc(28rpx + env(safe-area-inset-bottom)); width: 80%; border-radius: 32rpx; padding: 24rpx 0; line-height: 1.5; font-size: 30rpx; color: white; background: linear-gradient(to right,#f4a0a1,#ed828b); box-shadow: 0 12rpx 30rpx rgba(230,111,120,.25); }
.plus { margin-right: 16rpx; }
.state-text, .empty-state { padding: 140rpx 16rpx 20rpx; text-align: center; color: #ad777f; font-size: 28rpx; }
.empty-paper { width: 140rpx; height: 140rpx; display: flex; align-items: center; justify-content: center; margin: 0 auto 28rpx; background: #fff0ee; border-radius: 34rpx; }
.empty-tip { margin-top: 18rpx; font-size: 24rpx; color: #c0999d; }
.retry { margin: 24rpx auto; display: inline-block; background: #fff1f0; color: #a75d68; border-radius: 30rpx; font-size: 27rpx; }
.measure-list { position: absolute; left: 0; top: 0; width: 100%; pointer-events: none; visibility: hidden; z-index: -1; }
.measure-body { margin: 0 68rpx; }
</style>
