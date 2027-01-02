"""Bygger den blå spilleren til Martin etter tegningene hans, forside og bakside.

Han er en apekatt. Fargene, den grå magen, ørene og halen er fra tegningen. Snuten, pannen, skuldrene og
hendene er bygget som på en ekte sjimpanse. I starten av spillet har han bein og sitter på huk. Så tar
romvesenene dem, og da har han to stubber med bandasje rundt. Beina og stubbene er hver sin del, som heter
Bein og Stubber, og spillet viser bare den ene. Til slutt settes han ned på gulvet.
Kjør: python lag_spiller.py <spiller.blend>
"""
import os
import sys
from math import cos, pi, sin

import bpy
import numpy as np
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import form as f
import skjelett as s
from form import ball, join, noise, smooth, tube, vec

OUT = os.path.abspath(sys.argv[1])
rng = np.random.default_rng(4)

# Retningene apen kan gå i. Velges med miljøvariabelen APE.
KOSE = dict(
    eye=(0.060, 1.134), ball=(0.047, 0.055, 0.034), lid=(0.064, 0.039, 0.070), head=1.42, skull=(0.158, 0.146, 0.136),
    cheek=(0.064, 1.086, 0.070, 0.060), snout=(-0.112, 1.082, 0.050, 0.052, 0.033), nose=(-0.1705, 1.105, 1.0), mouth=(1.0725, 11.0, 0.031),
    ear=(0.186, 1.140, 0.062, 0.066), tuft='kroell', whiskers=1.0, mane=0.0,
    face=(0.058, 1.140, 0.066, 0.074, 0.118, 1.086, 0.064), belly=1.0,
    fur=((0.13, 0.36, 0.72), (0.25, 0.54, 0.90)), tip=((0.42, 0.70, 0.96), (0.56, 0.80, 0.99)), pale=((0.80, 0.80, 0.80), (0.92, 0.91, 0.89)),
    skin=((0.93, 0.78, 0.66), (0.98, 0.86, 0.75)), hands=(0.93, 0.77, 0.66), inner=(0.98, 0.68, 0.62), button=(0.72, 0.38, 0.35), blush=0.50, brow=0.70,
    iris=((0.24, 0.10, 0.05), (0.80, 0.44, 0.15)), pupil=0.53, sparkle=0.0,
    fat=1.0, coat=1.0, open=0.0, marks=0.0,   # tykkelsen på kroppen, lengden på pelsen, åpen munn og lyse flekker
    # Tegneseriestilen: clean er glatte flater, fringe er frynsene på kinn, ører, albuer og håndledd. Resten er streken i ansiktet.
    clean=False, fringe=0.0, white=(0.93, 0.90, 0.88), ring=1.0, rim=1.0, brows=(0.010, 0.0046, 0.015, 0.22), brow_colour=None, skew=0.0, lip=False, holes=False,
    # Slaget ape: armene fra skulder til håndledd og hvor tykke de er, kroppen som tykkelser nedenfra og opp, hvor bred den er, og størrelsen på hendene.
    arm=((0.136, 0.005, 0.925), (0.262, 0.01, 0.690), (0.360, -0.01, 0.440)), thick=(0.058, 0.052, 0.040), body=(0.188, 0.170, 0.132), wide=1.0, paw=1.0, tail=True, shoulder=0.0,
    halo=None, cap=None, saddle=None, limbs=None, nick=False, lashes=0.0, scars=(), scar_colour=(0.96, 0.80, 0.72), smirk=0.0, cockslope=0.0, ridge=0.0, cock=0.0, straw=None,
    # Medspillerne: kinnputer (x, y, z, bredde, høyde, farge), skjegg (halv bredde, lengde, antall lokker, farge), farge på hårkammen, malt snute (midten og sidene),
    # lange lokker ned fra skuldrene, hår rundt ansiktet som en hette, hvor tykk halen er, streken i munnen, og lyset rundt snuten.
    pads=None, beard=None, crest=None, mantle=0.985, stripe=None, cape=0.0, hood=None, bushy=1.0, tooth=0.0, freckles=0.0, dip=None, stroke=(0.34, 0.13, 0.13), muzzle=None)   # lys ring rundt ansiktet, mørk lue av pels, lys rygg, egen farge på underarmene og hakk i øret
WAYS = {
    'kose': KOSE,
    # Glatt og tegnet: kjempestore øyne, bitte liten snute og hår i spisse lokker.
    'anime': dict(KOSE, eye=(0.066, 1.124), ball=(0.054, 0.066, 0.032), lid=(0.070, 0.037, 0.082), head=1.60, skull=(0.160, 0.146, 0.142), snout=(-0.104, 1.070, 0.036, 0.046, 0.026),
                  cheek=(0.064, 1.082, 0.072, 0.058), nose=(-0.1560, 1.083, 0.62), mouth=(1.0560, 20.0, 0.019), ear=(0.176, 1.112, 0.050, 0.056), tuft='lugg', whiskers=1.0,
                  face=(0.062, 1.126, 0.074, 0.090, 0.122, 1.078, 0.060), fur=((0.20, 0.46, 0.94), (0.24, 0.50, 0.97)), tip=((0.55, 0.86, 1.0), (0.60, 0.90, 1.0)), pale=((0.97, 0.97, 1.0), (1.0, 1.0, 1.0)),
                  skin=((1.0, 0.87, 0.78), (1.0, 0.90, 0.82)), hands=(1.0, 0.85, 0.75), blush=0.85, brow=1.0, button=(0.92, 0.50, 0.46), iris=((0.20, 0.10, 0.48), (0.30, 0.86, 0.98)), pupil=0.40, sparkle=1.0),
    # Som en ekte sjimpanseunge: mørk pels, rund snute, store ører og små, mørke øyne.
    'baby': dict(KOSE, eye=(0.046, 1.140), ball=(0.040, 0.043, 0.032), lid=(0.056, 0.039, 0.058), head=1.30, skull=(0.150, 0.148, 0.146), cheek=(0.056, 1.086, 0.062, 0.056), snout=(-0.120, 1.076, 0.068, 0.066, 0.046),
                 nose=(-0.1800, 1.108, 1.15), mouth=(1.0640, 5.5, 0.040), ear=(0.192, 1.146, 0.072, 0.080), tuft='bust', whiskers=0.7,
                 face=(0.046, 1.142, 0.056, 0.054, 0.090, 1.080, 0.066), fur=((0.20, 0.17, 0.17), (0.34, 0.28, 0.26)), tip=((0.46, 0.37, 0.32), (0.60, 0.49, 0.42)), pale=((0.62, 0.52, 0.45), (0.76, 0.66, 0.57)),
                 skin=((0.82, 0.62, 0.52), (0.92, 0.74, 0.63)), hands=(0.72, 0.53, 0.45), inner=(0.88, 0.62, 0.54), button=(0.55, 0.34, 0.30), blush=0.28, brow=0.0, iris=((0.16, 0.07, 0.04), (0.50, 0.25, 0.10)), pupil=0.50),
    # Oransje med en stor manke, som en løveape.
    'loeve': dict(KOSE, eye=(0.056, 1.130), ball=(0.046, 0.052, 0.034), lid=(0.062, 0.039, 0.067), head=1.36, skull=(0.150, 0.144, 0.132), snout=(-0.114, 1.080, 0.052, 0.054, 0.034), ear=(0.158, 1.262, 0.046, 0.046), tuft='manke', mane=1.0,
                  face=(0.054, 1.136, 0.062, 0.066, 0.104, 1.084, 0.060), fur=((0.86, 0.36, 0.06), (0.98, 0.54, 0.12)), tip=((1.0, 0.74, 0.26), (1.0, 0.84, 0.42)), pale=((0.98, 0.88, 0.68), (1.0, 0.95, 0.82)),
                  skin=((0.96, 0.82, 0.70), (1.0, 0.90, 0.79)), hands=(0.40, 0.24, 0.19), inner=(0.96, 0.62, 0.52), button=(0.32, 0.16, 0.14), iris=((0.05, 0.22, 0.24), (0.26, 0.78, 0.66)), pupil=0.50),
}
# Variantene av kosebamsen. Alle har samme skjelett, så de kan byttes med hverandre.
WAYS.update({
    # Rund og dunete, lyseblå, med korte ører og tung pels.
    'dunball': dict(KOSE, head=1.50, skull=(0.166, 0.150, 0.138), eye=(0.058, 1.122), ball=(0.043, 0.049, 0.034), lid=(0.060, 0.039, 0.064), cheek=(0.070, 1.080, 0.078, 0.062), snout=(-0.108, 1.074, 0.046, 0.048, 0.030),
                    nose=(-0.1625, 1.093, 0.95), mouth=(1.0640, 13.0, 0.026), ear=(0.176, 1.176, 0.046, 0.046), tuft='dun', face=(0.056, 1.128, 0.062, 0.066, 0.116, 1.080, 0.060), fat=1.12, coat=1.65,
                    fur=((0.36, 0.64, 0.90), (0.50, 0.76, 0.97)), tip=((0.74, 0.90, 1.0), (0.84, 0.95, 1.0)), pale=((0.94, 0.95, 0.97), (1.0, 1.0, 1.0)), blush=0.75, iris=((0.10, 0.16, 0.34), (0.30, 0.58, 0.88)), pupil=0.56),
    # Midnattsblå med turkise tupper, svære ører med dusk og nattøyne.
    'natt': dict(KOSE, eye=(0.063, 1.134), ball=(0.053, 0.060, 0.034), lid=(0.069, 0.039, 0.076), cheek=(0.060, 1.086, 0.064, 0.056), snout=(-0.108, 1.074, 0.040, 0.046, 0.028), nose=(-0.1590, 1.090, 0.85), mouth=(1.0620, 14.0, 0.022),
                 ear=(0.192, 1.172, 0.066, 0.086), tuft='oeredusk', face=(0.060, 1.138, 0.071, 0.080, 0.106, 1.082, 0.058), fur=((0.05, 0.12, 0.34), (0.10, 0.22, 0.52)), tip=((0.16, 0.72, 0.78), (0.34, 0.90, 0.90)),
                 pale=((0.56, 0.68, 0.78), (0.70, 0.82, 0.90)), skin=((0.86, 0.72, 0.66), (0.93, 0.80, 0.74)), hands=(0.80, 0.64, 0.58), inner=(0.86, 0.56, 0.56), iris=((0.50, 0.22, 0.03), (1.0, 0.74, 0.16)), pupil=0.62, coat=0.85),
    # Vill hårmanke, åpen munn og skøyeraktig blikk.
    'rampe': dict(KOSE, eye=(0.060, 1.136), snout=(-0.112, 1.076, 0.058, 0.052, 0.040), nose=(-0.1665, 1.110, 0.95), mouth=(1.0830, 9.0, 0.036), open=0.026, tuft='rampe', ear=(0.186, 1.128, 0.058, 0.062), whiskers=1.25, coat=1.2,
                  fur=((0.10, 0.40, 0.80), (0.20, 0.58, 0.95)), tip=((0.62, 0.88, 1.0), (0.78, 0.95, 1.0)), iris=((0.06, 0.22, 0.12), (0.42, 0.78, 0.30)), pupil=0.50),
    # Som en gammel teddybjørn: små øyne, stor snute og nese, og runde ører oppå hodet.
    'teddy': dict(KOSE, head=1.38, eye=(0.054, 1.144), ball=(0.034, 0.037, 0.032), lid=(0.050, 0.037, 0.052), skull=(0.158, 0.146, 0.140), cheek=(0.060, 1.088, 0.068, 0.060), snout=(-0.124, 1.080, 0.064, 0.060, 0.044),
                  nose=(-0.1800, 1.110, 1.65), mouth=(1.0680, 8.0, 0.034), ear=(0.150, 1.244, 0.054, 0.054), tuft='bust', whiskers=0.0, face=(0.036, 1.138, 0.082, 0.062, 0.104, 1.084, 0.062), fat=1.18, coat=0.75,
                  fur=((0.28, 0.46, 0.62), (0.40, 0.60, 0.76)), tip=((0.56, 0.74, 0.86), (0.68, 0.84, 0.92)), pale=((0.90, 0.84, 0.72), (0.97, 0.92, 0.82)), skin=((0.93, 0.83, 0.70), (0.98, 0.90, 0.79)), hands=(0.90, 0.77, 0.64),
                  button=(0.20, 0.13, 0.14), brow=0.5, iris=((0.10, 0.05, 0.03), (0.38, 0.20, 0.10)), pupil=0.60),
    # Blå som går over i lilla, med lyse flekker som stjerner og en kam av lyst hår.
    'stjerne': dict(KOSE, eye=(0.061, 1.132), ball=(0.049, 0.057, 0.034), lid=(0.066, 0.039, 0.072), tuft='kam', ear=(0.184, 1.156, 0.060, 0.070), marks=1.0, fur=((0.17, 0.22, 0.70), (0.30, 0.38, 0.92)), tip=((0.76, 0.56, 0.98), (0.90, 0.76, 1.0)),
                    pale=((0.84, 0.80, 0.95), (0.94, 0.91, 1.0)), button=(0.60, 0.34, 0.48), iris=((0.26, 0.08, 0.44), (0.90, 0.52, 0.95)), pupil=0.50),
})
# Tegneseriestilen: rene flater, frynser i kantene, noen få buede lokker og enkle, tydelige ansikter.
INK = (0.035, 0.025, 0.040)
REN = dict(KOSE, ear=(0.172, 1.140, 0.060, 0.064), clean=True, fringe=1.0, coat=0.0, tuft='tust', whiskers=0.0, head=1.40, skull=(0.152, 0.142, 0.138), cheek=(0.062, 1.084, 0.070, 0.058), snout=(-0.112, 1.076, 0.060, 0.050, 0.036), face=(0.050, 1.140, 0.062, 0.070, 0.120, 1.080, 0.062),
           fur=((0.12, 0.38, 0.78), (0.14, 0.42, 0.82)), tip=((0.36, 0.66, 0.96), (0.40, 0.70, 0.98)), pale=((0.86, 0.86, 0.87), (0.90, 0.90, 0.91)), skin=((0.98, 0.83, 0.70), (1.0, 0.86, 0.74)), hands=(0.97, 0.81, 0.69), inner=(0.97, 0.72, 0.64),
           rim=0.55, blush=0.35, brow=1.0, brows=(0.013, 0.0052, 0.020, 0.18), brow_colour=(0.05, 0.13, 0.34), lip=True)
