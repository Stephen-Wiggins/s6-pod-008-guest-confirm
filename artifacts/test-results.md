# S6-POD-008 实测验证记录（真实命令与原始输出）

## 小程序 npm 组件构建（TDesign 9 个页面组件校验）

```bash
$ npm run build:npm
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 build:npm
> node scripts/build-npm.mjs

BUILT miniprogram_npm/tdesign-miniprogram (9 page components verified).
```

## TypeScript 类型检查

```bash
$ npm run typecheck
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 typecheck
> tsc --noEmit
```

## Jest 单元测试与覆盖率

```bash
$ npm run test:coverage
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 test:coverage
> jest --coverage

-----------------------|---------|----------|---------|---------|---------------------------------
File                   | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s               
-----------------------|---------|----------|---------|---------|---------------------------------
All files              |   90.52 |    73.23 |   96.15 |   92.37 |                                 
 mocks                 |   83.33 |       25 |     100 |   83.33 |                                 
  confirmationsMock.ts |   83.33 |       25 |     100 |   83.33 | 130,143,146,149                 
 pages/podcast/confirm |   92.02 |    71.69 |   96.42 |   95.42 |                                 
  index.ts             |   92.02 |    71.69 |   96.42 |   95.42 | 227,245,268,271-272,346,375,529 
 services              |   63.33 |    52.38 |   83.33 |   63.33 |                                 
  guestConfirmApi.ts   |   63.33 |    52.38 |   83.33 |   63.33 | 44,47-54,63,66,93-97            
 utils                 |   96.58 |    85.07 |     100 |   97.32 |                                 
  confirmValidation.ts |     100 |    77.27 |     100 |     100 | 21,58,108-114,122               
  timeFormat.ts        |   97.29 |    91.66 |     100 |   97.22 | 16                              
  tokenParser.ts       |    90.9 |    85.71 |     100 |   93.54 | 10,34                           
-----------------------|---------|----------|---------|---------|---------------------------------
PASS tests/confirmPage.test.ts
PASS tests/confirmValidation.test.ts

Test Suites: 2 passed, 2 total
Tests:       16 passed, 16 total
Snapshots:   0 total
Time:        0.378 s, estimated 1 s
Ran all test suites.
```

## 试听音频真实时长核验（自然中文神经双人语音示例，44.1kHz / 64kbps，与 `duration_sec = 104` 及 4 章节精确一致）

```bash
$ ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 miniprogram/assets/audio/fictional-episode-clip.mp3
```

```text
duration=104.248095
size=834499
```

## 静态合规审计（零境外 SDK / 零密钥 / 零联系方式 / 零全局播放器调用 / 音频资产存在）

```bash
$ npm run check:hygiene
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 check:hygiene
> node scripts/check-hygiene.mjs

HYGIENE CHECK PASSED (21 files scanned): zero overseas SDKs, zero hardcoded secrets, zero global player usage in confirm page, zero PII/contact info.
```

## 微信开发者工具真模拟器实拍（2.02.2612010 / SDK 3.18.2 / miniprogram-automator，0 控制台异常）

实测数据见 `artifacts/screenshots/overflow-check-report.json`：

```text
01-state-pending.png                        | 390x844 (iPhone 12/13 Pro)           | pageWidth=390 <= windowWidth=390 (overflowX=false, consoleExceptions=0) | allSelected=false, selectedCount=1, activeChapterId=ch-2
01b-state-pending-player.png                | 390x844 (iPhone 12/13 Pro, scroll=600)| pageWidth=390 <= windowWidth=390 (overflowX=false, consoleExceptions=0) | 下半屏章节列表 + 深色独立播放条 + 禁用提交栏
02-state-submitted.png                      | 390x844 (iPhone 12/13 Pro)           | pageWidth=390 <= windowWidth=390 (overflowX=false, consoleExceptions=0) | viewState=submitted
03-state-expired.png                        | 390x844 (iPhone 12/13 Pro)           | pageWidth=390 <= windowWidth=390 (overflowX=false, consoleExceptions=0) | viewState=expired (zero contact details)
04-responsive-375w-narrow.png               | 375x812 (375pt iPhone SE 同宽窄屏)    | pageWidth=375 <= windowWidth=375 (overflowX=false, consoleExceptions=0)
05-responsive-iphone-15-pro-max-430x932.png | 430x932 (iPhone 14/15 Pro Max)       | pageWidth=430 <= windowWidth=430 (overflowX=false, consoleExceptions=0)
06-validation-missing-comment.png           | 390x844 (iPhone 12/13 Pro)           | pageWidth=390 <= windowWidth=390 (overflowX=false, consoleExceptions=0) | blocked=false, 原生 Toast + 红框 + 红字提示
07-post-submit-result.png                   | 390x844 (iPhone 12/13 Pro)           | pageWidth=390 <= windowWidth=390 (overflowX=false, consoleExceptions=0) | submittedOk=true, viewState=result
CONSOLE_EXCEPTIONS: 0
```
