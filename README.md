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
│   ├── assets/audio/fictional-episode-clip.wav  # 本地合成测试试听音频
│   └── pages/podcast/confirm/
│       ├── index.json                    # 引入 TDesign 小程序组件（tdesign-miniprogram）
│       ├── index.wxml                    # 节目介绍、章节列表、独立播放条、三态与结果页视图
│       ├── index.wxss                    # 750rpx 响应式样式 + Safe Area 适配，无横向溢出
│       └── index.ts                      # 页面逻辑与页内独立 InnerAudioContext 播放器
├── tests/
│   ├── wxMock.ts                         # 微信 API mock（断言零调用全局 BackgroundAudioManager）
│   ├── confirmValidation.test.ts         # 校验、token/scene 解析与边界单元测试
│   └── confirmPage.test.ts               # 页面三态、未选完禁提交、空意见提示、重开只读与音频单测
├── preview/index.html                    # 等比 750rpx 视觉与无溢出核验页
├── scripts/
│   ├── capture-screenshots.mjs           # Headless Chrome 实拍 3 状态 + 双机型无溢出截图脚本
│   └── check-hygiene.mjs                 # 静态合规检查（零境外 SDK、零硬编码密钥、零联系方式）
└── artifacts/screenshots/                # 实测生成的 PNG 截图与溢出检查报告
```

## 核心功能与验收标准对照

1. **三态展示（`pending` / `submitted` / `expired`）**
   - `tok_pending_demo`：展示节目介绍（只读 `<rich-text>`）、章节列表（点击任意章节从该 `start_sec` 试听）、页内独立简易播放条（使用 `wx.createInnerAudioContext`，严禁接入全局 `BackgroundAudioManager`），三块分别提供「确认无误」与「需要修改（≤500 字）」。
   - `tok_submitted_demo`（及提交后再次打开原 `token`）：展示「已提交」只读视图，回显各块决定与修改意见，隐藏提交按钮。
   - `tok_expired_demo`：展示过期说明与「请联系工作人员重新发起」提示，页面**严格不展示任何联系方式**。
   - 截图产物：
     - `artifacts/screenshots/01-state-pending.png`
     - `artifacts/screenshots/02-state-submitted.png`
     - `artifacts/screenshots/03-state-expired.png`
2. **交互与表单校验**
   - 三块未全部选择时，底部「提交确认结果」按钮保持 `disabled` 不可点且拦截提交。
   - 任意一块选择「需要修改」但意见为空或仅空格时，点击提交不发出接口请求，弹出 Toast 提示并在对应区块下方显示红字错误提示，自动滚动定位至该区块。
   - 覆盖证据：全量 Jest 单元测试 + 截图 `artifacts/screenshots/06-validation-missing-comment.png`。
3. **双机型无溢出**
   - 采用 `750rpx` 弹性布局、`word-break: break-word`、`overflow-x: hidden` 与 `env(safe-area-inset-bottom)` 底部适配。
   - 实测在 **iPhone SE（375×667）** 与 **iPhone 15 Pro Max（430×932）** 尺寸下 `scrollWidth === innerWidth`（`overflowX: false`）：
     - `artifacts/screenshots/04-responsive-iphone-se-375x667.png`
     - `artifacts/screenshots/05-responsive-iphone-15-pro-max-430x932.png`
     - `artifacts/screenshots/overflow-check-report.json`

## 运行与测试方法

```bash
# 1. 安装依赖
npm install

# 2. TypeScript 严格类型检查
npm run typecheck

# 3. 运行全量 Jest 单元测试与覆盖率报告
npm run test:coverage

# 4. 运行静态合规检查（零境外 SDK / 零密钥 / 零联系方式 / 零全局播放器调用）
npm run check:hygiene

# 5. 使用本地 Chrome/Chromium 复现全部 6 张截图与双机型无溢出检测
npm run capture:screenshots
```

### 微信开发者工具预览步骤
1. 使用微信开发者工具导入项目根目录（`project.config.json` 已预置 3 个编译模式：`pending` / `submitted` / `expired`）。
2. 执行菜单「工具 → 构建 npm」编译 `tdesign-miniprogram`。
3. 在顶部编译条件切换 3 个 mock `token` 即可查看全部三种状态及点击章节试听效果。

## 后端接口对接说明

当前默认启用本地 mock（`MINI_USE_MOCK=true`）。接入真实后端时，在环境变量中配置：
- `MINI_USE_MOCK=false`
- `MINI_API_BASE_URL=https://<客户私有云域名>`

对应接口契约位于 `miniprogram/services/guestConfirmApi.ts`：
- `GET /api/mini/podcast/confirmations/{token}`：返回 `ConfirmationRecord`（含 `status: 'pending' | 'submitted' | 'expired'`、`episode`、`submission`、`submitted_at`、`expires_at` 及统一审计软删除字段）。
- `POST /api/mini/podcast/confirmations/{token}`：提交 `{ intro, chapters, audio }`（每项含 `decision: 'approve' | 'request_changes'` 与 `comment: string`），返回 `SubmitConfirmationResponse`。