DOTS = dict(white=INK, iris=(INK, (0.10, 0.07, 0.09)), pupil=0.60, rim=0.0)
WAYS.update({
    'r1': dict(REN, eye=(0.050, 1.138), ball=(0.033, 0.042, 0.032), lid=(0.046, 0.034, 0.055), ring=0.86, iris=((0.05, 0.22, 0.50), (0.25, 0.62, 0.94)), pupil=0.46, nose=(-0.1665, 1.096, 0.95), holes=True, button=(0.88, 0.62, 0.52), mouth=(1.0740, 7.0, 0.046), open=0.024),
    'r2': dict(REN, eye=(0.054, 1.126), ball=(0.021, 0.029, 0.030), lid=(0.034, 0.030, 0.042), nose=(-0.1640, 1.098, 1.0), button=INK, mouth=(1.0700, 10.0, 0.036), blush=0.6, brows=(0.010, 0.0040, 0.026, 0.10), head=1.46, **DOTS),
    'r3': dict(REN, fringe=1.45, eye=(0.044, 1.142), ball=(0.022, 0.036, 0.030), lid=(0.035, 0.030, 0.050), nose=(-0.1700, 1.106, 1.55), button=INK, mouth=(1.0800, 8.0, 0.042), open=0.030, brows=(0.015, 0.0076, 0.018, 0.10), snout=(-0.116, 1.076, 0.066, 0.054, 0.042), tuft='tust3', **DOTS),
    'r4': dict(REN, head=1.52, eye=(0.054, 1.124), ball=(0.038, 0.047, 0.032), lid=(0.052, 0.035, 0.060), iris=((0.17, 0.07, 0.04), (0.62, 0.32, 0.12)), pupil=0.56, ring=1.12, nose=(-0.1580, 1.086, 0.72), button=(0.80, 0.46, 0.42), snout=(-0.106, 1.072, 0.046, 0.048, 0.030), mouth=(1.0600, 15.0, 0.022), blush=0.75, tuft='tust2'),
    'r5': dict(REN, coat=1.0, eye=(0.052, 1.132), ball=(0.025, 0.029, 0.030), lid=(0.038, 0.030, 0.042), nose=(-0.1660, 1.100, 1.25), button=(0.10, 0.07, 0.10), mouth=(1.0710, 9.0, 0.036), blush=0.55, brow=0.0, **DOTS),
    'r6': dict(REN, eye=(0.041, 1.140), ball=(0.034, 0.042, 0.031), lid=(0.046, 0.033, 0.054), ring=0.80, iris=((0.05, 0.03, 0.04), (0.10, 0.06, 0.06)), pupil=0.75, snout=(-0.108, 1.070, 0.092, 0.058, 0.042), cheek=(0.070, 1.074, 0.072, 0.052), brows=(0.011, 0.0052, 0.014, 0.12), face=(0.042, 1.146, 0.056, 0.070, 0.124, 1.074, 0.058), holes=True, button=(0.88, 0.62, 0.52),
               nose=(-0.1660, 1.104, 0.9), mouth=(1.0620, 4.2, 0.070), skew=0.10, ear=(0.196, 1.128, 0.064, 0.064), tuft='tust2'),
    'r7': dict(REN, eye=(0.050, 1.136), ball=(0.034, 0.043, 0.032), lid=(0.047, 0.034, 0.056), ring=0.84, iris=((0.05, 0.26, 0.12), (0.40, 0.80, 0.32)), pupil=0.46, nose=(-0.1650, 1.100, 0.85), button=(0.72, 0.38, 0.35), mouth=(1.0760, 6.0, 0.048), open=0.026, skew=0.06, tuft='tust3', fringe=1.25, brows=(0.015, 0.0064, 0.018, -0.12)),
    'r9': dict(REN, head=1.54, eye=(0.056, 1.122), ball=(0.031, 0.044, 0.031), lid=(0.045, 0.033, 0.056), nose=(-0.1570, 1.086, 0.62), button=(0.50, 0.26, 0.28), snout=(-0.104, 1.070, 0.044, 0.046, 0.028), mouth=(1.0620, 18.0, 0.018), blush=0.9, brow=0.0, lip=False, tuft='tust3',
               fur=((0.22, 0.52, 0.90), (0.24, 0.55, 0.93)), tip=((0.62, 0.88, 1.0), (0.66, 0.90, 1.0)), **dict(DOTS, white=(0.05, 0.05, 0.16), iris=((0.05, 0.05, 0.16), (0.16, 0.24, 0.55)), pupil=0.52)),
    'r8': dict(REN, head=1.44, eye=(0.056, 1.130), ball=(0.030, 0.034, 0.030), lid=(0.044, 0.032, 0.046), white=(0.30, 0.13, 0.05), iris=((0.24, 0.10, 0.04), (0.66, 0.34, 0.12)), pupil=0.62, ring=1.15, nose=(-0.1640, 1.096, 0.9), button=(0.42, 0.22, 0.22), mouth=(1.0680, 9.0, 0.040), ear=(0.178, 1.176, 0.056, 0.062), brows=(0.012, 0.0048, 0.018, 0.30),
               fur=((0.30, 0.62, 0.90), (0.33, 0.65, 0.93)), tip=((0.68, 0.88, 1.0), (0.72, 0.90, 1.0)), brow_colour=(0.12, 0.30, 0.55)),
})
# Den Martin og Peder valgte: mest r9, med litt av r8.
WAYS['valgt'] = dict(WAYS['r9'], head=1.52, ear=(0.173, 1.147, 0.059, 0.064), eye=(0.056, 1.1236), ball=(0.031, 0.042, 0.031), lid=(0.045, 0.033, 0.054), nose=(-0.1584, 1.088, 0.70), button=(0.47, 0.25, 0.27), snout=(-0.1056, 1.0712, 0.047, 0.047, 0.030), mouth=(1.0630, 15.0, 0.0235),
                     blush=0.75, brow=0.85, brows=(0.0085, 0.0036, 0.021, 0.20), brow_colour=(0.10, 0.27, 0.56), fur=((0.236, 0.54, 0.90), (0.256, 0.57, 0.93)))
# De man kan bytte til i lobbyen. Alle er tegnet i samme stil som den valgte, med rene flater, frynser og strek.
for name in ('anime', 'baby', 'loeve', 'natt', 'stjerne'):
    WAYS[name] = dict(WAYS[name], clean=True, coat=0.0, fringe=1.0, whiskers=0.0, blush=0.25 if name == 'baby' else 0.6)
WAYS['natt']['tuft'], WAYS['stjerne']['tuft'] = 'tust2', 'tust3'
# De tre vennene. Kiki er samme slags ape som deg, Pip er kapusiner og Bo er gorilla.
VALGT = WAYS['valgt']
WAYS.update({
    # Pip, kapusineren: bitte liten og lys, med mørk lue av pels, svære øyne og lang hale.
    'pip': dict(VALGT, head=1.72, skull=(0.150, 0.140, 0.134), eye=(0.058, 1.124), ball=(0.038, 0.046, 0.032), lid=(0.052, 0.034, 0.059), white=(0.98, 0.97, 0.94), iris=((0.22, 0.10, 0.04), (0.66, 0.36, 0.12)), pupil=0.55, ring=1.0, rim=0.55,
                      snout=(-0.104, 1.070, 0.042, 0.044, 0.027), nose=(-0.1560, 1.084, 0.62), button=(0.56, 0.32, 0.30), ear=(0.172, 1.120, 0.040, 0.046), tuft='bust', mouth=(1.0600, 9.0, 0.024), skew=0.05,
                      face=(0.056, 1.130, 0.070, 0.078, 0.116, 1.080, 0.060), fur=((0.90, 0.74, 0.50), (0.95, 0.80, 0.57)), tip=((1.0, 0.93, 0.76), (1.0, 0.95, 0.82)), pale=((1.0, 0.95, 0.84), (1.0, 0.97, 0.89)), skin=((1.0, 0.82, 0.71), (1.0, 0.87, 0.77)),
                      hands=(0.52, 0.34, 0.25), limbs=(0.44, 0.27, 0.18), cap=(0.32, 0.18, 0.12), brow_colour=(0.32, 0.18, 0.12), brows=(0.010, 0.0046, 0.020, 0.34), body=(0.158, 0.138, 0.104), thick=(0.044, 0.040, 0.032), arm=((0.108, 0.005, 0.915), (0.222, 0.01, 0.690), (0.310, -0.01, 0.440)), paw=0.92, fringe=0.8),
    # Bo, gorillaen: mørk, bred og tung, med svære armer, lys rygg og et hakk i øret.
    'bo': dict(VALGT, head=1.16, skull=(0.150, 0.152, 0.158), eye=(0.050, 1.122), ball=(0.032, 0.036, 0.031), lid=(0.048, 0.041, 0.047), white=(0.05, 0.03, 0.03), iris=((0.26, 0.12, 0.03), (0.86, 0.52, 0.16)), pupil=0.50, ridge=0.6,
                    cheek=(0.082, 1.060, 0.086, 0.074), snout=(-0.120, 1.058, 0.086, 0.066, 0.054), nose=(-0.1800, 1.094, 2.3), button=(0.17, 0.10, 0.15), mouth=(1.0330, 5.0, 0.060), open=0.0, skew=0.24, blush=0.12, lip=False, ear=(0.172, 1.130, 0.032, 0.038), tuft='kam2', nick=True,
                    face=(0.050, 1.120, 0.058, 0.050, 0.122, 1.056, 0.078), fur=((0.205, 0.135, 0.265), (0.25, 0.165, 0.32)), tip=((0.66, 0.66, 0.70), (0.76, 0.76, 0.80)), pale=((0.205, 0.135, 0.265), (0.25, 0.165, 0.32)), skin=((0.52, 0.37, 0.43), (0.59, 0.42, 0.48)), hands=(0.36, 0.25, 0.32), inner=(0.56, 0.38, 0.44),
                    saddle=(0.72, 0.72, 0.76), brow_colour=(0.09, 0.05, 0.13), cock=0.013, straw=((-0.044, -0.166, 1.046), (-0.092, -0.226, 1.049), (-0.138, -0.272, 1.056)), brows=(0.024, 0.0095, 0.007, -0.04), brow=1.0, body=(0.196, 0.224, 0.214), wide=1.30, shoulder=0.128, thick=(0.112, 0.102, 0.068), arm=((0.290, 0.005, 0.930), (0.440, 0.01, 0.690), (0.500, -0.02, 0.440)), paw=1.55, tail=False, fringe=1.0,
                    scars=(((0.046, 1.176), (0.066, 1.082)), ((-0.104, 1.070), (-0.074, 1.050)), ((-0.098, 1.054), (-0.070, 1.036)))),
    # Kiki: samme slags ape som deg, litt slankere og rosa, med større øyne, vipper og en myk krøll på hodet.
    'kiki': dict(VALGT, ball=(0.037, 0.048, 0.033), lid=(0.050, 0.034, 0.059), white=(0.13, 0.05, 0.14), iris=((0.24, 0.10, 0.42), (0.80, 0.50, 0.98)), sparkle=1.0, lashes=1.0, tuft='pannelokk', blush=1.0,
                 fur=((0.98, 0.43, 0.54), (1.0, 0.51, 0.60)), tip=((1.0, 0.66, 0.62), (1.0, 0.76, 0.70)), pale=((1.0, 0.92, 0.88), (1.0, 0.95, 0.92)), inner=(1.0, 0.66, 0.62), button=(0.82, 0.38, 0.42), brow_colour=(0.66, 0.20, 0.30), brows=(0.011, 0.0042, 0.018, 0.10),
                 body=(0.168, 0.148, 0.118), thick=(0.051, 0.045, 0.036), arm=((0.124, 0.005, 0.925), (0.246, 0.01, 0.690), (0.340, -0.01, 0.440)), paw=0.94, fringe=0.9),
})
# Medspillerne i modusene. Hver er sin egen apeart, med egen kropp og eget ansikt, så du kjenner dem igjen på lang avstand.
WAYS.update({
    # Gibbon: slank og sølvgrå, med svært lange armer, ingen hale og en hvit ring rundt et mørkt ansikt.
    'gibbon': dict(VALGT, head=1.40, skull=(0.146, 0.140, 0.136), eye=(0.056, 1.124), ball=(0.037, 0.043, 0.032), lid=(0.051, 0.035, 0.056), white=(0.97, 0.96, 0.92), iris=((0.30, 0.13, 0.03), (0.92, 0.58, 0.18)), pupil=0.52, ring=1.0, rim=0.55,
                   snout=(-0.106, 1.070, 0.050, 0.048, 0.032), nose=(-0.1595, 1.090, 1.0), button=(0.12, 0.10, 0.12), mouth=(1.0600, 9.0, 0.032), open=0.016, ear=(0.146, 1.120, 0.030, 0.036), tuft='tust', halo=(0.99, 0.98, 0.96), cap=(0.27, 0.28, 0.34),
                   face=(0.054, 1.128, 0.062, 0.068, 0.100, 1.078, 0.056), skin=((0.36, 0.30, 0.34), (0.42, 0.35, 0.39)), blush=0.15, muzzle=(0.72, 0.60, 0.58, 0.8), stroke=(0.14, 0.06, 0.08), fur=((0.60, 0.66, 0.74), (0.67, 0.73, 0.80)), tip=((0.90, 0.93, 0.97), (0.95, 0.97, 1.0)),
                   pale=((0.60, 0.66, 0.74), (0.67, 0.73, 0.80)), hands=(0.93, 0.90, 0.88), limbs=(0.93, 0.93, 0.95), brow_colour=(0.99, 0.98, 0.96), brows=(0.018, 0.0062, 0.016, 0.16), brow=1.0, body=(0.142, 0.138, 0.122), thick=(0.045, 0.039, 0.031), arm=((0.122, 0.005, 0.930), (0.330, 0.01, 0.720), (0.470, -0.01, 0.440)), paw=1.08, tail=False, fringe=0.9),
    # Orangutang: stor og rund, oransje og langhåret, med kinnputer, skjegg og rolige øyne.
    'orang': dict(VALGT, head=1.20, skull=(0.146, 0.148, 0.160), eye=(0.046, 1.126), ball=(0.030, 0.034, 0.031), lid=(0.046, 0.038, 0.044), white=(0.96, 0.93, 0.86), iris=((0.22, 0.09, 0.03), (0.66, 0.36, 0.12)), pupil=0.54, ring=1.05, rim=0.6,
                  cheek=(0.070, 1.066, 0.078, 0.066), snout=(-0.118, 1.058, 0.080, 0.064, 0.050), nose=(-0.1760, 1.092, 1.5), button=(0.36, 0.20, 0.18), mouth=(1.0420, 4.5, 0.056), lip=False, ear=(0.150, 1.150, 0.024, 0.030), tuft='bust',
                  face=(0.048, 1.124, 0.056, 0.056, 0.110, 1.060, 0.072), skin=((0.72, 0.50, 0.42), (0.80, 0.58, 0.49)), inner=(0.56, 0.35, 0.30), blush=0.25, pads=(0.124, -0.056, 1.106, 0.074, 0.118, (0.56, 0.35, 0.30)), beard=(0.108, 0.180, 9, (0.98, 0.47, 0.15)), hood='topp',
                  fur=((0.80, 0.27, 0.06), (0.90, 0.36, 0.10)), tip=((1.0, 0.56, 0.20), (1.0, 0.66, 0.30)), pale=((0.80, 0.27, 0.06), (0.90, 0.36, 0.10)), hands=(0.40, 0.25, 0.22), brow_colour=(0.42, 0.14, 0.05), brows=(0.014, 0.0058, 0.014, 0.16), brow=1.0,
                  body=(0.206, 0.240, 0.178), wide=1.12, shoulder=0.100, cape=1.0, thick=(0.084, 0.076, 0.050), arm=((0.236, 0.005, 0.915), (0.400, 0.01, 0.700), (0.500, -0.01, 0.440)), paw=1.32, tail=False, fringe=1.0),
    # Brøleape: mørkerød med gull over ryggen, vidåpen munn og et svært skjegg på strupen.
    'brole': dict(VALGT, head=1.36, skull=(0.150, 0.146, 0.136), eye=(0.054, 1.130), ball=(0.036, 0.042, 0.032), lid=(0.050, 0.037, 0.055), white=(0.98, 0.94, 0.84), iris=((0.36, 0.20, 0.02), (1.0, 0.80, 0.20)), pupil=0.46, ring=1.0, rim=0.6,
                  snout=(-0.114, 1.072, 0.066, 0.056, 0.044), nose=(-0.1705, 1.106, 1.25), button=(0.15, 0.08, 0.10), mouth=(1.0800, 5.0, 0.046), open=0.042, lip=False, ear=(0.166, 1.136, 0.038, 0.042), tuft='tust3',
                  face=(0.052, 1.134, 0.060, 0.064, 0.094, 1.080, 0.058), skin=((0.48, 0.33, 0.34), (0.55, 0.39, 0.40)), blush=0.2, stroke=(0.16, 0.04, 0.06), muzzle=(0.72, 0.54, 0.50, 0.6), beard=(0.108, 0.150, 9, (0.29, 0.05, 0.055)),
                  fur=((0.47, 0.10, 0.075), (0.57, 0.15, 0.10)), tip=((0.98, 0.62, 0.18), (1.0, 0.72, 0.28)), pale=((0.47, 0.10, 0.075), (0.57, 0.15, 0.10)), hands=(0.30, 0.16, 0.18), saddle=(0.96, 0.62, 0.18), mantle=0.895, brow_colour=(0.20, 0.03, 0.06), brows=(0.015, 0.0066, 0.022, 0.06), brow=1.0,
                  body=(0.180, 0.176, 0.150), thick=(0.060, 0.054, 0.040), arm=((0.144, 0.005, 0.925), (0.274, 0.01, 0.690), (0.370, -0.01, 0.440)), paw=1.05, bushy=1.15, fringe=1.0),
    # Tamarin: bitte liten og tynn, med en hvit hårkam som er nesten like stor som henne selv.
    'tamarin': dict(VALGT, head=1.60, skull=(0.140, 0.138, 0.128), eye=(0.058, 1.122), ball=(0.041, 0.048, 0.033), lid=(0.055, 0.035, 0.061), white=(0.98, 0.96, 0.92), iris=((0.18, 0.07, 0.03), (0.66, 0.34, 0.14)), pupil=0.62, ring=1.06, rim=0.55, sparkle=0.6,
                    snout=(-0.100, 1.068, 0.034, 0.042, 0.026), nose=(-0.1480, 1.080, 0.62), button=(0.86, 0.50, 0.50), mouth=(1.0570, 12.0, 0.018), ear=(0.164, 1.122, 0.040, 0.046), tuft='fjaerkam', crest=(1.0, 0.99, 0.97),
                    face=(0.056, 1.126, 0.068, 0.074, 0.100, 1.076, 0.056), skin=((0.36, 0.30, 0.36), (0.42, 0.35, 0.41)), inner=(0.62, 0.44, 0.48), blush=0.35, muzzle=(0.90, 0.80, 0.78, 0.9), stroke=(0.20, 0.08, 0.10), fur=((0.60, 0.36, 0.22), (0.68, 0.43, 0.27)), tip=((0.70, 0.22, 0.10), (0.80, 0.30, 0.14)),
                    pale=((0.99, 0.96, 0.91), (1.0, 0.98, 0.95)), limbs=(0.98, 0.95, 0.90), hands=(0.42, 0.33, 0.38), brow_colour=(0.98, 0.96, 0.92), brows=(0.010, 0.0042, 0.018, 0.34), brow=1.0, body=(0.140, 0.124, 0.098), thick=(0.042, 0.036, 0.030), arm=((0.104, 0.005, 0.915), (0.220, 0.01, 0.690), (0.306, -0.01, 0.440)), paw=0.95, bushy=0.9, fringe=0.8),
    # Mandrill: kraftig og olivengrønn, med lang snute i rødt og blått og gult skjegg.
    'mandrill': dict(VALGT, head=1.20, skull=(0.146, 0.150, 0.148), eye=(0.048, 1.142), ball=(0.031, 0.034, 0.031), lid=(0.047, 0.040, 0.046), white=(0.98, 0.94, 0.84), iris=((0.30, 0.13, 0.02), (0.90, 0.54, 0.12)), pupil=0.48, ring=1.0, rim=0.6, ridge=0.55,
                     cheek=(0.076, 1.070, 0.078, 0.066), snout=(-0.146, 1.066, 0.058, 0.088, 0.046), nose=(-0.2330, 1.090, 1.75), button=(0.86, 0.13, 0.12), mouth=(1.0440, 7.0, 0.044), skew=0.10, lip=False, ear=(0.166, 1.140, 0.036, 0.042), tuft='spiss',
                     face=(0.050, 1.140, 0.056, 0.052, 0.088, 1.074, 0.060), skin=((0.42, 0.34, 0.33), (0.49, 0.40, 0.38)), blush=0.0, stroke=(0.14, 0.05, 0.06), muzzle=(0.62, 0.52, 0.50, 0.3), stripe=((0.90, 0.14, 0.12), (0.26, 0.52, 0.95), (0.10, 0.22, 0.60)), beard=(0.100, 0.140, 9, (1.0, 0.76, 0.22)),
                     fur=((0.37, 0.40, 0.18), (0.47, 0.50, 0.24)), tip=((0.86, 0.74, 0.26), (0.96, 0.84, 0.36)), pale=((0.82, 0.76, 0.52), (0.90, 0.84, 0.62)), hands=(0.26, 0.20, 0.20), brow_colour=(0.12, 0.15, 0.06), brows=(0.018, 0.0074, 0.008, 0.02), brow=1.0,
                     body=(0.176, 0.196, 0.186), wide=1.18, shoulder=0.108, thick=(0.090, 0.082, 0.056), arm=((0.246, 0.005, 0.930), (0.390, 0.01, 0.690), (0.450, -0.02, 0.440)), paw=1.36, tail=False, fringe=1.0),
    # Sakiape: svart og lodden med fiolett skjær, langt hår rundt et lyst, rundt ansikt, og en hale som en støvkost.
    'saki': dict(VALGT, head=1.44, skull=(0.150, 0.144, 0.138), eye=(0.054, 1.124), ball=(0.034, 0.042, 0.032), lid=(0.048, 0.034, 0.054), white=(0.08, 0.04, 0.06), iris=((0.44, 0.14, 0.04), (1.0, 0.58, 0.16)), pupil=0.48, ring=1.0,
                 snout=(-0.108, 1.070, 0.056, 0.050, 0.034), nose=(-0.1630, 1.092, 1.35), button=(0.10, 0.07, 0.10), mouth=(1.0560, 9.0, 0.032), skew=-0.12, lip=False, ear=(0.140, 1.120, 0.024, 0.028), tuft='bust', hood='hette',
                 face=(0.058, 1.130, 0.076, 0.080, 0.124, 1.078, 0.064), skin=((0.99, 0.90, 0.74), (1.0, 0.94, 0.81)), blush=0.35, muzzle=(0.62, 0.48, 0.44, 0.45), fur=((0.155, 0.135, 0.235), (0.215, 0.19, 0.32)), tip=((0.42, 0.34, 0.66), (0.54, 0.45, 0.80)),
                 pale=((0.155, 0.135, 0.235), (0.215, 0.19, 0.32)), hands=(0.20, 0.17, 0.24), brow_colour=(0.12, 0.09, 0.16), brows=(0.014, 0.0052, 0.016, -0.04), brow=1.0, cock=0.010, body=(0.186, 0.170, 0.136), cape=1.0, thick=(0.058, 0.052, 0.040), arm=((0.138, 0.005, 0.925), (0.262, 0.01, 0.690), (0.356, -0.01, 0.440)), bushy=1.75, fringe=1.35),
})

