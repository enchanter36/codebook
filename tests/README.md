# 本地验证脚本

这些脚本已添加到仓库，按你的要求没有运行测试、构建或应用。它们供你在本地执行；不能将“提供了脚本”视为“测试通过”。

## Node 单元测试

不需要增加依赖。建议使用 Node.js 20 或更新版本，在前端项目根目录执行：

```powershell
node --experimental-vm-modules --test tests/unit
```

`helpers/source.cjs` 通过 `vm.SourceTextModule` 直接加载项目现有的 `utils/note.js`、`utils/draft.js`、`utils/session.js` 和 `api/api.js`。只替换小程序宿主 `uni`、页面栈以及开发环境 URL，没有复制被测实现。

覆盖 Unicode 字数、标题 50/51 字、正文 1000/1001 字、连续空格和换行、更新时间倒序及大整数 ID、按用户/分类/笔记隔离的草稿、登录状态、请求与上传失败、HTTP/业务 401、旧请求不清除新会话、认证头、参数编码和上传 JSON 解析。

## 微信开发者工具真实页面验证

此脚本连接真正的小程序页面和本地后端，不 mock 登录、请求、数据库或页面。请使用专用测试账号，先自行启动后端、配置前端本地接口地址，并在微信开发者工具中完成真实登录。

前端使用 HBuilderX 内置 `@dcloudio/uni-automator`，没有增加项目依赖。先通过 HBuilderX 的自动化模式编译微信小程序，打开对应微信开发者工具项目并开启自动化端口。普通的“小程序运行”编译产物没有自动化 instrumentation，不能用于该脚本。

本机已安装版本只提供 `Automator.launch()`，不提供 `connect()`。脚本使用 `compile:false` 和 `launch:false` 附着到已打开的开发者工具，同时启动该版本所需的 runtime 监听，不自行构建。请先结束其他占用 runtime 端口的自动化进程，再运行脚本，保留开发者工具窗口。脚本退出仅断开连接，不关闭你的开发者工具。

先在项目根目录设置环境变量，路径和端口请替换为你实际的安装及自动化设置：

```powershell
$env:UNI_AUTOMATOR_PATH = 'D:\HBuilderX.3.8.12.20230817\HBuilderX\plugins\uniapp-cli\node_modules\@dcloudio\uni-automator'
$env:WECHAT_AUTOMATOR_ENDPOINT = 'ws://127.0.0.1:9420'
$env:WECHAT_CLI_PATH = 'C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat'
node tests/e2e/notes.cjs
```

脚本会读取 `unpackage/dist/dev/.automator/mp-weixin/.automator.json` 检查自动化编译器版本、取得 runtime 端口。`WECHAT_AUTOMATOR_ENDPOINT` 是开发者工具的自动化端口，不是后端端口，也不是 runtime 端口。`UNI_AUTOMATOR_PATH` 必须是包目录。若你的 HBuilderX 布局不同，可额外设置 `UNI_CLI_PATH` 为包含 `@dcloudio/vue-cli-plugin-uni` 依赖的 CLI 项目目录；`UNI_PROJECT_PATH` 可指定前端项目根目录。

验证路径：新建唯一测试分类 → 同分类新建两篇记事本 → 校验实际列表按更新时间倒序 → 点击实际第二张卡片并测量上下展开和缓慢过渡 → 原地编辑 → 拦截 51 字标题与 1001 字正文 → 正常保存 → 返回首页重新进入分类，验证后端持久化后的空格、换行 → 搜索与清除搜索。

脚本只操作自己创建的唯一测试分类和两篇测试笔记。默认保留测试数据，分类名会打印在控制台。设置以下选项后，会额外从可见页面点击删除，仅清理本次创建的两篇笔记：

```powershell
$env:CLEANUP = '1'
node tests/e2e/notes.cjs
```

删除使用真实原生确认弹窗。脚本提示后，请在开发者工具里点击“删除”，每个弹窗最多等待 60 秒；没有替换或绕过确认。分类删除暂不支持，所以测试分类保留。失败时保留数据，并尝试把页面截图写入 `tests/e2e/artifacts/`，同时输出具体失败断言；请结合开发者工具 Console、Network 和本地后端日志排查。
