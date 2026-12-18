import { devBaseUrl as baseUrl } from './baseUrl'
import { clearSession, goToLogin } from '@/utils/session'

function requestError(message, code, silent = false) {
  const error = new Error(message)
  error.code = code
  error.silent = silent
  return error
}

function parseResponse(response, requestToken) {
  if (requestToken && requestToken !== uni.getStorageSync('token')) {
    throw requestError('会话已切换，请重新加载', 401, true)
  }
  let body = response.data
  if (response.statusCode === 401) {
    if (requestToken === (uni.getStorageSync('token') || '')) {
      clearSession()
      goToLogin()
    }
    throw requestError('登录已过期，请重新登录', 401, true)
  }
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch (error) {
      throw requestError('服务返回格式异常，请稍后重试', response.statusCode)
    }
  }
  const code = body && Number(body.code)
  if (code === 401) {
    // 旧请求过期时，不能清除用户刚刚建立的新会话。
    if (requestToken === (uni.getStorageSync('token') || '')) {
      clearSession()
      goToLogin()
    }
    throw requestError('登录已过期，请重新登录', 401, true)
  }
  if (response.statusCode < 200 || response.statusCode >= 300 || !body || body.success !== true) {
    throw requestError((body && body.message) || '请求失败，请稍后重试', code || response.statusCode)
  }
  return body
}

export default function request(options) {
  const token = uni.getStorageSync('token') || ''
  const header = { 'Content-Type': options.type || 'application/json' }
  if (token) header.Authorization = token
  const query = Object.keys(options.params || {})
    .filter(key => options.params[key] !== undefined && options.params[key] !== null)
    .map(key => encodeURIComponent(key) + '=' + encodeURIComponent(options.params[key]))
    .join('&')
  const separator = options.url.includes('?') ? '&' : '?'
  return new Promise((resolve, reject) => {
    uni.request({
      url: baseUrl + options.url + (query ? separator + query : ''),
      method: options.method || 'GET',
      data: options.data || {},
      header,
      timeout: 15000,
      success: response => {
        try {
          resolve(parseResponse(response, token))
        } catch (error) {
          reject(error)
        }
      },
      fail: () => reject(requestError('连接失败，请检查网络和后端地址', 'NETWORK'))
    })
  })
}

export function uploadFile(filePath) {
  const token = uni.getStorageSync('token') || ''
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: baseUrl + '/user/avatar',
      filePath,
      name: 'file',
      header: { Authorization: token },
      timeout: 30000,
      success: response => {
        try {
          resolve(parseResponse(response, token))
        } catch (error) {
          reject(error)
        }
      },
      fail: () => reject(requestError('头像上传失败，请检查网络后重试', 'NETWORK'))
    })
  })
}
