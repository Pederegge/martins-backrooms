"""Lager skjoldene spilleren kan ha på armen. Hvert av dem er et høydekart, så form, skygger og farger kommer fra det samme.

Alt er regnet ut her, og ingenting er hentet utenfra. Målene er i meter, med x langs armen, y opp og z ut fra den.
Kjør: python lag_ridderskjold.py <navn> <ut.glb>, der navnet er tre, engel, silverback, solkonge, lys, totem eller lava.
"""
import io
import json
import struct
import sys

import numpy as np
from scipy import ndimage as nd
STEP=0.0006
W,H=0.60,0.78
nx,ny=int(W/STEP),int(H/STEP)
X,Y=np.meshgrid((np.arange(nx)-nx/2+.5)*STEP,(ny/2-np.arange(ny)-.5)*STEP)
X=X.astype('f4');Y=Y.astype('f4')
rng=np.random.default_rng(4)
def noise(scale,oct=5,seed=0,sx=1,sy=1):
    r=np.random.default_rng(seed);out=np.zeros((ny,nx),'f4');a=1;t=0
    for i in range(oct):
        n=max(2,int(ny*STEP/scale/sy)+2);m=max(2,int(nx*STEP/scale/sx)+2)
        g=r.random((n,m)).astype('f4')
        o=nd.zoom(g,(ny/n,nx/m),order=3 if n<400 else 1)[:ny,:nx]
        if o.shape!=(ny,nx): o=np.pad(o,((0,ny-o.shape[0]),(0,nx-o.shape[1])),mode='edge')
        out+=a*o;t+=a;a*=.5;scale/=2
    return out/t
def smax(a,b,k): return np.maximum(a,b)+k*np.log1p(np.exp(-np.abs(a-b)/k))-0
def smin(a,b,k): return -smax(-a,-b,k)
def ss(x,a,b):
    t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t): return a+(b-a)*t
def bump(x,y,cx,cy,rx,ry,z,h,rot=0,p=1.):
    c,s=np.cos(rot),np.sin(rot);dx,dy=x-cx,y-cy
    q=((c*dx+s*dy)/rx)**2+((-s*dx+c*dy)/ry)**2
    return np.maximum(z+h*(1-q**p),-9)
def cap(x,y,ax,ay,bx,by,ra,rb,z,h):   # en rygg fra a til b som smalner av
    dx,dy=bx-ax,by-ay;t=np.clip(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1)
    d=np.hypot(x-ax-t*dx,y-ay-t*dy)/mix(ra,rb,t)
    return np.maximum(z+h*(1-d*d),-9)
def groove(h,x,y,pts,w,deep):
    for (ax,ay),(bx,by) in zip(pts,pts[1:]):
        dx,dy=bx-ax,by-ay;t=np.clip(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1)
        d=np.hypot(x-ax-t*dx,y-ay-t*dy);h=h-deep*np.exp(-(d/w)**2)
    return h
def arc(f,a,b,n=14): return [f(a+(b-a)*i/n) for i in range(n+1)]

def gorilla(x,y,roar=1.,fang=0):
    """Et gorillaansikt sett forfra, omtrent fra -1 til 1. Gir høyde, øyne, munnhule og tenner."""
    ax=np.abs(x)
    h=bump(x,y,0,.42,.74,.72,0,.42,p=1.3)                       # skallen
    h=smax(h,bump(x,y,0,.72,.17,.46,.14,.34),.06)                 # kammen oppå
    h=smax(h,bump(ax,y,.62,-.02,.30,.52,-.02,.28,rot=.25),.07)    # kinnene
    h=smax(h,bump(ax,y,.44,-.06,.24,.17,.12,.26,rot=-.35),.05)    # kinnbeina
    h=smax(h,bump(x,y,0,-.44,.64,.54,.10,.50,p=1.5),.06)          # snuten
    h=smax(h,cap(ax,y,.04,.155,.56,.33,.135,.085,.24,.36),.035)   # brynene, sinte
    h=smax(h,bump(x,y,0,.17,.12,.17,.26,.24),.04)
    # øyehulene
    h=h-.34*np.exp(-(((ax-.275)/.150)**2+((y-.085-.26*(ax-.275))/.078)**2)**1.4)
    e=bump(ax,y,.268,.082,.088,.060,.16,.13); eye=(e>h)&(e>.17)
    h=np.maximum(h,e)
    # nesa: bred, flat, med to buer over neseborene
    h=smax(h,bump(x,y,0,-.03,.10,.24,.32,.20),.04)
    h=smax(h,bump(ax,y,.125,-.205,.135,.100,.40,.26,rot=.35),.025)
    h=smax(h,bump(x,y,0,-.20,.09,.09,.46,.18),.03)
    h=h-.36*np.exp(-(((ax-.118)/.062)**2+((y+.232)/.040)**2)**1.5)
    # munnen
    top=-.44+.10*np.cos(np.clip(x/.46,-1,1)*np.pi/2)-.16*(ax/.46)**2; bot=-.86+.16*(ax/.46)**2.2
    inside=np.minimum(ss(y,bot-.012,bot+.03),ss(top-y,-.012,.03))*ss(.455-ax,0,.03)*roar
    lip=np.exp(-((y-top-.035)/.040)**2)+np.exp(-((y-bot+.035)/.045)**2)
    h=h+.07*lip*ss(.52-ax,0,.12)
    cavity=inside
    h=mix(h,np.full_like(h,-.02),inside)
    # tenner
    tooth=np.full_like(h,-9.)
    for cx,w,l in [(.035,.036,.070),(.105,.036,.075),(.29,.034,.075),(.355,.030,.06)]:
        ty=np.interp(cx,[0,.46],[-.35,-.60]) if False else -.44+.10*np.cos(cx/.46*np.pi/2)-.16*(cx/.46)**2
        tooth=np.maximum(tooth,bump(ax,y,cx,ty-l*.35,w,l*.85,.22,.12,p=2.))
        by=-.86+.16*(cx/.46)**2.2
        tooth=np.maximum(tooth,bump(ax,y,cx,by+l*.30,w*.95,l*.75,.18,.12,p=2.))
    for cx,r,l,up in [(.200,.070,.33,0),(.262,.058,.27,1)]:
        ty=(-.86+.16*(cx/.46)**2.2) if up else (-.44+.10*np.cos(cx/.46*np.pi/2)-.16*(cx/.46)**2)
        t=((y-ty) if up else (ty-y))/l
        w=r*np.sqrt(np.clip(1-np.clip(t,0,1),0,1))*1.05+1e-4
        q=((ax-cx+.02*t)/w)**2
        f=np.where((t>-.3)&(t<1),.26+.05*up+.17*(1-q),-9); tooth=np.maximum(tooth,np.where(q<1.3,f,-9))
    teeth=(tooth>h)&(tooth>.10)&(inside>.05)
    h=np.where(teeth,tooth,h)
    if fang:   # lukket munn med to hjørnetenner som stikker opp
        t=(y+.62)/.27;w=.060*np.sqrt(np.clip(1-np.clip(t,0,1),0,1))*1.05+1e-4;q=((ax-.30-.03*t)/w)**2
        f=np.where((t>0)&(t<1)&(q<1.3),.56+.12*(1-q),-9);teeth=f>h;h=np.maximum(h,f)
    # folder rundt nese, bryn og kinn
    for pts,w,d in [(arc(lambda t:(.20+.22*np.sin(t),-.12-.30*(1-np.cos(t))),0,1.6),.020,.09),
                    (arc(lambda t:(.30+.26*np.sin(t),-.05-.36*(1-np.cos(t))),.1,1.6),.018,.07),
                    ([(.10,.36),(.24,.43),(.42,.50),(.56,.50)],.022,.07),([(.08,.46),(.22,.55),(.40,.63)],.020,.055),
                    ([(.06,.07),(.10,-.02),(.12,-.10)],.018,.07),([(.15,-.02),(.27,-.035),(.40,.02)],.016,.06),([(.055,.30),(.045,.20)],.014,.08)]:
        h=groove(h,ax,y,pts,w,d)
    return h,eye,cavity*(~teeth),teeth
