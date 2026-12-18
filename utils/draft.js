import { sessionUser } from './session'

let storageWarningShown = false

function storageWarning() {
  if (storageWarningShown) return
  storageWarningShown = true
  uni.showToast({ title: '本地草稿存储不可用，请及时保存到记事本', icon: 'none' })
}

function draftKey(categoryId, noteId) {
  const user = sessionUser()
  return user && user.id ? 'note-draft:' + user.id + ':' + categoryId + ':' + (noteId || 'new') : null
}

export function readDraft(categoryId, noteId) {
  const key = draftKey(categoryId, noteId)
  if (!key) return null
  try {
    const draft = uni.getStorageSync(key)
    return draft && typeof draft.title === 'string' && typeof draft.content === 'string' ? draft : null
  } catch (error) {
    storageWarning()
    return null
  }
}

export function writeDraft(categoryId, noteId, title, content) {
  const key = draftKey(categoryId, noteId)
  if (!key) return false
  try {
    uni.setStorageSync(key, { title, content, savedAt: Date.now() })
    return true
  } catch (error) {
    storageWarning()
    return false
  }
}

export function removeDraft(categoryId, noteId) {
  const key = draftKey(categoryId, noteId)
  if (!key) return
  try {
    uni.removeStorageSync(key)
  } catch (error) {
    storageWarning()
  }
}
