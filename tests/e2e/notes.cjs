/*
 * Run against the REAL WeChat developer tools, real backend and a disposable
 * test account already logged in. No application API or uni method is mocked.
 *
 * Required environment:
 *   UNI_AUTOMATOR_PATH = absolute directory of @dcloudio/uni-automator
 *   WECHAT_AUTOMATOR_ENDPOINT = ws://127.0.0.1:9420 (your actual automation port)
 *
 * HBuilderX's Automator.launch-only versions additionally require:
 *   WECHAT_CLI_PATH = absolute path to the installed WeChat cli.bat
 *   An existing HBuilderX AUTOMATION build, not an ordinary development build.
 *   unpackage/dist/dev/.automator/mp-weixin/.automator.json must match the
 *   installed uni-automator version. This script sets compile:false.
 *
 * Optional: UNI_CLI_PATH, UNI_PROJECT_PATH, UNI_AUTOMATOR_PORT, CLEANUP=1.
 * CLEANUP=1 deletes ONLY the two notes created here through the visible UI.
 * Confirm the native delete dialogs in developer tools when prompted.
 * Categories are retained because category deletion is not a supported action.
 *
 * Execute yourself from the frontend root: node tests/e2e/notes.cjs
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const net = require('node:net')
const path = require('node:path')

const projectRoot = path.resolve(process.env.UNI_PROJECT_PATH || path.join(__dirname, '../..'))
const stamp = new Date().toISOString().replace(/\D/g, '').slice(2, 17)
const categoryName = '测试' + stamp
const titleA = ('甲' + stamp).padEnd(50, '字')
const titleB = '乙' + stamp
const first = '  第一行 😀  \n\n  中间保留空格  '
const last = '\n末行  \n '
const contentA = first + '字'.repeat(1000 - Array.from(first + last).length) + last
const editedContent = '  编辑后的第一行 😀  \n\n    缩进与连续空格    \n最后一行  \n '
const contentB = '第二篇正文\n  同分类下独立保存  '
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const createdTitles = []
let program
let failures = 0

function requiredEnv(name) {
  const value = process.env[name]
  if (!value) throw new Error('请先设置环境变量 ' + name + '，然后自行运行脚本。')
  return value
}

async function until(label, check, timeout = 20000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const result = await check()
    if (result) return result
    await pause(100)
  }
  throw new Error('等待超时：' + label)
}

async function currentPage(expectedPath) {
  return until('页面 ' + expectedPath, async () => {
    const page = await program.currentPage()
    return page && page.path.replace(/^\//, '') === expectedPath ? page : false
  })
}

async function get(scope, selector) {
  return until('可见元素 ' + selector, () => scope.$(selector))
}

async function findCard(page, title) {
  const cards = await page.$$('.note-card')
  for (const card of cards) {
    const heading = await card.$('.note-title')
    if (heading && await heading.text() === title) return card
  }
  return null
}

async function cardByTitle(page, title) {
  return until('记事本卡片 ' + title, () => findCard(page, title))
}

async function findCategory(page, name) {
  const categories = await page.$$('.index-type')
  for (const category of categories) {
    if ((await (await get(category, '.category-name')).text()) === name) return category
  }
  return false
}

async function homeReady(page) {
  await until('首页分类请求完成', async () => {
    const loading = await page.data('loading')
    const loadError = await page.data('loadError')
    if (loadError) throw new Error('首页分类请求失败：' + loadError)
    if (loading !== false) return false
    if (await page.$('.state-text')) return false
    if (await page.$('.retry-button')) throw new Error('首页分类请求失败，请检查真实后端连接及账号会话。')
    return Boolean(await page.$('.category-scroll') || await page.$('.empty-state'))
  })
}

async function countCards(page, count) {
  await until(count + ' 张记事本卡片', async () => (await page.$$('.note-card')).length === count)
}

async function rect(element) {
  return { ...await element.offset(), ...await element.size() }
}

async function connect() {
  const modulePath = path.resolve(requiredEnv('UNI_AUTOMATOR_PATH'))
  const imported = require(modulePath)
  const automator = imported.default || imported
  const endpoint = new URL(requiredEnv('WECHAT_AUTOMATOR_ENDPOINT'))
  assert.equal(endpoint.protocol, 'ws:', '自动化端口必须使用 ws://')
  if (typeof automator.connect === 'function') {
    return automator.connect({ wsEndpoint: endpoint.href })
  }
  if (typeof imported.Automator !== 'function') {
    throw new Error('指定包未提供 connect 或 Automator；请核对 UNI_AUTOMATOR_PATH。')
  }
  assert.ok(['localhost', '127.0.0.1'].includes(endpoint.hostname), '本机 HBuilderX 版本只能连接本机开发者工具')
  assert.ok(endpoint.port, '请在 WECHAT_AUTOMATOR_ENDPOINT 中写明开发者工具自动化端口')
  // This HBuilderX version changes launch:false back to true if the port is
  // free. Refuse that case before calling it, so this script only attaches.
  await new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: endpoint.hostname, port: Number(endpoint.port) })
    socket.setTimeout(3000)
    socket.once('connect', () => { socket.destroy(); resolve() })
    socket.once('error', () => {
      socket.destroy()
      reject(new Error('开发者工具自动化端口尚未开启，请先自行打开对应项目和自动化端口。'))
    })
    socket.once('timeout', () => {
      socket.destroy()
      reject(new Error('连接开发者工具自动化端口超时，请检查 WECHAT_AUTOMATOR_ENDPOINT。'))
    })
  })
  const buildInfoPath = path.join(projectRoot, 'unpackage/dist/dev/.automator/mp-weixin/.automator.json')
  assert.ok(fs.existsSync(buildInfoPath), '缺少自动化编译产物：请先在 HBuilderX 中以自动化模式编译并打开微信开发者工具。脚本不会自行构建。')
  const info = JSON.parse(fs.readFileSync(buildInfoPath, 'utf8'))
  const installed = require(path.join(modulePath, 'package.json'))
  assert.equal(info.version, installed.version, '自动化编译产物与 UNI_AUTOMATOR_PATH 版本不匹配，请用同一 HBuilderX 重编译')
  const runtimePort = Number(new URL(info.wsEndpoint).port)
  assert.ok(runtimePort > 0, '自动化产物 wsEndpoint 缺少 runtime 端口')
  if (process.env.UNI_AUTOMATOR_PORT) {
    assert.equal(Number(process.env.UNI_AUTOMATOR_PORT), runtimePort, 'UNI_AUTOMATOR_PORT 必须与已有编译产物一致')
  }
  // The installed HBuilderX API has no connect(). With compile:false and
  // launch:false, launch() attaches to the open developer-tools project and
  // starts the runtime listener required by that package's documented API.
  return new imported.Automator().launch({
    platform: 'mp-weixin',
    projectPath: projectRoot,
    cliPath: process.env.UNI_CLI_PATH || path.resolve(modulePath, '../../..'),
    compile: false,
    port: runtimePort,
    timeout: 30000,
    'mp-weixin': {
      launch: false,
      port: Number(endpoint.port),
      executablePath: requiredEnv('WECHAT_CLI_PATH'),
      teardown: 'disconnect'
    }
  })
}

async function createNote(page, title, content) {
  await (await get(page, '.add-note')).tap()
  const editor = await currentPage('pagesSub/note-editor/NoteEditor')
  await (await get(editor, '.title-input')).input(title)
  await (await get(editor, '.content-input')).input(content)
  assert.equal(await (await get(editor, '.content-input')).value(), content)
  await until('新建字数更新', async () => (await (await get(editor, '.word-count')).text()) === Array.from(content).length + '/1000')
  await (await get(editor, '.save-button')).tap()
  page = await currentPage('pagesSub/note-list/NoteList')
  createdTitles.push(title)
  await cardByTitle(page, title)
  return page
}

async function cleanupNotes(page) {
  for (const title of createdTitles) {
    const card = await cardByTitle(page, title)
    const classes = await card.attribute('class')
    if (!/\bexpanded\b/.test(classes)) {
      await (await get(card, '.card-heading')).tap()
      await pause(600)
    }
    await (await get(card, '.text-action.delete')).tap()
    console.log('请在微信开发者工具原生弹窗中点击“删除”，仅清理本次创建的：' + title)
    await until('用户确认删除且卡片消失', async () => !await findCard(page, title), 60000)
  }
  await countCards(page, 0)
  assert.ok((await (await get(page, '.empty-state')).text()).includes('这里还是空白页'))
  console.log('已验证真实删除流程；本次两篇测试笔记已清理，测试分类保留。')
}

async function run() {
  assert.equal(Array.from(titleA).length, 50)
  assert.equal(Array.from(contentA).length, 1000)
  program = await connect()
  program.on('exception', () => { failures += 1 })
  const token = await program.callUniMethod('getStorageSync', 'token')
  const user = await program.callUniMethod('getStorageSync', 'userInfo')
  assert.ok(token && user && user.id, '请先在开发者工具中使用真实的专用测试账号登录；脚本不会注入身份或 token。')
  let page = await program.switchTab('/pages/index/Index')
  page = await currentPage('pages/index/Index')
  await homeReady(page)
  await get(page, '.add')
  await (await get(page, '.add')).tap()
  await (await get(page, '.category-form input')).input(categoryName)
  // Dialog is a real Vue custom component in the WeChat build.
  const dialog = await get(page, 'dialog')
  await (await get(dialog, '.dia-confirm')).tap()
  await (await until('新分类可见', () => findCategory(page, categoryName))).tap()
  page = await currentPage('pagesSub/note-list/NoteList')
  await until('真实分类与记事本请求完成', async () => {
    const heading = await page.$('.header-title')
    const loading = await page.data('loading')
    const loadError = await page.data('loadError')
    if (loadError) throw new Error('分类记事本请求失败：' + loadError)
    return loading === false && heading && await heading.text() === categoryName && !await page.$('.state-text')
  })
  assert.equal(await (await get(page, '.header-title')).text(), categoryName)
  assert.ok((await (await get(page, '.empty-state')).text()).includes('这里还是空白页'))

  page = await createNote(page, titleA, contentA)
  page = await createNote(page, titleB, contentB)
  await countCards(page, 2)
  const cards = await page.$$('.note-card')
  const cardRecords = []
  for (const current of cards) {
    cardRecords.push({
      title: await (await get(current, '.note-title')).text(),
      time: (await (await get(current, '.note-time')).text()).split(' · ')[0]
    })
  }
  assert.ok(cardRecords[0].time >= cardRecords[1].time, '列表应按可见更新时间倒序')
  assert.deepEqual(new Set(cardRecords.map(record => record.title)), new Set([titleA, titleB]))
  const targetTitle = cardRecords[1].title
  const targetContent = targetTitle === titleA ? contentA : contentB
  assert.equal(await (await get(await cardByTitle(page, titleA), '.note-body')).text(), contentA,
    '新建的 1000 字正文应原样保留空格、换行和 emoji')
  let card = cards[1]
  const before = await rect(card)
  await (await get(card, '.card-heading')).tap()
  await pause(80)
  const during = await rect(card)
  await pause(600)
  const expanded = await rect(card)
  assert.match(await card.attribute('class'), /\bexpanded\b/)
  assert.ok(expanded.height > before.height + 20, '第二张卡片展开后应明显变高')
  assert.ok(expanded.top < before.top - 1, '第二张卡片应向上延伸')
  assert.ok(expanded.top + expanded.height > before.top + before.height + 20, '第二张卡片应同时向下延伸')
  const duration = await card.style('transition-duration')
  assert.ok(String(duration).split(',').some(value => parseFloat(value) >= 0.4), '展开动画应保留至少 400ms 的缓慢过渡')
  const expandedTransform = await card.style('transform')
  console.log('第二张卡片真实尺寸变化：' + JSON.stringify({ before, during, expanded, duration }))
  assert.equal(await (await get(card, '.note-body')).text(), targetContent, '展开后的正文格式必须原样展示')

  await (await get(card, '.small-btn.primary')).tap()
  await pause(600)
  assert.match(await card.attribute('class'), /\bediting\b/)
  assert.ok((await rect(card)).height > expanded.height + 1, '原地编辑时卡片应进一步展开')
  assert.notEqual(await card.style('transform'), expandedTransform, '原地编辑应进一步放大卡片')
  const titleInput = await get(card, '.edit-title')
  const contentInput = await get(card, '.edit-content')
  assert.equal(await contentInput.value(), targetContent)
  await titleInput.input(titleA + '超')
  await (await get(card, '.edit-actions .primary')).tap()
  await pause(350)
  assert.ok(await card.$('.edit-title'), '51 字标题不能保存或退出编辑')
  assert.equal(await titleInput.value(), titleA + '超')
  await titleInput.input(targetTitle)
  await contentInput.input('😀'.repeat(1001))
  await until('超限字数可见', async () => (await (await get(card, '.edit-hint')).text()).includes('1001/1000'))
  await (await get(card, '.edit-actions .primary')).tap()
  await pause(350)
  assert.ok(await card.$('.edit-content'), '1001 字正文不能保存或退出编辑')
  assert.match(await card.attribute('class'), /\bediting\b/)
  await contentInput.input(editedContent)
  await (await get(card, '.edit-actions .primary')).tap()
  await until('编辑成功退出', async () => !await card.$('.inline-editor'))
  card = await cardByTitle(page, targetTitle)
  assert.equal(await (await get(card, '.note-body')).text(), editedContent)

  // Leave the page and return through a real category click. A fresh page
  // must fetch persisted data; it cannot reuse the optimistic edit result.
  await (await get(page, '.header-side')).tap()
  page = await currentPage('pages/index/Index')
  await homeReady(page)
  await (await until('回到本次分类', () => findCategory(page, categoryName))).tap()
  page = await currentPage('pagesSub/note-list/NoteList')
  card = await cardByTitle(page, targetTitle)
  assert.equal(await (await get(card, '.note-body')).text(), editedContent, '重新读取后格式必须仍然完整')
  await (await get(page, '.search-row input')).input(titleB)
  await countCards(page, 1)
  assert.equal(await (await get(await get(page, '.note-card'), '.note-title')).text(), titleB)
  await (await get(page, '.clear-search')).tap()
  await countCards(page, 2)
  assert.equal(failures, 0, '真实小程序运行时不应出现未捕获异常')
  console.log('通过：真实账号分类创建、多笔记、50/1000 字边界、第二张展开、原地编辑、超限拦截、格式持久化、搜索。')
  if (process.env.CLEANUP === '1') await cleanupNotes(page)
  else console.log('测试数据已保留：分类“' + categoryName + '”。下次可设置 CLEANUP=1 验证删除并清理当次创建的笔记。')
}

run().catch(async error => {
  process.exitCode = 1
  console.error(error.stack || error.message)
  console.error('本次测试分类：' + categoryName + '。失败时保留数据，便于检查。')
  if (program) {
    try {
      const output = path.join(__dirname, 'artifacts')
      fs.mkdirSync(output, { recursive: true })
      const screenshotPath = path.join(output, 'notes-failed-' + stamp + '.png')
      await program.screenshot({ path: screenshotPath })
      console.error('失败截图：' + screenshotPath)
    } catch (screenshotError) {
      console.error('截图不可用：' + screenshotError.message)
    }
  }
}).finally(async () => {
  if (program) await program.disconnect()
})
