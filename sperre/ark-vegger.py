import sys,glob
from PIL import Image,ImageDraw
d=sys.argv[1];fs=sorted(glob.glob(d+'/*.png'))[:24];W,H=480,300
s=Image.new('RGB',(W*4,(H+0)*((len(fs)+3)//4)))
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB').resize((W,H));ImageDraw.Draw(im).text((6,4),f.split('/')[-1][:-4],fill=(255,255,0));s.paste(im,(W*(i%4),H*(i//4)))
s.save(d+'.jpg',quality=80)
