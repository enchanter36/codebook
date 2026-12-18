import request, { uploadFile } from '../api'

export function login(code) {
  return request({ url: '/user/login', method: 'GET', params: { code } })
}

export function getUserInfo() {
  return request({ url: '/user/getUserInfo', method: 'GET' })
}

export function getUserStats() {
  return request({ url: '/user/stats', method: 'GET' })
}

export function updateInfo(avatar, nickname) {
  return request({
    url: '/user/update',
    method: 'PUT',
    type: 'application/json',
    data: { avatar, nickname }
  })
}

export function uploadAvatar(filePath) {
  return uploadFile(filePath)
}
