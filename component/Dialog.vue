<template>
   <view class="dia" @touchmove.stop.prevent>
       <view class="dia-content" :style="{width: width}" @click.stop>
         <view class="dia-title">{{title}}</view>
         <slot name="content"></slot>
         <view class="dia-btn">
           <button class="dia-cancel" :disabled="busy" @click="$emit('cancel')">{{cancelText}}</button>
           <button class="dia-confirm" :disabled="busy" :loading="busy" @click="$emit('confirm')">{{confirmText}}</button>
         </view>
       </view>
   </view>
</template>

<script>
export default {
  name: "Dialog",
  props:{
    busy: {
      type: Boolean,
      default: false
    },
    title:{
      type:String,
      default:"提示"
    },
    width:{
      type:String,
      default: "70%"
    },
    confirmText:{
      type:String,
      default: "确认"
    },
    cancelText:{
      type:String,
      default: "取消"
    },
  }
}
</script>

<style scoped lang="scss">
.dia{
  position: fixed;
  width: 100vw;
  height: 100vh;
  background-color: rgba(0,0,0,0.3);
  top: 0;
  left: 0;
  font-family: MyCustomFont, sans-serif;
  z-index: 100;
  &-content{
    background: #FEFDF9;
    border-radius: 50rpx;
    padding: 30rpx;
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%,-50%);
    box-shadow: none;
    /* 图同款外围粉色柔光阴影 */
    filter: drop-shadow(0 0 22rpx rgba(255, 175, 190, 0.22));
  }
  &-title{
    color: #7E1E16;
    font-size: 38rpx;
    font-weight: bold;
    text-align: center;
  }
  &-btn{
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 30rpx;
    gap: 30rpx;
  }
  .btn-common{
    flex: 1;
    border-radius: 50rpx;
    padding: 20rpx 0;
    text-align: center;
    line-height: 1.5;
    font-size: 30rpx;
    margin: 0;
    &::after { border: none; }
  }
  &-cancel{
    @extend .btn-common;
    border: 2rpx solid #FD9097;
    color: #882c34;
    background: #fff;
  }
  &-confirm{
    @extend .btn-common;
    background-color: #FD9097;
    color: #fff;
  }

}
</style>
