"""Lager to midlertidige figurer: en dukke som jager, og en dukke som er spillerens egen kropp.

De viser bare at jakten virker. Martins tegninger bestemmer hvordan de ekte ser ut.
Kjør: python lag_midlertidig.py <mappe for .blend-filene>
"""
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skjelett as s

OUT = os.path.abspath(sys.argv[1])

HELP = """Slik endrer du figuren

1. Bevegelsene heter Stå, Gå, Løp og Angrep. Velg skjelettet, gå til Animation øverst,
   og velg bevegelse i Action Editor. Trykk mellomrom for å spille av.
2. For å se angrepet slik spilleren ser det: velg Angrep og trykk 0 på talltastaturet
   (eller View > Cameras > Active Camera).
3. Velg skjelettet og trykk Ctrl+Tab for å bøye knoklene. Trykk R for å vri og I for å lagre stillingen.
4. Lagre filen og send den i chatten. Da legges den inn i spillet.

Ikke gi nytt navn til knoklene eller bevegelsene. Spillet leter etter navnene.
Figuren skal stå på gulvet i midten og se mot -Y.
"""


def bones(rig, *without):
    return [b.name for b in rig.data.bones if b.name != 'Rot' and b.name not in without]


def monster():
    s.clean()
    height = 1.8
    rig = s.skeleton(height)
    grey = s.material('Dukke', (0.45, 0.42, 0.38))
    dark = s.material('Ledd', (0.12, 0.11, 0.1))
    s.puppet(rig, 'Kropp', bones(rig), grey, dark, 1)
    s.sign(rig, 'MIDLERTIDIG', 'Bryst', (0, -0.15, 1.36), 0.05, dark)
    s.action(rig, 'Stå', s.idle(72))
    s.action(rig, 'Gå', s.stride(24, 25, 45, 20, 12, 4, 0.03, 1))
    s.action(rig, 'Løp', s.stride(15, 40, 80, 35, 70, 14, 0.06, 1))
    # Trekker seg sammen, kaster seg fram, griper rundt hodet til spilleren og holder fast.
    grab = {'Rygg': (14, 0, 0), 'Bryst': (14, 0, 0), 'Nakke': (8, 0, 0), 'Hode': (-28, 0, 0), 'flytt': (0, -0.16, -0.04),
            'Lår.L': (-32, 0, 0), 'Legg.L': (24, 0, 0), 'Lår.R': (14, 0, 0), 'Legg.R': (8, 0, 0),
            'Overarm.L': (-118, 0, 6), 'Overarm.R': (-118, 0, -6),
            'Underarm.L': (-8, 0, -22), 'Underarm.R': (-8, 0, 22), 'Hånd.L': (0, 0, -30), 'Hånd.R': (0, 0, 30)}
    shake = {**grab, 'Hode': (-24, 9, 0), 'Bryst': (17, 0, 4)}
    shake_back = {**grab, 'Hode': (-24, -9, 0), 'Bryst': (17, 0, -4)}
    crouch = {'Rygg': (22, 0, 0), 'Bryst': (12, 0, 0), 'Hode': (-24, 0, 0), 'flytt': (0, 0.05, -0.16),
              'Lår.L': (-48, 0, 0), 'Legg.L': (80, 0, 0), 'Fot.L': (-32, 0, 0),
              'Lår.R': (-48, 0, 0), 'Legg.R': (80, 0, 0), 'Fot.R': (-32, 0, 0),
              'Overarm.L': (35, -20, 0), 'Overarm.R': (35, 20, 0), 'Underarm.L': (-60, 0, 0), 'Underarm.R': (-60, 0, 0)}
    s.action(rig, 'Angrep', {0: {}, 7: crouch, 13: grab, 19: shake, 25: shake_back, 31: shake, 36: grab})

    # Et kamera der øynene til spilleren er når angrepet skjer.
    data = bpy.data.cameras.new('Spillerens øyne')
    data.lens_unit = 'FOV'
    data.angle = 1.5
    data.clip_start = 0.02
    eyes = bpy.data.objects.new('Spillerens øyne', data)
    eyes.location = (0, -0.85, 1.55)
    eyes.rotation_euler = (1.5708, 0, 0)
    bpy.context.scene.collection.objects.link(eyes)
    bpy.context.scene.camera = eyes
    bpy.context.scene.frame_end = 36
    s.note(HELP)
    s.save(f'{OUT}/monster-midlertidig.blend')


def player():
    s.clean()
    height = 1.4
    k = height / 1.8
    rig = s.skeleton(height)
    blue = s.material('Blå', (0.05, 0.16, 0.6))
    dark = s.material('Hender og føtter', (0.03, 0.08, 0.3))
    s.puppet(rig, 'Kropp', bones(rig, 'Hode', 'Nakke'), blue, dark, k)
    # Hodet er en egen del. Spillet skjuler det, ellers ser man innsiden av sitt eget hode.
    s.puppet(rig, 'Hodet', ['Nakke', 'Hode'], blue, dark, k)
    s.action(rig, 'Stå', s.idle(72))
    s.action(rig, 'Gå', s.stride(24, 25, 45, 20, 15, 0, 0.02, k))
    s.action(rig, 'Løp', s.stride(15, 40, 80, 35, 70, 6, 0.04, k))
    bpy.context.scene.frame_end = 72
    s.note(HELP.replace(', Løp og Angrep', ' og Løp').split('2. For')[0] + '3.' + HELP.split('3.', 1)[1])
    s.save(f'{OUT}/spiller-midlertidig.blend')


monster()
player()
