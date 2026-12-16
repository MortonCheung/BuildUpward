# 奖励演出边界

演出只接收 Game.rewardView() 或 choiceView() 返回的冻结快照。不得保存 Game 引用、消耗机会、改变余额或自行决定候选。没有可展示事务时返回 null。

- surprise 使用 rewardId 和 available、committed、claimed。主线程 respond(id, open) 锁定结果后立即显示，claim 仅一次，close 仅清理已领取结果。skip 只允许视图跳过动画，不改变状态。旧 ID 与重复领取返回 false。主线程成功后保存。恢复读取同一结果，待领取退出可刷新重进。
- talent 仅开发 draft=1。choice/周目/楼号，候选由已保存种子和当前池生成。选择调用主线程 choose(index,talent)，主线程验证楼号、选择资格和剩余候选。退出保留待选。
- equipment 在周目准备时展示 equip/周目，回传期望完整集合给 equip(items)，主线程校验收藏和容量。返回取消本次准备，确认 nextRun 后局内只读。

限定现有本机单标签页。独立扭蛋、卡片、收藏场景及三维表现尚未接入，不导入独立存档或无限抽取规则。稀有度当前沿用三档池索引。最终视觉与融合方式待确认。
