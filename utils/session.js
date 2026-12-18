let redirecting = false

export function sessionUser() {
  return uni.getStorageSync('userInfo') || null
}

export function saveSession(token, user) {
  uni.setStorageSync('token', token)
  if (user) uni.setStorageSync('userInfo', user)
}

export function clearSession() {
  uni.removeStorageSync('token')
  uni.removeStorageSync('userInfo')
}

export function goToLogin() {
  if (redirecting) return
  const pages = getCurrentPages()
  const current = pages[pages.length - 1]
  if (current && current.route === 'pages/login/Login') return
  redirecting = true
  uni.reLaunch({
    url: '/pages/login/Login',
    complete: () => { redirecting = false }
  })
}

export function requireLogin() {
  if (uni.getStorageSync('token') && sessionUser() && sessionUser().id) return true
  goToLogin()
  return false
}
