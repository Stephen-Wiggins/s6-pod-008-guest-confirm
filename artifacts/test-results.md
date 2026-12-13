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
All files              |   88.04 |    68.75 |   90.19 |   89.84 |                                 
 mocks                 |   83.33 |       25 |     100 |   83.33 |                                 
  confirmationsMock.ts |   83.33 |       25 |     100 |   83.33 | 130,143,146,149                 
 pages/podcast/confirm |   91.93 |    71.69 |   96.42 |   95.34 |                                 
  index.ts             |   91.93 |    71.69 |   96.42 |   95.34 | 218,236,259,262-263,337,366,520 
 services              |      40 |    19.04 |   33.33 |      40 |                                 
  guestConfirmApi.ts   |      40 |    19.04 |   33.33 |      40 | 31-54,63,66,72,93-97            
 utils                 |   96.11 |     83.6 |     100 |   96.96 |                                 
  confirmValidation.ts |     100 |    77.27 |     100 |     100 | 21,58,108-114,122               
  timeFormat.ts        |   95.65 |    88.88 |     100 |   95.65 | 16                              
  tokenParser.ts       |    90.9 |    85.71 |     100 |   93.54 | 10,34                           
-----------------------|---------|----------|---------|---------|---------------------------------
PASS tests/confirmPage.test.ts
PASS tests/confirmValidation.test.ts

Test Suites: 2 passed, 2 total
Tests:       14 passed, 14 total
Snapshots:   0 total
Time:        1.296 s
Ran all test suites.
```

## 试听音频真实时长核验（双人中文人声合成示例，与 `duration_sec = 92` 及 4 章节精确一致）

```bash
$ ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 miniprogram/assets/audio/fictional-episode-clip.mp3
```

```text
duration=92.089887
size=461027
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

## Headless Chrome 实拍 7 张视口截图 + 双机型无溢出验证（按 750rpx = 100vw）

```bash
$ npm run capture:screenshots
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 capture:screenshots
> node scripts/capture-screenshots.mjs

CAPTURED 01-state-pending.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 462744 bytes
CAPTURED 02-state-submitted.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 424560 bytes
CAPTURED 03-state-expired.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 53617 bytes
CAPTURED 04-responsive-iphone-se-375x667.png | 375x667 | scrollWidth=375 <= innerWidth=375 (overflowX=false) | 439639 bytes
CAPTURED 05-responsive-iphone-15-pro-max-430x932.png | 430x932 | scrollWidth=430 <= innerWidth=430 (overflowX=false) | 511992 bytes
CAPTURED 06-validation-missing-comment.png | 375x667 | scrollWidth=375 <= innerWidth=375 (overflowX=false) | 481372 bytes
CAPTURED 07-post-submit-result.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 101844 bytes
ALL 7 SCREENSHOTS CAPTURED & ZERO-OVERFLOW VERIFIED.
```
