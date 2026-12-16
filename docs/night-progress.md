# 夜间开发进度

- 工作区：项目根目录 BuildUpward
- 起始 HEAD / 当前 HEAD：6ebc1ca / 6ebc1ca
- 当前脏文件与保全方式：起始只有工作包未跟踪；不改工作包，.checkpoints/night-*.tar.gz 保存阶段，不提交不推送
- 工作包位置：docs/BuildUpward_Night_Workpack
- 会话/工作锁（如有）：2026-12-16 主会话；续接先核验活跃任务与端口，不凭旧记录抢占。
- 专属测试端口、版本标识、运行命令：npm run dev -- --strictPort，5191（默认端口，无需在命令追加数字），自动验收 5192，标识 BU-night-02
- 上一轮 V0.0.2 真实遗留：未实现派队逻辑与界面，未做新版长跑、音画录屏和真实 Safari，README 过期；V002 双楼、通电及技能已在正式 HEAD。
- 当前阶段（P0/P1）与正在做的切片：P0 与 14、15 已实现切片完成，等待人工试玩

| ID | 状态 todo/doing/tested/blocked/human-review | 当前证据/提交 | 下一步 |
|---|---|---|---|
| 01 世界 | tested | 见下方综合验收 | human-review |
| 02 镜头 | tested | 见下方综合验收 | human-review |
| 03 运动 | tested | motion.csv + 19 tests | 综合录屏 |
| 04 输入 | tested | 见下方综合验收 | human-review |
| 05 QTE | tested | 见下方综合验收 | human-review |
| 06 手感 | tested | 见下方综合验收 | human-review |
| 07 金币 | tested | 见下方综合验收 | human-review |
| 08 竣工 | tested | 见下方综合验收 | human-review |
| 09 特效 | tested | 见下方综合验收 | human-review |
| 10 场景 | tested | 见下方综合验收 | human-review |
| 11 UI/UX | tested | 见下方综合验收 | human-review |
| 12 资源/音频 | tested | 见下方综合验收 | human-review |
| 13 性能 | tested | 见下方综合验收 | human-review |
| 14 逻辑 | tested | restore、night、effects | 正式持久化未做 |
| 15 扩张 | tested | expansion.webm、night-replay.json | 两阶段实验待试玩 |

## 最近 checkpoint

- 实现内容、Commit/未提交改动：
- 最近通过/失败测试及复现命令：
- 性能基线和新版测量位置：
- 设计偏离/实际采用 Skills（见 night-decisions.md，简洁记录）：
- 尚未解决的明确体验/逻辑问题：
- 人工体验/未测环境：
- 下一会话第一步（具体文件/测试/问题）：

### 01:11 · 地基 checkpoint
- 正式 5191 已重启，实测 HTML 标识 BU-night-02:正式绝对路径。自动测试在 5192 启动独占子服务。
- 01/02 地基和 03 已运行。npm test 19/19、生产构建、Chromium 手动拖动与回弹通过，投影比例与曲线见 tests/camera.test.ts、tests/motion.test.ts、reports/motion.csv。仍需接入滚轮及聚焦键鼠。
- 基线验证及首按音频根因见 reports/night-*；音频预热待集成。继续 04–07，主入口 src/main.tsx、src/input.ts、src/core/game.ts。

### 续接 · 操作和结算
- 04–09、11–14 已接入统一时钟、指针与空格、短回弹、分段亮灯与到账、真实施工队、场景收益池和音频预热。npm test、npm run build 通过，Chromium 5 项通过。手感 human-review。
- 继续核验 WebKit、超高楼分配成本、环境与资源替换、录像及性能报告。各代理分别负责场景、录像和性能，主线程独占核心。

### P0 综合验收
- A01–A18 工程实测。npm test 28 项，npm run test:e2e 在 Chromium / Playwright WebKit 各 7 项通过，含 10 秒静置、9/32/48 层框体、键鼠冲突、连续五击。WebKit 空格用例曾中途回待机，单独复测与整套复测通过，原因尚未锁定。
- 复审浮字遮挡后修正并重新构建，reports/clips 下生产录像与 PNG，音效分开测试，录屏无声。场景与资源见 site-review.md。性能快照、224.62 秒长跑与百万层成本见 reports/night-performance.md。全量长跑早于末版场景调整。
- blocked 真实 Safari 未开放远程自动化，物理高刷与触控板未测。human-review 包括音色、连击手感、反馈强度及整体构图。
- 下一步 14 确定性随机、内核恢复与异常校验，然后依赖顺序进入 15。无 Git 提交。

### 14 内核恢复
- npm run typecheck、npm test 31/31。Game.checkpoint / Game.restore 版本 1 纯内核，保留双楼 RNG、队伍、速度锁定与通电游标。蓄力取消，外部 RNG 拒绝保存，损坏输入抛错，不写浏览器存储。未做旧档迁移或存档界面。
- 15 核实 V2.1 原文后先以固定配置验证节奏三项，不直接开放随机池。

### 15 固定配置
- 34 项测试和 typecheck 通过。resolveStats 全局技术筛选、节奏保险、压轴一击、回弹装置均有固定配置入口。下一步独立验证抽取与待选恢复。实验参数见 src/core/effects.ts。

### 15 待选和模拟
- 35 项单测、16 项浏览器回归、生产构建通过。draft=1 开启交付后天赋等待，三选一组内无重复，候选不足显示可选项，用尽后直接运营。固定种子测试截图 reports/clips/choices.png。8 组策略按不同步长复放一致，见 reports/night-replay.json。

### 15 阶段切换
- 商务区、新旧阶段回访、在途恢复已接通。npm run build、36 单测通过，真实 Chromium 录屏 reports/clips/expansion.webm。修复住宅末趟夹具影响商务区的问题。继续全套双引擎复验。

### 夜间交付 · night-review
- 正式工作树 6ebc1ca，未提交未推送。最终双浏览器全套 18/18。独立复核另发现两楼等待最后一张的问题，先写失败用例再修。本次修正后 typecheck、37/37 单测、build、8 组策略对照、双浏览器天赋及商务区专项 4/4 通过。git diff --check 无异常。
- 回到现场用 npm run dev，5191/?districts=2&draft=1&seed=41。正式目录 meta 验证。末趟对照加 &final=pair。默认入口双楼，实验参数和操作见 README。生产录屏为无声，真实声音进游戏听。
- 性能复测 reports/night-final.json、night-performance.md。预热以常驻内存换首次响应，总 RSS 上升。末次性能采样早于商务区选项和末张天赋修正。物理高刷、Safari、长时间内存收敛和主观手感待实机。正式存档、跨周目遗物、L3 和正式资源未做。
- 下一步先人工比较 A、B、交付及 expansion 实录，重点看满蓄、回弹、远景数字和施工队调动。继续工程验证时优先实机 Safari、长测内存及首按声音成本。暂无新增功能排期。
