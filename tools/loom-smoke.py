"""Draw a small layered test cab and verify its editable round trip."""
from pathlib import Path
from pixel_workbench.model import Document
from PIL import Image

out = Path('reports/revision/tools/loom')
out.mkdir(exist_ok=True, parents=True)
doc = Document(32, 24, 'Build Upward · cab')
ops = []

def box(x, y, w, h, color):
    ops.append(dict(op='pixels', points=[[i,j,color] for j in range(y,y+h) for i in range(x,x+w)]))

ink = '#181c2e'
box(2, 2, 28, 20, ink)
box(4, 1, 24, 22, ink)
box(3, 3, 26, 16, '#b8526a')
box(4, 2, 24, 15, '#df9445')
box(4, 2, 24, 2, '#fff0a6')
box(6, 5, 20, 13, ink)
for x in (7, 17):
    box(x, 6, 8, 11, '#243d67')
    box(x, 6, 8, 8, '#3978a8')
    box(x, 6, 8, 2, '#65bad0')
    box(x+1, 9, 1, 4, '#65bad0')
box(4, 19, 24, 2, '#79839b')
ops.append(dict(op='layer_add',name='Lights',id='lights'))
for x in (3, 27):
    box(x, 7, 2, 7, ink)
    box(x, 8, 2, 4, '#b0e4a3')
for i in range(4):
    for x in (15-i, 16+i):
        box(x, 9+i, 1, 2, '#fff0a6')
for x in range(5,27,4):
    box(x, 19, 2, 2, ink)
doc.apply(ops)
path = out/'cab.pixloom'
doc.save(path)
reopened = Document.open(path)
assert len(reopened.layers)==2
image = reopened.composite()
assert image.tobytes()==doc.composite().tobytes()
image.save(out/'cab.png')
image.resize((128,96), Image.Resampling.NEAREST).save(out/'input4x.png')
print([l.name for l in reopened.layers],image.size)
import subprocess
subprocess.run(['node', 'tools/loom-smoke.mjs'], input=Image.open(out/'input4x.png').tobytes(), check=True)
calibrated = Image.open(out/'calibrated.png').convert('RGBA')
assert calibrated.size == image.size and calibrated.tobytes() == image.tobytes()
print('Round trip RGBA passed')
