"""A small photo studio for preview and marketplace renders (Cycles, CPU, headless)."""
import bpy, math
from mathutils import Vector
from bl import hexrgb

def setup(res=(1200, 1200), samples=64, bg='#f4ede3', floor=True, coll=None):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception: pass
    sc.cycles.max_bounces = 6
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Punchy'
    coll = coll or sc.collection
    w = bpy.data.worlds.new('Studio'); sc.world = w
    w.use_nodes = True
    bgn = w.node_tree.nodes['Background']
    bgn.inputs['Color'].default_value = (*hexrgb(bg), 1)
    bgn.inputs['Strength'].default_value = 0.35
    if floor:
        # a seamless paper sweep: floor curving up into a back wall
        prof = [(-8.0, 0.0), (1.5, 0.0)]
        for i in range(1, 13):
            a = i / 12 * math.pi / 2
            prof.append((1.5 + 2.5 * math.sin(a), 2.5 - 2.5 * math.cos(a)))
        prof.append((4.0, 9.0))
        verts, faces = [], []
        for x in (-10.0, 10.0):
            verts += [(x, y, z) for (y, z) in prof]
        n = len(prof)
        faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
        me = bpy.data.meshes.new('StudioSweep'); me.from_pydata(verts, [], faces)
        for p in me.polygons: p.use_smooth = True
        f = bpy.data.objects.new('StudioSweep', me); coll.objects.link(f)
        m = bpy.data.materials.new('StudioSweep'); m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = (*hexrgb(bg), 1)
        b.inputs['Roughness'].default_value = 0.95
        me.materials.append(m)
    def area(name, loc, energy, size, color='#fff4e6'):
        L = bpy.data.lights.new(name, 'AREA'); L.energy = energy; L.size = size
        L.color = hexrgb(color, lin=False)
        o = bpy.data.objects.new(name, L); coll.objects.link(o)
        o.location = loc
        d = Vector((0, 0, 0.55)) - Vector(loc)
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return o
    area('Key', (-1.6, -2.2, 2.4), 170, 2.2, '#fff1e0')
    area('Fill', (2.2, -1.4, 1.2), 60, 3.0, '#e9f0ff')
    area('Rim', (0.6, 2.4, 2.2), 200, 1.6, '#ffe2bd')
    return sc

def _move(o, coll):
    for c in o.users_collection: c.objects.unlink(o)
    coll.objects.link(o)

def camera(target=(0, 0, 0.5), yaw=-25, pitch=8, dist=3.2, lens=70, coll=None):
    sc = bpy.context.scene
    cam = sc.camera
    if cam is None:
        cd = bpy.data.cameras.new('Camera')
        cam = bpy.data.objects.new('Camera', cd); (coll or sc.collection).objects.link(cam)
        sc.camera = cam
    cam.data.lens = lens
    y, p = math.radians(yaw), math.radians(pitch)
    t = Vector(target)
    cam.location = t + Vector((math.sin(y) * math.cos(p) * dist, -math.cos(y) * math.cos(p) * dist, math.sin(p) * dist))
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    return cam

def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
