"""Render chosen frames of clips from a built .blend.  python posecheck.py file.blend outdir Clip:frame,frame ..."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
blend, out = sys.argv[1], sys.argv[2]
bpy.ops.wm.open_mainfile(filepath=blend)
import stage
stage.setup(res=(520, 520), samples=10)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
yaw = float(os.environ.get('YAW', '-30')); dist = float(os.environ.get('DIST', '3.0')); tz = float(os.environ.get('TZ', '0.5'))
os.makedirs(out, exist_ok=True)
for spec in sys.argv[3:]:
    clip, frames = spec.split(':')
    arm.animation_data.action = bpy.data.actions[clip]
    for f in frames.split(','):
        bpy.context.scene.frame_set(int(f))
        stage.camera(target=(0, 0, tz), yaw=yaw, pitch=6, dist=dist, lens=60)
        stage.render(os.path.join(out, 'p_%s_%03d.png' % (clip, int(f))))
