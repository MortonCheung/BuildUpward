# 修订决策与参考

## R00.01 基线采集

- 专业资料 [Chrome 团队的流畅度指标讨论](https://web.dev/articles/smoothness) 指出 rAF 存在观测盲区。因此记录分位数与长间隔，同时检查实录帧，不能推断实体屏幕刷新率。
- [Playwright 录像生命周期](https://playwright.dev/docs/videos) 要求关闭上下文完成录像。沿用项目 Playwright，每个引擎独立上下文，开发服独占 5192，校验 cwd 和 HEAD。相比单一截图可追踪跨区连续性，代价是录制会影响性能。
- [增量游戏社区关于升级可视性与同屏数量的反馈](https://www.reddit.com/r/incremental_games/comments/1ygokkj/pibcremental_12_hopefully_fixes_peoples_biggest/) 只作观察假设。固定种子比较最高施工效率现场与基础楼，检查可读性，不据此调整经济。
- 本机 awesome-gamedev-agent-skills 的 web-game-playtest 流程已落实为真实输入、状态断言、整屏截图、浏览器错误检查和独立上下文。原测试缺同一条五区对照，新增可选录制，不改游戏。初次等待选择器错过短判定，改为逐帧观察再按空格。

## R00.02 工具验证

- [PixelCore d6ed15e](https://github.com/xikhar/pixelcore) 的 WebGL2 独立场景可区分几何、材料、光照。[Godot 光照文档](https://docs.godotengine.org/en/latest/tutorials/2d/2d_lights_and_shadows.html) 提示法线对材质深度的作用，[像素开发者讨论](https://www.reddit.com/r/gamedev/comments/1tk1nvm/how_do_you_handle_dynamic_lighting_and_shading/) 提醒连续渐变可能损伤像素边界。对比引入第二运行时，选择离线试跑，游戏仍由 Pixi 渲染。
- node tools/pixelcore-smoke.mjs 在临时目录用 still 模板生成原创 128×96 双门轿厢，后墙、轨道、门体分层，冷钢暖橙两组五阶色带，顶部灯体投光，4 倍整数输出 final/light/albedo。重复载入画面相同。只验证材料和管线，门体明暗较平，未作为正式资产。浏览器仅访问内存拦截的本地模块。
- Pixel Loom、unfake.js、PixelFX、Xprite Lighter 运行方法与结果见 reports/revision/tools 下 loom 和 fx。MIT 软件许可不意味着附带素材可用。art-lab 中 material-maker 和 tModLoader 仅稀疏检出说明与许可，未运行。未确认音乐盒仓库，暂不使用。远端 FrameRonin 无明确许可，与本机 FrameRonin-MCP 区分，拼帧试验采用 PixelFX。

## R00.03 恢复

[SQLite 故障注入](https://sqlite.org/atomiccommit.html) 启发了临时仓库中断测试。[Git common-dir](https://git-scm.com/docs/git-rev-parse) 让多个 worktree 共用同一把锁。[玩家关于中断丢进度的讨论](https://www.reddit.com/r/gaming/comments/1c0ve3q) 提示保留任务内步骤。相较两个独立真相源，progress.json 内嵌完整检查点，临时文件 fsync 后原子替换，revision-checkpoint.json 为可重建镜像。仍须核实未提交工作与实际测试，不能保证断电耐久性。

## R01.01 前缀工作量

[fast-check 对照模型](https://fast-check.dev/docs/guides/model-based-testing/) 的简化模型方法用于独立逐层数组，不引入新包。[Kongregate 指标说明](https://blog.kongregate.com/hc/en-us/articles/45163064122381-GAME-DASHBOARD-Understanding-the-performance-metrics) 只用于区分成长趋势与玩家留存，未推断留存率。[玩家关于跳过学习阶段的反馈](https://www.reddit.com/r/incremental_games/comments/1wm1va4/removed/) 对照本地满效率录像，选择保留每级可察觉的趟数差。game-loop 方法沿用先试玩旧版、单变量试验、保留存档及再次验证。

sh tools/program.sh work-profile。K16 满级 4 趟过快，K20 线性 20/10/7/5 趟，缓升 20/20/10/7 首次升级无效。采用 K20 线性实验，共享 QTE 上限 4。前缀更新 O(K) 一次移动，升序同高保留，预览只读出发前快照。奖励按实际有效楼层和单位另计。Uint32 有效载荷 80 B，Node 26 arm64 --expose-gc 下每组 10 万个 Array(k).fill(i) 扣除预分配外层槽位，20 项约 208 B，不含另一份在途基线。见 reports/revision/R01/model.txt。旧 4 项暂留到迁移专项。

## R01.02 在途迁移

[Factorio 迁移文档](https://lua-api.factorio.com/latest/auxiliary/migrations.html) 记录已执行版本，配合 [SQLite 原子提交的中断测试方法](https://sqlite.org/atomiccommit.html) 和 [玩家旧档加载失败反馈](https://www.reddit.com/r/factorio/comments/1vxtlab/im_an_idiot_and_i_broke_my_save/) 采用按楼延迟切换。全局立即换算在途游标会改变每次收入与随机序列。schema 2、文件 revision 3 允许旧四项仅停在 up、down、land，待原判定结束再将每个高度复制五次，回弹先付旧奖励再转新制。主入口切换前用 fine=1 验证。保留原 v1/v2 读取、通道约束和 beforeWork20 备份。

## R01.03 增量可视化

[Pixi 重复纹理](https://pixijs.com/3d/guides/components/scene-objects/meshes/geometry)、[Factorio 制作阶段造型](https://direct.factorio.com/blog/post/fff-443) 和 [增量玩家对可见成长的讨论](https://www.reddit.com/r/incremental_games/comments/1nbjkg8) 用于选择施工物件递增。保留分区铺设，每区间一块。新图用 PixelCore 试样的整像素和冷钢暖橙逻辑，20 个共享 128×32 纹理合计 81920 像素，交付才通电。1–5 底板外柱、内柱、横梁、两斜撑；6–10 砌基、双壁、上沿、暗窗洞；11–15 管线、走线槽、三组玻璃；16–20 窗格、反射、窗台、封管、验收灯。远景延续 7/10px 滞回，仅显示四阶段，随机装饰沿用站点和楼层种子。

## R01.04 高度与施工

参考 [Pecorella 的 GDC 增量设计](https://media.gdcvault.com/gdc2015/presentations/Pecorella_Anthony_Idle_Games_The.pdf)、[Factorio 技术阶段的区分](https://direct.factorio.com/blog/post/fff-443) 和 [主动与挂机节奏的争议](https://www.reddit.com/r/incremental_games/comments/1wtvw6c/incrementals_stuck_in_the_middle_too_active_to_be/)。比较 A 四次、B 付费力度或连击、C 八次。保留 A 作高度步进，零币时可主动成长，B 后区满力度首趟就到顶，C 首楼到顶需225趟。工作量和奖励分别核算，自动计划也截断到 4。满力不购物的保守测试与实际购买策略需要分开评价。

## R01.05 收益与工作量

参考 [确定性输入复放](https://gafferongames.com/post/deterministic_lockstep/)、[最小单位记账](https://docs.stripe.com/currencies) 和 [增量试玩者对初期等待的讨论](https://www.reddit.com/r/incremental_games/comments/r3550c)。原来每单位四档，由每楼每五单位一次的随机机会替代逐微级重复抽取，掷骰仍使用独立序列。每楼每档第一次施工时判定随机，QTE 额外只覆盖。普通收益用五分之一跨趟累计，每楼初次向上取整总误差小于一币。65/35 在整数金额上分配，通行另计。自动折扣仍按当趟累计整数取整。等覆盖基础对照排除倍率、通行和运营，实际新路线总收益因趟数不同会变化。

初次满力基础收入20调整至4，首个升级价格相应缩小至4/4/6，后续成本保留。入口、导入、次周目均用20单位。保留旧内核作迁移和成本对照，grid 显式使用20。原自动时间上限下，月面仅47/80，首惊喜超过20秒。生产流程用真实收益购买升级再派队，B07 从零产出后购买第二单位，保留原时间上限；无升级无判定路线另跑。四分点单测初始误按25%，实际压力楼从50%开始，故只剩两次机会。

## R02.01 珠峰几何

[Itay Keren 的镜头设计分享](https://www.youtube.com/watch?v=pdvCO97jOQk)、[Godot Camera2D 边界](https://docs.godotengine.org/en/stable/classes/class_camera2d.html) 和 [社区关于预判与眩晕的反馈](https://www.reddit.com/r/godot/comments/habqpj) 支持以操作目标为中心。按 camera-systems 的边界与投影检查，地形改为世界坐标，地图纳入月面、峰底及深空平台。保留建筑 ID 与原井位，峰顶在井左 16 层，山脚外缘留 0.6 层。替换旧方向断言并新增右界、地形范围与站点区域断言。窄屏 390×844 上方 HUD 掩住部分峰尖，楼井清楚，镜头构图专项待处理。

## R02.02 镜头输入与聚焦
采用 [Ryan Juckett 的解析弹簧](https://www.ryanjuckett.com/damped-springs/) 保存速度，参考 [Keren 的镜头设计](https://www.youtube.com/watch?v=pdvCO97jOQk) 分离目标与构图。结合 [Godot Camera2D](https://docs.godotengine.org/en/4.5/classes/class_camera2d.html) 的实际中心和目标区别及 [社区平滑讨论](https://www.reddit.com/r/godot/comments/1tyyqev/using_lerp_to_move_the_camera_beats_by_a_lot_the/)，直接拖动及双指优先跟手，键盘对速度积分，滚轮沿对数尺度逐帧还原锚点。应用 camera-systems、input-systems 的输入接管和多刷新率检查。Chromium 录像 0.65–1.25 秒起移、1.51–1.95 秒稳定，跨区移动快，未见停稳漂移。CDP 双指只覆盖 Chromium。

## R02.03 区域构图
延用 [Itay Keren 的构图分析](https://www.youtube.com/watch?v=pdvCO97jOQk)，对照 [Cinemachine 组取景](https://docs.unity3d.com/ja/Packages/com.unity.cinemachine%402.6/api/Cinemachine.CinemachineFramingTransposer.m_GroupFramingSize.html) 和 [玩家对 HUD 安全区的反馈](https://www.reddit.com/r/Helldivers/comments/1am955g)。原 g.sites 已局部过滤，改为共用 regions。L1 锚在井，L2 含地形，L3 使用地形边界及动态实际高度。窄屏总览收起侧栏，惊喜移顶，保证地图点击。源代码仅绑定 R，补普通数字 0 和小键盘 0，保留组合键拦截。首轮地图入口被惊喜覆盖，另有测试未解锁与过早取帧，修复后复测。Chromium 2.48–2.92 秒逐帧由地图进珠峰，窄屏山尖可见。DPR 2 为模拟。

## R02.04 三层投影

参考 [Cornell 游戏课投影与视差](https://www.cs.cornell.edu/courses/cs3152/2026sp/lectures/lecture13/slides-13.pdf#page=27)、[Godot Parallax2D](https://docs.godotengine.org/en/latest/classes/class_parallax2d.html) 与 [社区在滚动系数上的困惑](https://www.reddit.com/r/godot/comments/1vgxcty/help_with_parallax/)。保留 Pixi TilingSprite，平移 1、0.45、0.15，缩放另算。以本区设施投影为锚，树和灯光保持世界投影。新增 horizon.ts 原创 256×128 静态候选 city、peak、stars、dust，地面纹理贴底，太空纹理双轴循环，颜色在绘制函数内，可换同尺寸透明纹理。额外 131072 纹素，约 0.5 MiB RGBA 基层，未含驱动开销。首轮山脚硬边，改为渐隐并裁掉纵向回绕采样。保留单份可交互地形。检查 Pixi 平铺相位和数学投影两套数据。

## R02.05 区域过渡
[Bartosz 的预乘合成推导](https://ciechanow.ski/alpha-compositing/)、[Pixi 整组 AlphaFilter](https://pixijs.com/7.x/guides/components/containers) 与本地 Pixi 8 声明一致。[玩家对生物群系硬切的反馈](https://www.reddit.com/r/valheim/comments/1x9ut0h/ugly_biomes_waters/) 提醒检查实际边界。底层保持不透明，上层在视口内整组合成一次。区域序号按空间顺序连续化，限制单帧变化及每秒速度，只保留相邻权重。过渡半宽依视口调节，住宅和商务上限 4.8，残差小于 1/255 停止绘制。初版 WebKit 自由拖动余量 0.00274 触发回归，已修正。25fps 录像中明暗跨区红通道单步曾达 75，太空边界改用每秒 5 区、每帧 0.12 的实验上限，白天每秒 8 区。权重按渲染帧记录于 blend.csv，sky.csv 按录像 40ms 采样顶部小块，包含云和飞过的楼，二者采样频率不同。

## R03.01 升级身份和报价

参考 [Pecorella 增量成本分析](https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i)、[Antimatter Dimensions 的购买说明](https://github.com/alsora/AntimatterDimensions/blob/master/howto.html) 和 [增量游戏玩家对简洁数字界面的意见](https://www.reddit.com/r/incremental_games/comments/sv9gwg)。让玩家在点击前看到本次效果、当前价和下一级价格。左侧保留一个基础组，按建筑交付开放进阶，自动投资另折叠。正式存档继续沿用原数组契约，增加 upgradeIds 绑定。无标识的旧存档严格按三项映射，重排同时对齐技术适配及投资主备项，未知或重复标识拒绝读取。队伍路线与经济公式不变。自动购买保留债务和额外预留后仍进入相同买入事务。

## R03.02 多维升级
沿用 [Pecorella 成本与产出框架](https://www.gamedeveloper.com/design/the-math-of-idle-games-part-i)，参考 [Cookie Clicker 独立概率升级](https://cookieclicker.wiki.gg/wiki/Template%3AGolden_Cookie_upgrades) 和 [主动与放置玩家讨论](https://www.reddit.com/r/incremental_games/comments/1t2riio/do_people_prefer_more_passive_games_or_more/)。基础计件改变施工基数，额外收获只调原有抽样阈值，连击奖励只在施工 QTE 成功时生效。三项随起飞锁定，旧快照补零。首栋交付后解锁停站收益、缩短调度间隔。仍保留原来的速度剖面与施工预算。三个技术适配槽只对应原始技能。新增参数位于 src/core/upgrades.ts，默认启用，开发服 ?lab=1&extraSkills=0 可做对照。0.22 固定随机数可区分首级概率，另比较每站入账、相同停站数、预约时刻与独立连击账本。

## R03.03 购买力实验

结合 [Pecorella GDC 演讲](https://media.gdcvault.com/gdc2015/presentations/Pecorella_Anthony_Idle_Games_The.pdf#page=27)、[Factorio 统计界面](https://updater.factorio.com/blog/post/fff-337) 和 [社区数值模拟经验](https://www.reddit.com/r/incremental_gamedev/comments/1utq0na/how_do_you_balance_your_numbers/)，以实际运动和施工结算验证路线。每区单价固定，通行、停站、QTE 与施工分别统计。原商务 A 全期 679.42 低于旧住宅 741。只提高商务单位，基础 4→7，对照 5→8，施工、竣工和在建连击随同区单价变化。旧档旧单价保留至新起飞，已交付楼无扣减。

|区域|普通首分钟含通行|其中通行|每三秒起飞的全期普通每分|前区极端最高|可买项|计件等待秒|计件回本秒|
|---|---:|---:|---:|---:|---:|---:|---:|
|住宅|163|67|198.65 / 240.95|无|6|13.99|114|
|商务|1117|95|841.28 / 915.75|741|8|2.04|10.86|
|珠峰|3046|242|2115.34|1913|8|0.75|3.99|
|月球|13020|558|6381.15|4259|8|0.18|0.90|
|深空|56065|1265|20819.88|9416|8|0.04|0.21|

sh tools/sim.sh purchasing 输出见 reports/revision/R03/purchasing.json。固定 60 Hz，普通首分钟满蓄即发，按目标楼单独计入，不含前楼被动。等待和回本为 38 金除以平均每秒收入及增量的估计，未取整到首趟，实际最早以沿途结算为准。全期用零随机、无连击、无升级，剔除交付及扫光。旧楼测当前可达满级、连续命中、全幸运及停站，已交付不能派队，另测在建自动。详表含各趟均时、成本与四项边际回报。模拟 4848 秒零启动资金无随机无 QTE 走完全程，还清债务剩 572611。50 个 grid 组合未失败。后期低级升级回本很快，仍非平衡定稿。

## R03.04 接班与停站联动
沿用 [Pecorella 放置节奏分析](https://media.gdcvault.com/gdc2015/presentations/Pecorella_Anthony_Idle_Games_The.pdf#page=27)，参考 [Factorio 调度条件](https://wiki.factorio.com/Railway) 与 [玩家希望关闭自动化的讨论](https://www.reddit.com/r/gamedev/comments/1v6be08/two_players_independently_asked_me_to_let_them/)。保留住宅交付派队、商务双队主备、珠峰自动突破、月球投资、深空停工。每队接班范围可改，继续和队列求交，手动派遣仍可以覆盖。增加突破开关与全债务保护选项，主备购买均保留至少到期债务。深空可选运营停站支援，只在自然到站存一份，下一趟自动成长加 0.35 层，受原上限约束。开关与次数随档保存，旧单次协作奖励独立。参数为实验配置。

种子 41、60 Hz 商务区 60 秒比较，纯手动满判 34 趟 12322 金，混合 34+31 趟 13798 金，纯自动 31+31 趟 2883 金。手动与混合连击收入均 6405，自动为零。包含已交付住宅运营。同样零判定的首分钟纯手动与单队可参照 purchasing.json。整秒和 60Hz 停站支援账本、自动成长和趟数一致。

## R03.05 实验与重放
参考 [Fiedler 固定输入重放](https://gafferongames.com/post/deterministic_lockstep/)、[Godot 构建特性分离](https://docs.godotengine.org/en/3.0/getting_started/workflow/export/feature_tags.html) 和 [增量玩家丢档反馈](https://www.reddit.com/r/incremental_games/comments/yr2b8v)。保留生产入口忽略查询参数、实验键隔离与导入渠道校验。正式区域限制可保存，队列白名单继续只允许实验。生产回归新增购买基础计件、设置二队接班区并刷新。面板按注册表生成实验等级，真实交易事件记录扣款；模拟器可选 purchases 按稳定 ID 顺序，每模拟秒尝试队首，记录成功项目、楼号、价格、时间。未传 units 的旧模拟仍按原四格回放，当前测试指定 20。无判定预设真正关闭手动判定，深空支援和自动投资预设自动派工。实验结果不直接用于正式平衡。

### R04.01 正式奖励入口

原先 main 仅允许调试开关触发天赋，storage 拒绝所有天赋。保留 Game.choices 快照和 Surprise 状态机，正式环境恢复后开启未来交付，旧楼不回放。放弃即结束这次选择并运营，切楼保留待选。按周目、楼号和类型生成机会 ID，天赋存结果或明确放弃，遗物按原三处固定来源给付，独立派生每盒随机值，不改变原保底。正式读档校验天赋与记录一一对应。旧藏品原样保留，历史无收据不补造。交付当帧写档，存储失败沿用屏幕告警。

参考 [AWS 幂等请求](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/) 的稳定标识、[Unity 领取持久化顺序](https://docs.unity.com/en-us/iap/ai-skill-introduction) 的发奖后保存，未接入付费服务。[玩家重载讨论](https://www.reddit.com/r/slaythespire/comments/14wyd0h) 用于设计领取前后两次刷新。现有 Playwright Chromium 用 REV_REWARD=reports/revision/R04 node tests/campaign.mjs 生成无参数生产录像，推进模拟时钟，9.10–9.38 秒连续帧可见待选与交付并存，右侧较挤，留给抽卡交互专项。

### R04.02 小池实验

原池三项，旧档最后一张通过冻结旧候选复现，保留原断言。沿用 effects.ts 的单层规则，新增协同校准、快进快出和归仓。后两项互斥，协同成长在自动发射锁定，缩短等待从新站生效，归仓只计自动回底。首楼保留动能，未完工少于两楼不发新接力；最终只发可用运营项。不足三项按实际数量，空池直接运营，其他楼的已发快照只过滤，不补抽。单楼压力夹具固定旧池。效果值均属实验。

采用 [Mega Crit 指标设计分享](https://www.gdcvault.com/play/1025731) 的多局复查思路，按 [Factorio 模块适用边界](https://wiki.factorio.com/index.php?title=Productivity+module) 区分调度、停站与归仓。参考 [玩家关于先决条件和候选池的讨论](https://www.reddit.com/r/HadesTheGame/comments/1scvasy/how_does_fated_persuasion_work/) 过滤不可用机制。Chromium 实录 /tmp/r42/production.webm 9.24–9.52 秒，现有侧栏长描述拥挤，R04.03 处理。

### R04.03 封套与翻阅

本机 tools-inventory.csv 中 holo-reverse 无可核实授权，只观察拆封动作，不引用任何文件。使用自写 CSS 斜纹封条和原有 HUD 矢量图标，随横向指针位移揭条，松手或点击、Enter 一次揭晓，55ms 错峰弹出，方向键切换焦点，Esc 收起，快开和减少动态偏好跳过过场。收起或切换不动账本，选择只交给原 choose。右侧临时让出目录空间，窄屏按需覆盖楼体上半部，保留底座。

参考 [MDN 指针捕获](https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture) 保持跨出封套的拖动，[Chrome 动画建议](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling?hl=en) 只动画变换与透明度，以及[玩家对重复开包的意见](https://www.reddit.com/r/PTCGP/comments/1p4nc8g/why_are_there_so_many_unnecessary_animations/) 保留快开。用 PACK_FILM=reports/revision/R04/pack npm run test:e2e -- tests/revision-pack.spec.ts 重放。

### R04.04 遗物盲盒与模型

Git 分支、历史标题、Desktop 目录与资源索引未定位可核验的 relic-gacha。采用本项目原创箱盖分离与物品弹出。使用本机 MIT 软件 [RuiC-card-skill](https://github.com/HRuiCcc/RuiC-card-skill) 8f31e32 和 [holo-card-studio](https://github.com/EverettFish/holo-card-studio) cce9718 的 README 与 SKILL 分层规则，文字固定、底纹随角度偏移，主体独立投影。实际用 Chromium 查看 [Zeno](https://cards.zenojor.com/packs) 的收藏册和开包入口，仅借鉴分离查看与开启，不引入每日限制或外部资产。

参照 [Scratchapixel 空间变换](https://www.scratchapixel.com/lessons/3d-basic-rendering/transforming-objects-using-matrices/using-4x4-matrices-transform-objects-3D.html)、[Three.js 资源生命周期](https://threejs.org/manual/pages/cleanup.html) 与 [社区查看器的拖动检查方式](https://developers.reddit.com/apps/echo-wiki)。src/relicMesh.ts 原创旋转体与棱柱，Y 向上，投影中心 110,110，SVG 220 方形，按用户输入更新，深度均值排序在相交面可能有小瑕疵。关闭即卸载，未新增 GPU 上下文、计时器或常驻帧循环。卡面主题在 relic.css。开盒只标记已看，收藏由真实交付发放，稀有度为实验展示。原先未展开的旧收藏不重发。SHELF_FILM=reports/revision/R04/shelf npm run test:e2e -- tests/revision-shelf.spec.ts。检查 Chromium 3.03–3.47 秒相邻帧及 WebKit 4–4.84 秒旋转，安全帽可见正背差异。

### R04.05 普通惊喜暂代

核查工具清单、资源索引、Downloads 文件名、Git 远端与分支，未恢复音乐盒准确来源或许可。按专项回退为本项目扭蛋转盘，实验权重沿用 75/23/2，每栋每跨 25% 仅一次。显示资格来源、各档金币和概率，先保存承诺再转动，支持跳过，普通档局部表现，仅特大奖使用旧有金币雨。移除 input.ts 把待领奖项当成空格操作禁止条件的分支。连续帧发现短时间空按钮，补上开启中文案。

采用 [Unity 领取示例](https://docs.unity.com/en-us/services/solutions/loot-boxes-with-cooldown) 的资格和奖池拆分，[Apple 概率披露示例](https://developer.apple.com/app-store/review/guidelines/) 作为透明度参考，不引入付费或冷却。[玩家对重复抽取动画的讨论](https://www.reddit.com/r/honkaiimpact3/comments/12j7out) 支持缩短到约 630ms 并允许跳过。DRUM_FILM=reports/revision/R04/drum npm run test:e2e -- tests/revision-drum.spec.ts。

### R04.06 当局奖励记录及交互回归

沿用分类收据汇总天赋和遗物，惊喜只在已入账时追加，最多保存当局七栋共 28 项，旧档缺失字段不反推。待处理数量包括未开的遗物、待选天赋、未开及已揭晓未领取惊喜。新周目清空当局记录，继承遗物收藏与已确认装备。记录不触发再次结算，打开未看的遗物前隐去名称。天赋选择与放弃走原有 UI 音效事件。新组件在减少动态偏好下取消转场。

参考 [WAI 披露交互](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) 保持按钮展开状态和焦点，[MDN 动态偏好](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion) 配合 Playwright 检查减少动画。复用 R04.03 [玩家对重复动效的反馈](https://www.reddit.com/r/PTCGP/comments/1p4nc8g/why_are_there_so_many_unnecessary_animations/)，保留快开和非阻塞收起。浏览器用原生按钮和键盘，三种交互分别调用已有的交付、装备和里程碑结算。

### R05.01 海港晨光母版

从本项目 PixelCore 试作 plan.json 的铁灰与琥珀色阶、Pixel Loom 的 cab.pixloom 双扇门分层以及扭蛋的珐琅亮边重新绘制。使用 src/render/home-study.ts 参数化程序生成，开发模式临时覆盖中后段立面以便看组团对比。STUDY_DIR=reports/revision/R05/study npm run test:e2e -- tests/home-study.spec.ts 产出两引擎横竖屏和三种网格。检查 Chromium 2.24–2.52 秒连续弹射，使用原投影，网格选择与候选理由见 home-style.md。

[动作转像素的制作分析](https://pixor.art/learn/dead-cells-3d-pipeline/) 用于分离动作与输出网格，[景深分层案例](https://kingdomtwocrowns.org/pixel-art/) 对应远景收窄明度区间，[像素社区对比度意见](https://www.reddit.com/r/PixelArt/comments/1vrd6vp/feedback_on_ui/) 用于复查竖屏前景和标记。光影取景只借鉴层次和光向，所有样件由项目源码生成。

### R05.02 可替换独立图块

Node 26 运行 npm run art:home，使用项目已安装的 Playwright Chromium 离线绘制。首次生成透明图块，以后默认不覆盖已有 PNG，修改程序母版后可显式 npm run art:home -- --replace。Node 的 stripTypeScriptTypes 显示实验 API 提示。reports/revision/R05/assets/catalog.json 由 slots.ts 生成，含资产键、候选源、预览、尺寸、归一化锚点、材质和版本。旧图层按独立画布记录，密度空值表示独立比例。图鉴外的主 HUD 手绘矢量保持原入口。新槽在开发服 ?study=files 验证，暗亮底对照见 edges.png。未新增依赖。

参考 [PixiJS 性能建议](https://pixijs.com/8.x/guides/production/performance-tips/) 小纹理复用，[Canvas 采样](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled) 在生成中禁平滑，[玩家开发社区边线问题](https://www.reddit.com/r/godot/comments/1ioefi4) 检查透明边缘。用 BU_UNFAKE=1 调用本机已核验 unfake.js 1.4 WASM，轿厢 7 色、样板层 12 色，4 倍往返逐字节相等。丢图用同槽程序绘制，栅格尺寸错误不拉伸，保留 SVG 的 viewBox 兼容。异步完成令场景失效一次。实录 4.50–4.78 秒检查弹簧和轿厢无白边。

### R05.03 钢架、砌筑、窗扇、收边

复用 Top-K 区间和既有屋面吊臂搬运、工人路线、托盘与锥桶，替换两栋住宅各工况与竣工通电面，轿厢、底座、井、导轨、弹簧和屋顶使用 48 网格。弹簧高度仍由真实受力位移决定，钢架初稿首级悬空，实机复查后补上细支架并镜像右侧早期立柱。居民作为独立窗内剪影，仅交付后按原有确定性种子分布。图谱检查 20 种像素互异且 66px 中缝全透明。录屏使用空地开发夹具、手动首飞、施工队和加速时钟；检查 9.18–9.46 秒相邻帧与运营段。命令 HARBOR_FILM=reports/revision/R05/harbor npm run test:e2e -- tests/harbor.spec.ts。

[模块化图块绘制介绍](https://www.youtube.com/watch?v=gij7lpQv-qo) 用于对齐导线，[Tiled 图层设计](https://docs.mapeditor.org/en/stable/manual/introduction/) 用于分离楼层和自由定位叠加件，[社区对重复纹理的讨论](https://www.reddit.com/r/PixelArt/comments/1ygyew4/critique_my_first_tileset/) 用于交付后窗内变化。新图层按需程序生成，不扩大整栋纹理，保留远景 LOD。

### R05.04 角色与氛围

自写 actors.ts 生成 24×24 行走、搬运、敲击、住户四组各四帧，底部中心锚定。身体有上下错位，支撑脚始终落在第 24 行，触地帧后移两像素抵消角色前进。施工队搬运与吊臂由实际 launch 启动，屋顶敲击由 apex 触发，暂停巡逻时钟防止复位跳动。非同楼事件不触发。住户仅交付后近景 2Hz 分窗错相，远景保留静态剪影或隐藏。背景只在近景 4Hz 平移云层，远景地面城市不漂，沿用既有施工扬尘。没有引入额外逻辑 tick 或第三方素材。

[动画师触地示例](https://www.animationmentor.com/blog/tutorial-adapting-four-legged-walk-to-uneven-terrain/) 用于脚底约束，[Godot 分帧动画](https://docs.godotengine.org/en/stable/classes/class_animatedsprite2d.html) 用于区分帧序和速率，[像素社区滑步反馈](https://www.reddit.com/r/PixelArt/comments/1yd6yte/japan_snowy_level_how_does_it_look/) 促成按步幅取样。ACTOR_FILM=reports/revision/R05/actors npm run test:e2e -- tests/actors.spec.ts 生成四行动作表及实机视频。

### R05.05 运营可读性

参考 [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/provide-an-option-to-adjust-contrast/) 将对比增强限制在文字周围，标尺使用深色字和浅描边。参考 [Chrome Rendering](https://developer.chrome.com/docs/devtools/rendering/performance) 将帧时间和录屏分开观察，防止把录像的采样间隔当作显示器刷新率。按 [独立开发者试玩记录](https://www.reddit.com/r/gamedev/comments/1s6x2m7/what_ive_learned_from_playtesting_22_indie_games/) 的思路保留原始截图与具体位置，独立审查指出运营缩得太小、左右光晕过亮、工地表过密。采用住宅运营构图、局部文字阴影和加大桌面行高，继续保留工地筛选与玩家自由镜头。运营地面纵坐标 89.5% 为候选，召回恢复 76.6%。录像运用项目已有 Playwright 和 Chromium，用 tools/review-frames.mjs 检查实际解码帧。

### R06.01 追加站点与旧档

借鉴 [Type Object](https://gameprogrammingpatterns.com/type-object.html) 把家族、位置、区域、前置区域和主线属性放进站表，沿用同一 Building。参考 [Factorio 迁移](https://lua-api.factorio.com/latest/auxiliary/migrations.html) 限定旧快照形状，保持旧七条随机流，按原始种子恢复新站各自的初始流。根据 [游戏社区的旧档讨论](https://www.reddit.com/r/gamedev/comments/1landx6) 同测真实旧在途档、细分档、二次导入与错误截断。保留通道检查，不触发补发。试验性追加高山中继站、月面采矿场、轨道船坞，ID 为 7 至 9。按区域前置证件开放，选建不加债务、不影响主线结局。默认全局派工只接主线，明确派驻、指定区域或队列可施工选建站。模拟器 optional 参数决定是否包含选建。界面默认显示主线，另保留全部和选建。选建楼体先用现有通用工序图，后续分区专项单独处理。

### R06.02 办公塔与商业中心

参考 [Crawl 开发复盘](https://www.gamedeveloper.com/design/game-design-deep-dive-creating-the-striking-pixel-art-of-i-crawl-i-) 的轮廓优先原则，办公塔使用细竖框和设备百叶，商业中心加宽公共外挑层和垂直灯牌。[Project Highrise 的租户区分](https://store.steampowered.com/app/423580/Project_Highrise/) 用作功能参照，隔断、工位、柜员和扶梯均由本项目自行绘制。[玩家对停站的讨论](https://steamcommunity.com/app/423580/discussions/0/358417461606712182/) 提醒公共层应当能从实际停靠辨认。商业试用大厅往返每五层的公共层，办公避开每八层的设备层，停稳后门灯变化，沿用到站账本。src/render/cbd.ts 两套各 21 个 202×48 图块、两张 48×36 门态和一个功能层，仍由现有 Pixi 资源生命周期统一释放。中段用浏览器时间推进缩短录像。审查远景看见两种差异外挑边，近景公共层与设备层均可见，缩放时邻楼可能投影在 HUD 后方。

### R06.03 珠峰站与中继站

参考 [雪山环境案例](https://80.lv/articles/check-out-this-winter-environment-of-an-old-keep-in-the-mountains) 的主次峰分层，[珠峰观测站图示](https://dragon2.esa.int/docs/11A09_DRAGON/dr2-prague11-5341-ma.pdf#page=18) 的独立仪器支架，以及 [像素画社区关于山体明暗的讨论](https://www.reddit.com/r/PixelArt/comments/125ogkm)。自绘明暗两面和积雪沟槽，云带与既有远峰分层。src/render/alpine.ts 使用 368×576 固定小图铺在既有山界内，两套 24 张图块沿用商务尺寸契约。12 帧防护服叠加在原有动作锚点。运输站按营地递进，中继站从山脚到观测平台往返，停站间距为实验参数。初版浏览器提示 Graphics 添加子项已弃用，改用同坐标 Container。

### R06.04 月面两站

参考 [NASA 月面环境](https://www.nasa.gov/reference/moonbase-environment/) 区分防尘、气密和发电设备，[环境美术师地形工作流](https://80.lv/articles/borderlands-and-gears-of-war-artist-on-fast-ue4-scenes) 的尺度分层与 [像素画社区反馈](https://www.reddit.com/r/PixelArt/comments/17iwrah) 对坑缘和斑点的区分。用独立生成的 512×192 月壤弧面连接两站，撞击坑按一致光向画暗壁和亮缘；远地球随已有视差移动。src/render/lunar.ts 在 48 像素网格上生成两套 24 张资产和 12 帧密封服。采矿以矿箱梁架和倾斜输送机为主，基地以气密门、散热器和蓝色太阳翼为主。每四层矿料返底、每五层能源平台停站是候选。复用既有弹簧运动、停稳结算与输入判定。

复查近景和区域往返时发现 80 层基地在返回后只显示两条通用色带。给单站聚焦的分区图块独立 4/5 屏幕像素切换阈值，世界概览继续沿用 7/10。复录 1280×720 已恢复气密舱与太阳翼。小屏与自由拉远仍允许进入简化模式。

### R06.05 深空桁架

参考 [NASA 空间站桁架](https://www.nasa.gov/international-space-station/integrated-truss-structure/) 对载荷、散热结构的分工，[Marco Autilio 模块化设计](https://80.lv/articles/see-how-to-set-up-a-space-station-modular-environment-with-maya-unreal-engine-5) 的拼接思路，以及 [Space Engineers 玩家空间站](https://www.reddit.com/r/spaceengineers/comments/1jw3v3u) 的轮廓辨识。采用自绘镂空桁架，每步增添纵杆、斜撑或节点，保留真实逐层施工。信标窄脊、紫色真空导引、能量舱逐节点运行；船坞宽桁架、锁爪、货架往返。保留远天体和稀疏星云，沿用既有真空防护。src/render/orbit.ts 每套 24 张图块另配 66×24 轨道和 256×48 平台，沿用锚点。停靠步距 8 和 6 为候选。双端测试检查各自 24 张资源不同、井内留白、桁架开口面积和轨道差异。

### R06.06 全区复核

参考 [模块化院落制作](https://80.lv/articles/modeling-and-texturing-assets-and-foliage-for-a-detailed-3d-environment)、[图集变体工作流](https://docs.unity3d.com/es/2021.1/Manual/SpriteAtlasWorkflow.html) 和 [大地图分区讨论](https://vi.reddit.com/r/gamedev/comments/3x099k/what_is_a_good_way_to_procedurally_generate_large/?sort=qa)。按家族维护可独立替换的绘制源，按楼层语义复用主工序。核查发现住宅二号楼只靠色调与随机物件区别，新增每三层一座错层露台，保留共享施工和居住动作，预留井宽。独立生产页面从主线七站与三个选建站逐一进入，选建站实际弹射后返回。没有移植外部引擎或图集资源。

### R07.01 命中即传播

结合 [光束制作复盘](https://80.lv/articles/using-unreal-engine-to-make-an-anime-inspired-stylized-fire-beam-vfx)、[Pixi 混合与精灵变换](https://pixijs.com/guides/components/scene-objects/) 和 [Real Time VFX 渐变噪声讨论](https://realtimevfx.com/t/noise-based-lightning-shader-like-in-zelda/3047)。选择单张预生成噪声渐变上的加色混合，井宽由真实轨道与计划共用，避免低配分支需要全屏后处理。旧两侧金光只供竣工。命中快照按游戏时钟推移，脱离镜头与轿厢裁剪，实际回弹使用同一目标。在途升级不改已锁定高度；施工队在提前命中后预约仍保留落地奖励并接管，接管清除计划。旧档缺少计划时补 null，不追播特效。试验传播 150ms 或短飞上升一半，停留 60ms，回收 230ms，溢出不超过 0.48 层。原先逐帧断言读取下端固定的束长，现测量移动底端加长度恢复实际头部，保留领先判据。

首轮验证发现两处兼容性问题。快照严格校验字段数，空计划改为显式 null 并兼容缺失字段。已命中后允许施工队预约，不能一律拦截。浏览器固定采样改为逐帧监听 QTE 条件，防止选择器退避等待跨过短窗口。

### R07.02 双向尾迹

参考 [Motion Twin 动画管线复盘](https://www.gamedeveloper.com/production/art-design-deep-dive-using-a-3d-pipeline-for-2d-animation-in-i-dead-cells-i-) 保留可打断的准备、释放、冲程、触底、恢复五拍，使用 [TrailRenderer 宽度曲线](https://docs.unity3d.com/ja/current/ScriptReference/TrailRenderer-widthMultiplier.html) 的宽度与整体倍率分离，以及 [Real Time VFX 的拖尾分享](https://realtimevfx.com/t/shannon-mcsheehan-lol-fx-knowledge-share/1133?page=3) 对亮度和方向的处理。已有离散动作、接触形变与镜头缓动保留。预分配最多 6 条锥形光迹，按飞行时间采样宽度和亮度，方向取世界速度，连击增加到 6 道，低配 2 道，最大 152 屏幕像素。避免根据经过多少帧累积强度或用镜头速度误触发；不暂停物理。

### R07.03 住宅照明对照

对照 [GPU Gems](https://developer.nvidia.com/gpugems/gpugems/part-v-performance-and-practicalities/chapter-35-leveraging-high-quality-software)、[Godot 二维灯与遮挡](https://docs.godotengine.org/en/stable/tutorials/2d/2d_lights_and_shadows.html) 以及 [社区法线对比](https://www.reddit.com/r/godot/comments/1qu71ln/use_normal_maps/) 选择固定方向光烘焙加世界空间移动灯，避免持续重算法线。核对 tools-inventory.csv 与本地 README。FancyLighting 0168269 是 tModLoader，Scallop 7e568b9 针对 URP，Laigter 0174670 是 GPL Qt 工具，均不嵌入。Dynamic Lights 无可核实授权，未取源码。沿用 PixelCore d6ed15e 既有样张的分层方式。node tools/cab-light.mjs 用 Xprite Lighter 9324f3f 和 PixelFX 5294518 编码器处理自绘 home.car.png，输出 normal.png、emissive.png 与实际使用的 cab.key.png。运行时复用图块、双侧衰减与轨道遮挡遮罩、接地影及柔光叠加，非全局光追。替换车体后应重新生成。低配禁用、远景减弱，开发服 ?light=0 可关闭。

1280×720 同种子，录屏中各 175–176 个 rAF 间隔，关/开/低配 P95、P99 毫秒分别为 Chromium 18.5/19、18.4/18.7、18.4/18.8；WebKit 28/33、27/32、28/31。WebKit 关闭时一次超过 50ms。样本短且含截图开销，不据此推断性能提升。逐帧核对 5.20–5.32 秒光源跟随车体，界面未受叠加影响。

### R07.04 区域光与风雪

参考 [Kingdom 创作者访谈](https://www.gamedeveloper.com/design/-i-kingdom-two-crowns-i-and-the-practical-intersection-of-pixel-art-and-roguelike-design)、本地 [FancyLighting](https://github.com/RandomComputerUser/FancyLighting) 及 [tModLoader 玩家报告](https://github.com/tModLoader/tModLoader/issues/3100)，将物体照明和背景留在不同图层，避免近处的灯压掉远景。沿用 RegionBlend 权重插值表面环境光，机舱照明跟随所在站点。住宅保持暖灯，商务使用玻璃反射与蓝色设备灯，山地冷色与最多 24 个雪点，月球降低环境光并反转加强投影，深空突出局部信号。月面和深空各 8 颗远景光尘，低配或减少动态时不更新天气。无昼夜经济时间。?light=0 仅关闭物体照明以便对照，保留环境层。

### R07.05 施工接触与减少闪光

依据 [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/)、[Pixi 精灵批处理建议](https://pixijs.com/7.x/guides/production/performance-tips) 和 [玩家关于遮挡与粒子开关的讨论](https://www.reddit.com/r/memeframe/comments/1xsw12g/please_de_enoght_whit_the_particals_effect/)，不用叠加全屏白闪。沿用本项目 materials 的 Canvas 生成器和 Rewards 池。weld 为原创 11×11 白色十字星，中央锚点，按施工级别染青或金，0.20–0.33 秒，尘土延后 35ms。普通近景 2 星 1 尘，跨五级 4 星 3 尘，远景或减光单星。游戏事件 work 只描述实际增量，零金币施工也可见，饱和楼层不发，压力世界沿用区间表现。24 条之后限流施工表现，账本不丢。金币仍使用原币图标，竣工独占逐层点亮和高优先级双向爆发，稀有奖才有金雨。混音设置中可当场减少闪光，本次页面有效，不写存档。保留系统减少动态与低画质策略及原声音事件。

### R08.01 同种子存档回放

沿用 [Fiedler 的确定性复放](https://gafferongames.com/post/deterministic_lockstep/) 和 [fast-check 的模型对照](https://fast-check.dev/docs/guides/model-based-testing/)，结合[玩家报告的重新打开游戏后进度丢失](https://www.reddit.com/r/incremental_games/comments/1crvvvv)。只核余额会漏掉重复领取、随机流或奖励选项变化，故在交付、锁奖、入账后分别恢复，比较完整终态、逐站轨迹和收据，并在生产入口连续刷新。保留 simulate API 的四级旧回放兼容，命令行默认切换至二十级及天赋、奖励路线。旧版对照使用同内核的 K4 模式，未模拟历史客户端存储实现。

### R08.02 同条件画面审查

参考 [Playwright 录像生命周期](https://playwright.dev/docs/videos)、[游戏可访问性设计指南](https://gameaccessibilityguidelines.com/basic/) 和[玩家镜头眩晕反馈](https://www.reddit.com/r/AskReddit/comments/1yn7aoi/people_who_get_motion_sick_playing_games_how_have/)。沿用 threejs-qa-release 动态接触前后和双向输入检查法。静态图集无法检验真实施工进度，故保留 1280×720、seed 41、自动画质的实机录像，按每趟结束后的实际存档核对首层工作量。双端共用原视差和过渡测试，另存目录避免覆盖旧证据。9 层低画质和手机作为附加对照，48 层使用统一自动画质。录屏为 960×540，不能据此断言高刷设备体验。

### R08.03 长程性能采样

参考 [Paul Lewis 的帧预算](https://web.dev/articles/rendering-performance)、[Chrome DevTools 的强制回收前后对照](https://developer.chrome.com/docs/devtools/memory-problems) 和[浏览器玩家长时间游玩后卡顿的反馈](https://www.reddit.com/r/firefox/comments/1sefff2/browser_games_slowing_down_the_longer_i_play_on/)。按本地 performance-optimization 技能分开记录帧间隔、脚本与任务累计时间、绘制调用，不用 CPU 耗时推算 GPU 时间。保留旧三组短测条件，新增五区同次序切换，每约 30 秒回到深空记录一次并强制回收。保留回收往返耗时，不将其解释为自然 GC 暂停时间。生产包复用原 perf.mjs 的 WebGL 计数器，以相同 DPR 和操作对照 auto/low，避免在游戏运行时增加测量逻辑。

生产构建有意关闭 URL 调试参数，原先仅开发参数可选择低配，导致首次实测两档画布都为 2000×1250。保留参数隔离，在“混音设置”加入本页可逆低画质按钮，走原分辨率、天气、局部光源和反馈降级路径，不改存档。第一版截图中悬停浅金字与纸色底对比不足，限制外部工具栏的悬停色，菜单使用深字和按钮底色。

### R08.04 离线与许可

按 [Vite 相对路径构建](https://vite.dev/guide/build.html)、[MIT 原许可文本](https://opensource.org/license/MIT) 和[玩家对无网络单人游戏的需求](https://www.reddit.com/r/videogames/comments/1v5blnu/no_wifi_games_recomendations/)，保留相对 base，采用本地静态服务且在双端拦截非本地请求。用临时源副本移除皮肤再构建，避免直接删除正式资源。许可清单覆盖完整生产依赖闭包，包含类型包，便于跟踪间接依赖。测试和美术工具不进入游戏。

### R08.05 交接

使用现有阶段报告、R08 实测、工具清单和 Git 提交校验，不重复下载。再次核对本地资源与公开检索，未识别可靠的音乐盒抽奖源，按 R04.05 原定回退记录。保留独立报告和第一证据索引，完整证据数组以 progress.json 为准。发布候选与开发工作区分开，试玩归档只含生产文件、原许可和本地启动说明。
