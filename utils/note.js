export const TITLE_LIMIT = 50
export const CONTENT_LIMIT = 1000

export function textLength(value) {
  return Array.from(value || '').length
}

export function validateNote(title, content) {
  if (!title || !title.trim()) return '请填写标题'
  if (textLength(title.trim()) > TITLE_LIMIT) return '标题不能超过50字'
  if (textLength(content) > CONTENT_LIMIT) return '正文不能超过1000字'
  return ''
}

export function sortNotes(notes) {
  return notes.slice().sort((a, b) => {
    const time = String(b.updateTime || '').localeCompare(String(a.updateTime || ''))
    if (time) return time
    return String(b.id).length - String(a.id).length || String(b.id).localeCompare(String(a.id))
  })
}
