# 那个小本本

微信小程序记事本，前端使用 uni-app / Vue 2 / uView，后端使用 Spring Boot / MyBatis-Plus / MySQL。前端目录为本目录，后端目录为 D:/ideaProject/codebook。

## 当前功能

- 微信登录与退出，登录过期后重新登录。
- 首页查询、新建分类；同名分类校验，名称最多20字。
- 分类下创建多篇记事本；标题1至50字，正文0至1000字。
- 正文按 Unicode code point 计数：常见 emoji 算1字，空格、换行也计入；正文不会 trim，保留首尾空格、连续空格和空行。组合emoji可能包含多个code point。
- 笔记按更新时间倒序，时间相同时按ID倒序；本分类内搜索标题和正文。
- 点击卡片在原位置以约480ms上下展开，再点标题或正文收起；一次只展开一篇。长文在卡片内滚动，点击编辑继续原地展开成表单，取消有放弃确认。
- 新建与编辑自动保留本机草稿，按用户、分类、笔记隔离。返回后重新打开可恢复；成功保存或明确放弃时清除草稿。草稿不等于已同步到后端，卸载小程序或清除缓存会丢失草稿。
- 我的资料、分类/笔记/正文字数统计；修改昵称和头像。头像真实上传到后端，再保存为永久地址。
- 加载、空列表、搜索无结果、网络错误重试、重复提交保护和错误提示。

分类删除/重命名、图片笔记、富文本、多人共享未包含在当前版本中；这与此前确认的文字记事本范围一致。

## 本地启动

1. 按 D:/ideaProject/codebook/LOCAL_DEVELOPMENT.md 准备 MySQL、微信 AppID/AppSecret 和后端启动配置。首次数据库初始化用后端 sql/schema.sql；已有表不会自动迁移，不要清空现有数据库。
2. 用 HBuilderX 打开本目录，使用 Vue 2 编译器运行到微信开发者工具。微信 AppID 以 manifest.json 的 mp-weixin.appid 为准，必须与后端配置一致。
3. api/baseUrl.js 默认使用 http://localhost:8888。微信开发者工具连接本机后端可保留该值；真机调试请改为电脑局域网IP，并保证手机和电脑在同一网络。
4. 本地开发时，在微信开发者工具开启“不校验合法域名、web-view（业务域名）、TLS版本以及HTTPS证书”。这仅供本地调试。
5. 修改后重新编译，先微信登录再进入首页。H5 页面可用于查看样式，但微信登录需要在微信环境运行，没有添加绕过登录的开发入口。

可选：将 .env.example 复制为 .env.local，通过 VUE_APP_API_BASE_URL 覆盖API地址。如果使用的 HBuilderX 版本未加载环境变量，请直接修改 api/baseUrl.js 的本地回退地址。该地址同时用于拼接头像URL。

字体延续 MyCustomFont 优先、系统字体回退。H5 使用仓库内 static/font/fontStyle.ttf；小程序字体可选配置 VUE_APP_FONT_URL 为可访问的HTTPS字体地址，未配置时使用系统字体。原3.6MB字体已在微信打包忽略规则中排除，避免将字体直接打入主包；源文件仍保留。可选字体域名也需要符合微信字体加载配置。

## 由你执行测试

本轮按照你的安排，没有运行测试、构建、数据库脚本或应用；下面是交付给你的命令与检查步骤，并非已通过的结果。

在前端目录，使用支持 node:test 的 Node.js 版本：

~~~powershell
node --experimental-vm-modules --test tests/unit
~~~

单元测试加载真实源码，使用模拟的 uni 平台边界，检查字数、排序、原文不变、草稿隔离、请求失败、上传响应及旧请求不清新会话。没有新增测试依赖。

后端目录：

~~~powershell
.\mvnw.cmd test
.\mvnw.cmd verify
~~~

微信真实页面自动化入口为 tests/e2e/notes.cjs，连接你已登录、已编译并开启自动化端口的小程序。它会创建一个唯一测试分类和两篇测试笔记；不会自动登录、编译、启动后端或删除你的原有数据。具体连接参数以脚本说明和 tests/README.md 为准。

## 页面验收清单

1. 未登录进入首页跳到登录；微信登录失败显示原因且可重试，快速连点不重复提交；退出取消保持会话，确认后回到登录页。
2. 新建分类，检查空名称、20/21字、重复名称；含中文、百分号的名称进入分类后正常显示。
3. 同分类新建两篇笔记，确认数量、标题、更新时间排序；1000字可保存，1001字不能保存，50/51字标题边界一致，emoji计数与后端一致。
4. 正文输入首尾空格、连续空格、多行和空行，保存后重新进入，查看和编辑时逐字一致；大量换行可以在展开卡片内滚动到末尾。
5. 点击第二篇，观察卡片向上、向下缓慢延伸及下方内容被推动；切换另一篇、反复展开收起、原地编辑及取消动作正常。
6. 新建或编辑后返回，再次进入恢复草稿；保存后不再提示旧草稿；取消修改确认后恢复原文；输入后立即保存碰到登录过期仍保留提交前草稿。
7. 搜索标题和正文，空结果显示专门提示；断网加载错误可重试，断网保存失败保留表单且可再次提交。
8. 删除笔记先取消再确认，核对列表与个人统计；使用另一个微信账号不能访问前一个账号的数据或草稿。
9. 修改昵称（空、20/21字、emoji）、选择头像、保存，再刷新和重新登录确认资料仍在；上传失败保留选择，资料保存失败再次提交不重复上传。
10. 小屏设备、刘海屏、安全区、软键盘弹出时，检查返回/保存按钮可操作、长文可滚动；资料页返回时对未保存变更有确认。

## 主要改动位置

- 页面：pages/index/Index.vue、pages/login/Login.vue、pages/mine/Mine.vue、pagesSub/note-list/NoteList.vue、pagesSub/note-editor/NoteEditor.vue、pagesSub/update-info/UpdateInfo.vue。
- 通用逻辑：api/api.js、api/baseUrl.js、api/request/user.js、utils/session.js、utils/note.js、utils/draft.js、utils/page.js。
- 样式与配置：component/Dialog.vue、App.vue、pages.json、manifest.json、project.config.json、.env.example。
- 测试：tests/unit/、tests/e2e/。
- 后端改动与启动配置见 D:/ideaProject/codebook/LOCAL_DEVELOPMENT.md。

静态检查：本轮已阅读相关代码并检查前端已跟踪文件的 git diff --check。前端原本存在大量未提交/未跟踪文件，这些内容均保留；后端目录当前无 .git，采用逐文件审查。静态审查不能代替你本地的编译和真实微信页面测试。
