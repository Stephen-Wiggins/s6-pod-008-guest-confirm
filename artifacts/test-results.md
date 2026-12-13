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

-----------------------|---------|----------|---------|---------|-----------------------------------------------------
File                   | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s                                   
-----------------------|---------|----------|---------|---------|-----------------------------------------------------
All files              |   79.58 |     60.3 |   70.45 |   80.25 |                                                     
 mocks                 |   83.33 |       25 |     100 |   83.33 |                                                     
  confirmationsMock.ts |   83.33 |       25 |     100 |   83.33 | 121,134,137,140                                     
 pages/podcast/confirm |    73.5 |    53.73 |    62.5 |      75 |                                                     
  index.ts             |    73.5 |    53.73 |    62.5 |      75 | 135,187,195,201,208-209,215-217,236-252,382-400,406 
 services              |   56.52 |    35.71 |   33.33 |   56.52 |                                                     
  guestConfirmApi.ts   |   56.52 |    35.71 |   33.33 |   56.52 | 25-43,52,61,81                                      
 utils                 |   94.73 |    80.43 |     100 |   94.59 |                                                     
  confirmValidation.ts |     100 |    73.68 |     100 |     100 | 49,98-112                                           
  timeFormat.ts        |    92.3 |    88.88 |     100 |    92.3 | 16                                                  
  tokenParser.ts       |   86.36 |    83.33 |     100 |   86.36 | 10,30,42                                            
-----------------------|---------|----------|---------|---------|-----------------------------------------------------

PASS tests/confirmValidation.test.ts
PASS tests/confirmPage.test.ts

Test Suites: 2 passed, 2 total
Tests:       11 passed, 11 total
Snapshots:   0 total
Time:        0.398 s, estimated 1 s
Ran all test suites.
```

## 静态合规审计（零境外 SDK / 零密钥 / 零联系方式 / 零全局播放器调用）

```bash
$ npm run check:hygiene
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 check:hygiene
> node scripts/check-hygiene.mjs

HYGIENE CHECK PASSED (20 files scanned): zero overseas SDKs, zero hardcoded secrets, zero global player usage in confirm page, zero PII/contact info.
```

## Headless Chrome 实拍 3 状态 + 双机型无溢出验证

```bash
$ npm run capture:screenshots
```

Exit code: `0`

```text
> s6-pod-008-guest-confirm-miniprogram@1.0.0 capture:screenshots
> node scripts/capture-screenshots.mjs

CAPTURED 01-state-pending.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 323082 bytes
CAPTURED 02-state-submitted.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 314712 bytes
CAPTURED 03-state-expired.png | 390x844 | scrollWidth=390 <= innerWidth=390 (overflowX=false) | 50476 bytes
CAPTURED 04-responsive-iphone-se-375x667.png | 375x667 | scrollWidth=375 <= innerWidth=375 (overflowX=false) | 308885 bytes
CAPTURED 05-responsive-iphone-15-pro-max-430x932.png | 430x932 | scrollWidth=430 <= innerWidth=430 (overflowX=false) | 353545 bytes
CAPTURED 06-validation-missing-comment.png | 375x667 | scrollWidth=375 <= innerWidth=375 (overflowX=false) | 350931 bytes
ALL 6 SCREENSHOTS CAPTURED & ZERO-OVERFLOW VERIFIED.
```
