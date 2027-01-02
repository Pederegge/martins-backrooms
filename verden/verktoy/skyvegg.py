# Lager skyveggen til stormen: 2048x1024, går rundt sidelengs. R og G er retningen flaten vender, B er hvor åpent det er (mørkt i krokene), A er hvor det er sky.
import numpy as np, sys
from PIL import Image
from scipy.ndimage import gaussian_filter as gf, gaussian_filter1d
W,H=2048,1024; rng=np.random.default_rng(7); Z=np.full((H,W),-1e3,np.float32)
def puff(x,y,z,r):
    x0,x1=int(x-r),int(x+r)+1; y0,y1=max(0,int(y-r)),min(H,int(y+r)+1)
    if y0>=y1: return
    ys=np.arange(y0,y1)[:,None]; xs=np.arange(x0,x1)[None]; d=r*r-(xs-x)**2-(ys-y)**2; m=d>0; v=np.where(m,z+np.sqrt(np.maximum(d,0)),-1e3)
    ix=np.mod(xs[0],W); Z[np.ix_(ys[:,0],ix)]=np.maximum(Z[np.ix_(ys[:,0],ix)],v)
# y måles fra bunnen. Toppen av skyen går i tårn.
xs=np.arange(W)/W*2*np.pi; top=.56+.13*np.sin(xs*2+1)+.1*np.sin(xs*5+.4)+.06*np.sin(xs*9+2)+.05*np.sin(xs*17)
def grow(x,y,z,r,deep):
    puff(x,y,z,r)
    if deep==0: return
    for _ in range([0,4,8,10][deep]):
        a=rng.uniform(0,2*np.pi); e=np.arccos(rng.uniform(.0,1)); s=np.sin(e)*r*.93; q=r*rng.uniform(.34,.62)
        grow(x+np.cos(a)*s,y+np.sin(a)*s+.1*r,z+np.cos(e)*r*.9,q,deep-1)
# Et lavt, tett teppe nederst, og tårn med store, runde hoder som henger litt utover.
for k in range(120): x=rng.uniform(0,W); y=rng.uniform(-.05,.3)*H; grow(x,y,rng.uniform(-60,10)-y*.2,rng.uniform(80,170),3)
xs_=np.cumsum(rng.uniform(.7,1.3,11)); xs_=xs_/xs_[-1]*W
for i,x in enumerate(xs_):
    tall=rng.uniform(.38,.78)*H; wide=rng.uniform(70,105)
    for y in np.arange(.15*H,tall,46): t=y/tall; grow(x+rng.uniform(-1,1)*wide*.8,y,rng.uniform(-30,30)-y*.1,wide*(.85+.35*np.sin(t*5+i)+.35*t*t)*rng.uniform(.85,1.2),3)
    for _ in range(5): grow(x+rng.uniform(-1.3,1.3)*wide,tall+rng.uniform(-.5,.25)*wide,rng.uniform(-10,50)-tall*.1,wide*rng.uniform(.8,1.25),3)
Z=Z[::-1]; from scipy.ndimage import binary_closing,binary_fill_holes
solid=Z>-900; w3=np.concatenate([solid]*3,1); w3[-3:]=True; w3=binary_fill_holes(binary_closing(w3,np.ones((3,3)),iterations=9)); w3=w3[:,W:2*W]; first=np.where(w3.any(0),w3.argmax(0),H); first=gf(first.astype(float),12,mode='wrap'); w3|=np.arange(H)[:,None]>first[None]+70; cover=w3.astype(np.float32); Z=np.where(solid,Z,np.where(cover>0,-130,-1e3)); base=np.where(Z>-900,Z,np.nan)
# Ujevnt i smått, så kulene ikke synes
def noise(s): 
    n=rng.standard_normal((H,W)); n=gf(n,s,mode=('nearest','wrap')); return n/n.std()
n=sum(noise(s)*a for s,a in [(34,13),(14,5),(7,1.7),(3.5,.55)])
m=gf(np.where(cover>0,Z,0),60,mode=('nearest','wrap'))/np.maximum(gf(cover,60,mode=('nearest','wrap')),1e-3); z=np.where(cover>0,Z,m-60)+n
z=.55*gf(z,2.6,mode=('nearest','wrap'))+.45*gf(z,7,mode=('nearest','wrap'))
gx=(np.roll(z,-1,1)-np.roll(z,1,1))/2; gy=-np.gradient(z,axis=0); k=.62; nz=1/np.sqrt(1+(gx*k)**2+(gy*k)**2); nx=-gx*k*nz; ny=-gy*k*nz
open_=sum(a*np.clip((z-gf(z,s,mode=('nearest','wrap')))/(s*.9),-1,1) for s,a in [(9,.2),(24,.35),(60,.5)]); open_=np.clip(.5+.62*open_,0,1)
edge=np.clip(gf(cover,13,mode=('nearest','wrap'))+.07*noise(12)+.045*noise(5)+.015*noise(2),0,1); A=np.clip((edge-.42)/.5,0,1)
out=np.stack([nx*.5+.5,ny*.5+.5,open_,np.maximum(A,.004)],-1); im=Image.fromarray((out*255+.5).astype(np.uint8),'RGBA'); im.save('verden/bilder/skyvegg.webp',quality=84,method=6,exact=True)
