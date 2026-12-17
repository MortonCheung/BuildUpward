# R00 接管验收

起点 855c380。828e0ff 完成双引擎五区、回弹、技能和奖励基线，24d0b6a 工具清查 64 项及五项试跑。R00.03 提交见 git log --grep=^revision/R00.03。npm run typecheck、npm test 104、npm run build 均通过，主包体积警告保留。python3 tests/revision-resume.py 覆盖锁竞争、镜像损坏、精确恢复、完成跳过和证据缺失。未修改玩法。证据和基线帧耗时见 [记录](../revision-progress.md)，视频位于 reports/revision/R00 两个引擎子目录。

|反馈|接入点|验收归属|
|---|---|---|
|施工跳级、在途存档|core/construction.ts、game.ts、storage.ts|R01|
|珠峰、连续切楼与视差|core/config.ts、camera.ts、render/environment.ts|R02|
|花费、成长、派遣|core/effects.ts、game.ts、Hud.tsx|R03|
|天赋、遗物、惊喜|main.tsx、core/surprise.ts、relics.ts|R04|
|像素母版、五区差异|render/catalog.ts、materials.ts、tower.ts|R05、R06|
|井道光、拖尾、照明|render/sweep.ts、feedback.ts、scene.ts|R07|
|真流程与性能|tests/campaign.mjs、profile.spec.ts|R08|

## 恢复

检查 git status -sb、git log -3、当前进程和锁。运行 python3 tools/revision.py resume 只读校验，逐项比对现场。启动 sh tools/revision-lock.sh 并保留其终端，其他工作终端 export BU_REVISION_PID=锁终端打印的数字，结束后原终端回车释放。无法确认锁失效时退出。镜像落后时在锁内执行 python3 tools/revision.py repair。写入格式为 python3 tools/revision.py 编号 状态 步骤 已做 待做 测试结果 待测 问题 下步 [证据路径...]，每段文字需引号。状态 in_progress、verifying、blocked、completed。最后状态需先提交 revision/编号 空格加说明，核实证据再记录，并纳入后续记录提交。若提交后中断，先核对该提交再补记，不能重复开发。

本地开发 npm run dev 使用 5191，/?lab=1&seed=41。定时设置按专项保留用户原有五小时任务，覆盖本修订包，与启动说明的六小时建议有差异。没有并行旧包任务。未确认的商业软件、音乐盒与无许可来源不安装，见 tools-inventory.csv。候选试样尚未进游戏，后续须实机验证。下一 R01。