# Holdningen til de fire vennene, malt i ansiktet: skjevt smil, ett løftet bryn, og villere pels på Ace. Tallene for munnen må stemme med MOUTHS og LEANS i liv.js.
B, K, P, A = WAYS['bo'], WAYS['kiki'], WAYS['pip'], WAYS['valgt']
WAYS.update({
    'bo': dict(B, brows=(0.026, 0.0110, -0.001, -0.16), cock=0.019, cockslope=0.12, skew=0.36, smirk=9.0),
    'kiki': dict(K, brows=(0.017, 0.0062, 0.007, -0.16), cock=0.027, cockslope=0.24, skew=0.20, smirk=16.0, mouth=(K['mouth'][0], K['mouth'][1], K['mouth'][2] * 1.45)),
    # Kiki, mer rampete og kvikk: skarpere øyelokk, myk lugg kastet til siden med mørke tupper, jevnt flir med en hjørnetann, fregner og slankere kropp.
    'kiki3': dict(K, brows=(0.019, 0.0072, 0.002, -0.26), cock=0.033, cockslope=0.36, skew=0.0, smirk=0.0, mouth=(1.0690, 11.0, 0.041), freckles=1.0, blush=0.45, brow_colour=(0.42, 0.07, 0.20), tuft='rampelugg',
                  dip=((0.88, 0.27, 0.45), (0.93, 0.33, 0.50)), ball=(0.038, 0.044, 0.033), lid=(0.051, 0.034, 0.055), iris=((0.20, 0.05, 0.42), (0.86, 0.44, 1.0)), fur=((0.96, 0.36, 0.50), (0.99, 0.44, 0.56)), fringe=1.05, snout=(-0.1070, 1.0712, 0.049, 0.048, 0.033),
                  body=(0.150, 0.132, 0.112), thick=(0.047, 0.042, 0.035), ear=(0.176, 1.156, 0.058, 0.070)),
    'pip': dict(P, brows=(0.015, 0.0058, 0.010, -0.16), cock=0.018, cockslope=0.22, skew=0.22, smirk=16.0, mouth=(P['mouth'][0], P['mouth'][1], P['mouth'][2] * 1.5)),
    'valgt': dict(A, tuft='vill', fringe=1.6, nick=True, brows=(0.015, 0.0056, 0.010, -0.16), cock=0.010, cockslope=0.08, skew=0.18, smirk=14.0, mouth=(A['mouth'][0], A['mouth'][1], A['mouth'][2] * 1.6),
                 scars=(((0.080, 1.092), (0.104, 1.078)), ((0.084, 1.081), (0.106, 1.068))), scar_colour=(0.90, 0.50, 0.44)),
})
WAY = WAYS[os.environ.get('APE', 'valgt')]

SEAT = 0.44  # så høyt over gulvet er enden av stumpene før figuren settes ned
EYES = 1.155 if WAY['clean'] else 1.19  # øyehøyden. Spillet trenger den for å sette kroppen riktig under brillene.
EYE = WAY['eye']               # midten av øyet sett forfra, før hodet gjøres større
WIDE, TALL, DEEP = WAY['ball']  # øyeeplet. Bare den fremste delen stikker ut mellom øyelokkene
HEAD = WAY['head']              # hodet er stort og rundt i forhold til kroppen, som på en unge
LIMBS = {}
THICK = {}
for side, m in (('L', 1), ('R', -1)):
    LIMBS['Arm', side] = [(m * x, y, z) for x, y, z in WAY['arm']]
    THICK['Arm', side] = (WAY['thick'][0] * WAY['fat'], WAY['thick'][1] * WAY['fat'], WAY['thick'][2])
LEGS = {side: [(m * 0.078, 0.0, 0.565), (m * 0.150, -0.185, 0.590), (m * 0.140, -0.030, 0.478)] for side, m in (('L', 1), ('R', -1))}
TAIL = [(0, 0.13, 0.55), (0.07, 0.27, 0.50), (0.16, 0.33, 0.66), (0.23, 0.37, 0.83), (0.13, 0.38, 0.95)]
NAMES = {'Arm': ('Overarm', 'Underarm', 'Hånd')}


PAW = WAY['paw']


def at_paw(p, side):
    """Punktene målt som om hånden hadde vanlig størrelse."""
    c = vec(*LIMBS['Arm', side][2])
    return c + (p - c) / PAW if PAW != 1 else p


def fingers(side, grow=PAW):
    """Fire lange fingre og en kort tommel, som punkter fra knoken og ut."""
    m = 1 if side == 'L' else -1
    x, y, z = LIMBS['Arm', side][2]
    out = []
    for dy, long, spread in ((-0.036, 0.92, -0.010), (-0.012, 1.0, -0.003), (0.012, 0.97, 0.004), (0.035, 0.82, 0.012)):
        out.append([(x + m * 0.012, y + dy, z - 0.066), (x + m * 0.030, y + dy + spread * 0.5, z - 0.066 - 0.040 * long),
                    (x + m * 0.028, y + dy + spread, z - 0.066 - 0.076 * long), (x + m * 0.014, y + dy + spread, z - 0.066 - 0.104 * long)])
    out.append([(x - m * 0.002, y - 0.030, z - 0.022), (x - m * 0.012, y - 0.060, z - 0.052), (x - m * 0.012, y - 0.068, z - 0.082)])
    return out if grow == 1 else [[tuple(c + (q - c) * grow for q, c in zip(point, (x, y, z))) for point in line] for line in out]


def ends(p, kind, side):
    """Store hender med lange fingre, for de skal bære hele kroppen."""
    m = 1 if side == 'L' else -1
    x, y, z = LIMBS[kind, side][2]
    p = at_paw(p, side)
    d = ball(p, (x + m * 0.010, y, z - 0.040), (0.024, 0.046, 0.050))
    for line in fingers(side, 1):
        d = join(d, tube(p, line, (0.0150, 0.0135, 0.0125, 0.0095) if len(line) == 4 else (0.0165, 0.0140, 0.0105)), 0.006)
        for q in line[1:-1]:  # knokene
            d = join(d, ball(p, q, (0.0150, 0.0145, 0.0130)), 0.005)
    return d * PAW


def skin(p):
    """1 der huden er bar: på hendene."""
    out = np.zeros(len(p), np.float32)
    for side in 'LR':
        m = 1 if side == 'L' else -1
        x, y, z = LIMBS['Arm', side][2]
        whole, p = p, at_paw(p, side)
        edge = z - 0.030 - 0.022 * (m * (p[:, 0] - x) > 0.004) + 0.022 * (noise(p, 60, 2) - 0.5)
        out = np.maximum(out, smooth(edge + 0.007, edge - 0.007, p[:, 2]) * (np.abs(p[:, 0] - x) < 0.09))
        p = whole
    return out


# Lårene som er igjen: brede ved hoften, smalere utover, og de peker fram og ut til hver sin side.
STUBS = {side: [(m * 0.088, 0.015, 0.566), (m * 0.157, -0.130, 0.552), (m * 0.228, -0.280, 0.530)] for side, m in (('L', 1), ('R', -1))}
WRAPPED = 0.50  # så langt ut på låret begynner bandasjen


def thigh(p):
    """Hvor langt ut på låret (0 til 1), avstanden fra midten, og vinkelen rundt det. 0 er rett opp."""
    left = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)
    a, b = (np.array(q, np.float32) for q in (STUBS['L'][0], STUBS['L'][2]))
    size = np.linalg.norm(b - a)
    way = (b - a) / size
    t = (left - a) @ way / size
    off = left - a - t[:, None] * (b - a)
    side = np.cross(way, (0, 0, 1))
    side /= np.linalg.norm(side)
    return t, off @ side, off @ np.cross(side, way)