def sdf_poly(pts,s=1):
    """Avstand til kanten av en form, positivt inne. Regnes ut fra et bilde av formen."""
    from PIL import Image,ImageDraw
    im=Image.new('L',(nx,ny));ImageDraw.Draw(im).polygon([((px+W/2)/STEP,(H/2-py)/STEP) for px,py in pts],fill=255)
    m=np.array(im)>0
    d=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))*STEP
    return nd.gaussian_filter(d.astype('f4'),1.2)
def mirror(p): return p+[(-x,y) for x,y in reversed(p)]
def spline(p,n=30):
    from scipy.interpolate import PchipInterpolator,CubicSpline
    p=np.array(p,float);t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]
    q=CubicSpline(t,p)(np.linspace(0,t[-1],n*len(p)));return [tuple(a) for a in q]
def hexc(s): return np.array([(int(s[i:i+2],16)/255)**2.2 for i in (1,3,5)],'f4')
class Look:
    def __init__(s,c,m,r):
        s.c=np.broadcast_to(hexc(c),(ny,nx,3)).copy();s.m=np.full((ny,nx),m,'f4');s.r=np.full((ny,nx),r,'f4');s.e=np.zeros((ny,nx,3),'f4')
    def put(s,mask,c,m,r,e=None):
        k=np.clip(mask,0,1).astype('f4')
        s.c=mix(s.c,hexc(c),k[...,None]);s.m=mix(s.m,m,k);s.r=mix(s.r,r,k)
        s.e=mix(s.e,(hexc(e[0])*e[1]) if e else np.zeros(3,'f4'),k[...,None])
def cavity_of(h,r):   # hulrom negative, kanter positive
    return (h-nd.gaussian_filter(h,r/STEP))
def wear(L,h,edge,grime,ec,seed=1,k=1.):
    cv=cavity_of(h,.004); n=noise(.05,6,seed)
    L.put(ss(cv,.0007,.0022)*ss(n,.32,.55)*k,ec,1,.24)
    L.put(ss(-cv,.0006,.0030)*(.55+.45*n)*grime,'#0d0a08',.1,.85)
def scratches(n,seed,reach=.12):
    r=np.random.default_rng(seed);s=np.zeros((ny,nx),'f4')
    for _ in range(n):
        x0,y0=r.uniform(-W/2,W/2),r.uniform(-H/2,H/2);a=r.normal(.9,.5);l=r.exponential(reach)*.5+.01
        p=[(x0,y0),(x0+l*np.cos(a),y0+l*np.sin(a))]
        i0,i1=[int(np.clip((H/2-v)/STEP,0,ny)) for v in (max(p[0][1],p[1][1])+.004,min(p[0][1],p[1][1])-.004)]
        j0,j1=[int(np.clip((v+W/2)/STEP,0,nx)) for v in (min(p[0][0],p[1][0])-.004,max(p[0][0],p[1][0])+.004)]
        if i1-i0<3 or j1-j0<3: continue
        s[i0:i1,j0:j1]=np.minimum(s[i0:i1,j0:j1],groove(np.zeros((i1-i0,j1-j0),'f4'),X[i0:i1,j0:j1],Y[i0:i1,j0:j1],p,r.uniform(.0005,.0011),1))
    return -s
def rivets(h,at,r=.0075,t=.005):
    m=np.zeros_like(h,bool)
    for x,y in at:
        q=((X-x)**2+(Y-y)**2)/r**2;b=t*np.sqrt(np.clip(1-q,0,1));h=np.where(q<1,h+b,h);h=h-.0015*np.exp(-((np.sqrt(q)-1.1)/.12)**2);m|=q<1
    return h,m


made = {}


def save(name, h, d, L, bend, alpha=None):
    made.update(h=h, d=d, c=L.c, m=L.m, r=L.r, e=L.e, bend=bend, a=alpha)


def rim(d,h,w,t,inner=.0): # rund kant langs hele omrisset
    q=(d-w/2)/(w/2);b=t*np.sqrt(np.clip(1-q*q,0,1));return np.where(np.abs(q)<1,np.maximum(h,b),h),ss(1-np.abs(q),0,.12)
def fromface(px,py,s): return (X-px)/s,(Y-py)/s

def silverback():
    # Bredt øverst med to horn, spisst nederst.
    p=spline([(0,.285),(.06,.292),(.13,.318),(.205,.345)],20)+spline([(.205,.345),(.222,.24),(.218,.10),(.185,-.06),(.115,-.215),(0,-.345)],20)
    d=sdf_poly(mirror(p)); h=np.zeros_like(X)
    pl=.004*ss(d,.030,.036); h=h+pl                              # den hevede midten
    # plater i vifte ut fra ansiktet
    a=np.arctan2(X,Y+.02);R=np.hypot(X,Y+.02);k=np.pi/9
    seam=np.abs(((a+k/2)%k)-k/2)*R
    h-=.0028*np.exp(-(seam/.0022)**2)*ss(R,.10,.13)*ss(d,.030,.038)
    h+=.0035*(1-np.abs(((a+k/2)%k)-k/2)/(k/2))*ss(R,.1,.16)*ss(d,.03,.04)
    x,y=fromface(0,.050,.192); f,eye,cav,teeth=gorilla(x,y)
    edge=np.clip(f,-1,3)*.060+.006
    on=ss(edge-h,-.0005,.0015); hh=np.maximum(h,edge)
    # en krage av pels i stål rundt ansiktet
    th=np.arctan2(x,y-.0);rr=np.hypot(x/.92,(y-.02)/1.08)
    n=21; tuft=np.abs(((th/np.pi*n)%1)-.5)*2; ring=1.13+.22*(1-tuft)+.05*np.cos(th*2)
    col=.013*np.clip((ring-rr)/.35,0,1)**.6*(.55+.45*(1-tuft)); col=np.where(rr<ring,col+.004,-1)
    hh=np.maximum(hh,h+np.maximum(col,0)*(rr<ring)); mane=(rr<ring)&(edge<h+col)
    h=hh
    h,rm=rim(d,h,.030,.0145)
    # innfelt striper i kanten
    s=scratches(170,3); big=np.zeros_like(X)
    for i in range(4): big=np.maximum(big,-groove(np.zeros_like(X),X,Y,[(.085+.026*i,.22-.012*i),(.03+.027*i,-.0-.02*i),(-.035+.028*i,-.20+.01*i)],.0021,1)*ss(np.abs(Y-.01),.33,.10)*(1 if 1 else 0))
    big*=(edge<h+.004)|True
    h=h-.0007*s-.0024*big*(1-cav)
    h,rv=rivets(h,[(sx*x_,y_) for sx in(-1,1) for x_,y_ in [(.186,.29),(.199,.17),(.190,.05),(.158,-.07),(.107,-.18),(.045,-.268)]],.0085,.006)
    h+=.0005*(noise(.004,3,8)-.5)+.0012*(noise(.05,4,9)-.5)
    L=Look('#3f454f',1,.40); n=noise(.08,6,11)
    L.put(ss(n,.4,.7)*.6,'#1b1d22',1,.52)
    L.put(on,'#8b919c',1,.30); L.put(mane*1.,'#565c68',1,.34)
    L.put(rm,'#b9802c',1,.27); L.put(rv*1.,'#d6a040',1,.22)
    wear(L,h,1,.92,'#c4c8d0',5)
    L.put(teeth*1.,'#cbb68a',.0,.32); L.put(-cavity_of(h,.003)/.002*teeth,'#4a3418',0,.6)
    L.put(cav,'#1a0503',.2,.5,('#ff2004',.05)); L.put(cav*ss(noise(.02,4,20),.45,.6),'#1a0503',.2,.5,('#ff4008',.35))
    L.put(big*.9,'#cfd3da',1,.22); L.put(s*.5,'#a8adb5',1,.25)
    er=np.hypot((np.abs(x)-.262)/.03,(y-.085)/.055)
    L.put(eye*1.,'#ff8a10',0,.2,('#ff6a04',2.6)); L.put(eye*ss(er,1.0,.7),'#120400',0,.1)
    save('1',h,d,L,.10)

