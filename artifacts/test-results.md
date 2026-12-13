# S6-POD-008 实测验证记录（真实命令与原始输出）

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
All files              |   87.73 |    68.39 |   89.79 |   89.32 |                                 
 mocks                 |   83.33 |       25 |     100 |   83.33 |                                 
  confirmationsMock.ts |   83.33 |       25 |     100 |   83.33 | 130,143,146,149                 
 pages/podcast/confirm |   92.17 |    73.19 |   96.29 |   95.18 |                                 
  index.ts             |   92.17 |    73.19 |   96.29 |   95.18 | 210,228,251,254-255,315,337,491 
 services              |      40 |    19.04 |   33.33 |      40 |                                 
  guestConfirmApi.ts   |      40 |    19.04 |   33.33 |      40 | 31-54,63,66,72,93-97            
 utils                 |   95.69 |    82.69 |     100 |   96.62 |                                 
  confirmValidation.ts |     100 |    77.27 |     100 |     100 | 21,58,108-114,122               
  timeFormat.ts        |    92.3 |    88.88 |     100 |    92.3 | 16                              
  tokenParser.ts       |    90.9 |    85.71 |     100 |   93.54 | 10,34                           
-----------------------|---------|----------|---------|---------|---------------------------------
PASS tests/confirmPage.test.ts
PASS tests/confirmValidation.test.ts

Test Suites: 2 passed, 2 total
Tests:       14 passed, 14 total
Snapshots:   0 total
Time:        0.396 s, estimated 1 s
Ran all test suites.
```

## 试听音频真实时长核验（与 mock `duration_sec = 90` 及 4 个章节时间点精确一致）

```bash
$ ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 miniprogram/assets/audio/fictional-episode-clip.mp3
```

```text
duration=90.000000
size=360508
```

## 静态合规审计（零境外 SDK / 零密钥 / 零联系方式 / 零全局播放器调用 / 音频资产存在）

```bash
$ npm run check:hygiene
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 check:hygiene
> node scripts/check-hygiene.mjs

HYGIENE CHECK PASSED (20 files scanned): zero overseas SDKs, zero hardcoded secrets, zero global player usage in confirm page, zero PII/contact info.
```

## Headless Chrome 实拍 7 张视口截图 + 双机型无溢出验证（按 750rpx = 100vw）

```bash
$ npm run capture:screenshots
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 capture:screenshots
> node scripts/capture-screenshots.mjs

CAPTURED 01-state-pending.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 324894 bytes
CAPTURED 02-state-submitted.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 316534 bytes
CAPTURED 03-state-expired.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 53617 bytes
CAPTURED 04-responsive-iphone-se-375x667.png | 375x667 | scrollWidth=375 <= innerWidth=375 (overflowX=false) | 310729 bytes
CAPTURED 05-responsive-iphone-15-pro-max-430x932.png | 430x932 | scrollWidth=430 <= innerWidth=430 (overflowX=false) | 355770 bytes
CAPTURED 06-validation-missing-comment.png | 375x667 | scrollWidth=375 <= innerWidth=375 (overflowX=false) | 352110 bytes
CAPTURED 07-post-submit-result.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 101844 bytes
ALL 7 SCREENSHOTS CAPTURED & ZERO-OVERFLOW VERIFIED.
```