def wrap(p):
    """Bandasjen: hvor langt ut man er, og hvor man er på tvers av hver runde (0 til 1)."""
    t, x, y = thigh(p)
    around = np.arctan2(x, y) / (2 * pi)
    # Rundene ligger på skrå og litt ulikt, slik de blir når noen har dårlig tid.
    lap = (t * 8.0 + around + 0.30 * np.sin(around * 2 * pi + 1) + 0.22 * (noise(p, 12, 2) - 0.5)) % 1
    # Over den flate enden ligger strimlene på tvers.
    over = ((0.8 * x + 0.6 * y) / 0.030 + 0.25 * noise(p, 20, 2)) % 1
    # Én strimmel går på kryss over de andre.
    cross = np.abs(((t - 0.72) * 2.2 - around * 1.4 + 0.5) % 1.4 - 0.5)
    return t, np.where(t > 0.985, over, lap), smooth(0.115, 0.095, cross) * (t < 0.985) * smooth(WRAPPED + 0.04, WRAPPED + 0.08, t)


LOOSE = [(0.255, -0.225, 0.560), (0.284, -0.232, 0.535), (0.289, -0.243, 0.500), (0.299, -0.236, 0.468), (0.291, -0.250, 0.446)]


def loose(p):
    """Den løse enden: en flat strimmel som henger ned på utsiden av det ene låret."""
    q = p.copy()
    path = np.array(LOOSE, np.float32)
    q[:, 1] = path[0, 1] + (p[:, 1] - path[0, 1]) * 0.30
    path[:, 1] = path[0, 1] + (path[:, 1] - path[0, 1]) * 0.30
    return tube(q, path, (0.0050, 0.0050, 0.0048, 0.0046, 0.0044))


def stubs_shape(p):
    t, x, y = thigh(p)
    d = np.minimum(*(tube(p, [*STUBS[side], tuple(np.array(STUBS[side][2]) * 2 - np.array(STUBS[side][1]))], (0.074, 0.062, 0.049, 0.036)) for side in 'LR'))
    # Enden er flat, med en liten avrunding i kanten.
    d = -join(-d, -(t - 1.0) * 0.335, 0.016)
    _, turn, cross = wrap(p)
    on = smooth(WRAPPED - 0.01, WRAPPED + 0.01, t + 0.035 * (noise(p, 30, 2) - 0.5))
    cloth = 0.004 + 0.0055 * smooth(0.0, 0.80, turn) - 0.0055 * smooth(0.92, 1.0, turn) + 0.0045 * cross + 0.0015 * (noise(p, 160, 2) - 0.5)
    tufts = ROUGH * 0.012 * (noise(p, (44, 44, 20), 3) - 0.5)
    return np.minimum(d - cloth * on + tufts * (1 - on), loose(p))


def stubs_colour(p, n, open_):
    t, turn, cross = wrap(p)
    hanging = loose(p) < 0.002
    on = np.maximum(smooth(WRAPPED - 0.01, WRAPPED + 0.005, t + 0.035 * (noise(p, 30, 2) - 0.5)), hanging)
    weave = 0.5 + 0.5 * noise(p, (320, 320, 320), 2)
    cloth = f.mix(vec(0.50, 0.46, 0.38), vec(0.78, 0.75, 0.67), 0.55 * noise(p, 24, 3) + 0.45 * weave)
    # Mørke skygger der én runde slutter og den neste begynner.
    edge = np.maximum(smooth(0.86, 0.98, turn), smooth(0.10, 0.0, turn)) * (1 - cross) * ~hanging
    cloth = f.mix(cloth, vec(0.17, 0.145, 0.115), 0.82 * edge)
    rim = smooth(0.0, 0.35, cross) * smooth(1.0, 0.65, cross)
    cloth = f.mix(cloth, vec(0.17, 0.145, 0.115), 0.6 * rim)
    c = f.mix(fur(p, *BLUE), cloth, on)
    return c * (open_ ** 0.7 * (0.82 + 0.18 * n[:, 2]))[:, None]


# --- Beina han har i starten ---

def toes(side):
    """Fire lange tær framover, og en stortå som spriker innover og kan gripe."""
    m = 1 if side == 'L' else -1
    x, y, _ = LEGS[side][2]
    out = [[(x + m * dx, y - 0.085, 0.462), (x + m * dx * 1.35, y - 0.085 - 0.034 * long, 0.462), (x + m * dx * 1.5, y - 0.085 - 0.070 * long, 0.451)]
           for dx, long in ((-0.022, 1.0), (-0.004, 1.05), (0.014, 0.95), (0.031, 0.80))]
    out.append([(x - m * 0.022, y - 0.030, 0.460), (x - m * 0.055, y - 0.060, 0.460), (x - m * 0.066, y - 0.092, 0.452)])
    return out


def foot(p, side):
    x, y, _ = LEGS[side][2]
    d = join(ball(p, (x, y + 0.012, 0.468), (0.030, 0.036, 0.028)), ball(p, (x, y - 0.045, 0.466), (0.038, 0.062, 0.024)), 0.02)
    for line in toes(side):
        d = join(d, tube(p, line, (0.0135, 0.0125, 0.0095)), 0.006)
    return d


def leg(p, side):
    a, b, c = (np.array(q) for q in LEGS[side])
    d = tube(p, LEGS[side], (0.080, 0.050, 0.029))
    d = join(d, tube(p, [a, a * 0.45 + b * 0.55], (0.082, 0.060)), 0.03)                       # låret
    d = join(d, tube(p, [b * 0.75 + c * 0.25 + (0, 0, -0.012), b * 0.4 + c * 0.6], (0.043, 0.030)), 0.02)  # leggen
    return join(d, foot(p, side), 0.018)


def sole(p):
    """1 der huden er bar: på føttene."""
    return smooth(0.488, 0.474, p[:, 2] + 0.016 * (noise(p, 60, 2) - 0.5)) * (p[:, 1] < 0.02)


def legs_shape(p):
    d = np.minimum(leg(p, 'L'), leg(p, 'R'))
    bare = sole(p)
    return np.maximum(d + ROUGH * 0.014 * (noise(p, (44, 44, 18), 3) - 0.5) * (1 - bare) + 0.003 * (noise(p, (60, 200, 60), 2) - 0.5) * bare, 0.441 - p[:, 2])


def legs_colour(p, n, open_):
    c = f.mix(fur(p, *BLUE, (60, 24, 24)), hide(p), sole(p))
    return c * (open_ ** 0.6 * (0.86 + 0.14 * n[:, 2]))[:, None]


def legs_weights(p):
    out = {}
    for side in 'LR':
        mine = (p[:, 0] > 0) == (side == 'L')
        t = f.along(p, LEGS[side])
        t = np.where((p[:, 2] < 0.492) & (leg(p, side) > foot(p, side) - 0.002), 2, t)
        knee = smooth(0.80, 1.20, t)
        ankle = smooth(1.80, 2.0, t)
        out[f'Lår.{side}'] = mine * (1 - knee)
        out[f'Legg.{side}'] = mine * knee * (1 - ankle)
        out[f'Fot.{side}'] = mine * ankle
    return out


def limb(p, kind, side):
    return join(tube(p, LIMBS[kind, side], THICK[kind, side]), ends(p, kind, side), 0.025)


CLEAN = WAY['clean']
ROUGH = 0.0 if CLEAN else 1.0   # hvor ujevn overflaten er


def trunk(p):
    """Liten, rund og pæreformet, som en kosebamse. Halsen forsvinner i en krage av pels."""
    q = p.copy()
    q[:, 1] *= 1.12
    q[:, 0] /= WAY['wide']
    body = tube(q, [(0, -0.004, 0.640), (0, 0, 0.76), (0, 0.006, 0.905)], tuple(r * WAY['fat'] for r in WAY['body']))
    if WAY['shoulder']:
        for m in (1, -1):
            x, y, z = LIMBS['Arm', 'L'][0]
            body = join(body, ball(p, (m * x * 0.86, y + 0.01, z), (WAY['shoulder'] * 1.15, WAY['shoulder'], WAY['shoulder'])), 0.07)
    return join(body, tube(p, [(0, 0.012, 0.95), (0, 0.005, 1.04)], (0.092, 0.080) if CLEAN else (0.128, 0.128)), 0.06)


def ruff(p, m):
    """Pelsen spriker litt ved kragen, albuene og haletippen: store, myke totter."""
    d = np.full(len(p), 9, np.float32)
    for a in range(9):
        w = (a + 0.5) / 9 * pi * m
        x, y = sin(w), -cos(w)
        top = 0.985 + 0.012 * sin(a * 2.4)
        d = np.minimum(d, tube(p, [(0.112 * x, 0.010 + 0.110 * y, top), (0.140 * x, 0.010 + 0.134 * y, top - 0.040), (0.150 * x, 0.010 + 0.144 * y, top - 0.080)], (0.036, 0.028, 0.008)))
    x, y, z = LIMBS['Arm', 'L' if m > 0 else 'R'][1]
    for dx, dy, dz in ((0.030, 0.045, 0.030), (0.048, 0.016, 0.006), (0.020, 0.052, -0.020)):
        d = np.minimum(d, tube(p, [(x + m * dx * 0.4, y + dy * 0.4, z + dz + 0.03), (x + m * dx * 1.25, y + dy * 1.25, z + dz - 0.030)], (0.030, 0.004)))
    return d


def tail(p):
    if not WAY['tail']:
        return np.full(len(p), 9, np.float32)
    k = WAY['bushy']
    return tube(p, TAIL, (0.034, 0.036 * k ** 0.5, 0.038 * k, 0.044 * k, 0.030 * k))


def spikes(p, lines):
    """Spisse frynser. Hver er en rot, en midte og en tupp, og hvor tykk den er ved roten."""
    d = np.full(len(p), 9, np.float32)
    for a, b, c, thick in lines:
        d = np.minimum(d, tube(p, [a, b, c], (thick, thick * 0.66, 0.0012)))
    return d


def arm_fringe():
    """Frynser ved albuen og rundt håndleddet på venstre arm. Den høyre er speilvendt. Gorillaen har så tykke armer at de bare blir hakk der."""
    k = WAY['fringe']
    x, y, z = LIMBS['Arm', 'L'][1]
    out = []
    for dx, dy, dz in ((0.036, 0.012, 0.030), (0.040, 0.020, -0.004), (0.034, 0.028, -0.036)):
        out.append(((x + dx * 0.6, y + dy, z + dz + 0.020), (x + dx * (1.35 + 0.3 * k), y + dy * 1.3, z + dz - 0.004), (x + dx * (1.6 + 0.9 * k), y + dy * 1.7, z + dz - 0.040 * k), 0.026))
    x, y, z = LIMBS['Arm', 'L'][2]
    for i in range(7):
        w = i / 7 * 2 * pi + 0.3
        out.append(((x - 0.012 + 0.024 * cos(w), y + 0.024 * sin(w), z + 0.050), (x - 0.004 + 0.043 * cos(w), y + 0.045 * sin(w), z + 0.014), (x + 0.056 * cos(w), y + 0.066 * sin(w), z - 0.024 * k), 0.022))
    return out


def tail_fringe():
    x, y, z = TAIL[-1]
    return [((x + 0.01, y, z - 0.01), (x + dx * 0.5, y + dy * 0.5, z + dz * 0.5), (x + dx, y + dy, z + dz), 0.024) for dx, dy, dz in ((-0.070, 0.004, 0.012), (-0.050, 0.006, 0.050), (-0.052, 0.0, -0.030))]


ARM_FRINGE, TAIL_FRINGE = ([] if WAY['shoulder'] else arm_fringe(), tail_fringe() if WAY['tail'] else []) if WAY['fringe'] else ([], [])


def cape():
    """Lange lokker ned fra skuldrene, på langhårede aper."""
    out = []
    wide, deep = WAY['body'][2] * WAY['wide'] + 0.25 * WAY['shoulder'], WAY['body'][2]
    for row, (top, long, n) in enumerate(((0.985, 0.120, 13), (0.900, 0.130, 15))):
        for i in range(n):
            w = (i + 0.5 * row) / n * 2 * pi
            x, y, far = sin(w), cos(w), 1.0 + 0.12 * sin(i * 2.4)
            if y < -0.45:   # åpent foran, så magen synes
                continue
            grow = 0.80 + 0.16 * row
            out.append(((x * wide * grow, y * deep * grow, top), (x * wide * (grow + 0.24), y * deep * (grow + 0.24), top - 0.5 * long * far), (x * wide * (grow + 0.36), y * deep * (grow + 0.36), top - long * far), 0.036))
    return out


CAPE = cape() if WAY['cape'] else []


def body_shape(p):
    d = join(trunk(p), tail(p), 0.03)
    d = d if CLEAN else join(d, np.minimum(ruff(p, 1), ruff(p, -1)), 0.022)
    for (kind, side) in LIMBS:
        d = join(d, limb(p, kind, side), 0.035)
    if WAY['fringe']:
        d = join(d, spikes(p * vec(-1, 1, 1), ARM_FRINGE) * 1.0, 0.007)
        d = join(d, spikes(p, ARM_FRINGE + TAIL_FRINGE), 0.007)
    if CAPE:
        d = join(d, spikes(p, CAPE), 0.010)
    bare = skin(p)
    tufts = ROUGH * 0.008 * (noise(p, (26, 26, 12), 2) - 0.5) * (1 - bare)
    wrinkles = 0.0012 * (noise(p, (60, 60, 230), 2) - 0.5) * bare
    return d + tufts + wrinkles


def ear(p, m):
    x, z, wide, tall = WAY['ear']
    q = p - vec(m * x, 0.022, z)
    d = ball(q, (0, 0, 0), (wide, 0.026, tall))
    return f.cut(d, ball(q, (m * 0.004, -0.030, -0.001), (wide * 0.71, 0.024, tall * 0.73)), 0.012)


def in_ear(p, m, grow=1.0):
    """0 midt i øret, 1 ved kanten av den bare huden."""
    x, z, wide, tall = WAY['ear']
    return np.hypot((p[:, 0] - m * (x + 0.004)) / (wide * 0.73 * grow), (p[:, 2] - z) / (tall * 0.74 * grow))


NOSE = (0, WAY['nose'][0], WAY['nose'][1])


def button(p):
    """Nesen er bitte liten."""
    k = WAY['nose'][2]
    return ball(p, (0, NOSE[1] + 0.004, NOSE[2]), (0.0150 * k, 0.0100 * k, 0.0088 * k))


def lip(p):
    """Høyden på munnen. Den kan være litt skjev."""
    return WAY['mouth'][0] + WAY['mouth'][1] * p[:, 0] ** 2 + WAY['skew'] * p[:, 0] + WAY['smirk'] * np.maximum(p[:, 0], 0) ** 2


# Hodet bygges uten munn, bryn og den mørke kanten rundt øynene. Med MALT=1 males de på, som før. MAAL=1 skriver bare ut tallene. Da tegner spillet dem selv, se monstre/mimikk.js, og tallene det trenger, skrives ut til slutt.
BLANK = not os.environ.get('MALT')


def smile(p):
    """Hvor langt et punkt er fra den lille munnen. Vikene går opp og inn i kinnene."""
    if BLANK:
        return np.full(len(p), 9, np.float32)
    x = np.abs(p[:, 0])
    return np.abs(p[:, 2] - lip(p)) + 0.004 * smooth(0.65, 1.0, x / WAY['mouth'][2]) + 9 * ((x > WAY['mouth'][2]) | (p[:, 1] > -0.085))