def engel():
    # Et høyt ridderskjold i stål og gull: et apeansikt med glorie og to vinger som reiser seg mot hjørnene.
    p=spline([(0,.372),(.035,.352),(.085,.338),(.140,.340),(.200,.366)],20)+[(.214,.30)]+spline([(.206,.24),(.196,.10),(.186,-.04),(.150,-.19),(.085,-.305),(0,-.380)],20)
    d=sdf_poly(mirror(p)); ax=np.abs(X); zone=np.full_like(X,.45)
    h=.016*np.clip(1-ax/.20,0,1)                                   # to flater som møtes i en rygg på midten
    fd=ss(d,.040,.046); h+=.004*fd
    brushed=noise(.0016,3,8,1,14); h+=.0005*(brushed-.5)
    # vingene: tre lag med fjær fra hver skulder, de lengste bakerst
    wing=np.full_like(X,-1.); rows=[(11,.060,.030,1.46,-.62,.250,.0215,.0),(9,.056,.034,1.42,-.50,.165,.0195,.007),(7,.052,.040,1.30,-.35,.095,.0170,.014)]
    vein=np.zeros_like(X)
    for n,bx,by,a0,a1,l0,w0,z0 in rows:
        for i in range(n):
            t=i/(n-1); a=a0+(a1-a0)*t; l=l0*(1-.46*t**1.3); 
            ox,oy=bx+.028*np.sin(t*1.5),by+.045-.10*t
            dx,dy=ax-ox,Y-oy; u=(dx*np.cos(a)+dy*np.sin(a))/l; v=(-dx*np.sin(a)+dy*np.cos(a))+.16*l*(u**2)*(1 if t<.8 else .6)
            wd=w0*(1-.25*t)*np.sqrt(np.clip(1-np.clip((u-.55)/.45,0,1)**2.2,0,1))*np.clip(.55+u*1.4,0,1)+1e-5; q=v/wd
            on=(u>-.05)&(u<1)&(np.abs(q)<1)
            z=.010+z0+.0052*(1-q*q)-.0028*q+.004*(1-t)*(1-u)+.0035*np.sin(np.clip(u,0,1)*3.1)
            z-=.0022*np.exp(-(v/.0011)**2)+.0009*(.5+.5*np.sin((u*l-np.abs(v)*1.1)*2*np.pi/.0050))*np.clip(np.abs(q)*3,0,1)
            wing=np.where(on&(z>wing),z,wing)
    wing=np.where(d>.036,wing,-1); wm=wing>0; h=np.where(wm,h*.55+wing,h)
    # vingekanten: en rund bue fra skulderen og ut
    for i in range(7):
        t=i/6; cx,cy=.052+.010*t,.085-.115*t; b=bump(ax,Y,cx,cy,.013-.004*t,.013,.030,.009); wm|=b>h; h=smax(h,b,.0012)
    # glorien bak hodet
    gx,gy=X,Y-.105; R=np.hypot(gx,gy); a=np.arctan2(gx,gy); k=2*np.pi/32; w=np.abs(((a+k/2)%k)-k/2)/(k/2)
    long=np.where(np.round(a/k)%2==0,.150,.126); up=ss(np.cos(a),-.15,.12)
    ray=(.026+.007*(1-w))*(w<np.clip((long-R)/.045,0,1))*(R>.09)*up; hm=(ray>h); h=np.maximum(h,ray)
    ring=np.where(np.abs(R-.101)<.0065,.034+.0075*np.sqrt(np.clip(1-((R-.101)/.0065)**2,0,1)),-1)*(up>.05); hm|=ring>h; h=np.maximum(h,ring)
    # ansiktet: rolig og sterkt
    x,y=fromface(0,.080,.103); f,eye,cav,teeth=gorilla(x,y,0.)
    f=groove(f,x,y,[(-.42,-.58),(-.2,-.515),(0,-.50),(.2,-.515),(.42,-.58)],.030,.17)
    edge=np.clip(f,-1,3)*.044+.026; face=(edge>h)&(f>-.2); on=ss(edge-h,-.0005,.0015)*(f>-.2); h=np.where(face,edge,h)
    wm&=~face; hm&=~face
    # et bånd under haken, med en stor stein i midten
    y0=-.045; g=np.zeros_like(X,bool); st=np.abs(X)/.026+np.abs(Y-y0+.018)/.040
    setg=(st<1.35); z=.024+.012*np.clip((1.35-st)/.3,0,1); gold=(setg&(z>h)); h=np.where(gold,z,h)
    q=st/1.0; z=.034+.010*np.clip((1-q)/.55,0,1); g=(q<1); h=np.where(g,z,h); gold&=~g
    # slyngverk i gull nedover flatene, og en smal søyle med tegn på midten
    fil=np.zeros_like(X)
    def curl(cx,cy,r,a0,turns,s=1,n=60):
        return [(cx+s*r*(1-i/n)**.8*np.sin(a0+turns*2*np.pi*i/n),cy+r*(1-i/n)**.8*np.cos(a0+turns*2*np.pi*i/n)) for i in range(n)]
    for pts,wd in [(curl(.092,-.085,.036,3.3,1.55),.0024),(curl(.100,-.165,.028,.1,-1.5),.0022),(curl(.066,-.232,.021,3.3,1.4),.0020),
                   (spline([(.040,-.10),(.050,-.125),(.088,-.122)],12),.0026),(spline([(.046,-.120),(.058,-.17),(.052,-.235),(.022,-.315)],20),.0028),
                   (spline([(.056,-.150),(.075,-.140),(.100,-.137)],12),.0022),(spline([(.056,-.215),(.05,-.20),(.066,-.211)],12),.0022),
                   (spline([(.092,-.121),(.128,-.108),(.148,-.075),(.150,-.045)],16),.0022)]:
        # bare utsnittet rundt streken regnes ut
        P=np.array(pts); j=(ax[0]>P[:,0].min()-.012)&(ax[0]<P[:,0].max()+.012); i=(Y[:,0]>P[:,1].min()-.012)&(Y[:,0]<P[:,1].max()+.012); ix=np.ix_(i,j)
        fil[ix]=np.maximum(fil[ix],-groove(np.zeros_like(X[ix]),ax[ix],Y[ix],pts,wd*1.35,1))
    for cx,cy,rt,l in [(.146,-.040,.2,.026),(.121,-.098,-.6,.020),(.075,-.176,-.7,.020),(.038,-.268,2.7,.022),(.044,-.262,-.9,.018),(.066,-.118,.4,.018)]:   # blader
        b=bump(ax,Y,cx,cy,l*.36,l,0,1,rot=-rt); fil=np.maximum(fil,np.clip(b,0,1))
    fil*=(~wm)&(~face)&(~gold)&(~g)&(d>.044); fm=ss(fil,.28,.5); h+=.0052*np.sqrt(np.clip(fil,0,1))*fm
    col=(ax<.0135)&(Y<-.112)&(d>.048); h=np.where(col,h-.004,h); lim=np.exp(-((ax-.0155)/.0022)**2)*(Y<-.108)*(d>.046); h+=.004*lim
    rune=np.zeros_like(X)
    # våre egne tegn: måne, sol, klør, banan, hånd og stein. Ikke runer, for de betyr noe annet.
    ro=lambda cx,cy,r,a0=0,a1=6.284: [(cx+r*np.sin(t),cy+r*np.cos(t)*.72) for t in np.linspace(a0,a1,18)]
    marks=[[ro(0,0,.75),ro(0,0,.12)],[[(-.6,.7),(-.35,-.8)],[(0,.8),(.1,-.8)],[(.6,.7),(.5,-.8)]],[ro(.1,0,.95,.9,3.6),ro(.95,.1,1.2,3.75,5.6)],
           [[(0,.8),(.7,0),(0,-.8),(-.7,0),(0,.8)]],[ro(0,-.35,.5),ro(-.6,.45,.08),ro(0,.75,.08),ro(.6,.45,.08)],[[(-.7,.5),(-.25,.1),(.25,.5),(.7,.1)],[(-.7,-.2),(-.25,-.6),(.25,-.2),(.7,-.6)]]]
    for cy,m in zip((-.140,-.172,-.204,-.236,-.268,-.300),marks):
        for line in m: rune=np.maximum(rune,-groove(np.zeros_like(X),X,Y,[(u*.0085,cy+v*.0115) for u,v in line],.0016,1))
    rune=ss(rune,.3,.7)*col; h-=.0016*rune
    # kanten: bred gulldobbel med perler i sporet mellom
    h=np.where(d<.040,np.minimum(h,.004+.012*np.clip(1-ax/.20,0,1)),h); hr=.012*np.clip(1-ax/.20,0,1)
    q=(d-.0115)/.0115; b=hr+.0165*np.sqrt(np.clip(1-q*q,0,1)); h=np.where(np.abs(q)<1,np.maximum(h,b),h)
    q=(d-.0385)/.0055; b=hr+.0115*np.sqrt(np.clip(1-q*q,0,1)); h=np.where((np.abs(q)<1)&(~hm),np.maximum(h,b),h)
    from PIL import Image
    C=np.array(mirror(p));C=np.r_[C,C[:1]];L_=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))];ts=np.arange(0,L_[-1],.0135)
    cx,cy=np.interp(ts,L_,C[:,0]),np.interp(ts,L_,C[:,1]); G=np.gradient(nd.gaussian_filter(d,3),STEP)
    ii=np.clip(((H/2-cy)/STEP).astype(int),2,ny-3);jj=np.clip(((cx+W/2)/STEP).astype(int),2,nx-3)
    for _ in range(40):   # innover til midten av sporet
        i=np.clip(((H/2-cy)/STEP).astype(int),2,ny-3);j=np.clip(((cx+W/2)/STEP).astype(int),2,nx-3);s_=(.0278-d[i,j])*.3;cx=cx+G[1][i,j]*s_;cy=cy-G[0][i,j]*s_
    bead=np.zeros_like(X,bool)
    for u,v in zip(cx,cy):
        i=slice(max(0,int((H/2-v-.006)/STEP)),int((H/2-v+.006)/STEP));j=slice(max(0,int((u+W/2-.006)/STEP)),int((u+W/2+.006)/STEP))
        r2=((X[i,j]-u)**2+(Y[i,j]-v)**2)/.0040**2; h[i,j]=np.where(r2<1,np.maximum(h[i,j],hr[i,j]+.004+.0050*np.sqrt(np.clip(1-r2,0,1))),h[i,j]); bead[i,j]|=r2<1
    rimm=ss(.0445-d,0,.001)*(~hm)
    h*=ss(d,-.0005,.004)*.5+.5
    s=scratches(150,3,.09); keep=1-np.clip(on+wm,0,1)*.7; h-=.0006*s*keep
    h+=.0008*(noise(.05,4,9)-.5)
    L=Look('#8d95a3',1,.27); n=noise(.08,6,11)
    L.put(ss(brushed,.35,.65)*.35,'#5b6270',1,.38); L.put(ss(n,.45,.7)*.45,'#565d6b',1,.40)
    L.put(col*1.,'#1d2740',1,.35)
    groove_=(np.abs(d-.0285)<.0052)&(~bead); L.put(groove_*1.,'#142a63',.5,.3)
    gold_=np.clip(rimm*(1-groove_)+fm+gold+lim,0,1); L.put(gold_,'#cf9434',1,.24); L.put(bead*1.,'#f0c860',1,.18)
    L.put(wm*1.,'#d3d8e2',1,.25); L.put(wm*ss(h,.030,.020)*.45,'#8791a6',1,.34)
    L.put(hm*1.,'#e6ac42',1,.2); L.put(on,'#d99c3a',1,.25)
    wear(L,h,1,.80,'#fff0cc',5,.55)
    L.put(-cavity_of(h,.0025)/.0016*wm,'#1a2238',.8,.6)
    L.put(s*.35*keep,'#e4e8ee',1,.22)
    L.put(g*1.,'#0a3cff',.1,.08,('#1470ff',.8)); L.put(g*ss(st,.55,.1),'#4aa0ff',.1,.06,('#58b0ff',1.5))
    L.put(rune*1.,'#1050c0',.2,.3,('#38a4ff',2.4)); L.put(eye*1.,'#d0f0ff',0,.2,('#58c0ff',2.6))
    # Hva som blir gull når: .45 er stål hele tiden, .6 kanten, .75 slyngverket og ansiktet, .9 glorien og vingene
    zone=np.where(rimm>.5,.6,zone); zone=np.where((fm>.5)|gold|(lim>.5)|(on>.5),.75,zone); zone=np.where(hm|wm,.95,zone); zone=np.where(g|eye,0,zone)
    save('6',h,d,L,.11); made['zone']=zone.astype('f4')

