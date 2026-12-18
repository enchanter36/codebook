<template>
  <view class="index" :style="{ paddingTop: metrics.topInset + 'px' }">
    <view class="index-title" :style="{ height: metrics.headerHeight + 'px' }">
      <view class="back"></view>
      <view class="index-title-text">我的分类</view>
      <view class="back"></view>
    </view>

    <view class="index-content">
      <view v-if="loading" class="state-text">分类正在赶来...</view>
      <view v-else-if="loadError" class="empty-state">
        <view>{{ loadError }}</view>
        <button class="retry-button" @click="getList">重新加载</button>
      </view>
      <view v-else-if="categories.length === 0" class="empty-state">
        <image src="/static/index/category.png"></image>
        <view>还没有分类，先新建一个吧</view>
      </view>
      <scroll-view v-else scroll-y class="category-scroll">
        <view class="index-scroll">
          <view
            class="index-type"
            v-for="item in categories"
            :key="item.id"
            hover-class="category-active"
            @click="openCategory(item)"
          >
            <view class="fc">
              <image src="/static/index/category.png"></image>
            </view>
            <view class="tc category-name">{{ item.name }}</view>
          </view>
        </view>
      </scroll-view>

      <button class="add" hover-class="add-active" :disabled="loading || submitting" @click="openAddDialog">
        <u-icon name="plus-circle-fill" color="#ffffff"></u-icon>
        <view class="ml20">新增分类</view>
      </button>
    </view>

    <Dialog
      v-if="addShow"
      title="新增分类"
      width="80%"
      :busy="submitting"
      @cancel="closeAddDialog"
      @confirm="submitCategory"
    >
      <view slot="content" class="category-form">
        <input
          v-model="categoryName"
          :maxlength="-1"
          focus
          placeholder="给分类起个名字"
          confirm-type="done"
          @confirm="submitCategory"
        />
        <view class="category-count">{{ categoryLength }}/20</view>
      </view>
    </Dialog>
  </view>
</template>

<script>
import { createCategory, getCategories } from '@/api/request/note'
import Dialog from '@/component/Dialog.vue'
import { requireLogin } from '@/utils/session'
import { getPageMetrics } from '@/utils/page'
import { textLength } from '@/utils/note'

export default {
  components: { Dialog },
  data() {
    return {
      categories: [],
      addShow: false,
      categoryName: '',
      loading: false,
      submitting: false,
      loadError: '',
      metrics: getPageMetrics()
    }
  },
  computed: {
    categoryLength() {
      return textLength(this.categoryName)
    }
  },
  onShow() {
    if (requireLogin()) this.getList()
  },
  methods: {
    async getList() {
      if (this.loading || !requireLogin()) return
      this.loading = true
      this.loadError = ''
      try {
        const res = await getCategories()
        this.categories = res.data || []
      } catch (error) {
        if (!error.silent) this.loadError = error.message
      } finally {
        this.loading = false
      }
    },
    openCategory(item) {
      uni.navigateTo({
        url: '/pagesSub/note-list/NoteList?categoryId=' + item.id
      })
    },
    openAddDialog() {
      if (this.loading || this.submitting) return
      this.categoryName = ''
      this.addShow = true
    },
    closeAddDialog() {
      if (this.submitting) return
      this.addShow = false
    },
    async submitCategory() {
      if (this.submitting) return
      const name = this.categoryName.trim()
      if (!name) {
        uni.showToast({ title: '请输入分类名称', icon: 'none' })
        return
      }
      if (textLength(name) > 20) {
        uni.showToast({ title: '分类名称不能超过20字', icon: 'none' })
        return
      }
      this.submitting = true
      try {
        const res = await createCategory(name)
        this.categories = this.categories.concat(res.data)
        this.loadError = ''
        this.addShow = false
        uni.showToast({ title: '分类已创建', icon: 'success' })
      } catch (error) {
        if (!error.silent) uni.showToast({ title: error.message, icon: 'none' })
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style scoped lang="scss">
.index {
  width: 100vw;
  height: 100vh;
  box-sizing: border-box;
  padding-top: 180rpx;
  background: linear-gradient(to right, #fee0e0, #fdd3d7);
  font-family: MyCustomFont, sans-serif;
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  &-title {
    height: 50rpx;
    padding: 0 40rpx;
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-shrink: 0;
    padding-bottom: 26rpx;

    &-text {
      font-size: 38rpx;
      font-weight: bold;
      color: #7e1e16;
    }
  }

  &-content {
    position: relative;
    width: 100vw;
    box-sizing: border-box;
    flex: 1;
    min-height: 0;
    background-color: white;
    border-top-right-radius: 60rpx;
    border-top-left-radius: 60rpx;
    padding: 30rpx 30rpx 150rpx;
  }

  &-scroll {
    display: grid;
    gap: 30rpx;
    grid-template-columns: repeat(3, 1fr);
    align-content: flex-start;
    padding: 8rpx 0 40rpx;
  }

  &-type {
    min-height: 220rpx;
    background: linear-gradient(to bottom, #fef6f1, #fed7d2);
    border-radius: 30rpx;
    box-shadow: 0 8rpx 24rpx rgba(255, 123, 156, 0.18);
    box-sizing: border-box;
    padding: 20rpx 10rpx;
    transition: transform 0.18s ease, opacity 0.18s ease;

    image {
      width: 130rpx;
      height: 130rpx;
    }
  }
}

.back {
  width: 100rpx;
}

.category-scroll {
  width: 100%;
  height: 100%;
}

.category-name {
  color: #7e1e16;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.category-active,
.add-active {
  transform: scale(0.96);
  opacity: 0.82;
}

.add {
  position: absolute;
  width: 80vw;
  left: 10vw;
  bottom: 36rpx;
  box-sizing: border-box;
  text-align: center;
  background-color: #fd9097;
  padding: 25rpx 0;
  border-radius: 30rpx;
  color: white;
  display: flex;
  justify-content: center;
  align-items: center;
  box-shadow: 0 10rpx 28rpx rgba(253, 144, 151, 0.3);
  transition: transform 0.18s ease, opacity 0.18s ease;
  font-size: 30rpx;
  line-height: 1.5;
}
.add::after { border: none; }
.add[disabled] { color: #fff; background: #e9b4b6; }

.state-text,
.empty-state {
  color: #b77d82;
  text-align: center;
  margin-top: 180rpx;
}

.empty-state image {
  width: 150rpx;
  height: 150rpx;
  opacity: 0.72;
  margin-bottom: 20rpx;
}

.category-form {
  margin-top: 40rpx;
  padding: 20rpx 24rpx 12rpx;
  border-radius: 24rpx;
  background: #fff8f7;
  border: 2rpx solid #f8d7d4;
}

.category-form input {
  height: 70rpx;
  color: #652822;
}

.category-count {
  text-align: right;
  color: #c99a9d;
  font-size: 22rpx;
}
.retry-button {
  display: inline-block;
  color: #ae5a64;
  background: #fff1f0;
  font-size: 28rpx;
  margin-top: 28rpx;
  border-radius: 28rpx;
}
.retry-button::after { border: none; }
</style>
