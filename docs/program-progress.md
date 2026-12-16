
## P02.01 隔离实验入口

起点 1ac9125，终点见 git log --grep=^program/P02.01。文件 src/lab.ts,src/main.tsx,tests/program.spec.ts。

基准 2d9187f 后已完成旧阶段 2–4 和 05.01/02。开发 ?lab=1&stage=4&coins=0&seed=41&speed=3，site 从0起且优先，顺序交付后恢复校验。__bu.config 和 reset 仅当前实验键，重置阻断卸载回写。typecheck、npm test 76、test:e2e -g P02.01 双引擎2、build、生产 storage.mjs 均通过。坏档保留且无法进入控制台桥。下一 P02.02。

## P02.02 复核 统一环境

起点 396c3eb，终点见 git log --grep=^program/P02.02。文件 。

已有等效实现，跳过重复开发。4652ca0、6e525c1，environment.ts 按相机中心选择，regions.ts 相邻归一，scene.ts 单独地形。05.02 双浏览器 world.spec.ts 及实录 visit.webm 通过。证据见 docs/staged-progress.md。下一 3。