def tre():
    # Det første skjoldet: planker, en kant av lær og et ansikt skåret i tre. Senere blir kanten, listene og ansiktet av jern.
    p=spline([(0,.322),(.075,.312),(.145,.272),(.188,.195),(.200,.085),(.190,-.035),(.158,-.150),(.095,-.252),(0,-.335)],24)
    d=sdf_poly(mirror(p)); h=np.zeros_like(X)
    wide=.079; k=np.round(X/wide).astype(int); u=np.abs(X-k*wide)/(wide/2)      # fem planker, ingen helt like
    r=np.random.default_rng(21); lift,tone=r.uniform(-.002,.002,9),r.uniform(0,1,9)
    grain=noise(.007,4,50,.30,9); fine=noise(.0022,3,51,.5,16)
    h+=.010+lift[k+4]-.0045*ss(u,.90,1.)+.0018*(grain-.5)+.0007*(fine-.5)
    ends=np.exp(-((Y-np.array([.05,-.09,.02,.12,-.05,.08,-.02,.1,0])[k+4])/.0011)**2)*ss(np.abs(k),1.5,2.5); h-=.003*ends
    crack=np.exp(-((noise(.05,4,52,.22,6)-.5)/.010)**2)*ss(noise(.08,3,53),.52,.64); h-=.0040*crack
    knot=np.zeros_like(X)
    for cx,cy,q in ((-.098,.165,.012),(.120,-.045,.010),(-.055,-.215,.009),(.070,.225,.008)):
        w=np.hypot((X-cx)/q,(Y-cy)/(q*1.7)); knot=np.maximum(knot,np.exp(-w**2)*(.65+.35*np.cos(w*9)))
    h-=.0022*knot
    hack=np.zeros_like(X)                                                        # hakk etter gamle slag
    for a,b in (((.055,.262),(.120,.170)),((-.150,.035),(-.085,-.035)),((.075,-.150),(.128,-.105)),((-.030,-.255),(.020,-.215))):
        hack=np.maximum(hack,-groove(np.zeros_like(X),X,Y,[a,b],.0030,1))
    h-=.0050*hack
    # to lister som holder plankene sammen
    bar=np.zeros_like(X,bool)
    for y0 in (.205,-.165):
        y1=y0-.35*X*X*(1 if y0>0 else -1); q=np.abs(Y-y1)/.0165; on_=(q<1)&(d>.02); z=.0145+.0055*np.sqrt(np.clip(1-q**4,0,1)); h=np.where(on_,z+.0010*(noise(.01,3,54)-.5),h); bar|=on_
    # ansiktet
    x,y=fromface(0,.030,.124); f,eye,cav,teeth=gorilla(x,y,0.)
    f=groove(f,x,y,[(-.42,-.58),(-.2,-.515),(0,-.50),(.2,-.515),(.42,-.58)],.030,.17)
    edge=np.clip(f,-1,3)*.040+.012; face=(edge>h)&(f>-.2); h=np.where(face,edge+.0006*(grain-.5),h)
    ring=(np.hypot(x/1.02,(y+.06)/1.18)); rg=(np.abs(ring-1.0)<.075)&(~face); h=np.where(rg,np.maximum(h,.012+.008*np.sqrt(np.clip(1-((ring-1.)/.075)**2,0,1))),h); bar&=~face
    # kanten
    q=(d-.0115)/.0125; b=.004+.0165*np.sqrt(np.clip(1-q*q,0,1)); on_=np.abs(q)<1; h=np.where(on_,np.maximum(h*.3,b),h); rimm=ss(.0238-d,0,.0012)
    C=np.array(mirror(p));C=np.r_[C,C[:1]];L_=np.r_[0,np.cumsum(np.hypot(*np.diff(C,axis=0).T))]; at=[]
    for t in np.arange(.02,L_[-1],.066):
        cx,cy=np.interp(t,L_,C[:,0]),np.interp(t,L_,C[:,1]); l=np.hypot(cx,cy); at.append((cx*(1-.0125/l),cy*(1-.0125/l)))
    h,rv=rivets(h,at+[(sx*v,y0-.35*v*v*(1 if y0>0 else -1)) for y0,vs in ((.205,(.04,.118)),(-.165,(.04,.112))) for v in vs for sx in (-1,1)],.0066,.0048)
    h*=ss(d,-.0005,.004)*.5+.5
    L=Look('#6b4526',0,.62); L.put(tone[k+4]*.55,'#8a6036',0,.60); L.put((1-tone[k+4])*.35,'#4a2e1a',0,.66)
    L.put(ss(grain,.45,.66)*.7,'#38200f',0,.70); L.put(ss(fine,.5,.72)*.45,'#a87a48',0,.55); L.put(knot,'#241208',0,.6)
    L.put(ss(u,.90,.99)*.9,'#120a05',0,.85); L.put(np.clip(crack+ends,0,1)*.85,'#0e0703',0,.9); L.put(hack*.9,'#c09664',0,.6)
    iron=np.clip(rimm+bar+rg+face+rv,0,1); L.put(iron,'#7b818b',1,.38); L.put(iron*ss(noise(.03,5,55),.50,.68)*.7,'#4b3a30',1,.62); L.put(rv*1.,'#a8adb6',1,.28)
    cv=cavity_of(h,.004); L.put(ss(cv,.0007,.0022)*iron*.6,'#c6ccd4',1,.26); L.put(ss(cv,.0008,.0025)*(1-iron)*.5,'#b58a58',0,.5); L.put(ss(-cv,.0006,.0030)*.75,'#0d0805',.1,.85)
    L.put(eye*1.,'#120804',0,.25)
    zone=np.full_like(X,.1); zone=np.where(iron>.5,.75,zone); zone=np.where(rimm>.5,.6,zone); zone=np.where(eye,.1,zone)
    save('7',h,d,L,.10); made['zone']=zone.astype('f4')
    global ARM
    ARM=ARM/.72                                                                  # skjoldet er mindre i spillet, men armen er like tykk

