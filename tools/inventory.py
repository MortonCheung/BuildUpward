"""Refresh the R00 tool audit without fetching or running any third-party code.

Use python3 tools/inventory.py [Skills-directory]. Preserve reviewed evidence for
the same upstream commit. A local license label never authorizes bundled assets.
"""
import csv
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs/revision-20261217/tools-inventory.csv'
SKILLS = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else Path.home() / 'Desktop/Skills'
FIELDS = 'name origin commit license localPath status usage artifact blockedReason'.split()
# Audit keys are upstream identities, not checkout names.
TOOLS = """ASMALLSHELL/CutePixel-Font|TTF 中文字形覆盖，保留 OFL
yangsir2077/pixel-loom|Python≥3.11 Pillow NumPy MCP，pywin32 仅 Windows；分层像素编辑
patch-gg/pixelfx|Node≥18，序列特效
ASMALLSHELL/Scallop-OpenSource|Unity URP 法线与脏区思路，不迁移引擎
rhinoc/xprite-lighter|Node TypeScript 法线与重光照，另查 LICENSES
systemchester/FrameRonin|拼接动画，不能用同名 MCP 冒充
GOODDAYDAY/FrameRonin-MCP|Python≥3.11 Pillow NumPy OpenCV rembg，拼接备选
EverettFish/holo-card-studio|Blender 多层卡面，禁止自动下载便携包
siliconjungle/shapeshift-labs-ink-studio|Web 高斯泼溅，非核心，不引入重依赖
Dksie09/unfold|Web 翻页结构
danielwh2/sprite-stacking|Python Pillow NumPy，四向物体切片
majidmanzarpour/threejs-game-skills|五拍动效设计，不安装全局 Skill
effekseer/Effekseer|CMake 编辑器，独立输出粒子序列；工具与后端另查
RodZill4/material-maker|Godot 离线材质
Auburn/FastNoise2|CMake C++ 噪声，不嵌入浏览器
yaoderek/littlecity.io|Web 建筑选择反馈
leigest519/OpenGame|Web 试玩工程参考
zeux/meshoptimizer|C++ 网格压缩，待实际模型需求
aldegad/sprite-gen|Python≥3.11 透明边缘与图集，本地源图，不启用付费 API
Sunghwan0112/spritecast|精灵生成，API 密钥与计费未授权
img2threejs/img2threejs|Web 3D，仅图鉴可能需要
Donchitos/Claude-Code-Game-Studios|开发流程文档，不安装全局插件
recastnavigation/recastnavigation|C++ 导航，二维电梯无需求
jrouwe/JoltPhysics|C++ 物理，保留原运动模型
xikhar/pixelcore|独立 WebGL2 像素分层与光照
Orama-Interactive/Pixelorama|Godot 像素编辑，源码不代表已安装应用
LibreSprite/LibreSprite|CMake 像素编辑备选
PixiEditor/PixiEditor|.NET 桌面编辑备选，未验证 Mac 二进制
jenissimo/unfake.js|Rust WASM Bun，假像素校准
danielgatis/rembg|Python ONNX 抠图，无预置模型不拉权重
odrick/free-tex-packer|Node 图集与帧元数据
mapeditor/tiled|Qt 地图编辑备选
azagaya/laigter|Qt 法线编辑备选
effekseer/EffekseerForWeb|WebAssembly 粒子运行时备选
pixijs/filters|PixiJS ≥8.5，适配现有 v8，限局部滤镜
RandomComputerUser/FancyLighting|Terraria tModLoader 光照算法，不装入游戏
tModLoader/tModLoader|Terraria 分层与过渡原理，未移植引擎
BMagnu/Dynamic-Lights-Terraria|Terraria tModLoader 局部光源，不装入游戏
AlanUncommon/anormal-vfx-pix|Web 轨迹特效，未认定为原文同名工作台
YouhuaUncle/Pixel-art-3D-to-2D-rendering-in-Godot|Godot 动作烘焙
xxbb11122/holo-reverse|恢复仓库，仅观察拆封交互；禁复制代码与素材
HRuiCcc/RuiC-card-skill|全息卡材质，生成图权利另查
gamedev-skills/awesome-gamedev-agent-skills|web-game-playtest，真实按键与截图
"""
def git(path, *args):
    r = subprocess.run(['git','-C',str(path),*args], capture_output=True, text=True)
    return r.stdout.strip() if r.returncode == 0 else ''