# Håret på toppen, som punkter og tykkelser.
TUFTS = {
    'kroell': [([(0.000, 0.004, 1.294), (-0.004, 0.000, 1.320), (0.003, -0.014, 1.342), (0.020, -0.032, 1.353), (0.034, -0.042, 1.346)], (0.036, 0.029, 0.020, 0.012, 0.005)),
               ([(-0.022, 0.010, 1.292), (-0.040, 0.008, 1.318), (-0.062, 0.000, 1.326)], (0.030, 0.019, 0.005)),
               ([(0.024, 0.014, 1.290), (0.046, 0.016, 1.310), (0.068, 0.010, 1.312)], (0.026, 0.016, 0.005))],
    'lugg': [([(x0, -0.050, 1.284), (x1, -0.126, 1.268), (x2, -0.160, z)], (0.036, 0.026, 0.003)) for x0, x1, x2, z in ((-0.026, -0.062, -0.112, 1.222), (-0.012, -0.032, -0.056, 1.212), (0.010, 0.022, 0.026, 1.206), (0.036, 0.074, 0.116, 1.214))]
            + [([(0.0, 0.010, 1.300), (0.020, 0.020, 1.352), (0.070, 0.030, 1.388)], (0.044, 0.028, 0.003)), ([(-0.030, 0.020, 1.296), (-0.052, 0.030, 1.346), (-0.040, 0.040, 1.384)], (0.040, 0.024, 0.003)),
               ([(0.050, 0.030, 1.282), (0.096, 0.040, 1.314), (0.136, 0.050, 1.326)], (0.038, 0.022, 0.003)), ([(-0.066, 0.030, 1.272), (-0.110, 0.040, 1.302), (-0.142, 0.050, 1.300)], (0.036, 0.022, 0.003))],
    'bust': [],
    'dun': [([(0.0, 0.000, 1.292), (0.006, -0.012, 1.330), (0.022, -0.030, 1.346)], (0.048, 0.034, 0.010)), ([(-0.030, 0.010, 1.288), (-0.044, 0.004, 1.318), (-0.056, -0.006, 1.326)], (0.036, 0.024, 0.008))],
    'oeredusk': [([(m * (0.216 + a), 0.026, 1.216 - b), (m * (0.236 + a), 0.022, 1.244 - b), (m * (0.262 + a), 0.022, 1.262 - b)], (0.020, 0.016, 0.003)) for m in (-1, 1) for a, b in ((0.0, 0.0), (0.012, 0.034))] + [([(0.0, -0.010, 1.284), (0.004, -0.030, 1.316), (0.010, -0.052, 1.326)], (0.032, 0.022, 0.004))],
    'rampe': [([(x0, -0.040, 1.280), (x1, -0.112, 1.276), (x2, -0.148, z)], (0.036, 0.030, 0.004)) for x0, x1, x2, z in ((-0.040, -0.060, -0.030, 1.222), (0.000, 0.000, 0.040, 1.218), (0.034, 0.064, 0.112, 1.216))]
             + [([(x * 0.6, y, 1.270), (x * 0.9, y - 0.004, 1.302 + 0.4 * h), (x * 1.25 + 0.012, y - 0.014, 1.318 + h)], (0.044, 0.032, 0.004))
                for x, y, h in ((-0.110, 0.014, -0.010), (-0.060, -0.012, 0.034), (0.000, -0.004, 0.066), (0.056, 0.004, 0.046), (0.108, 0.020, 0.000), (-0.034, 0.056, 0.044), (0.040, 0.066, 0.036))],
    'kam': [([(0.0, y, 1.262 + h), (0.0, y - 0.014, 1.304 + h), (0.0, y - 0.040, 1.334 + h)], (0.034, 0.027, 0.005)) for y, h in ((-0.070, 0.004), (-0.030, 0.022), (0.014, 0.028), (0.058, 0.016))],
    'manke': [([(0.0, -0.030, 1.290), (0.004, -0.050, 1.330), (0.016, -0.066, 1.352)], (0.044, 0.028, 0.005)), ([(-0.040, -0.024, 1.280), (-0.060, -0.040, 1.320), (-0.076, -0.050, 1.338)], (0.040, 0.026, 0.005)),
              ([(0.040, -0.024, 1.280), (0.066, -0.036, 1.316), (0.090, -0.044, 1.330)], (0.040, 0.026, 0.005))],
}
# Noen få, tydelige lokker som springer ut fra ett sted.
TUFTS.update({
    'pannelokk': [([(0.010, 0.010, 1.284), (-0.002, -0.004, 1.336), (0.022, -0.030, 1.366), (0.058, -0.052, 1.352), (0.066, -0.060, 1.324)], (0.032, 0.030, 0.024, 0.014, 0.003)), ([(-0.014, 0.010, 1.286), (-0.040, 0.004, 1.330), (-0.074, -0.004, 1.342), (-0.092, -0.010, 1.322)], (0.026, 0.021, 0.012, 0.002))],
    'kam2': [([(0.0, 0.070, 1.196), (0.0, 0.050, 1.262), (0.0, 0.004, 1.298), (0.0, -0.050, 1.284)], (0.064, 0.078, 0.066, 0.024))] + [([(x, y, 1.340 - 0.012 * abs(y) * 10), (x * 1.3, y + 0.014, 1.378), (x * 1.5, y + 0.040, 1.396 - 0.02 * (y > 0.03))], (0.026, 0.017, 0.0015)) for x, y in ((0.0, -0.046), (0.016, -0.014), (-0.016, -0.006), (0.0, 0.028), (0.0, 0.062))],
    'isse': [([(0.0, 0.070, 1.200), (0.0, 0.052, 1.262), (0.0, 0.010, 1.296), (0.0, -0.040, 1.286)], (0.060, 0.074, 0.062, 0.020)), ([(0.0, 0.020, 1.330), (0.0, 0.000, 1.366), (0.0, -0.026, 1.380)], (0.026, 0.017, 0.002)), ([(0.026, 0.030, 1.318), (0.044, 0.018, 1.346)], (0.022, 0.002)), ([(-0.026, 0.030, 1.318), (-0.044, 0.018, 1.346)], (0.022, 0.002))],
    'tust': [([(-0.002, 0.002, 1.286), (-0.012, 0.000, 1.334), (0.004, -0.010, 1.374), (0.040, -0.018, 1.392)], (0.024, 0.021, 0.013, 0.0015)), ([(-0.010, 0.004, 1.286), (-0.034, 0.002, 1.322), (-0.066, -0.004, 1.338)], (0.020, 0.013, 0.0015)),
             ([(0.012, 0.000, 1.286), (0.034, -0.006, 1.324), (0.070, -0.012, 1.334)], (0.019, 0.012, 0.0015))],
    'tust2': [([(-0.002, 0.002, 1.292), (-0.016, 0.000, 1.334), (-0.044, -0.004, 1.366)], (0.014, 0.010, 0.0012)), ([(0.004, 0.002, 1.292), (0.004, 0.000, 1.350), (0.026, -0.006, 1.400)], (0.015, 0.011, 0.0012)), ([(0.010, 0.002, 1.292), (0.030, 0.000, 1.324), (0.060, -0.004, 1.340)], (0.013, 0.009, 0.0012))],
    'tust3': [([(0.000, 0.004, 1.288), (-0.010, 0.000, 1.342), (0.016, -0.010, 1.386), (0.060, -0.020, 1.394)], (0.027, 0.024, 0.014, 0.0015)), ([(-0.012, 0.006, 1.288), (-0.044, 0.004, 1.330), (-0.054, 0.000, 1.374)], (0.022, 0.015, 0.0015)), ([(-0.018, 0.006, 1.284), (-0.058, 0.002, 1.306), (-0.096, -0.004, 1.310)], (0.020, 0.013, 0.0015)),
              ([(0.014, -0.004, 1.288), (0.050, -0.012, 1.322), (0.092, -0.018, 1.322)], (0.021, 0.013, 0.0015))],
})
# Hårkammen til tamarinen: en vifte av lange lokker som reiser seg over pannen og faller bakover og ut til sidene.
TUFTS['fjaerkam'] = [([(m * 0.006, y, 1.262), (m * 0.036 * k, y + 0.012, 1.322 + h), (m * 0.090 * k, y + 0.040, 1.336 + h), (m * 0.136 * k, y + 0.066, 1.300 + h - 0.3 * fall), (m * 0.156 * k, y + 0.076, 1.270 + h - fall)], (0.030, 0.032, 0.029, 0.018, 0.0015)) for m in (-1, 1) for y, h, k, fall in
                     ((-0.096, 0.000, 0.62, 0.000), (-0.058, 0.026, 0.90, 0.010), (-0.010, 0.030, 1.08, 0.030), (0.040, 0.014, 1.12, 0.060), (0.084, -0.020, 1.00, 0.090))] + [([(0.0, y, 1.262), (0.0, y + 0.004, 1.330 + h), (0.004, y + 0.040, 1.382 + h)], (0.034, 0.028, 0.0015)) for y, h in ((-0.080, -0.012), (-0.040, 0.018), (0.010, 0.016), (0.060, -0.012))]
TUFTS['spiss'] = [([(0.0, 0.060, 1.210), (0.0, 0.040, 1.262), (0.0, -0.006, 1.290)], (0.064, 0.074, 0.060)), ([(0.0, -0.020, 1.310), (0.0, 0.006, 1.372), (0.0, 0.052, 1.424)], (0.050, 0.036, 0.002)), ([(0.0, 0.030, 1.310), (0.0, 0.064, 1.350), (0.0, 0.108, 1.374)], (0.044, 0.030, 0.002)),
                  ([(0.030, -0.010, 1.306), (0.044, 0.012, 1.346), (0.066, 0.044, 1.376)], (0.034, 0.022, 0.002)), ([(-0.030, -0.010, 1.306), (-0.044, 0.012, 1.346), (-0.066, 0.044, 1.376)], (0.034, 0.022, 0.002))]
# En spiss tust. Den villeste luggen, den Ace har.
def spike(x, y, dx, dz, thick=0.020, back=0.0):
    return ([(x, y, 1.284), (x + dx * 0.45, y - 0.004 + back * 0.5, 1.290 + dz * 0.55), (x + dx, y - 0.010 + back, 1.290 + dz)], (thick, thick * 0.72, 0.0014))
TUFTS['vill'] = [spike(-0.004, -0.004, 0.040, 0.136, 0.028), spike(-0.024, 0.004, -0.050, 0.108, 0.026), spike(0.022, 0.0, 0.100, 0.082, 0.026), spike(-0.046, 0.010, -0.112, 0.058, 0.024), spike(0.050, 0.012, 0.118, 0.026, 0.022),
                  spike(0.000, 0.040, -0.010, 0.112, 0.026, 0.044), spike(-0.012, -0.040, -0.046, 0.040, 0.018, -0.036), spike(0.040, 0.044, 0.070, 0.066, 0.022, 0.040)]
# Kiki: en tykk, myk lugg kastet til siden, og én tust som aldri vil ligge. Spriker den til alle kanter, ser den ut som en krone.
TUFTS['rampelugg'] = [([(0.070, -0.010, 1.248), (0.028, -0.052, 1.276), (-0.030, -0.084, 1.268), (-0.078, -0.100, 1.236), (-0.104, -0.106, 1.196)], (0.032, 0.036, 0.032, 0.021, 0.002)),
                      ([(0.040, 0.030, 1.262), (-0.010, -0.004, 1.284), (-0.066, -0.032, 1.278), (-0.120, -0.044, 1.256), (-0.166, -0.048, 1.268)], (0.036, 0.036, 0.033, 0.021, 0.002)),
                      ([(0.020, 0.010, 1.270), (-0.008, 0.010, 1.318), (-0.004, -0.004, 1.350), (0.030, -0.022, 1.362), (0.056, -0.032, 1.344)], (0.040, 0.034, 0.025, 0.014, 0.002)),
                      ([(-0.010, 0.026, 1.270), (-0.046, 0.026, 1.308), (-0.088, 0.016, 1.326), (-0.116, 0.008, 1.316)], (0.038, 0.028, 0.016, 0.002))]
CURLS = TUFTS[WAY['tuft']]
# Hår som faller rundt ansiktet: bare en bustete topp, eller en hel hette med midtskill.
HOOD = {None: [], 'topp': [([(x * 0.5, 0.0, 1.290), (x, -0.030, 1.318 - 0.25 * abs(x)), (x * 1.7, -0.052, 1.310 - 0.5 * abs(x))], (0.040, 0.026, 0.003)) for x in (-0.066, -0.030, 0.012, 0.050, 0.080)],
        'hette': [([(m * 0.010, y, 1.292), (m * a, y - 0.030, z1), (m * b, y - 0.028, z2), (m * c, y - 0.010, z3)], (0.040, 0.044, 0.034, 0.003)) for m in (-1, 1) for y, a, z1, b, z2, c, z3 in
                  ((-0.040, 0.100, 1.262, 0.166, 1.160, 0.186, 1.040), (0.000, 0.120, 1.270, 0.186, 1.176, 0.218, 1.070), (0.050, 0.110, 1.270, 0.178, 1.150, 0.204, 1.010), (-0.020, 0.080, 1.290, 0.150, 1.230, 0.214, 1.186))]
                 + [([(0.0, 0.110, 1.230), (x, 0.160, 1.130), (x * 1.5, 0.166, 1.020)], (0.050, 0.044, 0.003)) for x in (-0.080, 0.0, 0.080)] + [([(0.0, 0.0, 1.292), (x, -0.010, 1.330), (x * 2.2, -0.030, 1.346)], (0.030, 0.020, 0.002)) for x in (-0.024, 0.016)]}[WAY['hood']]
CURLS = CURLS + HOOD


def beard():
    """Lokkene under haka: lengst midt på."""
    half, long, n, _ = WAY['beard']
    out = []
    for back in (0, 1):
        for i in range(n - back):
            t = (i + 0.5 * back) / (n - 1) * 2 - 1
            x, drop = half * t, long * (1 - 0.45 * t * t) * (1 + 0.10 * sin(i * 2.6 + back))
            y = WAY['snout'][0] + 0.040 + 0.040 * t * t + 0.030 * back
            top = 1.044 + 0.030 * t * t
            chest = min(y, -(WAY['body'][2] * (1 - 0.35 * t * t) + 0.012 - 0.020 * back) / HEAD)   # utenpå brystet, ikke inni det
            out.append(((x, y, top), (x * 1.10, 0.4 * y + 0.6 * chest, top - 0.45 * drop), (x * 0.94, chest - 0.006, top - drop), 0.024))
    return out


BEARD = beard() if WAY['beard'] else []


def pad(p):
    """Kinnputene til orangutangen: to flate, runde puter på hver side av ansiktet."""
    x, y, z, wide, tall, _ = WAY['pads']
    q = p * vec(1, 1, 1)
    q[:, 0] = np.abs(q[:, 0])
    return ball(q, (x, y + 0.0, z), (wide, 0.032, tall)) 
# Manken: to rader med lange totter rundt hele ansiktet.
MANE = [([(0.110 * sin(w), y, 1.150 - 0.110 * cos(w)), ((0.165 + g) * sin(w + 0.05), y - 0.016, 1.140 - (0.160 + g) * cos(w + 0.05)), ((0.222 + g) * sin(w + 0.14), y + 0.004, 1.122 - (0.205 + g) * cos(w + 0.14))], (0.046, 0.036, 0.004))
        for y, g, n in ((-0.022, 0.0, 15), (0.045, 0.014, 13)) for w in [(k + (0.5 if y > 0 else 0)) / n * 2 * pi for k in range(n)]] if WAY['mane'] else []