def solkonge():
    R=np.hypot(X,Y);a=np.arctan2(X,Y);R0=.255
    k=2*np.pi/24;w=np.abs(((a+k/2)%k)-k/2)/(k/2)
    d=(R0-R).astype('f4'); h=np.zeros_like(X)
    big=(np.round(a/k)%2==0)
    ray=np.where(big,1,.55)
    h+=.010*np.clip(1-w*1.15,0,1)*ss(R,.12,.17)*ss(R,.222,.205)*ray     # solstråler
    ring=lambda r,w,t:t*np.sqrt(np.clip(1-((R-r)/w)**2,0,1))
    h=np.maximum(h,ring(.228,.006,.007)); 
    # tau-kant
    tw=np.sin((a*70+(R-R0)*260)); 
    h,rm=rim(d,h,.026,.013); h+=rm*.0016*tw
    # små bananer i ringen mellom
    # ansiktet: rolig konge
    x,y=fromface(0,-.020,.150); f,eye,cav,teeth=gorilla(x,y,0.,1)
    f=groove(f,x,y,[(-.40,-.56),(-.2,-.505),(0,-.50),(.2,-.505),(.40,-.56)],.028,.17)
    edge=np.clip(f,-1,3)*.055+.006; on=ss(edge-h,-.0005,.0015)
    # krona
    crown=np.full_like(X,-1.)
    for cx,ht,ww in [(0,.128,.024),(.044,.108,.020),(-.044,.108,.020),(.084,.080,.017),(-.084,.080,.017)]:
        base=.082-.9*abs(cx)*abs(cx)*4; t=(Y-base)/(ht-.0+.0)
        q=np.abs(X-cx*(1+.35*np.clip(t,0,1)))/(ww*np.clip(1-t,0,1)**.75*(1+.25*np.sin(np.clip(t,0,1)*3.1))+1e-5)
        crown=np.maximum(crown,np.where((q<1)&(t>-.1)&(t<1),.014+.012*(1-q)+.010*(1-t),-1))
    band=bump(X,Y+ .62*X**2*3.2,0,.082,.108,.016,.020,.018,p=2.)
    crown=np.maximum(crown,np.where(band>.012,band,-1)); cm=crown>np.maximum(h,edge)
    h=np.maximum(np.maximum(h,edge),crown)
    gems=np.zeros_like(X,bool)
    for cx,cy,r in [(0,.084,.0105),(.043,.080,.0075),(-.043,.080,.0075),(.078,.071,.0055),(-.078,.071,.0055)]:
        q=((X-cx)**2+(Y-cy)**2)/r**2;h=np.where(q<1,np.maximum(h,.036+.008*np.sqrt(np.clip(1-q,0,1))),h);gems|=q<1
    st=[]
    for i in range(12): b=2*np.pi*(i+.5)/12; st.append((.214*np.sin(b),.214*np.cos(b)))
    h,rv=rivets(h,st,.0075,.007)
    s=scratches(260,7);h-=.0007*s
    dent=noise(.10,2,31);h-=.004*ss(dent,.62,.8); h+=.0004*(noise(.004,3,8)-.5)
    L=Look('#7a4a1a',1,.36);n=noise(.07,6,12)
    L.put(ss(n,.4,.65)*.7,'#4a2c12',1,.5)
    L.put(on*(1-cm),'#b98434',1,.28);L.put(cm*1.,'#eab84a',1,.20);L.put(rm,'#c08a34',1,.26);L.put(rv*1.,'#e0a840',1,.2)
    L.put(ss(R,.232,.228)*ss(h,.009,.003)*(1-on)*ss(R,.10,.13),'#123a35',.25,.45)  # emaljen i bunnen
    wear(L,h,1,.9,'#ffdf98',6)
    pat=ss(-cavity_of(h,.006),.0008,.004)*ss(noise(.03,5,40),.42,.6);L.put(pat*.8,'#3a7a68',.1,.8)
    L.put(s*.5,'#ffd890',1,.22)
    L.put(teeth*1.,'#e8d6ac',0,.3)
    L.put(gems*1.,'#e01810',.1,.08,('#ff1004',.5))
    L.put(eye*1.,'#fff0a0',0,.2,('#ffb020',2.6))
    save('2',h,d,L,.055)

