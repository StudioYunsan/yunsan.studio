# mascot_pro: the Yunsan crew as sellable 3D characters

Builds the cat, panda, rabbit and fox as finished asset packs from scratch, with Blender run headless
(the `bpy` module, Blender 5.2): all-quad models, UVs, painted textures with baked AO, a 35-bone FK
rig, seven animation clips each, three LODs, exports and marketplace renders.

```
python3.13 -m venv bvenv && bvenv/bin/pip install bpy==5.2.3
BPY=bvenv/bin/python ./make_pack.sh OUT_DIR            # all four (≈1.5 h on 4 CPU cores)
BPY=bvenv/bin/python ./make_pack.sh OUT_DIR fox       # one character
```

Needs `npx` (for `@gltf-transform/cli`, which makes the web .glb) and Pillow (for the UV sheet).
Environment: `SAMPLES` and `SIZE` set render quality (default 96 and 1600).

| File | Job |
|---|---|
| `geo.py` | quad tubes, ellipsoids and lid shells with their UV seams |
| `chibi.py` | the shared body plan: head, torso, limbs, ears, tail, tufts, eyes, lids, bone positions |
| `species.py` | each character's proportions, face details, markings and personality settings |
| `paint.py`, `marks.py`, `eyes.py` | CPU texture painter, marking helpers, painted eye texture |
| `rig.py` | armature, bone collections, skin weights |
| `anim.py`, `clips.py` | posing and baking helpers, and the clips with each character's personality |
| `build.py` | model → unwrap → paint → AO bake → rig → clips (one .blend) |
| `export.py`, `glbprune.py` | LODs, .glb/.fbx/web exports, the packed .blend, `stats.json` |
| `stage.py`, `render.py`, `uvsheet.py` | studio scene and the marketplace gallery |
| `preview.py`, `posecheck.py` | quick look renders while tuning |

The site still uses `assets/cat.glb`. A `web/*_web.glb` from the pack drops into the cat viewer, which
auto-fits any model, but switching is a separate change.
