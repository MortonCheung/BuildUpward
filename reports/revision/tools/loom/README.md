# R00.02 轿厢样件

在正式项目根目录执行，须使用已核对的本机依赖和 Node 26。全程离线，无需安装 MCP、启动桌面应用或写入共享目录。仅试跑模型与 WASM，未验证完整 Studio 或 MCP 服务。

```sh
P="$HOME/Desktop/Skills/gamedev"
PYTHONPATH="$P/pixel/pixel-loom/project:$HOME/Desktop/ChessLabCodex/.local/art-py" \
"$P/modeling/Blender.app/Contents/Resources/4.5/python/bin/python3.11" -B tools/loom-smoke.py
```

- [yangsir2077/pixel-loom](https://github.com/yangsir2077/pixel-loom) 0.8.1，b505805a255bab153199df6142d9b08d21312316，MIT。系统 Python 3.9 低于要求，改用本机 Blender 的 Python 3.11、NumPy 1.26.4 及现有只读 Pillow 11.3、jsonschema 4.26、pydantic 2.14。按其 pixel-loom 技能使用分层批量像素操作。模型实际保存并重开 cab.pixloom，底层为橙色双门，Lights 层为灯带与上行标识。原创建模试样 cab.png 为 32×24，底中心锚点，透明边缘。没有导入外部图像。文件内部项目 ID 每次生成不同，断言基于像素。
- [jenissimo/unfake.js](https://github.com/jenissimo/unfake.js) 1.4.0，663686899e8394dfda25efd7f2a947f008c6f676，MIT。未装 cargo 或 bun，调用已随仓库提供的本地 WASM，未分发该库。将 input4x.png 的 128×96 像素送入 detect_auto，实测自动识别 4 倍，downscale_rgba_packed 和 encode_png_bytes 输出 calibrated.png。逐字节比对 32×24 RGBA 一致。仅证明整倍校准可用，不外推到带噪声、非等比输入。
