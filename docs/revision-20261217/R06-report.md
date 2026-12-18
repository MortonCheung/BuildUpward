# R06 五区十站验收

十站中七站沿用原主线，追加三站。每区两座，珠峰、月面、深空的第三站未制作。高山中继站、月面采矿场、轨道船坞不增加债务，均可在区域开放后从右侧选建页进入。原有自动接班优先主线，可明确派队到选建站。迁移仅为旧七站补空状态和独立随机流，保留交付记录。

|专项|提交|主要证据（相对 reports/revision/R06）|
|---|---|---|
|01|d04afe0|sites 下双端选建施工及区域往返|
|02|6e36e84|cbd 下办公与商业|
|03|0f94884|alpine 下主站及中继|
|04|ee9a2b7|lunar 下基地与采矿场|
|05|9f72b44|orbit 下信标与船坞|

## 替换矩阵

每行均支持 20 工序、通电与运营。源码根目录 src/render。以代码绘制源为准，候选图未定稿。所有绘制均为本项目原创，参考和取舍见 docs/revision-decisions.md。主站不应套用附属站的随机贴图。图块位于 materials.ts 返回值中，以家族名索引。非住宅数组 0–19 是工序，20 为通电，21 和 22 分别闭门和开门，23 为节点。水平格 202×48，透明井 x=68..133，左上起铺，48×36 轿厢底部居中，设备层同格。帧率由真实停站和施工事件驱动，不随画面刷新率变化。

|ID 与家族|施工及运营|光照参照|可单独替换源|
|---|---|---|---|
|0 home|住宅梁柱、窗户和住户|海港晨光、琥珀窗|harbor.ts、home-study.ts、actors.ts|
|1 home|同族加 236×48 悬挑露台|冷色墙面、暖灯带|harbor.ts terrace|
|2 office|办公隔断、设备百叶|冷天光、显示器|cbd.ts office|
|3 commerce|柜台、外挑公共层|暖招牌、扶梯灯带|cbd.ts commerce|
|4 summit|物资舱、营地|雪反射、橙色定位|alpine.ts summit、glacier|
|7 relay|天线、观测平台|冷钢、仪表灯|alpine.ts relay、winterCrew|
|5 habitat|气密门、太阳翼|地球蓝边、舱门指示|lunar.ts habitat、regolith|
|8 mine|货箱、输送机|矿黄、冷灰阴影|lunar.ts mine、suits|
|6 beacon|脊梁、信号节点|青紫导航光|orbit.ts beacon、track、platform|
|9 dock|桁架、锁爪|琥珀引导灯|orbit.ts dock、track、platform|

优先重画近景舱门和节点，再调整角色与地形，最后处理远景。仅改上述绘制函数和 environment.ts、horizon.ts 中的景物无需改逻辑。保留透明井和锚点，新增贴图纳入 materials 的扁平列表统一释放。轨道 66×24、平台 256×48、雪山 368×576、月壤 512×192。角色沿用 24×24 底部锚点。光照为色板与静态亮面候选，尚无全套法线或发光贴图。修改停靠和层间距需同步 core/game.ts 与 tower.ts，不能仅替换外观。


## 实机与回归

测试基于 9f72b44 加本专项工作区。npm run typecheck、155 单测、npm run build 通过。主包 621.91 kB 有警告。生产版保留 3 份坏档，七主站交付、结清五节点 10000、二周目安全帽首飞 9 层。VISIT=1 VISIT_DIR=reports/revision/R06/tour BU_PREVIEW=http://127.0.0.1:5592/ node tests/campaign.mjs 录制真实生产导航，tour/visit.webm 26.56 秒，visit0–9.png 均为 1280×720。复查船坞 21.74 至 21.86 秒连续四帧及十站总览。选建站在独立浏览器页面手动启动，完整交付见对应分区加速录像。住宅全循环见 R05/after/home.webm。check 下双端 return、cbd、peak、moon、deep 为 1440×900，可与 R05/check 对照。

PROFILE_DIR=reports/revision/R06/check PROFILE=profile REV_BASELINE=1 npm run test:e2e 16.4 分钟，146 项通过，WebKit 4 项 CDP 性能和触控模拟跳过。Chromium 同配置 36 层、百万层、商务双队 P95 为 16.7、16.8、16.7 ms，P99 均 16.8 ms，无超过 50 ms 的帧。5 到 60 次切楼，151 对象和 4939614 纹理像素保持不变，较 R05 多 2097312 像素，主要是预生成的各区静态图块。堆从 11545432 到 13093704 字节，不能证明长期收敛。真 Safari、真触控和高刷未测。上述候选仍待人工评审。

本地 npm run dev 后按输出地址访问，右侧主线、选建与全部筛选，开发服可用 /?lab=1&site=8 快速定位月面采矿场。

R06.06 本地提交 d6574c5。
