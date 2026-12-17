# 20261217 修订记录

## R00.01 · 五区基线、真实按键与复现录像

基准 855c380，REV_BASELINE=1 npm run test:e2e -- tests/revision-baseline.spec.ts，独占 5192，1440×900、seed=41。reports/revision/R00 两引擎各十张截图、journey.webm、run.json，跨区 rAF Chromium 355 次 P95/99 16.8/16.8 ms，WebKit 364 次 29/33 ms，两者 >50 ms 均 0。录像含切换预设的加载间隔，非真实 Safari 或高刷证明。node tools/review-frames.mjs 录像路径 输出.png 起秒 步秒 帧数。
- B01 stage=5 依次 focus 0/2/4/5/6，WebKit 11.36 秒起逐帧 8 帧，山在车右，src/core/config.ts summit +16，跨区镜头跳过中间景物，查 camera.ts 与 render/environment.ts。
- B02 work=4 满力一趟覆盖四档，见 work.jpg 与 core/game.ts advance 覆盖逻辑、effects.ts 的 work 上限，后续验证拆分。
- B03 Chromium 3.06 秒起 40ms 步长检查回弹与上行，井中仍暗，仅边缘亮，查 render/sweep.ts。
- B04 pending=1&prize=1 与 final=1&draft=1，已有揭奖和三按钮选择，main.tsx 正常局未启用天赋。这里只复现。

验证记录为 npm run typecheck 和双引擎 2/2 通过。下一步为读 R00.02 工具清查。

## R00.02 · 工具清查和五项离线试跑

64 项，40 个本地提交，五项实际输出。无费用、未安装全局工具。未知许可证、音乐盒与商业工具见 CSV。

验证记录为 typecheck 通过、重跑清单校验和一致、六图哈希通过、像素校准一致、灯光重复渲染一致。下一步为读取 R00.03。

## R00.03 · 恢复协议与故障注入验证

补充原子锁、提交和证据核对、损坏镜像恢复。详见 R00-report.md。

验证记录为 python3 tests/revision-resume.py、类型检查、104单测、构建通过。下一步为读 R01 总控。

## R01.01 · 施工预算与多单位前缀对照

src/core/construction.ts 与 game.ts 共用多单位更新，随机80栋4800事件。现有4项入口尚未切换。

验证记录为 typecheck、21 项、sh tools/program.sh work-profile。下一步为读 R01.02。

## R01.02 · 按楼延迟迁移与旧飞行保护

内核与文件双版本，已有旧档先原比例完结事务，实际旧档跨两次刷新余额相同。当前 fine=1 验证，待视觉、收益接入后正式启用。

验证记录为 typecheck，37 项单测及双浏览器 2/2。下一步为读 R01.03。

## R01.03 · 20级施工区间贴图与派生接口

REV_TILES=1 npm run test:e2e -- -g R01.03。0至20共21个唯一输出，静止百万层采样一致。Chromium 1.50秒起40ms间隔8帧，电梯向上推进，井道无覆盖。

验证记录为 typecheck，3 项单测及双引擎 2/2。下一步为读 R01.04。

## R01.04 · 效率与高度分离及七条路线验证

sh tools/program.sh work-routes，rows 为楼号、首次触顶趟、交付趟，均从零币起不按QTE，七路线均还清债务。A 首楼 113→132 和 113→117，自动按解锁接替。低力、连击双额外测试通过。

验证记录为 typecheck、38 项、七路线。下一步为读 R01.05。

## R01.05 · 启用20单位施工并归一收入与随机次数

正式入口启用。R01-report.md 记录基线、首次失败和修正、性能与未测事项。

验证记录为 全量双引擎95过3跳过；独立复审后117单测、网格50、生产全通、双引擎定向6过。下一步为读 R02 总控。

## R02.01 · 珠峰左坡及统一站点几何

REV_PEAK=1 npm run test:e2e -- -g R02.01。Chromium 1.98秒起40ms间隔8帧与WebKit全程抽帧确认山左井右。390宽峰尖在HUD下，R02.03复核。

验证记录为 typecheck、7单测、双浏览器2/2。下一步为读 R02.02。

## R02.02 · 分离镜头输入响应与自动聚焦

解析阻尼和键盘速度积分，双指与滚轮锚定，实看跨区与停稳帧。

验证记录为 类型检查、9 单测、双引擎 9 过 1 跳过、额外 Chromium 双指通过。下一步为读 R02.03。

## R02.03 · 按区域取景并留出地图点击空间

三层构图、数字键复位，验证 390、960、1440 及超宽，窄屏总览收起侧栏。

验证记录为 类型检查、6 单测、两引擎离屏与聚焦 4 过、新增高 DPR 2 过。下一步为读 R02.04。
