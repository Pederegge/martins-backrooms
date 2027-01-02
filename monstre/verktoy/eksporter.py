"""Gjør en .blend-fil om til en .glb-fil som spillet kan lese, og sjekker at alt er på plass.

Kjør: python eksporter.py <figur.blend> <figur.glb>
"""
import os
import sys
import unicodedata

import bpy

SOURCE, TARGET = (os.path.abspath(p) for p in sys.argv[1:3])
KNOWN = {'Grip', 'Sprang', 'Pil', 'Klor', 'Stikk', 'Stang', 'Smell', 'Sveip', 'Jakt', 'Truffet', 'Fall', 'Stå', 'Gå', 'Løp', 'Angrep', 'Svøm', 'Vink', 'Klem', 'Sitt', 'Hopp', 'Sprut', 'Tramp', 'Spis', 'Hold', 'Svelg', 'Raseri', 'Hugg', 'Bær', 'Svimmel', 'Løft', 'Holdt', 'Strev', 'Mist', 'Vent', 'Ramme', 'Klapp', 'Pek', 'Rop'}
# Det kjempestore romvesenet går ikke. Armen dets og ålen beveges av spillet.
NEEDED = {'produsentstol': {'Stå'}, 'produsent': {'Stå', 'Ramme', 'Klapp', 'Pek', 'Rop', 'Sitt'}, 'mester': {'Stå', 'Gå', 'Jakt', 'Angrep', 'Sveip', 'Stikk', 'Truffet', 'Fall'}, 'boddel': {'Stå', 'Gå', 'Løft', 'Hugg', 'Holdt', 'Strev', 'Mist', 'Vent', 'Jakt', 'Angrep', 'Truffet', 'Fall'}, 'angrep': {'Grip', 'Sprang', 'Pil', 'Klor', 'Stikk', 'Stang', 'Smell'}, 'angrep-sag': {'Sveip'}, 'vakt': {'Stå', 'Gå', 'Jakt', 'Angrep', 'Truffet', 'Fall'}, 'vakt-2': {'Stå', 'Gå', 'Jakt', 'Bær', 'Angrep', 'Truffet', 'Svimmel', 'Fall'}, 'romvesen': {'Stå', 'Angrep'}, 'romvesen-2': {'Stå', 'Angrep'}, 'romvesen-arm': set(), 'max': set(), 'aal': set(), 'dypaal': set(), 'titan': set(), 'blekksprut': set(), 'blaster': set(), 'bue': set(), 'bamse': {'Stå', 'Gå', 'Vink', 'Klem', 'Sitt'}, 'bamse-3': {'Stå', 'Gå', 'Vink', 'Klem', 'Sitt'}}.get(os.path.splitext(os.path.basename(TARGET))[0], {'Stå', 'Gå', 'Løp'})
TRIANGLES = 20000  # mer enn dette kan bli tungt for Quest 2 sammen med rommet

bpy.ops.wm.open_mainfile(filepath=SOURCE, use_scripts=False)
rigs = [o for o in bpy.context.scene.objects if o.type == 'ARMATURE']
if len(rigs) != (0 if os.path.basename(TARGET) in ('blaster.glb', 'bue.glb') else 1):  # våpenet har ikke skjelett
    sys.exit(f'Filen må ha nøyaktig ett skjelett, men har {len(rigs)}.')
for a in bpy.data.actions:
    a.name = unicodedata.normalize('NFC', a.name)
names = {a.name for a in bpy.data.actions}
if NEEDED - names:
    sys.exit(f'Disse bevegelsene mangler: {", ".join(sorted(NEEDED - names))}. Filen har {", ".join(sorted(names))}.')
for name in names - KNOWN - {'Kamera'}:
    print(f'Obs: bevegelsen «{name}» brukes ikke av spillet.')

meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not o.hide_render]
graph = bpy.context.evaluated_depsgraph_get()
count = 0
for o in meshes:
    mesh = o.evaluated_get(graph).to_mesh()
    mesh.calc_loop_triangles()
    count += len(mesh.loop_triangles)
print(f'{len(meshes)} deler, {count} trekanter')
if count > TRIANGLES:
    print(f'Obs: over {TRIANGLES} trekanter. Forenkle med en Decimate-modifier.')

if bpy.context.object and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT')
for o in [*rigs, *meshes]:
    o.hide_set(False)
    o.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=TARGET, export_format='GLB', use_selection=True, export_apply=True,
    export_animations=bool(names), export_animation_mode='ACTIONS', export_yup=True, export_attributes=os.path.basename(TARGET).startswith(('spiller', 'max')), export_cameras=False, export_lights=False,
    export_image_format='WEBP', export_image_quality=82, export_force_sampling=True, export_anim_slide_to_zero=True,
)
print(f'Lagret {TARGET}, {os.path.getsize(TARGET) // 1024} kB')
