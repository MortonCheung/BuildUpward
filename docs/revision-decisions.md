# 修订决策与参考

## R00.01 基线采集

- 专业资料 [Chrome 团队的流畅度指标讨论](https://web.dev/articles/smoothness) 指出 rAF 存在观测盲区。因此记录分位数与长间隔，同时检查实录帧，不能推断实体屏幕刷新率。
- [Playwright 录像生命周期](https://playwright.dev/docs/videos) 要求关闭上下文完成录像。沿用项目 Playwright，每个引擎独立上下文，开发服独占 5192，校验 cwd 和 HEAD。相比单一截图可追踪跨区连续性，代价是录制会影响性能。
- [增量游戏社区关于升级可视性与同屏数量的反馈](https://www.reddit.com/r/incremental_games/comments/1ygokkj/pibcremental_12_hopefully_fixes_peoples_biggest/) 只作观察假设。固定种子比较最高施工效率现场与基础楼，检查可读性，不据此调整经济。
- 本机 awesome-gamedev-agent-skills 的 web-game-playtest 流程已落实为真实输入、状态断言、整屏截图、浏览器错误检查和独立上下文。原测试缺同一条五区对照，新增可选录制，不改游戏。初次等待选择器错过短判定，改为逐帧观察再按空格。
