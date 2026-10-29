"""Draw a mascot's UV layout over its fur texture (system Python with Pillow).
    python3 uvsheet.py pack_dir name"""
import sys, os, json
from PIL import Image, ImageDraw

pack, name = sys.argv[1], sys.argv[2]
d = os.path.join(pack, name)
T = name[:1].upper() + name[1:]
tex = Image.open(os.path.join(d, 'textures', '%s_BaseColor.png' % T)).convert('RGB')
S = 2048
tex = tex.resize((S, S))
over = Image.new('RGBA', (S, S), (0, 0, 0, 0))
dr = ImageDraw.Draw(over)
polys = json.load(open(os.path.join(d, 'renders', '_tmp_uv.json')))
for p in polys:
    pts = [(u * S, (1 - v) * S) for u, v in p]
    dr.line(pts + [pts[0]], fill=(20, 16, 18, 150), width=1)
out = Image.alpha_composite(tex.convert('RGBA'), over).convert('RGB')
out.save(os.path.join(d, 'renders', '%s_uv.png' % name))
os.remove(os.path.join(d, 'renders', '_tmp_uv.json'))
print('uv sheet', len(polys), 'faces')
