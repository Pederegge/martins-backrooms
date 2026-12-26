"""Møblene i husene på gresset. Alt er fra Poly Haven (CC0), og pakkes på samme måte som i uteting.py.
    python3 verden/verktoy/stueting.py
Lager modeller/stueting.glb og bilder/stueting.webp. Hvor de står, er bestemt i stue.js."""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import uteting as U

U.NAME, U.W, U.H = 'stueting', 2048, 2048
U.THINGS = {
    'sofa': ('sofa_02', '', 900, 512), 'dagseng': ('vintage_day_bed', '', 900, 512), 'lenestol': ('ArmChair_01', '', 900, 512), 'gyngestol': ('Rockingchair_01', '', 1000, 512),
    'skap': ('painted_wooden_cabinet', '', 600, 512), 'kommode': ('GothicCommode_01', '', 700, 512), 'bord': ('round_wooden_table_02', '', 600, 512), 'ovn': ('barrel_stove', '', 900, 512),
    'hylle': ('Shelf_01', '', 182, 512), 'nattbord': ('ClassicNightstand_01', '', 500, 512),
    'tv': ('Television_01', '', 500, 256), 'lampe': ('vintage_oil_lamp', '', 700, 256), 'vase': ('ceramic_vase_02', '', 300, 256), 'nisse': ('garden_gnome', '', 700, 256),
    'krakk': ('wooden_stool_01', '', 400, 256), 'koffert': ('vintage_suitcase', '', 500, 256), 'klokke': ('mantel_clock_01', '', 500, 256), 'hest': ('horse_statue_01', '', 500, 256),
    'kurv': ('wicker_basket_02', '', 400, 256), 'fat': ('ceramic_vase_01', '', 300, 256),
}
if __name__ == '__main__': U.main()
