const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const projectRoot = path.resolve(__dirname, '../../..')

// Load the application's actual ES modules. Only the uni runtime and the
// development URL are replaced; no implementation is copied into these tests.
function createRuntime(initialStorage = {}, overrides = {}) {
  const storage = new Map(Object.entries(initialStorage))
  const calls = { requests: [], uploads: [], redirects: [], toasts: [] }
  const uni = {
    getStorageSync: key => storage.get(key),
    setStorageSync: (key, value) => storage.set(key, value),
    removeStorageSync: key => storage.delete(key),
    request: options => calls.requests.push(options),
    uploadFile: options => calls.uploads.push(options),
    showToast: options => calls.toasts.push(options),
    reLaunch: options => {
      calls.redirects.push(options)
      if (options.complete) options.complete()
    },
    ...overrides
  }
  const context = vm.createContext({
    uni,
    getCurrentPages: () => [{ route: 'pages/index/Index' }],
    console
  })
  const cache = new Map()

  async function load(relativePath) {
    if (typeof vm.SourceTextModule !== 'function') {
      throw new Error('Use node --experimental-vm-modules --test tests/unit/*.test.cjs')
    }
    const filename = path.resolve(projectRoot, relativePath)
    const module = await getModule(filename)
    if (module.status !== 'evaluated') await module.evaluate()
    return module.namespace
  }

  async function getModule(filename) {
    if (cache.has(filename)) return cache.get(filename)
    if (filename === path.join(projectRoot, 'api', 'baseUrl.js')) {
      const module = new vm.SyntheticModule(['devBaseUrl'], function () {
        this.setExport('devBaseUrl', 'http://local.test/api')
      }, { context, identifier: filename })
      cache.set(filename, module)
      await module.link(() => { throw new Error('Unexpected URL module import') })
      return module
    }
    const module = new vm.SourceTextModule(fs.readFileSync(filename, 'utf8'), {
      context,
      identifier: filename
    })
    cache.set(filename, module)
    await module.link(async (specifier, referencingModule) => {
      const resolved = specifier.startsWith('@/')
        ? path.resolve(projectRoot, specifier.slice(2))
        : path.resolve(path.dirname(referencingModule.identifier), specifier)
      return getModule(path.extname(resolved) ? resolved : resolved + '.js')
    })
    return module
  }

  return { load, uni, storage, calls }
}

module.exports = { createRuntime }