def totem():
    # En tykk planke av svart tre skåret som en maske, med glødende spor.
    p=spline([(0,.345),(.07,.335),(.125,.30),(.165,.22),(.196,.10),(.198,-.04),(.170,-.17),(.105,-.285),(0,-.345)],24)
    d=sdf_poly(mirror(p));h=.020*ss(d,0,.05)
    x,y=fromface(0,.0,.232);ax=np.abs(x)
    # stilisert maske: rette, dype snitt
    z=bump(x,y,0,.1,.78,1.25,0,.25,p=1.6)
    z=smax(z,cap(ax,y,.05,.20,.66,.52,.16,.12,.24,.26),.03)
    z=smax(z,cap(x,y,0,.98,0,.10,.10,.13,.20,.24),.03)
    z=smax(z,bump(x,y,0,-.10,.23,.20,.25,.26,p=1.6),.03)
    z=smax(z,bump(x,y,0,-.62,.54,.40,.16,.24,p=2.),.03)
    z-=.36*np.exp(-(((ax-.34)/.18)**2+((y-.12-.35*(ax-.34))/.105)**2)**2)
    e=bump(ax,y,.33,.12,.125,.070,.10,.12,rot=.33);eye=e>z;z=np.maximum(z,e)
    z-=.25*np.exp(-(((ax-.115)/.06)**2+((y+.17)/.05)**2)**2)
    mo=np.minimum(ss(.44-ax,0,.02),ss(.155-np.abs(y+.60-.12*ax*ax),0,.02));z=mix(z,.02,mo)
    teeth=np.zeros_like(X,bool)
    for i in range(6):
        cx=.075+.0*i
    for cx in (.075,.215,.355):
        for up in (0,1):
            c_=-.60+.12*cx*cx+(-.155 if up else .155);l=.17 if (cx>.3)!=(up==1) else .12
            t=((y-c_) if up else (c_-y))/l;q=np.abs(ax-cx)/(.066*np.clip(1-t*.75,0,1)+1e-4);f=np.where((q<1)&(t>-.1)&(t<1),.20+.10*(1-q),-9);teeth|=f>z;z=np.maximum(z,f)
    glow=np.zeros_like(X)
    lines=[[(.22,.62),(.40,.74),(.55,.72),(.62,.62)],[(.20,.78),(.34,.92),(.48,.90)],[(.12,1.12),(.12,.95),(.12,.72),(.12,.52)],[(.72,.36),(.76,.10),(.74,-.14)],[(.50,-.06),(.62,-.10),(.66,-.26),(.56,-.32),(.50,-.24)],
           [(.10,-.93),(.20,-1.05),(.10,-1.18)],[(.34,-.93),(.46,-.84)],[(.64,-.42),(.66,-.58),(.58,-.74)]]
    for q in lines: glow=np.maximum(glow,-groove(np.zeros_like(X),ax,y,q,.020,1))
    h=np.where(d>0,h+np.clip(z,-.2,2)*.075,0);h-=.0075*ss(glow,.25,.6)
    grain=noise(.012,4,50,.35,6);crack=np.exp(-((noise(.05,4,51,.25,5)-.5)/.012)**2)*ss(noise(.09,3,52),.5,.62)
    h+=.0024*(grain-.5)-.005*crack*(1-teeth)
    chip=ss(noise(.02,4,53),.60,.70)*ss(d,.016,.004);h-=.007*chip
    h*=ss(d,-.0005,.010)*.6+.4
    # jernbånd og tau
    iron=np.zeros_like(X,bool)
    for y0 in (.243,-.262):
        b=np.abs(Y-y0-.10*X*X*(1 if y0>0 else -1))<.015;b&=d>0;h=np.where(b,np.maximum(nd.gaussian_filter(h,14)+.004,h*.3+.012),h);iron|=b
    h,rv=rivets(h,[(sx*v,y0+.10*v*v*(1 if y0>0 else -1)) for y0,vs in((.243,(.03,.085,.130)),(-.262,(.03,.09))) for v in vs for sx in(-1,1)],.007,.005)
    h+=.0014*(noise(.012,4,56)-.5)*iron
    L=Look('#2b1a10',0,.62);L.put(ss(grain,.42,.62),'#5a3a22',0,.55);L.put(ss(cavity_of(h,.008),.001,.006)*.75,'#8a6238',0,.45)
    L.put(-cavity_of(h,.006)/.006,'#0c0704',0,.85);L.put(crack*.8,'#080402',0,.9)
    red=(ss(z,.40,.46)*ss(noise(.02,5,57),.36,.52));L.put(red*.65*(1-iron),'#7a1a0e',0,.5)
    L.put(teeth*1.,'#c9b48c',0,.4);L.put(teeth*ss(grain,.6,.4)*.5,'#7a6038',0,.6)
    L.put(iron*1.,'#2a2624',1,.45);L.put(iron*ss(noise(.02,5,58),.48,.62),'#6a3014',.2,.85);L.put(rv*1.,'#77706a',1,.35)
    L.put(ss(glow,.45,.75)*(1-iron),'#04180c',0,.5,('#18ff60',1.5)); L.put(mo*(~teeth),'#04120a',0,.8,('#0ca040',.10))
    L.put(ss(d,.014,.006),'#120a06',0,.95)
    L.put(eye*1.,'#b0ffd0',0,.2,('#20ff70',2.4))
    h=np.maximum(h,-.002)
    save('4',h,d,L,.085)

def lava():
    # Knust, svart vulkanglass med ild mellom platene, og pigger langs kanten.
    pr=[(0,.31),(.055,.275),(.10,.34),(.135,.262),(.235,.315),(.205,.165),(.262,.115),(.205,.03),(.232,-.055),(.165,-.095),(.165,-.19),(.095,-.20),(0,-.375)]
    d=sdf_poly(mirror(pr))
    r=np.random.default_rng(12);pts=[]
    while len(pts)<46:
        q=np.array([r.uniform(0,.26),r.uniform(-.36,.33)])
        if all(np.hypot(*(q-o))>.047 for o in pts): pts.append(q)
    pts=np.array(pts+[[-a,b] for a,b in pts])
    from scipy.spatial import cKDTree
    wx=X+.012*(noise(.05,4,61)-.5);wy=Y+.012*(noise(.05,4,62)-.5)
    dist,idx=cKDTree(pts).query(np.c_[wx.ravel(),wy.ravel()],k=2,workers=-1);dist=dist.astype('f4')
    e=((dist[:,1]-dist[:,0])/2).reshape(ny,nx);i=idx[:,0].reshape(ny,nx)
    til=r.normal(0,.10,(len(pts),2));lev=r.uniform(0,.007,len(pts))
    n_=len(pts)//2; til[n_:]=til[:n_]*[-1,1]; lev[n_:]=lev[:n_]
    gap=ss(e,.0008,.0055)
    pl=.010+lev[i]+til[i,0]*(X-pts[i,0])+til[i,1]*(Y-pts[i,1])
    h=pl*gap+.010*np.exp(-(np.abs(X)/.05)**1.5)*gap
    x,y=fromface(0,.040,.185);f,eye,cav,teeth=gorilla(x,y)
    edge=np.clip(f,-1,3)*.066+.010;on=ss(edge-h,-.0005,.0015)
    face=edge>h;h=np.maximum(h,edge)
    fc=ss(np.exp(-((noise(.035,4,63)-.5)/.016)**2)*ss(noise(.07,3,64),.54,.66),.3,.7)*face*(~teeth)*(~eye)
    h-=.004*fc
    h*=ss(d,-.0005,.022)*.85+.15
    fac=noise(.02,3,66);h+=.0035*(np.floor(fac*9)/9-.5)*(1-on*.6)+.0006*(noise(.003,2,67)-.5)
    L=Look('#15131a',.15,.20);L.put(ss(noise(.03,5,68),.5,.65),'#241f28',.1,.42)
    L.put(on*.5,'#1f1a20',.2,.26);L.put(ss(cavity_of(h,.004),.0008,.003)*.6,'#5a5262',.3,.18)
    heat=(1-gap)*(1-on)*ss(d,.001,.012);hot=noise(.05,4,69)
    L.put(ss(heat,.2,.8),'#200400',0,.6,('#ff2c04',.9));L.put(ss(heat,.72,1)*ss(hot,.36,.6),'#200400',0,.6,('#ff8018',2.6))
    L.put(fc,'#200400',0,.6,('#ff4008',1.3));L.put(cav,'#200400',0,.6,('#ff3004',.6));L.put(cav*ss(noise(.02,4,70),.42,.58),'#200400',0,.6,('#ff8a1c',2.2))
    L.put(teeth*1.,'#8a7c78',.1,.2);L.put(eye*1.,'#ffd070',0,.3,('#ff9a18',3.))
    save('5',h,d,L,.095)
