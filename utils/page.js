export function getPageMetrics() {
  const system = uni.getSystemInfoSync()
  let topInset = system.statusBarHeight || 20
  let headerHeight = 48
  // #ifdef MP-WEIXIN
  const capsule = uni.getMenuButtonBoundingClientRect()
  if (capsule && capsule.height) {
    headerHeight = (capsule.top - topInset) * 2 + capsule.height
  }
  // #endif
  return { topInset, headerHeight, bottomInset: system.safeAreaInsets ? system.safeAreaInsets.bottom : 0 }
}

export function backToHome() {
  if (getCurrentPages().length > 1) {
    uni.navigateBack()
  } else {
    uni.switchTab({ url: '/pages/index/Index' })
  }
}
