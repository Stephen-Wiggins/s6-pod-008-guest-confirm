# 【S6-POD-008】会员空间平台 · 嘉宾确认页（小程序前端）

实现微信小程序页面 `pages/podcast/confirm/index`，供创始人播客嘉宾通过订阅消息或员工发出的小程序码（携带 `token` 参数）核对节目介绍、章节列表与剪辑版本音频并提交确认意见。

## 目录结构

```text
.
├── miniprogram/
│   ├── app.json / app.ts / app.wxss / sitemap.json
│   ├── config/env.ts                     # 环境变量读取（MINI_API_BASE_URL / MINI_USE_MOCK）
│   ├── types/confirmation.ts             # 完整类型定义（含统一 UUID/org_id/site_id/软删除字段）
│   ├── utils/
│   │   ├── tokenParser.ts                # 兼容订阅消息 ?token= 与小程序码 ?scene= 参数解码
│   │   ├── confirmValidation.ts          # 三块必选校验、需要修改必填意见（≤500字）纯函数
│   │   └── timeFormat.ts                 # mm:ss 格式化与播放位置钳制
│   ├── mocks/confirmationsMock.ts        # 虚构测试数据，覆盖 pending / submitted / expired 三态
│   ├── services/guestConfirmApi.ts       # GET/POST /api/mini/podcast/confirmations/{token} 适配层
│   ├── assets/audio/fictional-episode-clip.mp3  # 神经语音合成 104 秒（01:44）双人自然中文播客 mock 试听音频（44.1kHz/64kbps，与 4 章节时间点精确一致）
│   └── pages/podcast/confirm/
│       ├── index.json                    # 引入 TDesign 小程序组件（tdesign-miniprogram）
│       ├── index.wxml                    # 节目介绍、章节列表、独立播放条、三态与结果页视图
│       ├── index.wxss                    # 750rpx 响应式样式 + Safe Area 适配，无横向溢出
│       └── index.ts                      # 页面逻辑与页内独立 InnerAudioContext 播放器
├── tests/
│   ├── wxMock.ts                         # 微信 API mock（断言零调用全局 BackgroundAudioManager）
│   ├── confirmValidation.test.ts         # 校验、token/scene 解析与边界单元测试
│   └── confirmPage.test.ts               # 页面三态、未选完禁提交、空意见提示、重开只读与音频单测
├── preview/index.html                    # 可选浏览器 750rpx H5 静态排版辅助预览页
├── scripts/
│   ├── build-npm.mjs                     # 构建并校验 miniprogram/miniprogram_npm/tdesign-miniprogram
│   ├── capture-screenshots.mjs           # 可选 H5 辅助截图脚本（输出到独立目录 artifacts/preview-screenshots/，不覆盖真模拟器截图）
│   └── check-hygiene.mjs                 # 静态合规检查（零境外 SDK、零硬编码密钥、零联系方式）
└── artifacts/screenshots/                # 微信开发者工具真模拟器实拍的 8 张原生 PNG 截图与溢出报告
```

## 核心功能与验收标准对照

1. **三态展示（`pending` / `submitted` / `expired`）**
   - `tok_pending_demo`：展示节目介绍（只读 `<rich-text>`）、章节列表（点击任意章节从该 `start_sec` 试听）、页内独立简易播放条（使用 `wx.createInnerAudioContext`，严禁接入全局 `BackgroundAudioManager`），三块分别提供「确认无误」与「需要修改（≤500 字）」。
   - `tok_submitted_demo`（及提交后再次打开原 `token`）：展示「已提交」只读视图，回显各块决定与修改意见，隐藏提交按钮。
   - `tok_expired_demo`：展示过期说明与「请联系工作人员重新发起」提示，页面**严格不展示任何联系方式**。
   - 截图产物（**全部由微信开发者工具 `2.02.2612010` / 基础库 `3.18.2` 官方真模拟器 + `miniprogram-automator` 实拍，零控制台异常**）：
     - `artifacts/screenshots/01-state-pending.png`（待确认态，未选完三块时提交按钮禁用）
     - `artifacts/screenshots/01b-state-pending-player.png`（待确认态下半屏：章节列表 + 页内独立深色播放条）
     - `artifacts/screenshots/02-state-submitted.png`（已提交只读视图）
     - `artifacts/screenshots/03-state-expired.png`（已过期态，零联系方式）
     - `artifacts/screenshots/07-post-submit-result.png`（提交成功后的结果页）
2. **交互与表单校验**
   - 三块未全部选择时，底部「提交确认结果」按钮保持 `disabled` 不可点且拦截提交。
   - 任意一块选择「需要修改」但意见为空或仅空格时，点击提交不发出接口请求，弹出 Toast 提示并在对应区块下方显示红字错误提示，自动滚动定位至该区块。
   - 覆盖证据：全量 Jest 单元测试 + 截图 `artifacts/screenshots/06-validation-missing-comment.png`。
