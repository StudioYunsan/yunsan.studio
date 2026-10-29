"""Drop animation channels that never leave the node's rest value (the glTF exporter samples every
bone in every clip). Reads and writes a .glb; unused accessors are cleaned up by glTF Transform after."""
import json, struct, sys
import numpy as np

COMP = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5122: np.int16, 5120: np.int8}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def read(path):
    b = open(path, 'rb').read()
    jl = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack('<I', b[off:off + 4])[0]
    return j, b[off + 8: off + 8 + bl]

def write(path, j, binc):
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    binc += b'\0' * ((4 - len(binc) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(binc)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<III', 0x46546C67, 2, total))
        fh.write(struct.pack('<II', len(js), 0x4E4F534A)); fh.write(js)
        fh.write(struct.pack('<II', len(binc), 0x004E4942)); fh.write(binc)

def accessor(j, binc, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    dt = COMP[a['componentType']]; n = NCOMP[a['type']]
    start = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    arr = np.frombuffer(binc, dtype=dt, count=a['count'] * n, offset=start).reshape(a['count'], n)
    return arr.astype(np.float64)

def prune(path_in, path_out, tol=2e-4):
    j, binc = read(path_in)
    removed = kept = 0
    for an in j.get('animations', []):
        chans = []
        for ch in an['channels']:
            node = j['nodes'][ch['target']['node']]
            p = ch['target']['path']
            out = accessor(j, binc, an['samplers'][ch['sampler']]['output'])
            rest = np.array(node.get(p, {'translation': [0, 0, 0], 'rotation': [0, 0, 0, 1], 'scale': [1, 1, 1]}[p]))
            d = np.abs(out - rest).max() if p != 'rotation' else min(np.abs(out - rest).max(), np.abs(out + rest).max())
            if d < tol: removed += 1
            else: chans.append(ch); kept += 1
        used = sorted({c['sampler'] for c in chans})
        remap = {s: k for k, s in enumerate(used)}
        an['samplers'] = [an['samplers'][s] for s in used]
        for c in chans: c['sampler'] = remap[c['sampler']]
        an['channels'] = chans
    write(path_out, j, binc)
    return kept, removed

if __name__ == '__main__':
    print(prune(sys.argv[1], sys.argv[2]))
