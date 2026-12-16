// 生成 preview/index.html：本地直接双击可看（数据内联，图片走相对路径）
import { writeFileSync } from "node:fs";
import { A } from "./export.mjs";

export function buildPreview(manifest) {
  // 预览页在 preview/ 子目录里，manifest 里的路径以仓库根为基准 → 统一加 ../
  const rel = (p) => String(p).replace(/^assets\//, "../assets/");
  const data = JSON.stringify({
    ...manifest,
    scenes: manifest.scenes.map((s) => ({
      ...s,
      image: rel(s.image), image2x: rel(s.image2x), sheet: rel(s.sheet), gif: rel(s.gif),
      layers: Object.fromEntries(Object.entries(s.layers).map(([k, v]) => [k, rel(v)])),
    })),
    tiles: manifest.tiles.map((a) => ({ ...a, image: rel(a.image), image2x: rel(a.image2x) })),
    sprites: manifest.sprites.map((a) => ({ ...a, image: rel(a.image), image2x: rel(a.image2x) })),
  });
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>《向上施工》核心玩法资产包 v1</title>
<style>
  :root{
    --bg:#0b1017; --panel:#0f1622; --line:#1e2a3a; --ink:#c9d6e2; --dim:#6b849b;
    --brass:#e8b04b; --brass2:#8a5a1d; --teal:#4fd1c5;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);
    font:14px/1.7 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
  header{padding:28px 32px 18px;border-bottom:1px solid var(--line);
    background:linear-gradient(180deg,#101a2c,#0b1017)}
  h1{margin:0 0 6px;font-size:22px;letter-spacing:.5px}
  h1 b{color:var(--brass)}
  .sub{color:var(--dim);font-size:12.5px}
  section{padding:24px 32px;border-bottom:1px solid var(--line)}
  h2{font-size:13px;letter-spacing:2px;color:var(--dim);margin:0 0 16px;font-weight:600}
  .scenes{display:flex;gap:24px;flex-wrap:wrap}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:12px}
  .card h3{margin:0 0 10px;font-size:13px;color:var(--brass);letter-spacing:1px;font-weight:600}
  .stage{position:relative;image-rendering:pixelated;background:#070b10;border:1px solid var(--line)}
  .stage img{display:block;image-rendering:pixelated;width:288px;height:448px}
  .stage img.layer{position:absolute;inset:0;transition:opacity .15s}
  .toggles{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
  .toggles button{background:#111b28;border:1px solid var(--line);color:var(--dim);
    font-size:11px;padding:3px 9px;border-radius:3px;cursor:pointer;letter-spacing:.5px}
  .toggles button.on{color:#0b1017;background:var(--teal);border-color:var(--teal)}
  .toggles button:hover{border-color:var(--brass2)}
  .grid{display:flex;flex-wrap:wrap;gap:12px}
  .cell{background:var(--panel);border:1px solid var(--line);border-radius:4px;padding:8px;
    width:150px}
  .cell .box{height:96px;display:flex;align-items:center;justify-content:center;
    background:#070b10;border:1px solid #131c28;margin-bottom:6px;overflow:hidden}
  .cell img{image-rendering:pixelated;max-width:100%;max-height:100%}
  .cell .id{font-size:11.5px;color:var(--ink);letter-spacing:.4px}
  .cell .meta{font-size:10.5px;color:var(--dim)}
  a{color:var(--teal);text-decoration:none;font-size:11.5px}
  a:hover{text-decoration:underline}
  .dl{display:flex;gap:18px;flex-wrap:wrap;font-size:12px}
  .dl a{display:inline-block;padding:6px 12px;border:1px solid var(--line);border-radius:3px;
    background:#111b28;color:var(--ink)}
  .dl a:hover{border-color:var(--brass2);color:var(--brass)}
  table{border-collapse:collapse;font-size:12px}
  td{padding:3px 18px 3px 0;color:var(--dim)}
  td b{color:var(--ink);font-weight:500}
  code{background:#111b28;padding:1px 5px;border-radius:2px;color:var(--brass);font-size:11.5px}
</style>
</head>
<body>
<header>
  <h1>《向上施工》核心玩法资产包 <b>v1</b></h1>
  <div class="sub">垂直切面母版 · Lv1 木架卷扬 / Lv2 黄铜曳引 · 224×64 垂直可平铺楼层图块 · 所有图片均由 <code>src/</code> 代码渲染</div>
</header>

<section>
  <h2>切面母版</h2>
  <div class="scenes" id="scenes"></div>
</section>

<section>
  <h2>垂直平铺图块</h2>
  <div class="grid" id="tiles"></div>
</section>

<section>
  <h2>远景剪影（复用 v02）</h2>
  <div class="grid" id="sprites"></div>
</section>

<section>
  <h2>规格</h2>
  <table id="spec"></table>
</section>

<section>
  <h2>下载</h2>
  <div class="dl" id="dl"></div>
</section>

<script>
const M = ${data};
const LAYERS = M.scenes[0].layerOrder;
const LAYER_NAME = { bg:"背景/天空", structure:"建筑", elevator:"电梯", actors:"角色", fg:"前景光效" };

/* —— 切面 —— */
const sc = document.getElementById("scenes");
M.scenes.forEach(s=>{
  const card = document.createElement("div");
  card.className = "card";
  card.innerHTML =
    '<h3>' + s.title + '</h3>' +
    '<div class="stage">' +
      LAYERS.map(n=>'<img class="layer" data-n="'+n+'" src="'+s.layers[n]+'" style="opacity:1" />').join("") +
    '</div>' +
    '<div class="toggles">' + LAYERS.map(n=>'<button data-n="'+n+'" class="on">'+LAYER_NAME[n]+'</button>').join("") + '</div>' +
    '<div style="margin-top:8px;font-size:11px" class="dl">' +
      '<a href="'+s.image+'" download>scene.png</a> ' +
      '<a href="'+s.image2x+'" download>@2x</a> ' +
      '<a href="'+s.sheet+'" download>sheet</a> ' +
      '<a href="'+s.gif+'" download>gif</a>' +
    '</div>';
  sc.appendChild(card);
  card.querySelectorAll("button").forEach(b=>{
    b.onclick = ()=>{
      const n = b.dataset.n;
      const on = b.classList.toggle("on");
      card.querySelector('.layer[data-n="'+n+'"]').style.opacity = on ? 1 : 0;
    };
  });
});

/* —— 网格 —— */
function fill(el, list){
  list.forEach(a=>{
    const c = document.createElement("div");
    c.className = "cell";
    c.innerHTML = '<div class="box"><img src="'+a.image+'" alt="'+a.id+'" /></div>' +
      '<div class="id">'+a.id+'</div>' +
      '<div class="meta">'+a.size.w+'×'+a.size.h + (a.tile&&a.tile.v?' · 垂直平铺':'') + '</div>' +
      '<a href="'+a.image+'" download>png</a> · <a href="'+a.image2x+'" download>@4x</a>';
    el.appendChild(c);
  });
}
fill(document.getElementById("tiles"), M.tiles);
fill(document.getElementById("sprites"), M.sprites);

/* —— 规格 —— */
const st = M.standard;
document.getElementById("spec").innerHTML =
  [["设计像素", st.unit],["基础图块", st.baseTile+"×"+st.baseTile+" px"],
   ["对齐网格", st.grid+" 的整数倍"],["楼层高 / 楼宽", st.floorHeight+" / "+st.buildingWidth],
   ["切面画布", st.scene.w+"×"+st.scene.h],["透明度", st.alpha],
   ["光照", st.light],["描边", st.outline]]
  .map(([k,v])=>'<tr><td>'+k+'</td><td><b>'+v+'</b></td></tr>').join("");

/* —— 下载 —— */
document.getElementById("dl").innerHTML =
  ['manifest.json','package.json'].map(f=>'<a href="../'+f+'" download>'+f+'</a>').join("");
</script>
</body>
</html>`;
  writeFileSync(A("preview", "index.html"), html);
  console.log("preview/index.html");
}
