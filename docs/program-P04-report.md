# P04 阶段报告

- 953abfb program/P04.01 满载撤回与手动接管
- a38151d program/P04.02 自动生产计划快照
- 2049324 program/P04.03 可选有序接班白名单
- 1d594a4 program/P04.04 自动投资显式备选和最近交易
- 00fd898 program/P04.05 五区授权表与单次协作实验

01 双队撤回，02 自动快照，03 队列，04 投资备选，05 授权及协作，06 模拟通过。sh tools/program.sh crew 见 reports/program/crew.json，seed41 商务区起三策略各含纯自动和第四楼手动连击，60秒与900秒，六组均完工，闲时含完工等待。npm run typecheck、npm test 86、build、5592 生产 campaign.mjs 通过。/?lab=1&stage=4&coop=1，协作及策略偏好待试玩。下一 P05。