def lys():
    # En armskinne av stål som slår ut en kjempestor apehånd av hardt lys.
    core=np.hypot(X/.095,(Y)/.125)-1; dc=-core*.10
    def seg(ax,ay,bx,by,ra,rb):
        dx,dy=bx-ax,by-ay;t=np.clip(((X-ax)*dx+(Y-ay)*dy)/(dx*dx+dy*dy),0,1)
        return mix(ra,rb,t)-np.hypot(X-ax-t*dx,Y-ay-t*dy),t,-(X-ax)*dy+(Y-ay)*dx
    parts=[]
    palm=sdf_poly(spline([(-.165,.10),(-.09,.135),(.09,.135),(.165,.10),(.185,-.02),(.150,-.17),(.085,-.27),(0,-.335),(-.085,-.27),(-.150,-.17),(-.185,-.02),(-.165,.10)],20)[:-1]);parts.append((palm,0))
    for x0,x1,y1,r in [(-.130,-.158,.245,.041),(-.046,-.054,.318,.044),(.046,.054,.318,.044),(.130,.158,.245,.041)]: parts.append((seg(x0,.085,x1,y1-.02,r,r*1.02)[0],1))
    parts.append((seg(.150,-.10,.252,.045,.052,.046)[0],1))
    E=np.zeros((ny,nx,3),'f4');alpha=np.zeros_like(X);dl=np.full_like(X,-1.);h=np.zeros_like(X)
    # sekskanter i lyset
    hx=.026;qx=X/hx;qy=Y/hx/1.732
    d1=np.maximum(np.abs(qx-np.round(qx))+0,0);A=[(X-np.round(X/hx)*hx,Y-np.round(Y/hx/1.732)*hx*1.732),(X-(np.floor(X/hx)+.5)*hx,Y-(np.floor(Y/hx/1.732)+.5)*hx*1.732)]
    hexd=[hx/2-np.maximum(np.abs(p),np.abs(p)*.5+np.abs(q)*.866) for p,q in A];hd=np.maximum(*hexd);cell=np.exp(-(hd/.0011)**2)
    for i,(s,kind) in enumerate(parts):
        on=s>0;dl=np.maximum(dl,s)
        edge=np.exp(-(s/.0045)**2)+.45*np.exp(-(s/.016)**2)
        g=edge*1.15+cell*.42*(.35+ss(noise(.09,3,84+i),.4,.65))+.12+.10*noise(.05,4,80+i)
        if kind==0: g=g+.35*np.exp(-((np.hypot(X/.095,Y/.125)-1.0)/.10)**2)
        c=mix(hexc('#0668ff'),hexc('#a0f4ff'),np.clip(edge*.8+cell*.25,0,1)[...,None])*g[...,None]
        k=on[...,None]*1.;E=E*(1-k*.8)+c*k;alpha=np.where(on,np.clip(alpha*.4+.30+.7*np.clip(edge+cell*.3,0,1),0,1),alpha)
        h=np.where(on,(.012 if kind else .006)+.018*np.sqrt(np.clip(s/.05,0,1)),h)
    for y0 in (.165,.225):   # leddene på fingrene
        for x0 in (-.054,.054,-.150,.150):
            yy=y0-(.045 if abs(x0)>.1 else -.02);q=np.exp(-(((Y-yy+1.5*(X-x0)**2*4)/.0026)**2))*(np.abs(X-x0)<.026);E+=q[...,None]*hexc('#50c8ff')*.6
    d=np.maximum(dl,dc)
    m=core<0;hc=.026+.006*ss(dc,.004,.012)
    x,y=fromface(0,.0,.098);f,eye,cav,teeth=gorilla(x,y);edge=np.clip(f,-1,3)*.050+.030
    hm,rm=rim(dc,hc,.014,.036-.0);on=(edge>hm)&(core<-.12);hm=np.where(on,edge,hm)
    bolts=[(.082*np.sin(b),.109*np.cos(b)) for b in np.pi*2*(np.arange(8)+.5)/8]
    hm,rv=rivets(hm,bolts,.0055,.004)
    L=Look('#30353e',1,.34);L.put(on*1.,'#9aa2ae',1,.28);L.put(rm,'#c9d2dc',1,.2);L.put(rv*1.,'#e8a83a',1,.25)
    hm=np.where(m,hm,.03);wear(L,hm,1,.9,'#dde4ec',9);L.put(teeth*1.,'#e8f4ff',.0,.3);L.put(cav,'#02101c',0,.3,('#0a70ff',.5))
    L.put(eye*1.,'#c0f8ff',0,.2,('#30c8ff',3.));L.put(np.exp(-((dc-.017)/.0018)**2)*m*(1-on),'#02101c',0,.3,('#30b8ff',2.))
    h=np.where(m,hm,h);k=(~m)*1.
    L.put(k,'#001020',0,.2);L.e=np.where(m[...,None],L.e,E*1.15);alpha=np.where(m,1,alpha)
    save('3', h, d, L, .05, alpha)

ARM = 0.056    # så tykk er underarmen til apen, med litt luft
BACK = 0.010   # og så langt bak skjoldet ligger den
FACES = 5200   # så mange trekanter får forsiden og kanten


def low():
    """En lett utgave av formen. Svarer med trekantene og hvilke av dem som er baksiden."""
    import bpy
    S = 4
    h, d = nd.gaussian_filter(made['h'], 1.5)[::S, ::S], made['d'][::S, ::S]
    x, y = X[::S, ::S], Y[::S, ::S]
    ok = d > 0
    n = int(ok.sum())
    index = -np.ones(h.shape, int)
    index[ok] = np.arange(n)
    z = curve(x, y)
    points = np.r_[np.c_[x[ok], y[ok], (z + h)[ok]], np.c_[x[ok], y[ok], (z - 0.006)[ok]]]
    q = ok[:-1, :-1] & ok[1:, :-1] & ok[:-1, 1:] & ok[1:, 1:]
    a, b, c, e = index[:-1, :-1][q], index[1:, :-1][q], index[1:, 1:][q], index[:-1, 1:][q]
    front = np.r_[np.c_[a, b, c], np.c_[a, c, e]]
    quads = np.c_[a, b, c, e]
    edges = np.concatenate([quads[:, [i, (i + 1) % 4]] for i in range(4)])
    key = np.sort(edges, 1)
    _, inverse, count = np.unique(key[:, 0] * (n + 1) + key[:, 1], return_inverse=True, return_counts=True)
    rim_ = edges[count[inverse] == 1]
    side = np.r_[np.c_[rim_[:, 1], rim_[:, 0], rim_[:, 0] + n], np.c_[rim_[:, 1], rim_[:, 0] + n, rim_[:, 1] + n]]
    faces = np.r_[front, side, front[:, ::-1] + n]
    mesh = bpy.data.meshes.new('Skjold')
    mesh.from_pydata(points.tolist(), [], faces.tolist())
    for name in ('for', 'bak'):
        mesh.materials.append(bpy.data.materials.new(name))
    mesh.polygons.foreach_set('material_index', (np.arange(len(faces)) >= len(front) + len(side)).astype('i4'))
    o = bpy.data.objects.new('Skjold', mesh)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new('Lett', 'DECIMATE')
    m.ratio = FACES / len(faces)
    m.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=m.name)
    mesh = o.data
    points, faces, back = np.zeros(len(mesh.vertices) * 3, 'f4'), np.zeros(len(mesh.polygons) * 3, 'i4'), np.zeros(len(mesh.polygons), 'i4')
    mesh.vertices.foreach_get('co', points)
    mesh.polygons.foreach_get('vertices', faces)
    mesh.polygons.foreach_get('material_index', back)
    return points.reshape(-1, 3), faces.reshape(-1, 3), back > 0


def curve(x, y):
    """Hvor mye skjoldet buer seg rundt armen."""
    return -made['bend'] * (x / .2) ** 2 * .75 - .03 * (y / .3) ** 2


