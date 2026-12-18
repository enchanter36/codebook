const test = require('node:test')
const assert = require('node:assert/strict')
const { createRuntime } = require('./helpers/source.cjs')

test('Unicode code points: content accepts 1000 and rejects 1001; title accepts 50 and rejects 51', async () => {
  const note = await createRuntime().load('utils/note.js')
  assert.equal(note.TITLE_LIMIT, 50)
  assert.equal(note.CONTENT_LIMIT, 1000)
  assert.equal(note.textLength('中😀\n '), 4)
  assert.equal(note.validateNote('😀'.repeat(50), '😀'.repeat(1000)), '')
  assert.equal(note.validateNote('😀'.repeat(51), ''), '标题不能超过50字')
  assert.equal(note.validateNote('标题', '😀'.repeat(1001)), '正文不能超过1000字')
  assert.equal(note.validateNote('字'.repeat(50), '字'.repeat(1000)), '')
  assert.equal(note.validateNote('字'.repeat(51), ''), '标题不能超过50字')
  assert.equal(note.validateNote('标题', '字'.repeat(1001)), '正文不能超过1000字')
})

test('validation permits empty body and retains all spaces, blank lines and trailing newlines', async () => {
  const { validateNote, textLength } = await createRuntime().load('utils/note.js')
  const content = '  第一行  \n\n  第二行 😀 \n  \n'
  const original = content
  assert.equal(validateNote('  标题  ', content), '')
  assert.equal(content, original)
  assert.equal(textLength(content), Array.from(content).length)
  assert.equal(validateNote('标题', ''), '')
  assert.equal(validateNote('标题', ' '.repeat(1001)), '正文不能超过1000字')
  assert.equal(validateNote('标题', '\n'.repeat(1001)), '正文不能超过1000字')
  assert.equal(validateNote(' \n\t ', content), '请填写标题')
  assert.equal(validateNote('', content), '请填写标题')
})

test('sortNotes orders newest first and compares large string IDs without numeric precision loss', async () => {
  const { sortNotes } = await createRuntime().load('utils/note.js')
  const notes = [
    { id: '9007199254740992', updateTime: '2026-10-26T09:00:00' },
    { id: '10', updateTime: '2026-10-27T09:00:00' },
    { id: '9007199254740993', updateTime: '2026-10-26T09:00:00' },
    { id: '9', updateTime: '2026-10-27T09:00:00' },
    { id: '1' }
  ]
  const original = notes.slice()
  const result = sortNotes(notes)
  assert.equal(result.map(note => note.id).join(','), '10,9,9007199254740993,9007199254740992,1')
  assert.notStrictEqual(result, notes)
  assert.deepEqual(notes, original)
  assert.strictEqual(result[0], notes[1])
})
