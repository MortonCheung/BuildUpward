# R08.04 发布预备验收

源代码基准 559fd79。npm run typecheck、npm test（159/159）、npm run build 通过。新增 postbuild 在每次正式构建生成第三方声明，已复建并比对声明。Vite 的主 JS 为 627.94 kB，gzip 211.71 kB，仍有超过 500 kB 提示。

PROFILE=full PROFILE_DIR=reports/revision/R08/release REV_BASELINE=1 npm run test:e2e 共 164 项，156 通过，0 失败，8 跳过，逐项见 browser.log。两端各跳过一次另有专项录像的 R08.02。SOAK 长测未在全集重复，Chromium 已在 R08.03 独立通过。WebKit 不支持本套 CDP 采样，跳过三项性能及两项触控。WebKit 引擎来自本机 Playwright 2405 缓存，未测真正 Safari。

本地 5632 生产预览用 tests/storage.mjs 拒绝调试参数且不覆盖三份非法存档，tests/campaign.mjs 从新局到二周目通过，记录见 storage.log、campaign.log。无外部 HTTP 请求。node tools/offline-check.mjs 将相对路径产物映射至本地嵌套路径，拒绝网络回退，Chromium 和 WebKit 分别运行原包与临时无 skins 构建，均能发射、回落和结算。首次 WebKit 默认 2388 缺失，改用与项目相同的缓存路径后通过。图片和请求清单见 offline.json 及四张 JPG。未验证 file:// 直接双击，使用本机 HTTP 服务。

静态检查覆盖发布 HTML、JS 和 CSS 的常见私钥标识、凭据前缀和本机路径，未命中。该检查不能证明所有秘密均不存在。138 个锁文件依赖有许可和来源，17 个生产闭包包名、版本与本地许可已核对，未发现强制付费服务。未部署、未发布、未合并。