class Shape:
    """Samler deler med hver sin plass i uv: 0 er bildet av forsiden, 2 er lær, og 4 er metall."""

    def __init__(self):
        self.p, self.n, self.uv, self.i, self.many = [], [], [], [], 0

    def add(self, p, n, uv, faces):
        self.p.append(p); self.n.append(n / np.linalg.norm(n, axis=1, keepdims=True)); self.uv.append(uv); self.i.append(faces + self.many)
        self.many += len(p)

    def flat(self, points, faces, uv):
        """Smidige flater: normalene er snittet av trekantene rundt."""
        used, faces = np.unique(faces, return_inverse=True)
        faces = faces.reshape(-1, 3)
        p = points[used]
        across = np.cross(p[faces[:, 1]] - p[faces[:, 0]], p[faces[:, 2]] - p[faces[:, 0]])
        n = np.zeros_like(p)
        for k in range(3):
            np.add.at(n, faces[:, k], across)
        self.add(p, n + 1e-12, uv(p), faces)

    def sheet(self, grid, uv, closed=False):
        """Et rutenett av punkter, [rader, kolonner, 3]."""
        a, b = grid.shape[:2]
        k = np.arange(a * b).reshape(a, b)
        f = np.r_[np.c_[k[:-1, :-1].ravel(), k[1:, :-1].ravel(), k[1:, 1:].ravel()], np.c_[k[:-1, :-1].ravel(), k[1:, 1:].ravel(), k[:-1, 1:].ravel()]]
        self.flat(grid.reshape(-1, 3).astype('f4'), f, uv)


def straps(shape):
    """To reimer av lær rundt armen, med spenner, og en pute mellom armen og skjoldet."""
    middle = -(ARM + BACK)
    leather = lambda p: np.c_[2.0 + 0.5 * (p[:, 0] + .3), p[:, 1] + p[:, 2] + .5]
    metal = lambda p: np.c_[4.0 + p[:, 0] * 0, p[:, 1] * 0 + .5]
    for x0, w in ((-.075, .021), (.075, .021)):
        rows = []
        # Reima er et flatt bånd: ut, over kanten og tilbake på innsiden.
        for r, dx in ((ARM + .0005, -w), (ARM + .0055, -w), (ARM + .0055, w), (ARM + .0005, w), (ARM + .0005, -w)):
            t = np.linspace(-.62, np.pi + .62, 26) + np.pi
            ring = np.c_[np.full(26, x0 + dx), r * np.cos(t), middle + r * np.sin(t)]
            rows.append(ring)
        for a, b in zip(rows, rows[1:]):
            shape.sheet(np.stack([a, b]), leather)
        # Festene til skjoldet, og spenna.
        for s in (-1, 1):
            box(shape, (x0, s * (ARM * .84), middle + ARM * .80), (w * 1.15, .010, .013), leather)
            box(shape, (x0, s * (ARM * .84), middle + ARM * .80 - .010), (.006, .012, .006), metal)
        y, z = ARM * np.sin(.5) + .001, middle - ARM * np.cos(.5) - .004
        for dy in (-.013, .013):
            box(shape, (x0, y + dy, z + dy * .55), (w * 1.28, .0028, .0030), metal)
        for dx in (-w * 1.2, w * 1.2):
            box(shape, (x0 + dx, y, z), (.0028, .0145, .0068), metal)
    u, v = np.meshgrid(np.linspace(-1, 1, 9), np.linspace(-1, 1, 7))
    puff = (1 - u ** 4) * (1 - v ** 4)
    pad = np.stack([-u * .125, v * .046, -.004 - (BACK * .9) * puff - .010 * (v ** 2) * puff], -1)
    shape.sheet(pad, leather)


def box(shape, at, half, uv):
    for axis in range(3):
        for s in (-1, 1):
            o = [(axis + 1) % 3, (axis + 2) % 3]
            p = np.zeros((4, 3), 'f4')
            for i, (a, b) in enumerate(((-1, -1), (1, -1), (1, 1), (-1, 1))):
                p[i, axis], p[i, o[0]], p[i, o[1]] = s * half[axis], a * half[o[0]], b * half[o[1]]
            f = np.array([[0, 1, 2], [0, 2, 3]])
            shape.flat(p + np.array(at, 'f4'), f if s > 0 else f[:, ::-1], uv)


def webp(a, quality, wide):
    from PIL import Image
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((wide, round(wide * ny / nx)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, 'WEBP', quality=quality, method=6)
    return out.getvalue()


def images():
    """Farge, retning (sett fra skjoldet selv) og en for metall, ruhet og glød."""
    h, m = made['h'], made['m']
    dy, dx = np.gradient(nd.gaussian_filter(h, .7) + curve(X, Y), STEP)
    n = np.stack([-dx, dy, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    strong = made['e'].max(-1)
    on = np.clip(strong / .25, 0, 1)[..., None]
    tint = made['e'] / np.maximum(strong, 1e-4)[..., None]
    hollow = np.ones_like(h)
    for size, much in ((3, .25), (10, .3), (30, .3)):
        hollow *= 1 - much * np.clip((nd.gaussian_filter(h, size) - h) / (size * STEP * .5), 0, 1)
    colour = mix(made['c'] * hollow[..., None], tint, on) ** (1 / 2.2)
    inside = made['d'] > -.002
    where = nd.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    colour, n = colour[tuple(where)], n[tuple(where)]
    glow = np.clip(strong / 4, 0, 1) ** .5
    m = made.get('zone', m)                          # hvilke deler som blir gull etter hvert, ligger der metallet ellers ligger
    pack = np.stack([m, made['r'], glow], -1)[tuple(where)]
    return webp(colour, 88, 768), webp(n * .5 + .5, 92, 768), webp(pack, 84, 512)


def write(path, shape, pictures):
    p, n, uv, i = [np.concatenate(a) for a in (shape.p, shape.n, shape.uv, shape.i)]
    parts = [p.astype('<f4').tobytes(), n.astype('<f4').tobytes(), uv.astype('<f4').tobytes(), i.astype('<u2').ravel().tobytes(), *pictures]
    blob, views = b'', []
    for part in parts:
        views.append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(part)})
        blob += part + b'\0' * (-len(part) % 4)
    info = {
        'asset': {'version': '2.0', 'generator': 'lag_ridderskjold.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}], 'nodes': [{'mesh': 0, 'name': 'Ridderskjold'}],
        'extensionsUsed': ['EXT_texture_webp'], 'extensionsRequired': ['EXT_texture_webp'],
        'meshes': [{'name': 'Ridderskjold', 'primitives': [{'attributes': {'POSITION': 0, 'NORMAL': 1, 'TEXCOORD_0': 2}, 'indices': 3, 'material': 0}]}],
        'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}}, 'normalTexture': {'index': 1}}],
        'textures': [{'extensions': {'EXT_texture_webp': {'source': k}}} for k in range(3)], 'images': [{'mimeType': 'image/webp', 'bufferView': 4 + k} for k in range(3)],
        'accessors': [{'bufferView': 0, 'componentType': 5126, 'count': len(p), 'type': 'VEC3', 'min': p.min(0).tolist(), 'max': p.max(0).tolist()},
                      {'bufferView': 1, 'componentType': 5126, 'count': len(p), 'type': 'VEC3'}, {'bufferView': 2, 'componentType': 5126, 'count': len(p), 'type': 'VEC2'},
                      {'bufferView': 3, 'componentType': 5123, 'count': i.size, 'type': 'SCALAR'}],
        'bufferViews': views, 'buffers': [{'byteLength': len(blob)}],
    }
    text = json.dumps(info).encode()
    text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(blob)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    print(path, len(p), 'punkter', i.size // 3, 'trekanter', len(blob) // 1024, 'KB')


if __name__ == '__main__':
    {'tre': tre, 'engel': engel, 'silverback': silverback, 'solkonge': solkonge, 'lys': lys, 'totem': totem, 'lava': lava}[sys.argv[1]]()
    points, faces, back = low()
    shape = Shape()
    shape.flat(points, faces[~back], lambda p: np.c_[p[:, 0] / (nx * STEP) + .5, .5 - p[:, 1] / (ny * STEP)])
    shape.flat(points, faces[back], lambda p: np.c_[2 + .5 * (p[:, 0] + .3), p[:, 1] + .5])
    straps(shape)
    write(sys.argv[2], shape, images())