def license_id(path):
    if (path/'OFL.txt').exists():
        return 'OFL-1.1 (font only)'
    if (path/'LICENSE.BSD').exists() and (path/'COPYING').exists():
        return 'GPL / BSD / Apache (see COPYING)'
    for f in sorted(path.iterdir()):
        if not f.is_file() or f.stem.lower() not in ['license','copying']:
            continue
        s = f.read_text(errors='replace')[:2500].lower()
        if 'mit license' in s or 'permission is hereby granted, free of charge' in s:
            return 'MIT'
        if 'apache license' in s and 'version 2.0' in s:
            return 'Apache-2.0'
        m = re.search(r'gnu (lesser )?general public license\s+version (\d)',s)
        if m:
            return ('LGPL' if m[1] else 'GPL')+'-'+m[2]+'.0'
        if 'altered source versions' in s and 'origin of this software' in s:
            return 'Zlib'
    return 'unverified'

def inventory():
    found = {}
    for marker in sorted(SKILLS.glob('gamedev/*/*/.git')):
        path = marker.parent
        origin = git(path,'remote','get-url','origin')
        m = re.fullmatch(r'(?:https://github.com/|git@github.com:)([\w.-]+/[\w.-]+?)(?:\.git)?/?',origin)
        if m:
            found[m[1].lower()] = path
    for line in TOOLS.splitlines():
        repo,usage = line.split('|')
        name = repo.split('/')[1]
        path = found.get(repo.lower())
        row = dict(name=name,origin='https://github.com/'+repo,usage=usage,license='unverified',
                   status='blocked',blockedReason='未匹配本机同源仓库；链接仅作核查线索')
        if path:
            lic = license_id(path)
            row.update(localPath=str(path),commit=git(path,'rev-parse','HEAD'),license=lic,
                       status='reference-only',blockedReason='')
            if lic=='unverified' or name in ['spritecast','holo-reverse']:
                row['blockedReason']='授权未核实或需外部服务，仅限观察'
            if path.parent.name=='art-lab':
                row['status']='cloned'
                if name in ['material-maker','tModLoader']:
                    row['blockedReason']='仅 sparse 顶层文档，未构建'
                if name=='RuiC-card-skill':
                    row['license']='MIT (software only)'
            if name=='awesome-gamedev-agent-skills':
                row.update(status='used',artifact='tests/revision-baseline.spec.ts')
        elif name in ['FrameRonin','Dynamic-Lights-Terraria','holo-reverse']:
            row['blockedReason']='R00.02 GitHub API license=null，不克隆，仅观察'
        yield row
    for name,origin in [
                        ('Lights And Shadows','https://steamcommunity.com/workshop/filedetails/?id=2670628346'),
                        ("Zeno’s Cards",'https://cards.zenojor.com/packs')]:
        yield dict(name=name,origin=origin,status='reference-only',license='unverified',usage='仅观察，不安装或复制')
    for names,status,reason in [
        ('See-through|Pocket City|Forma/Fulma|Vork|Anormalmath 特效工作台|Unity-MCP|UI术语Skill|音乐盒抽奖','blocked','本机未匹配确切来源或许可，不安装'),
        ('DDL Pixel Studio Pro|Tripo|Nano Banana|Rodin|Mixamo|Auto-Rig Pro','blocked','商业或费用及许可未确认，不登录、不购买'),
        ('Terrain3D|VoxelTools|ozz-animation|The Forge|kkjang/sprite-gen','not-applicable','不属本轮二维生产链或为不同项目')]:
        for name in names.split('|'):
            yield dict(name=name,status=status,license='unverified',blockedReason=reason)

if __name__ == '__main__':
    old = {}
    if OUT.exists():
        with OUT.open() as f:
            old = {row['name']:row for row in csv.DictReader(f)}
    rows = list(inventory())
    for row in rows:
        prev = old.get(row['name'],{})
        if prev and all(prev.get(k)==row.get(k,'') for k in ['origin','commit','localPath']):
            for key in ['status','usage','artifact','blockedReason']:
                row[key] = prev[key]
    with OUT.open('w',newline='') as f:
        w = csv.DictWriter(f,fieldnames=FIELDS,lineterminator='\n')
        w.writeheader()
        w.writerows(rows)