def smooth_head(p):
    """Hodet uten pels, øyne og munn: en stor, rund skalle, fyldige kinn og en liten, myk snute."""
    d = ball(p, (0, 0.014, 1.172), WAY['skull'])
    x, z, wide, tall = WAY['cheek']
    for m in (-1, 1):
        d = join(d, ball(p, (m * x, -0.048, z), (wide, 0.078, tall)), 0.05)
    y, z, wide, long, tall = WAY['snout']
    return join(d, ball(p, (0, y, z), (wide, long, tall)), 0.040)


# Så langt framme er ansiktet der øynene sitter, og hvilken vei det vender der. Øynene følger det.
SURFACE = -0.30
for _ in range(60):
    SURFACE += 0.8 * float(smooth_head(np.array([[EYE[0], SURFACE, EYE[1]]], np.float32))[0])
OUTWARD = f.normals_of(smooth_head, np.array([[EYE[0], SURFACE, EYE[1]]], np.float32))[0] * vec(0.75, 1, 0.55)
OUTWARD = OUTWARD / np.linalg.norm(OUTWARD)
SIDE = np.cross(vec(0, 0, 1), OUTWARD) * -1
SIDE = SIDE / np.linalg.norm(SIDE)
if SIDE[0] < 0:
    SIDE = -SIDE
FRAME = np.stack([SIDE, -OUTWARD, np.cross(SIDE, -OUTWARD)]).astype(np.float32)   # bortover, innover og opp
BACK = DEEP - 0.0125   # så langt bak flaten er midten av øyeeplet


def at_eye(p, m, back):
    """Punktene målt fra øyet: x er utover mot siden, y er innover i hodet, z er opp."""
    q = p * vec(m, 1, 1) - vec(EYE[0], SURFACE, EYE[1])
    return q @ FRAME.T - vec(0, back, 0)


def eyeball(p, m, grow=1.0):
    return ball(at_eye(p, m, BACK), (0, 0, 0), (WIDE * grow, DEEP * grow, TALL * grow))


# Kinnskjegget: tre myke totter på hver side, så ansiktet er rammet inn av pels.
CHEEKS = [((0.128, -0.022, 1.128), (0.158, -0.018, 1.092), (0.174, -0.012, 1.060)), ((0.118, -0.030, 1.096), (0.140, -0.026, 1.060), (0.146, -0.022, 1.030)),
          ((0.090, -0.034, 1.066), (0.102, -0.032, 1.036), (0.098, -0.030, 1.012))]


def gape(p):
    """Den åpne munnen: større enn 0 inne i den. Overkanten er smilet."""
    if BLANK or not WAY['open']:
        return np.full(len(p), -1, np.float32)
    x, wide = np.abs(p[:, 0]), WAY['mouth'][2]
    return np.where((x < wide * 1.02) & (p[:, 1] < -0.070), np.minimum(lip(p) - p[:, 2], p[:, 2] - lip(p) + WAY['open'] * (1 - (x / wide) ** 2)), -1)


def head_fringe():
    """Frynsene langs kjeven og på kanten av venstre øre. Høyre side er speilvendt."""
    k = WAY['fringe']
    out = [(a, tuple(np.array(a) * 0.5 + np.array(c) * 0.5 + (0.006, 0, 0.007)), tuple(np.array(a) + (np.array(c) - a) * (0.55 + 0.45 * k)), 0.021)
           for a, c in (((0.116, -0.022, 1.128), (0.174, -0.012, 1.096)), ((0.114, -0.026, 1.102), (0.166, -0.018, 1.058)), ((0.100, -0.030, 1.074), (0.138, -0.024, 1.022)), ((0.074, -0.034, 1.056), (0.094, -0.030, 1.004)))]
    x, z, wide, tall = WAY['ear']
    for w, big in ((0.50, 1.0), (0.95, 1.35)):
        at = lambda grow, turn: (x + wide * grow * cos(w + turn), 0.024, z + tall * grow * sin(w + turn))
        out.append((at(0.78, 0.10), at(1.02, 0.04), at(1.02 + 0.24 * k * big, -0.10), 0.017))
    return out


HEAD_FRINGE = head_fringe() if WAY['fringe'] else []


def stalk(p):
    line = WAY['straw']
    return np.minimum(tube(p, line, (0.0052, 0.0050, 0.0048)), ball(p, line[2], (0.016, 0.019, 0.0085)))


def head_shape(p):
    d = smooth_head(p)
    for m in (-1, 1):
        d = join(d, ear(p, m), 0.016)
        side = p * vec(m, 1, 1)
        if HEAD_FRINGE:
            d = join(d, spikes(side, HEAD_FRINGE), 0.008)
        for line in CHEEKS if WAY['whiskers'] else []:
            d = join(d, tube(side, line, (0.030, 0.020 * WAY['whiskers'], 0.004)), 0.020)
        d = join(d, ball(at_eye(p, m, WAY['lid'][1] - 0.004), (0, 0, 0.003), WAY['lid']), 0.018)  # øyelokkene
    for line, thick in CURLS + MANE:
        d = join(d, tube(p, line, thick), 0.006 if CLEAN else 0.014)
    if WAY['pads']:
        d = join(d, pad(p), 0.022)
    if BEARD:
        d = join(d, spikes(p, BEARD), 0.007)
    d = join(d, button(p), 0.006)
    for m in (-1, 1):
        d = f.cut(d, ball(p, (m * 0.0052, NOSE[1] - 0.0065, NOSE[2] - 0.001), (0.0026, 0.0035, 0.0020)), 0.002)
    if WAY['straw']:   # et gresstrå i munnviken, med aks ytterst
        d = np.minimum(d, stalk(p))
    d = d + 0.0052 * smooth(0.0050, 0.0008, smile(p)) + 0.007 * smooth(-0.001, 0.006, gape(p))
    if WAY['ridge']:   # tung panne over øynene
        for m in (-1, 1):
            d = join(d, tube(p, [(m * 0.008, SURFACE - 0.006, EYE[1] + 0.034), (m * 0.050, SURFACE - 0.006, EYE[1] + 0.041), (m * 0.098, SURFACE + 0.022, EYE[1] + 0.036)], tuple(WAY['ridge'] * q for q in (0.013, 0.016, 0.010))), 0.016)
    if WAY['nick']:   # hakket øverst i det ene øret
        x, z, wide, tall = WAY['ear']
        d = f.cut(d, ball(p, (x + wide * 0.95, 0.022, z + tall * 0.62), (wide * 0.50, 0.08, tall * 0.42)), 0.003)
    return d + ROUGH * 0.006 * (noise(p, (26, 26, 16), 2) - 0.5) * (1 - face(p))


def oval(p, m, grow=1.0):
    """1 langs kanten av øyet, 0 i midten."""
    return np.hypot((p[:, 0] - m * EYE[0]) / (WIDE * grow), (p[:, 2] - EYE[1]) / (TALL * grow))


def face(p):
    """Det lyse ansiktet: en bue over hvert øye med en spiss mellom, og hele kinnene og haken."""
    x = np.abs(p[:, 0])
    ax, az, aw, at, lw, lz, lt = WAY['face']
    eye = np.hypot((x - ax) / aw, (p[:, 2] - az) / at)
    low = np.hypot(x / lw, (p[:, 2] - lz) / lt)
    return smooth(1.03 if CLEAN else 1.07, 0.99 if CLEAN else 0.95, np.minimum(eye, low) + ROUGH * 0.10 * (noise(p, (90, 90, 40), 2) - 0.5)) * (p[:, 1] < -0.02)


def soft(p):
    """Lys, varm og ren hud i ansiktet, ørene og hendene."""
    return f.mix(vec(*WAY['skin'][0]), vec(*WAY['skin'][1]), noise(p, 16, 2))


def hide(p, tint=WAY['hands']):
    """Huden på hender og føtter: samme farge som ansiktet, litt varmere i foldene."""
    c = f.mix(vec(*tint) * 0.90, vec(*tint) * 1.10, noise(p, 26, 2))
    c = f.mix(c, vec(*tint) * 0.86, 0.15 * smooth(0.58, 0.72, noise(p, (55, 55, 200), 2)))
    return c


def fur(p, dark, light, way=(60, 60, 11)):
    """Ren pels med myke, store overganger. Selve hårene er ekte strå, så bildet trenger ingen flekker."""
    soft_ = noise(p, 7, 2)
    fine = noise(p + 5, (150, 150, 30), 2)
    return f.mix(vec(*dark), vec(*light), np.clip(0.55 + (0.3 + 0.6 * ROUGH) * (soft_ - 0.5) + ROUGH * 0.35 * (fine - 0.5), 0, 1))


def panel(p):
    """Den grå magen fra tegningen, med myke hjørner."""
    d = np.hypot(p[:, 0] / 0.128, (p[:, 2] - 0.715) / 0.200)
    if CLEAN:   # frynsete kant, som tagger i pelsen
        w = np.arctan2(p[:, 0] / 0.128, (p[:, 2] - 0.715) / 0.200)
        zig = np.abs((w * 19 / (2 * pi) + 0.35 * np.sin(w * 3 + 1) + 0.5) % 1 - 0.5)
        return smooth(1.02, 0.97, d + 0.24 * zig * smooth(0.45, 0.85, np.cos(w)) * (0.7 + 0.5 * np.sin(w * 7 + 1))) * (p[:, 1] < -0.03)
    return smooth(1.10, 0.90, d + 0.14 * (noise(p, (70, 70, 30), 2) - 0.5)) * (p[:, 1] < -0.03)


BLUE, SKY, GREY = WAY['fur'], WAY['tip'], WAY['pale']   # pelsen, det lysere dunet ytterst, og magen


def marks(c, p):
    """Små, lyse flekker spredt i pelsen, som stjerner."""
    if not WAY['marks']:
        return c
    size = 0.052
    home = np.floor(p / size)
    near = np.full(len(p), 9, np.float32)
    for step in np.ndindex(3, 3, 3):   # ett punkt i hver rute, på et tilfeldig sted
        cell = home + np.array(step) - 1
        luck = np.abs(np.sin(cell @ np.array([[127.1, 269.5, 113.5], [311.7, 183.3, 271.9], [74.7, 246.1, 124.6]])) * 43758.5453) % 1
        near = np.minimum(near, np.linalg.norm(p - (cell + luck) * size, axis=1) / (0.007 + 0.006 * luck[:, 0]))
    return f.mix(c, fur(p, *SKY), 0.95 * WAY['marks'] * smooth(1.1, 0.8, near))


def body_colour(p, n, open_):
    c = marks(fur(p, *BLUE), p)
    c = f.mix(c, fur(p, *SKY), 0.75 * smooth(2.7, 3.7, f.along(p, TAIL)) * (tail(p) < 0.02))
    if WAY['saddle']:   # sølvryggen, som også går over skuldrene
        zig = 0.022 * np.abs((np.arctan2(p[:, 0], 0.4) * 24) % 1 - 0.5)
        x = np.abs(p[:, 0])
        top = smooth(WAY['mantle'], WAY['mantle'] + 0.035, p[:, 2] + zig) * smooth(0.10, 0.16, x)
        rear = smooth(0.02, 0.05, p[:, 1] + zig) * smooth(0.60, 0.66, p[:, 2] + zig) * smooth(0.0, 0.02, limb(p, 'Arm', 'L')) * smooth(0.0, 0.02, limb(p, 'Arm', 'R'))
        c = f.mix(c, vec(*WAY['saddle']), np.maximum(top, rear) * smooth(0.40, 0.34, x))
    if WAY['limbs']:
        for side in 'LR':
            c = f.mix(c, vec(*WAY['limbs']), smooth(1.15, 1.45, f.along(p, LIMBS['Arm', side])) * (limb(p, 'Arm', side) < 0.03))
    c = f.mix(c, fur(p, *GREY), panel(p) * (trunk(p) < 0.03))
    c = f.mix(c, hide(p), skin(p))
    return c * (open_ ** 0.6 * (0.86 + 0.14 * n[:, 2]))[:, None]


