const test = require('node:test')
const assert = require('node:assert/strict')
const { createRuntime } = require('./helpers/source.cjs')

async function setup() {
  const runtime = createRuntime({ token: 'session-a', userInfo: { id: 'alice' } })
  const api = await runtime.load('api/api.js')
  return { ...runtime, request: api.default, uploadFile: api.uploadFile }
}

test('request builds auth/JSON headers and URL-encoded query; payload formatting is unchanged', async () => {
  const runtime = await setup()
  const data = { title: '标题', content: '  首行  \n\n末行😀\n ' }
  const pending = runtime.request({
    url: '/note/create?source=test', method: 'POST', data,
    params: { categoryId: '9007199254740993', keyword: '空 格&问?', zero: 0, omit: null, missing: undefined }
  })
  const sent = runtime.calls.requests[0]
  assert.equal(sent.url, 'http://local.test/api/note/create?source=test&categoryId=9007199254740993&keyword=%E7%A9%BA%20%E6%A0%BC%26%E9%97%AE%3F&zero=0')
  assert.equal(sent.header.Authorization, 'session-a')
  assert.equal(sent.header['Content-Type'], 'application/json')
  assert.equal(sent.method, 'POST')
  assert.equal(sent.timeout, 15000)
  assert.strictEqual(sent.data, data)
  const body = { success: true, code: 200, data }
  sent.success({ statusCode: 200, data: body })
  assert.strictEqual(await pending, body)
  assert.equal(sent.data.content, '  首行  \n\n末行😀\n ')
})

test('anonymous request omits Authorization and honors explicit content type', async () => {
  const runtime = await setup()
  runtime.storage.delete('token')
  const pending = runtime.request({ url: '/user/login', type: 'application/x-www-form-urlencoded' })
  const sent = runtime.calls.requests[0]
  assert.equal(sent.method, 'GET')
  assert.equal(Object.hasOwn(sent.header, 'Authorization'), false)
  assert.equal(sent.header['Content-Type'], 'application/x-www-form-urlencoded')
  sent.success({ statusCode: 200, data: { success: true, code: 200 } })
  assert.equal((await pending).success, true)
})

test('network failure rejects, so page loading and saving can settle', async () => {
  const runtime = await setup()
  const pending = runtime.request({ url: '/note/list' })
  const rejected = assert.rejects(pending, error => {
    assert.equal(error.code, 'NETWORK')
    assert.equal(error.message, '连接失败，请检查网络和后端地址')
    return true
  })
  runtime.calls.requests[0].fail({ errMsg: 'request:fail timeout' })
  await rejected
})

for (const body of ['unauthorized', '{not-json', { success: false, message: 'expired' }]) {
  test('HTTP 401 expires current session even when response is ' + (typeof body === 'string' ? body : 'an object'), async () => {
    const runtime = await setup()
    const pending = runtime.request({ url: '/note/list' })
    const rejected = assert.rejects(pending, error => error.code === 401 && error.silent === true)
    runtime.calls.requests[0].success({ statusCode: 401, data: body })
    await rejected
    assert.equal(runtime.storage.has('token'), false)
    assert.equal(runtime.storage.has('userInfo'), false)
    assert.equal(runtime.calls.redirects.length, 1)
  })
}

for (const body of [{ success: false, code: 401 }, JSON.stringify({ success: false, code: '401' })]) {
  test('business 401 in ' + typeof body + ' clears current session and rejects silently', async () => {
    const runtime = await setup()
    const pending = runtime.request({ url: '/note/list' })
    const rejected = assert.rejects(pending, error => error.code === 401 && error.silent === true)
    runtime.calls.requests[0].success({ statusCode: 200, data: body })
    await rejected
    assert.equal(runtime.storage.has('token'), false)
    assert.equal(runtime.storage.has('userInfo'), false)
    assert.equal(runtime.calls.redirects.length, 1)
  })
}

test('business failure, non-2xx, and malformed success body all reject with useful errors', async () => {
  const cases = [
    [{ statusCode: 200, data: { success: false, code: 400, message: '正文不能超过1000字' } }, 400, '正文不能超过1000字'],
    [{ statusCode: 500, data: { success: true, code: 500, message: '服务器错误' } }, 500, '服务器错误'],
    [{ statusCode: 200, data: '<html>not JSON</html>' }, 200, '服务返回格式异常，请稍后重试'],
    [{ statusCode: 200, data: null }, 200, '请求失败，请稍后重试']
  ]
  for (const [response, code, message] of cases) {
    const runtime = await setup()
    const pending = runtime.request({ url: '/note/list' })
    const rejected = assert.rejects(pending, error => error.code === code && error.message === message)
    runtime.calls.requests[0].success(response)
    await rejected
    assert.equal(runtime.storage.get('token'), 'session-a')
  }
})

for (const response of [
  { statusCode: 401, data: 'expired' },
  { statusCode: 200, data: { success: false, code: 401 } },
  { statusCode: 200, data: { success: true, code: 200, data: ['old data'] } }
]) {
  test('stale request cannot clear a newer login or deliver old account data (' + response.statusCode + '/' + (response.data.code || 'text') + ')', async () => {
    const runtime = await setup()
    const pending = runtime.request({ url: '/note/list' })
    const rejected = assert.rejects(pending, error => error.code === 401 && error.silent === true)
    runtime.storage.set('token', 'session-b')
    runtime.storage.set('userInfo', { id: 'bob' })
    runtime.calls.requests[0].success(response)
    await rejected
    assert.equal(runtime.storage.get('token'), 'session-b')
    assert.equal(runtime.storage.get('userInfo').id, 'bob')
    assert.equal(runtime.calls.redirects.length, 0)
  })
}

test('upload sends auth without forcing a multipart Content-Type and parses JSON response', async () => {
  const runtime = await setup()
  const pending = runtime.uploadFile('/local/avatar.jpg')
  const upload = runtime.calls.uploads[0]
  assert.equal(upload.url, 'http://local.test/api/user/avatar')
  assert.equal(upload.filePath, '/local/avatar.jpg')
  assert.equal(upload.name, 'file')
  assert.equal(upload.timeout, 30000)
  assert.equal(upload.header.Authorization, 'session-a')
  assert.equal(Object.hasOwn(upload.header, 'Content-Type'), false)
  upload.success({ statusCode: 200, data: '{"success":true,"code":200,"data":"/avatar/example.jpg"}' })
  assert.equal((await pending).data, '/avatar/example.jpg')
})

test('upload network failure rejects and a stale upload cannot remove a new session', async () => {
  const runtime = await setup()
  let pending = runtime.uploadFile('/local/avatar.jpg')
  let rejected = assert.rejects(pending, error => error.code === 'NETWORK')
  runtime.calls.uploads[0].fail()
  await rejected
  pending = runtime.uploadFile('/local/avatar.jpg')
  rejected = assert.rejects(pending, error => error.code === 401 && error.silent)
  runtime.storage.set('token', 'session-b')
  runtime.storage.set('userInfo', { id: 'bob' })
  runtime.calls.uploads[1].success({ statusCode: 401, data: 'expired' })
  await rejected
  assert.equal(runtime.storage.get('token'), 'session-b')
  assert.equal(runtime.storage.get('userInfo').id, 'bob')
  assert.equal(runtime.calls.redirects.length, 0)
})