3. **双机型无溢出**
   - 采用 `750rpx` 弹性布局、`word-break: break-word`、`overflow-x: hidden` 与 `env(safe-area-inset-bottom)` 底部适配。
   - 在微信开发者工具 `2.02.2612010` 真模拟器内置 **375pt 窄屏机型（iPhone 12/13 mini 375×812，与 iPhone SE 375pt 横向宽度一致）** 与 **iPhone 14/15 Pro Max（430×932）** 下均实测 `pageWidth === windowWidth`（`overflowX: false`、`consoleExceptions: 0`）：
     - `artifacts/screenshots/04-responsive-375w-narrow.png`
     - `artifacts/screenshots/05-responsive-iphone-15-pro-max-430x932.png`
     - `artifacts/screenshots/overflow-check-report.json`（覆盖全部 8 张原生截图）

## 运行与测试方法

```bash
# 1. 安装依赖并构建小程序 npm 组件（或使用微信开发者工具「工具 → 构建 npm」）
npm install
npm run build:npm

# 2. TypeScript 严格类型检查
npm run typecheck

# 3. 运行全量 Jest 单元测试与覆盖率报告
npm run test:coverage

# 4. 运行静态合规检查（零境外 SDK / 零密钥 / 零联系方式 / 零全局播放器调用）
npm run check:hygiene

# 5. （可选）运行 H5 辅助布局检查（输出至独立目录 artifacts/preview-screenshots/，不会覆盖真模拟器截图）
npm run capture:screenshots
```

### 微信开发者工具预览与原生复拍步骤
1. 使用微信开发者工具导入项目根目录（`project.config.json` 已开启 `"useCompilerPlugins": ["typescript"]` 并预置 3 个编译模式：`pending` / `submitted` / `expired`）。
2. **`appid` 说明**：`project.config.json` 中默认 `appid` 为占位值 `wx0000000000000000`，在微信开发者工具构建、真机预览或自动化复拍前，请替换为项目实际 AppID 或微信公众平台「测试号」。
3. **必做步骤**：先在项目根目录执行 `npm install && npm run build:npm`（或在微信开发者工具菜单执行「工具 → 构建 npm」），将 `tdesign-miniprogram` 构建至 `miniprogram/miniprogram_npm/`（构建产物不入库，克隆后需构建一次）。
4. 在顶部编译条件切换 3 个 mock `token` 即可查看全部三种状态及点击章节（`00:00` / `00:33` / `00:57` / `01:21`）试听 104 秒（`01:44`）神经中文双人播客示例音频的效果（注：音频由自然中文神经语音合成，仅用于前端试听与章节跳转演示；支持 ±15 秒快进快退与章节自动高亮联动）。
5. **原生模拟器复拍**：在微信开发者工具开启「设置 → 安全设置 → 服务端口」后，可通过微信官方 `miniprogram-automator` 连接项目并依次 `reLaunch` 三态路径、切换 375pt 窄屏与 `iPhone 14/15 Pro Max (430×932)` 复拍 `artifacts/screenshots/` 下的 8 张真模拟器截图。

## 后端接口与 S3-MINI 集成对接点

- **依赖工单**：`S3-MINI（会员小程序 v1）`。当前工程为可独立运行的页面模块与 mock 接口桩，合入主小程序仓库时：
  1. 将 `miniprogram/pages/podcast/confirm/`、`miniprogram/services/guestConfirmApi.ts`、`miniprogram/types/confirmation.ts`、`miniprogram/utils/`、`miniprogram/mocks/` 迁入主工程对应目录，并在主工程 `app.json` 注册 `"pages/podcast/confirm/index"`。
  2. 确保主工程已通过 `npm install tdesign-miniprogram` 并完成「构建 npm」。
  3. 订阅消息与小程序码落地参数统一走 `pages/podcast/confirm/index?token=<token>` 或扫码 `?scene=token%3D<token>`（已兼容单次/二次编码与 `t=` 简写）。
- **环境配置注入方式（`miniprogram/config/env.ts`）**：默认启用本地 mock（`useMock: true`）。接入真实私有云后端时支持两种标准方式（优先级从高到低）：
  1. **构建期环境变量注入**（CI / 打包插件替换 `process.env.MINI_USE_MOCK=false`、`process.env.MINI_API_BASE_URL=https://<客户私有云域名>`）；
  2. **微信运行时宿主注入（推荐在 S3-MINI 中使用）**：微信原生运行时无 `process.env`，可在主工程 `app.ts` 的 `App({ globalData: { envConfig: { useMock: false, apiBaseUrl: '...' } } })` 按 `wx.getAccountInfoSync().miniProgram.envVersion`（`develop`/`trial`/`release`）注入真实后端地址。
- **接口契约**（`miniprogram/services/guestConfirmApi.ts`）：
  - `GET /api/mini/podcast/confirmations/{token}`：返回 `ConfirmationRecord`（含 `status: 'pending' | 'submitted' | 'expired'`、`episode`、`submission`、`submitted_at`、`expires_at` 及统一 UUID / `org_id` / `site_id` / 审计软删除字段）；若服务端直接返回 HTTP `410`，页面自动进入「已过期」视图（零联系方式、不可提交）。
  - `POST /api/mini/podcast/confirmations/{token}`：请求头附带 `X-Idempotency-Key` 防止超时重试重复写入，请求体为 `{ intro, chapters, audio }`（每项含 `decision: 'approve' | 'request_changes'` 与 `comment: string`），返回 `SubmitConfirmationResponse`；HTTP `410` 自动切过期态、HTTP `409` 自动回拉只读已提交态。