def head_colour(p, n, open_):
    c = marks(fur(p, *BLUE), p)
    x = np.abs(p[:, 0])
    c = f.mix(c, fur(p, *SKY), 0.8 * smooth(0.115, 0.150, x) * smooth(1.110, 1.050, p[:, 2]))   # kinnskjegget
    c = f.mix(c, fur(p, *SKY), 0.7 * smooth(1.312, 1.350, p[:, 2]))                               # tuppen av hårtusten
    if WAY['dip']:   # mørke tupper i luggen og på ørene
        lock = np.min([tube(p, *l) for l in CURLS], axis=0)
        c = f.mix(c, fur(p, *WAY['dip']), smooth(0.006, 0.001, lock) * smooth(1.318, 1.350, p[:, 2] + 0.55 * np.maximum(p[:, 0] - 0.030, 0) + 0.010 * np.abs(np.sin(p[:, 0] * 90))))
        c = f.mix(c, fur(p, *WAY['dip']), smooth(0.200, 0.216, x) * smooth(1.170, 1.186, p[:, 2]))
    if WAY['tuft'] == 'oeredusk':
        c = f.mix(c, fur(p, *SKY), smooth(0.232, 0.262, x) * smooth(1.150, 1.190, p[:, 2]))
    if MANE:   # manken er mørkest innerst og lysest ytterst
        c = f.mix(c, fur(p, *SKY), smooth(0.165, 0.235, np.hypot(p[:, 0], p[:, 2] - 1.135)))
    if WAY['cap']:
        c = f.mix(c, vec(*WAY['cap']), smooth(1.196, 1.206, p[:, 2] - 0.35 * np.abs(p[:, 0]) * (p[:, 1] < 0.0) + 0.012 * np.abs(np.sin(p[:, 0] * 70))))
    if WAY['halo']:
        ax, az, aw, at, lw, lz, lt = WAY['face']
        near = np.minimum(np.hypot((x - ax) / aw, (p[:, 2] - az) / at), np.hypot(x / lw, (p[:, 2] - lz) / lt))
        zig = np.abs((np.arctan2(p[:, 0], p[:, 2] - 1.11) * 26 / (2 * pi)) % 1 - 0.5)
        c = f.mix(c, vec(*WAY['halo']), smooth(1.30, 1.24, near - 0.16 * zig) * (p[:, 1] < 0.0))
    if WAY['crest']:
        c = f.mix(c, vec(*WAY['crest']), np.maximum(smooth(0.006, 0.001, np.min([tube(p, *lock) for lock in CURLS], axis=0)), smooth(0.062, 0.050, x + 0.10 * np.maximum(1.27 - p[:, 2], 0) + 0.006 * np.sin(p[:, 2] * 260)) * smooth(1.180, 1.200, p[:, 2])))
    if HOOD:   # tuppene er lysere
        c = f.mix(c, fur(p, *SKY), 0.75 * smooth(0.185, 0.225, np.hypot(x, p[:, 2] - 1.170)))
    c = f.mix(c, soft(p), face(p))
    if WAY['pads']:
        c = f.mix(c, vec(*WAY['pads'][5]), np.maximum(smooth(0.004, 0.001, pad(p)) * (p[:, 1] < WAY['pads'][1] + 0.010), smooth(0.080, 0.090, x) * smooth(1.180, 1.165, p[:, 2] + 0.2 * (0.12 - x)) * smooth(1.020, 1.034, p[:, 2]) * (p[:, 1] < -0.040)) * (1 - face(p)))
    front = p[:, 1] < -0.03
    for m in (-1, 1):
        cheek = np.hypot((p[:, 0] - m * 0.092) / 0.036, (p[:, 2] - 1.078) / 0.024)
        c = f.mix(c, vec(1.00, 0.55, 0.50), WAY['blush'] * smooth(1.2, 0.0, cheek) * front)
        c = f.mix(c, vec(*WAY['inner']), smooth(1.10, 0.80, in_ear(p, m)) * (p[:, 1] < 0.020) * smooth(0.020, 0.034, smooth_head(p)))
        # Huden er litt varmere rundt øyet, og mørk helt inntil det, mest oppe der vippene er.
        rim = eyeball(p, m, 1.0)
        above = smooth(-0.6, 0.7, (p[:, 2] - EYE[1]) / TALL)
        c = f.mix(c, vec(0.86, 0.60, 0.50), (0.12 if CLEAN else 0.40) * smooth(0.016, 0.003, rim) * front)
        c = f.mix(c, vec(0.20, 0.10, 0.09), (0 if BLANK else 1) * WAY['rim'] ** 0.2 * smooth(0.0012 + 0.0022 * above, 0.0004 + 0.0014 * above, rim / max(WAY['rim'], 0.01)) * front)
        bx = m * p[:, 0] - EYE[0]
        long, thick, lift, slope = WAY['brows']
        brow = np.hypot(np.maximum(np.abs(bx) - long, 0), p[:, 2] - (EYE[1] + TALL + lift + (WAY['cock'] if m < 0 else 0) - (slope + (WAY['cockslope'] if m < 0 else 0)) * bx - 12 * bx ** 2))
        c = f.mix(c, vec(*(WAY['brow_colour'] or BLUE[0])), (0 if BLANK else WAY['brow']) * smooth(thick, thick * (0.7 if CLEAN else 0.26), brow) * front)
        if WAY['lashes']:   # to små vipper ytterst på hvert øye
            for (ax, az), (cx, cz) in (((0.66, 0.70), (0.98, 1.00)), ((0.86, 0.42), (1.24, 0.62))):
                a, b = np.array((ax * WIDE, az * TALL)), np.array((cx * WIDE, cz * TALL))
                q = np.stack([bx, p[:, 2] - EYE[1]], 1) - a
                t = np.clip(q @ (b - a) / ((b - a) @ (b - a)), 0, 1)
                c = f.mix(c, vec(0.30, 0.08, 0.12), smooth(0.0040 * (1.12 - t), 0.0026 * (1.12 - t), np.linalg.norm(q - t[:, None] * (b - a), axis=1)) * front)
    for a, b in WAY['scars']:   # gamle arr, helt grodd
        a, b = np.array(a), np.array(b)
        q = p[:, [0, 2]] - a
        t = np.clip(q @ (b - a) / ((b - a) @ (b - a)), 0, 1)
        c = f.mix(c, vec(*WAY['scar_colour']), 0.9 * smooth(0.0052 * (1.2 - np.abs(2 * t - 1)), 0.0030 * (1.2 - np.abs(2 * t - 1)), np.linalg.norm(q - t[:, None] * (b - a), axis=1)) * front)
    if WAY['freckles']:
        for fx, fz, fr in ((0.062, 1.092, 0.0030), (0.074, 1.085, 0.0034), (0.086, 1.094, 0.0028), (0.080, 1.074, 0.0026), (0.067, 1.076, 0.0024)):
            c = f.mix(c, vec(0.78, 0.36, 0.30), 0.85 * smooth(fr, fr * 0.6, np.hypot(x - fx - 0.002 * np.sign(p[:, 0]), p[:, 2] - fz)) * front)
    muzzle = np.hypot(p[:, 0] / 0.052, (p[:, 2] - 1.086) / 0.034)
    light = WAY['muzzle'] or (1.00, 0.92, 0.83, 0.12 if WAY['ridge'] else 0.6)
    c = f.mix(c, vec(*light[:3]), light[3] * smooth(1.2, 0.6, muzzle) * front)
    if WAY['stripe']:   # rød midt på og blå folder på hver side av snuten
        red, blue, fold = (vec(*q) for q in WAY['stripe'])
        nose = smooth(-0.082, -0.092, p[:, 1]) * smooth(lip(p) + 0.010, lip(p) + 0.015, p[:, 2])
        side = nose * smooth(0.050, 0.046, x) * smooth(1.150, 1.140, p[:, 2] + 0.5 * x)
        folds = 0.5 + 0.5 * np.cos((x - 0.016) * 2 * pi / 0.0112)
        c = f.mix(c, f.mix(fold, blue, smooth(0.10, 0.45, folds)), side)
        c = f.mix(c, red, nose * smooth(0.0150, 0.0125, x + 0.10 * np.maximum(p[:, 2] - 1.110, 0)) * smooth(1.170, 1.150, p[:, 2]))
    c = f.mix(c, vec(*WAY['stroke']), 0.95 * smooth(0.0034, 0.0020, smile(p))) if CLEAN else f.mix(c, vec(0.45, 0.20, 0.19), 0.9 * smooth(0.0040, 0.0012, smile(p)))
    if WAY['lip']:   # streken fra nesen ned til munnen
        c = f.mix(c, vec(*WAY['stroke']), 0.7 * smooth(0.0016, 0.0008, np.abs(p[:, 0])) * (p[:, 2] < NOSE[2]) * (p[:, 2] > lip(p)) * (p[:, 1] < -0.08))
    if WAY['open']:
        mouth = f.mix(vec(0.34, 0.09, 0.10), vec(0.94, 0.48, 0.48), smooth(WAY['mouth'][0] - 0.46 * WAY['open'], WAY['mouth'][0] - 0.62 * WAY['open'], p[:, 2] + 6 * p[:, 0] ** 2))
        c = f.mix(c, mouth, smooth(-0.0022, -0.0006, gape(p)))
        if WAY['tooth']:   # tannrekka øverst, og en spiss hjørnetann på den siden smilet går opp
            deep = lip(p) - p[:, 2]
            row = smooth(0.0062, 0.0050, deep) + smooth(0.0010, 0.0, np.abs(p[:, 0] - 0.0185) - 0.0046 * (1 - deep / 0.0135)) * (deep < 0.0135)
            c = f.mix(c, vec(1.0, 0.97, 0.92), np.clip(row, 0, 1) * smooth(-0.0016, -0.0002, gape(p)) * (x < WAY['mouth'][2] * 0.86))
    c = f.mix(c, vec(*WAY['button']), smooth(0.0035, 0.0005, button(p)))
    if WAY['holes']:
        c = f.mix(c, vec(0.34, 0.13, 0.13), smooth(1.15, 0.85, np.hypot((np.abs(p[:, 0]) - 0.0068) / 0.0034, (p[:, 2] - NOSE[2] + 0.001) / 0.0046)) * (p[:, 1] < -0.08))
    if BEARD:
        lock = spikes(p, BEARD)
        c = f.mix(c, vec(*WAY['beard'][3]) * (0.86 + 0.22 * smooth(1.05, 0.96, p[:, 2]))[:, None], smooth(0.005, 0.001, lock) * smooth(1.056, 1.040, p[:, 2] - 0.030 * (x / WAY['beard'][0]) ** 2) * (gape(p) < -0.002))
    if WAY['straw']:
        c = f.mix(c, f.mix(vec(0.42, 0.56, 0.20), vec(0.80, 0.76, 0.34), smooth(-0.245, -0.262, p[:, 1])), smooth(0.0035, 0.0015, np.abs(stalk(p))) * (p[:, 1] < -0.172))
    return c * (open_ ** 0.32 * (0.94 + 0.06 * n[:, 2]))[:, None]


BEND = 0.42 if WAY['shoulder'] else 0.22   # hvor stor del av armen som bøyer seg i albuen. Tykke armer trenger mer, ellers kræsjer de i seg selv


def body_weights(p):
    x = p[:, 0]
    out = {}
    base = np.minimum(trunk(p), 9)
    used = np.zeros(len(p), np.float32)
    near = {key: limb(p, *key) for key in LIMBS}
    for (kind, side), line in LIMBS.items():
        others = np.min([base, tail(p), *(d for key, d in near.items() if key != (kind, side))], axis=0)
        w = smooth(-0.03, 0.03, others - near[kind, side]) * ((x > 0) == (side == 'L'))
        t = f.along(p, line)
        lower = smooth(1 - BEND, 1 + BEND, t)
        last = smooth(1.86 - 1.1 * (BEND - 0.22), 2.0, t)
        a, b, c = NAMES[kind]
        out[f'{a}.{side}'] = w * (1 - lower)
        out[f'{b}.{side}'] = w * lower * (1 - last)
        z = p[:, 2] - line[2][2]
        lines = fingers(side)
        far = [np.min([ball(p, q, (0.001,) * 3) for q in points], 0) for points in ([np.linspace(l[i], l[i + 1], 7)[j] for l in lines[:4] for i in range(3) for j in range(7)], [np.linspace(lines[4][i], lines[4][i + 1], 7)[j] for i in range(2) for j in range(7)])]
        thumb = smooth(-0.004, 0.004, far[0] - far[1]) * smooth(-0.022, -0.040, z)
        bent, tip = smooth(-0.056, -0.078, z) * (1 - thumb), smooth(-0.096, -0.116, z)
        out[f'{c}.{side}'] = w * last * (1 - thumb - bent)
        out[f'Fingre.{side}'] = w * last * bent * (1 - tip)
        out[f'Tupper.{side}'] = w * last * bent * tip
        out[f'Tommel.{side}'] = w * last * thumb
        used += w
    w = smooth(-0.03, 0.03, base - tail(p)) * (1 - np.clip(used, 0, 1))
    t = f.along(p, TAIL)
    for i in range(4):
        up = smooth(i - 0.25, i + 0.25, t) if i else 1
        down = 1 - smooth(i + 0.75, i + 1.25, t) if i < 3 else 1
        out[f'Hale{i + 1}'] = w * up * down
    rest = 1 - np.clip(used + w, 0, 1)
    z = p[:, 2]
    neck = smooth(0.96, 1.02, z)
    chest = smooth(0.74, 0.86, z)
    back = smooth(0.60, 0.70, z)
    out['Nakke'] = rest * neck
    out['Bryst'] = rest * chest * (1 - neck)
    out['Rygg'] = rest * back * (1 - chest)
    out['Hofte'] = rest * (1 - back)
    return out


def hair(body, shape, count, keep, longest):
    """Små hårstrå som stikker ut av pelsen, så kanten ikke ser glatt ut. Hvert strå er én trekant."""
    mesh = body.data
    mesh.calc_loop_triangles()
    p = f.points_of(mesh)
    tris = np.array([t.vertices[:] for t in mesh.loop_triangles])
    loops = np.array([t.loops[:] for t in mesh.loop_triangles])
    uv = np.array([d.uv[:] for d in mesh.uv_layers.active.data], np.float32)
    a, b, c = p[tris[:, 0]], p[tris[:, 1]], p[tris[:, 2]]
    area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
    pick = rng.choice(len(tris), count, p=area / area.sum())
    w = rng.dirichlet((1, 1, 1), count).astype(np.float32)
    root = np.einsum('ij,ijk->ik', w, p[tris[pick]])
    spot = np.einsum('ij,ijk->ik', w, uv[loops[pick]])
    ok = keep(root)
    root, spot = root[ok], spot[ok]
    n = f.normals_of(shape, root)
    down = vec(0, 0, -1) - n * (n @ vec(0, 0, -1))[:, None]
    lean = n * 0.62 + down * 0.85 + 0.20 * rng.normal(size=n.shape)
    lean /= np.linalg.norm(lean, axis=1, keepdims=True)
    side = np.cross(lean, n)
    side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
    size = longest * rng.uniform(0.5, 1, (len(root), 1))
    root = root - n * 0.003
    points = np.stack([root - side * 0.0030, root + side * 0.0030, root + lean * size], 1).reshape(-1, 3).astype(np.float32)
    faces = np.arange(len(points)).reshape(-1, 3)
    return points, faces, np.repeat(spot, 3, 0), np.repeat(root, 3, 0).astype(np.float32), np.repeat(n, 3, 0)


def furry(name, shape, colour, low, high, step, triangles, size, hairs, keep, longest=0.030, coat=lambda p: np.ones(len(p))):
    points, faces = f.surface(shape, low, high, step)
    body = f.make_mesh(name, points, faces, triangles, *((46,) if WAY['dip'] else ()))
    image = f.picture(f'Pels {name}', f.paint(body, size, shape, colour))
    look = f.material(f'Pels {name}', image=image, rough=0.9)
    body.data.materials.append(look)
    # Hvor lang pelsen er i hvert punkt. 0 er bar hud. Spillet bruker det til å legge pels utenpå.
    if WAY['coat']:
        grows = (WAY['coat'] * coat(f.points_of(body.data))).astype(np.float32)
        body.data.attributes.new('_PELS', 'FLOAT', 'POINT').data.foreach_set('value', grows)
    if CLEAN:
        # Spillet tegner en mørk strek rundt, men ikke rundt nesen, for den er for liten.
        own = f.points_of(body.data)
        line = smooth(0.006, 0.016, button(own)) if name == 'Hodet' else np.ones(len(own), np.float32)
        body.data.attributes.new('_STREK', 'FLOAT', 'POINT').data.foreach_set('value', line.astype(np.float32))
        return body, None, None   # ingen løse hårstrå
    points, faces, spots, roots, normals = hair(body, shape, hairs, keep, longest)
    mesh = bpy.data.meshes.new('Hår')
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    mesh.uv_layers.new(name=body.data.uv_layers.active.name).data.foreach_set('uv', spots.ravel())
    shade = np.ones((len(points), 4), np.float32)
    shade[:, :3] = np.tile((0.80, 0.80, 1.0), len(points) // 3)[:, None]   # mørkere innerst, så pelsen ser tykk ut
    mesh.color_attributes.new('Farge', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', shade.ravel())
    mesh.shade_smooth()
    mesh.normals_split_custom_set_from_vertices(normals.tolist())  # stråene får samme lys som pelsen under
    thin = f.material(f'Hår {name}', image=image, rough=0.9, two_sided=True)
    mesh.materials.append(thin)
    extra = bpy.data.objects.new(f'{name} hår', mesh)
    bpy.context.scene.collection.objects.link(extra)
    return body, extra, roots


def eye_picture(size=256):
    """Bare iris og pupill. Glansen, skyggen under lokket og blunkingen lages i spillet, så de følger lyset og deg."""
    x, y = np.meshgrid((np.arange(size) + 0.5) / size * 2 - 1, (np.arange(size) + 0.5) / size * 2 - 1)
    edge = np.hypot(x, y) / WAY['ring']
    turn = np.arctan2(y, x)
    out = np.ones((size, size, 3), np.float32) * vec(*WAY['white'])

    def lay(colour, much):
        nonlocal out
        out = out + (np.asarray(colour, np.float32) - out) * np.clip(much, 0, 1)[..., None]

    lay(vec(*WAY['iris'][0]) * 0.55, smooth(0.86, 0.80, edge))
    threads = 0.5 + 0.25 * np.sin(turn * 37 + 3 * np.sin(turn * 5)) + 0.25 * np.sin(turn * 61 + 2)
    low = smooth(0.55, -0.80, y)[..., None]
    iris = (vec(*WAY['iris'][0]) * (1 - low) + vec(*WAY['iris'][1]) * low) * (0.80 + 0.30 * threads * smooth(0.45, 0.7, edge))[..., None]
    lay(iris, smooth(0.79, 0.66, edge))
    lay((0.030, 0.016, 0.018), smooth(WAY['pupil'], WAY['pupil'] - 0.09, edge))
    if WAY['sparkle']:   # tegnet lys nederst i irisen
        lay((0.80, 1.0, 1.0), 0.8 * smooth(1.2, 0.5, np.hypot(x / 0.42, (y + 0.56) / 0.15)))
    return out


def eyes():
    """Øynene følger formen på ansiktet og hvelver seg bare litt ut, så de ikke stikker fram som kuler."""
    points, faces, spots = [], [], []
    rings, around = 12, 36
    for m in (-1, 1):
        first = len(points)
        for i in range(rings + 1):
            t = i / rings
            for k in range(1 if i == 0 else around):
                w = k / around * 2 * pi
                u, v = t * cos(w), t * sin(w)
                way = np.array((m * u * WIDE, BACK - DEEP * max(0.0, 1 - (0.995 * t) ** 2) ** 0.5, v * TALL)) @ FRAME
                points.append((m * (EYE[0] + way[0]), SURFACE + way[1], EYE[1] + way[2]))
                spots.append((0.5 + 0.5 * u, 0.5 + 0.5 * v))
        for k in range(around):
            faces.append((first, first + 1 + k, first + 1 + (k + 1) % around))
        for i in range(rings - 1):
            for k in range(around):
                a, b = first + 1 + i * around + k, first + 1 + i * around + (k + 1) % around
                faces += [(a, a + around, b), (b, a + around, b + around)]
    points = np.array(points, np.float32)
    return points, np.array(faces), np.array(spots)


def skeleton():
    data = bpy.data.armatures.new('Skjelett')
    rig = bpy.data.objects.new('Skjelett', data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')

    def bone(name, head, tail_, parent=None):
        b = data.edit_bones.new(name)
        b.head, b.tail = Vector(head), Vector(tail_)
        b.parent = data.edit_bones[parent] if parent else None

    bone('Rot', (0, 0, 0), (0, 0, 0.1))
    bone('Hofte', (0, 0, 0.52), (0, 0, 0.64), 'Rot')
    bone('Rygg', (0, 0, 0.64), (0, 0, 0.80), 'Hofte')
    bone('Bryst', (0, 0, 0.80), (0, 0, 0.98), 'Rygg')
    bone('Nakke', (0, 0, 0.98), (0, 0, 1.03), 'Bryst')
    bone('Hode', (0, 0, 1.03), (0, 0, 1.30), 'Nakke')
    for side, m in (('L', 1), ('R', -1)):
        bone(f'Øre.{side}', (m * 0.150 * HEAD, 0.02, EYES + 0.01), (m * 0.250 * HEAD, 0.02, EYES + 0.02), 'Hode')
    bone('Øyne', (0, -0.12, EYES), (0, -0.2, EYES), 'Hode')
    for i, (a, b) in enumerate(zip(TAIL, TAIL[1:])):
        bone(f'Hale{i + 1}', a, b, f'Hale{i}' if i else 'Hofte')
    for (kind, side), (a, b, c) in LIMBS.items():
        m = 1 if side == 'L' else -1
        n1, n2, n3 = NAMES[kind]
        bone(f'{n1}.{side}', a, b, 'Bryst' if kind == 'Arm' else 'Hofte')
        bone(f'{n2}.{side}', b, c, f'{n1}.{side}')
        bone(f'{n3}.{side}', c, (c[0] + m * 0.03, c[1], c[2] - 0.1) if kind == 'Arm' else (c[0], c[1] - 0.13, 0.03), f'{n2}.{side}')
        # Fingrene og tommelen, så hånden kan lukke seg rundt sverdet og blasteren.
        lines = fingers(side)
        k1, k2, k3 = (np.mean([line[i] for line in lines[:4]], 0) for i in (0, 1, 3))
        bone(f'Fingre.{side}', k1, k2, f'{n3}.{side}')
        bone(f'Tupper.{side}', k2, k3, f'Fingre.{side}')
        bone(f'Tommel.{side}', lines[4][0], lines[4][2], f'{n3}.{side}')
    for side, (a, b, c) in LEGS.items():
        bone(f'Lår.{side}', a, b, 'Hofte')
        bone(f'Legg.{side}', b, c, f'Lår.{side}')
        bone(f'Fot.{side}', c, (c[0], c[1] - 0.11, 0.455), f'Legg.{side}')
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in rig.pose.bones:
        b.rotation_mode = 'QUATERNION'
    return rig


def rest(length):
    """Hviler på hendene."""
    out = {}
    for i in range(5):
        a = sin(i / 4 * 2 * pi)
        out[length * i / 4] = {'Bryst': (1.5 * a, 0, 0), 'Hode': (-1.5 * a, 0, 3 * a), 'hånd.L': (0.30, -0.16, 0.14), 'hånd.R': (-0.30, -0.16, 0.14)}
    return out


def drag(length, apart):
    """Drar seg fram med armene. apart er hvor mye hendene er i utakt: 0,5 er annenhver."""
    out = {}
    for i in range(17):
        t = i / 16
        w = 2 * pi * t
        pose = {'Hofte': (6 + 4 * sin(2 * w if apart > 0.3 else w), 0, 0), 'Bryst': (4, 0, 10 * cos(w) if apart > 0.3 else 0),
                'Hode': (-8, 0, 0), 'flytt': (0, 0, 0.02 + 0.02 * sin(2 * w if apart > 0.3 else w))}
        for side, m, phase in (('L', 1, 0), ('R', -1, apart)):
            u = (t + phase) % 1
            if u < 0.55:  # hånden står på gulvet og kroppen dras forbi
                y, z = -0.46 + 0.62 * u / 0.55, 0.14
            else:         # hånden kastes fram igjen
                k = (u - 0.55) / 0.45
                y, z = 0.16 - 0.62 * (0.5 - 0.5 * cos(pi * k)), 0.14 + 0.20 * sin(pi * k)
            pose[f'hånd.{side}'] = (m * 0.25, y, z)
        out[length * t] = pose
    return out


def with_tail(keys, length, much):
    """Halen svinger litt etter kroppen."""
    for frame, pose in keys.items():
        w = 2 * pi * frame / length
        for i in range(4):
            pose[f'Hale{i + 1}'] = (much * 0.3 * sin(2 * w - i * 0.7), 0, much * sin(w - i * 0.7))
    return keys


HELP = """Slik endrer dere spilleren

Bevegelsene heter Stå, Gå og Løp. Klikk på skjelettet, åpne fanen Animation og velg
bevegelse i Action Editor. Mellomrom spiller av. I VR følger armene kontrollerne.

Bøy knoklene: klikk på skjelettet, trykk Ctrl+Tab, trykk R for å vri, og I for å lagre stillingen.
Farger: pelsen er bilder som heter Pels. Mal rett på figuren i fanen Texture Paint, og lagre bildet også.
Form: klikk på kroppen og bruk fanen Sculpting.

Hodet er en egen del, og spillet skjuler det for deg selv. Ellers ville du sett innsiden av det.
Bein og Stubber er to deler som ligger oppå hverandre her. Spillet viser bare den ene. Skjul den andre med øyet til høyre.
Ikke gi nytt navn til knokler, bevegelser eller delene som heter Hodet, Bein eller Stubber. Figuren skal stå midt på gulvet og se mot -Y.
"""


def rim_of(big, high):
    """Øyeeplet sett fra hodet: tre rader som gjør et punkt om til avstand fra midten i radier, og hvor tykk den mørke kanten er. Uten kant er det null."""
    if not WAY['rim']:
        return None
    radii = vec(WIDE, DEEP, TALL)
    centre = vec(EYE[0], SURFACE, EYE[1]) + vec(0, BACK, 0) @ FRAME
    final = vec(centre[0] * big, high(centre[2]), -((centre[1] - 0.010) * big + 0.010 * big / HEAD))   # bortover, opp og fram, som i spillet
    rows = []
    for row, r in zip(FRAME, radii):
        way = vec(row[0], row[2], -row[1]) / (r * big)
        rows.append([round(float(q), 4) for q in (*way, -float(way @ final))])
    return dict(rows=rows, radii=[round(float(r * big), 5) for r in radii], thick=round(WAY['rim'] * big, 4), dark=round(WAY['rim'] ** 0.2, 3))


def look_at_face():
    """Hvor munnen, øynene og brynene er på den ferdige figuren, i meter. Limes inn i FACES i monstre/mimikk.js."""
    big = HEAD * (1.19 - SEAT) / (EYES - SEAT)
    high = lambda z: ((z - EYE[1]) * HEAD + EYES - SEAT) * (1.19 - SEAT) / (EYES - SEAT)
    height, bend, half = WAY['mouth']
    long, thick, lift, slope = WAY['brows']
    linear = lambda c: [round(float((q + 0.055) / 1.055) ** 2.4 if q > 0.04045 else q / 12.92, 4) for q in c]
    print('FACE', dict(mouth=[round(q, 5) for q in (high(height), 0.876 * half * big, bend / big, WAY['skew'], WAY['smirk'] / big, 0.0028 * big)],
                       brow=[round(q, 5) for q in (EYE[0] * big, high(EYE[1] + TALL + lift), long * big, thick * 0.85 * big, slope, 12 / big, WAY['cock'] * big, WAY['cockslope'])],
                       rim=rim_of(big, high), stroke=linear(WAY['stroke']), fur=linear(f.mix(vec(*WAY['skin'][1]), vec(*(WAY['brow_colour'] or BLUE[0])), WAY['brow']))))


REACH = max(0.46, WAY['arm'][2][0] + 0.10 * PAW)   # så langt ut kroppen går


def main():
    if os.environ.get('MAAL'):   # bare målene på ansiktet, uten å bygge
        look_at_face()
        return
    s.clean()
    rig = skeleton()
    rig.show_in_front = False

    body, strands, roots = furry('Kropp', body_shape, body_colour, (-REACH, -0.30, -0.02), (REACH, 0.46, 1.12 if WAY['shoulder'] else 1.06), 0.0065, 7600, 1024, 7000,
                                 lambda p: (panel(p) < 0.5) & (p[:, 2] > 0.09) & ~((np.abs(p[:, 0]) < 0.25) & (p[:, 1] < 0.12) & (p[:, 2] < 0.555)) & (skin(p) < 0.4) & ~((np.abs(p[:, 0]) > 0.29) & (p[:, 2] < 0.44)), 0.024, lambda p: (1 - skin(p)) * (1 + 0.5 * smooth(2.6, 3.6, f.along(p, TAIL)) * (tail(p) < 0.02)))
    f.bind(body, rig, body_weights(f.points_of(body.data)))
    if strands:
        f.bind(strands, rig, body_weights(roots))

    legs, strands, roots = furry('Bein', legs_shape, legs_colour, (-0.27, -0.26, 0.42), (0.27, 0.10, 0.68), 0.005, 3200, 512, 1100, lambda p: (sole(p) < 0.05) & (np.where(p[:, 0] > 0, f.along(p, LEGS['L']), f.along(p, LEGS['R'])) < 0.8) & (p[:, 2] > 0.535), 0.018, lambda p: 1 - sole(p))
    f.bind(legs, rig, legs_weights(f.points_of(legs.data)))
    if strands:
        f.bind(strands, rig, legs_weights(roots))
    if not os.environ.get('UTKAST'):   # et utkast går fortere å bygge
        stubs, strands, roots = furry('Stubber', stubs_shape, stubs_colour, (-0.33, -0.34, 0.42), (0.33, 0.12, 0.66), 0.0042, 4200, 1024, 700, lambda p: thigh(p)[0] < WRAPPED + 0.01)
        for part, p in ((stubs, f.points_of(stubs.data)), (strands, roots)):
            if not part:
                continue
            f.bind(part, rig, {'Lår.L': (p[:, 0] > 0) * 1.0, 'Lår.R': (p[:, 0] <= 0) * 1.0})

    def outside_face(p):
        return (face(p) < 0.3) & (in_ear(p * vec(1, 0, 1), 1) > 1.1) & (in_ear(p, -1) > 1.1)

    head, strands, roots = furry('Hodet', head_shape, head_colour, (-0.30, -0.31 if WAY['straw'] else -0.27 if WAY['stripe'] else -0.22, 0.86 if BEARD else 0.90), (0.30, 0.19, 1.46), 0.0042, 9000, 1024, 2600, outside_face, 0.017, lambda p: smooth(0.45, 0.0, face(p)) * smooth(0.0, 0.004, np.minimum(eyeball(p, 1), eyeball(p, -1))) * np.minimum(*(np.maximum(smooth(0.9, 1.35, in_ear(p, m)), p[:, 1] > 0.02) for m in (-1, 1))))
    points, faces, spots = eyes()
    mesh = bpy.data.meshes.new('Hodet øyne')
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    corner = np.array([l.vertex_index for l in mesh.loops])
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', spots[corner].astype(np.float32).ravel())
    mesh.shade_smooth()
    look = bpy.data.objects.new('Hodet øyne', mesh)
    bpy.context.scene.collection.objects.link(look)
    mesh.materials.append(f.material('Øye', image=f.picture('Øye', eye_picture()), rough=0.5, two_sided=True))
    head_points = f.points_of(head.data).copy()
    # Hodet gjøres større til slutt, og øynene havner i øyehøyden spillet bruker.
    for part in filter(None, (head, strands, look)):
        own = f.points_of(part.data)
        middle = vec(0, 0.010, EYE[1])
        part.data.vertices.foreach_set('co', ((own - middle) * HEAD + vec(0, 0.010, EYES)).astype(np.float32).ravel())
        part.data.update()
    # Ørene har hver sin knokkel, så de kan rykke til.
    for part, p in ((head, head_points), (strands, roots), (look, points)):
        if not part:
            continue
        ears = smooth(0.140, 0.165, np.abs(p[:, 0])) * smooth(1.075, 1.095, p[:, 2])
        if WAY['pads'] or HOOD:   # håret og putene ved siden av skal ligge i ro
            ears = ears * 0
        f.bind(part, rig, {'Hode': 1 - ears, 'Øre.L': ears * (p[:, 0] > 0), 'Øre.R': ears * (p[:, 0] < 0)})

    if BLANK:
        look_at_face()
    # Setter figuren ned på gulvet.
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.transform.translate(value=(0, 0, -SEAT))
    # Øynene skal alltid være like høyt over gulvet, også når hodet sitter lavere.
    bpy.context.scene.tool_settings.transform_pivot_point = 'CURSOR'
    size = (1.19 - SEAT) / (EYES - SEAT)
    bpy.ops.transform.resize(value=(size,) * 3, center_override=(0, 0, 0))
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)

    s.action(rig, 'Stå', with_tail(rest(72), 72, 9))
    s.action(rig, 'Gå', with_tail(drag(26, 0.5), 26, 10))
    s.action(rig, 'Løp', with_tail(drag(18, 0.08), 18, 14))
    lamp = bpy.data.objects.new('Lampe', bpy.data.lights.new('Lampe', 'AREA'))
    lamp.location = (0.9, -1.6, 1.9)
    lamp.rotation_euler = (Vector((0, 0, 0.7)) - lamp.location).to_track_quat('-Z', 'Y').to_euler()
    lamp.data.energy = 45
    bpy.context.scene.collection.objects.link(lamp)
    bpy.context.scene.frame_end = 72
    s.note(HELP)
    s.save(OUT)


main()
