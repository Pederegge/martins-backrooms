"""Felles for de tre retningene. x er figurens venstre, y opp, z fram."""
import sys, json, os
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import bpy, numpy as np, cv2
import form as f
from form import vec, smooth, noise, join, cut, ball, tube
from math import sin,cos,pi,radians
rng=np.random.default_rng(3)
V=lambda *a: np.array(a,np.float32)
def unit(a): a=np.asarray(a,np.float32); return a/np.linalg.norm(a)
def mus(p,a,b,r,k=1.0,flat=1.0,off=(0,0,0)):
    a,b=V(*a)+V(*off),V(*b)+V(*off); d=unit(b-a); L=np.linalg.norm(b-a)*.5*k; q=p-(a+b)/2
    t=q@d; side=np.linalg.norm(q-t[:,None]*d,axis=1)
    x=np.stack([side,t],1)/V(r,L); A=np.linalg.norm(x,axis=1); B=np.linalg.norm(x/V(r,L),axis=1)
    return A*(A-1)/np.maximum(B,1e-6)
def frame(d,n):
    d=unit(d); n=unit(np.asarray(n)-np.dot(n,d)*d); return np.stack([np.cross(d,n),d,n],1)
def rbox(p,h,r):
    q=np.abs(p)-(V(*h)-r); return np.linalg.norm(np.maximum(q,0),axis=1)+np.minimum(q.max(1),0)-r
def rot(yaw=0,pitch=0,roll=0):
    y,x,z=map(radians,(yaw,pitch,roll))
    Y=np.array([[cos(y),0,sin(y)],[0,1,0],[-sin(y),0,cos(y)]]);X=np.array([[1,0,0],[0,cos(x),-sin(x)],[0,sin(x),cos(x)]]);Z=np.array([[cos(z),-sin(z),0],[sin(z),cos(z),0],[0,0,1]])
    return (Y@X@Z).astype(np.float32)
def finger_lines(curl,spread,size,thumb,side):
    out=[]
    for i,(x,L) in enumerate(((-.030,.92),(-.010,1.05),(.011,1.0),(.031,.82))):
        c=curl[i] if hasattr(curl,'__len__') else curl
        pt=V(x,.078,.004); line=[pt]; a=c*.55
        for l,k in ((.040,1),(.032,1.15),(.026,.9)):
            pt=pt+V(x*spread*.35,cos(a)*l*L,sin(a)*l*L); line.append(pt); a+=c*k
        out.append(np.array(line)*size)
    m=side; t=thumb
    out.append(np.array([V(m*.030,.022,.012),V(m*(.058-.02*t),.050,.020+.022*t),V(m*(.070-.055*t),.082,.024+.036*t)])*size)
    return out
class Hand:
    def __init__(s,wrist,d,n,side,curl=.5,spread=.4,size=1.0,thumb=.3):
        s.w=V(*wrist); s.R=frame(d,n); s.z=size; s.side=side; s.lines=finger_lines(curl,spread,size,thumb,side)
    def loc(s,p): return (p-s.w)@s.R
    def __call__(s,p):
        q=s.loc(p); z=s.z
        d=ball(q,(0,.042*z,.002),(.043*z,.054*z,.021*z)); d=join(d,ball(q,(s.side*.022*z,.030*z,.012*z),(.022*z,.032*z,.018*z)),.012*z)
        for L in s.lines[:4]:
            d=join(d,tube(q,L,(.0155*z,.0135*z,.0125*z,.0095*z)),.007*z)
            d=join(d,np.linalg.norm(q-L[1]-V(0,0,-.002),axis=1)-.0150*z,.005*z)
        return join(d,tube(q,s.lines[4],(.018*z,.0145*z,.0105*z)),.010*z)
    def nails(s,p):
        q=s.loc(p);z=s.z;d=np.full(len(p),9.,np.float32)
        for L in s.lines:
            a=unit(L[-1]-L[-2]); tip=L[-1]+a*.002*z-(V(0,0,.007*z) if len(L)>3 else 0); d=np.minimum(d,np.linalg.norm(q-tip,axis=1)-.0075*z)
        return d
def foot_ape(p,a,toe,side,z=1.0):
    d_=unit(V(toe[0],0,toe[1])); R=np.stack([np.cross(V(0,1,0),d_),V(0,1,0),d_],1); q=(p-V(a[0],0,a[2]))@R
    d=join(ball(q,(0,.040*z,-.020*z),(.034*z,.040*z,.042*z)),ball(q,(0,.036*z,.055*z),(.044*z,.032*z,.078*z)),.03*z)
    for x,l in ((-.033,.80),(-.012,1.),(.010,1.03),(.031,.95)):
        x*=-side; d=join(d,tube(q,[(x*z,.030*z,.105*z),(x*1.25*z,.036*z,(.105+.038*l)*z),(x*1.32*z,.016*z,(.105+.070*l)*z)],(.017*z,.0155*z,.012*z)),.009*z)
    d=join(d,tube(q,[(-side*.028*z,.028*z,.028*z),(-side*.066*z,.030*z,.062*z),(-side*.074*z,.018*z,.102*z)],(.020*z,.017*z,.013*z)),.014*z)
    return np.maximum(d,-q[:,1]+.002)
class Fig:
    """Kroppen: ledd og muskler."""
    def __init__(s,J,W):
        s.J={k:V(*v) for k,v in J.items()}; s.W=W
        j=s.J; s.bones=[('torso',[j['pelvis'],j['belly'],j['chest'],j['neck']]),]
        for a in 'LR':
            s.bones+=[('arm'+a,[j['sh'+a],j['el'+a],j['wr'+a]]),('leg'+a,[j['hip'+a],j['kn'+a],j['an'+a]])]
    def torso(s,p):
        j,w=s.J,s.W; b=w['bulk']
        up=unit(j['neck']-j['pelvis'])
        q=p.copy(); 
        d=mus(p,j['pelvis']-up*.07,j['pelvis']+up*.09,.128*b*w.get('hip',1),1.15)
        d=join(d,tube(p,[j['pelvis'],j['belly'],j['chest']],(.112*b,.108*b*w['waist'],.135*b)),.05)
        wide=(j['shL']-j['shR'])/2
        for m in (1,-1):
            c=j['chest']+m*wide*.42
            d=join(d,mus(p,c-up*.13,c+up*.11,.105*b,1.15),.05)            # brystkasse og lats
            d=join(d,mus(p,j['chest']+up*.035+m*wide*.12+s.fwd*.085*b,j['chest']+up*.065+m*wide*.86+s.fwd*.05*b,.056*b*w['pec'],1.1),.030)
            d=join(d,mus(p,j['neck']+up*.04-s.fwd*.02,j['chest']+up*.12+m*wide*.95-s.fwd*.02,.052*b,1.2),.045)  # nakkemuskel
        return join(d,tube(p,[j['chest']+up*.06,j['neck'],j['head']-s.fwd*.03],(.085*b,.074*b,.066*b)),.05)
    @property
    def fwd(s):
        j=s.J; return unit(np.cross(j['shL']-j['shR'],j['neck']-j['pelvis']))
    def arm(s,p,a):
        j,w=s.J,s.W;k=w['arm']; A,B,C=j['sh'+a],j['el'+a],j['wr'+a]
        d=tube(p,[A,B,C],(.056*k,.043*k,.031*k))
        d=join(d,mus(p,A+(A-B)*.10,A+(B-A)*.50,.076*k*w['delt'],1.05),.03)
        d=join(d,mus(p,A+(B-A)*.25,A+(B-A)*.95,.054*k,1.05,off=s.fwd*.012),.025)
        d=join(d,mus(p,B+(B-C)*.08,B+(C-B)*.72,.056*k*w['fore'],1.05),.025)
        return d
    def leg(s,p,a):
        j,w=s.J,s.W;k=w['leg']; A,B,C=j['hip'+a],j['kn'+a],j['an'+a]
        d=tube(p,[A,B,C],(.084*k,.053*k,.034*k))
        d=join(d,mus(p,A,A+(B-A)*.92,.088*k,1.1,off=s.fwd*.008),.03)
        d=join(d,mus(p,B+(C-B)*.02,B+(C-B)*.70,.054*k,1.05,off=-s.fwd*.016),.025)
        return d
    def smoothbody(s,p):
        d=s.torso(p)
        for a in 'LR': d=join(d,s.arm(p,a),.035); d=join(d,s.leg(p,a),.035)
        return d
    def flow(s,p):
        """Nærmeste knokkel: hvor langt nedover, vinkel rundt, og retningen pelsen ligger."""
        best=np.full(len(p),9.,np.float32); t=np.zeros(len(p),np.float32); an=t.copy(); D=np.zeros((len(p),3),np.float32); which=np.zeros(len(p),int); T=t.copy()
        for i,(name,L) in enumerate(s.bones):
            L=L[::-1] if name=='torso' else L; run=0
            for u,(a,b) in enumerate(zip(L,L[1:])):
                v=b-a; n=np.linalg.norm(v); v=v/n; q=p-a; h=q@v; o=q-np.clip(h,0,n)[:,None]*v
                d=np.linalg.norm(o,axis=1)-(.13 if name=='torso' else .05); m=d<best
                e=unit(np.cross(v,(0,0,1)) if abs(v[2])<.8 else np.cross(v,(1,0,0))); g=np.cross(v,e)
                best[m]=d[m]; t[m]=(run+np.clip(h,-.05,n+.05))[m]; an[m]=np.arctan2(o@e,o@g)[m]*(.13 if name=='torso' else .05); D[m]=v; which[m]=i; T[m]=(u+np.clip(h/n,0,1))[m]; run+=n
        return t,an,D,which,T
def strands(t,an,which,fine=1.0):
    o=which*3.1
    a=noise(np.stack([an*150*fine+o,t*13+o,o*0+1],1),1,2); b=noise(np.stack([an*46*fine+o,t*7.+o,o*0+9],1),1,2)
    return a,b
def clump(t,an,which):
    """Tykke lokker som ligger taksteinsvis."""
    o=which*5.3; c=noise(np.stack([an*42+o,o*0,o],1),1,1); s=(t*11+c*2.2+noise(np.stack([an*16+o,t*4,o],1),1,1)*1.2)%1
    side=noise(np.stack([an*62+o,t*5+o,o*0+4],1),1,1)
    return s*(.55+.9*side)
# --- hodet, i egne mål, sentrum mellom ørene
HD=dict(skull=(.086,.092,.104),brow=.0195,browdrop=.004,jaw=1.0,muz=(.054,.040,.054),muzz=.082,eyex=.0345,eyey=.006,eyer=.0195,up=.30,low=-.55,tilt=.22,mouth=-.0585,curve=6.,smirk=0.,wide=.047,ear=(.026,.034),earpos=(.098,.004,-.012),nose=1.0,cheek=1.0,grin=0.,cockL=0,cockR=0)
class Head:
    def __init__(s,at,R,size,**k): s.at=V(*at);s.R=R;s.size=size;s.k=dict(HD,**k)
    def loc(s,p): return ((p-s.at)@s.R)/s.size
    def world(s,q): return (np.asarray(q)*s.size)@s.R.T+s.at
    def lip(s,q):
        k=s.k; return k['mouth']+k['curve']*q[:,0]**2+k['smirk']*np.maximum(q[:,0],0)
    def eye(s,m): k=s.k; return V(m*k['eyex'],k['eyey'],.0735)
    def lids(s,q,m):
        """Positiv der øyet er åpent."""
        k=s.k; e=q-s.eye(m); r=k['eyer']; x=m*e[:,0]; ck=k['cockL'] if m>0 else k['cockR']
        top=r*(k['up']+ck)+x*k['tilt']-9*x*x; bot=r*k['low']+x*.10+10*x*x
        return np.minimum(top-e[:,1],e[:,1]-bot)
    def __call__(s,p):
        q=s.loc(p);k=s.k
        d=ball(q,(0,.030,-.018),k['skull'])
        d=join(d,ball(q,(0,-.012,-.010),(.074,.070,.085)),.03)
        for m in (1,-1):
            ck=(k['cockL'] if m>0 else k['cockR'])*.014
            d=join(d,tube(q,[(m*.004,.026-k['browdrop'],.090),(m*.036,.033+ck,.088),(m*.072,.026+ck,.058)],(k['brow']*.86,k['brow'],k['brow']*.75)),.016)
            d=join(d,ball(q,(m*.056,-.016,.056),(.027*k['cheek'],.022,.028)),.022)
            d=join(d,tube(q,[(m*.070,-.030,-.005),(m*.056*k['jaw'],-.072,.030),(m*.018,-.092,.082)],(.022,.021,.018)),.028)
        mx,my,mz=k['muz']
        d=join(d,ball(q,(0,-.046,k['muzz']),(mx,my,mz)),.024)
        d=join(d,ball(q,(0,-.085,k['muzz']-.010),(.040*k['jaw'],.021,.044)),.016)
        n=k['nose']; q0=q; q=q-V(0,0,max(0,k['muzz']+mz-.134))
        d=join(d,tube(q,[(0,.020,.090),(0,-.012,.112)],(.0135*n,.0125*n)),.016)
        d=join(d,ball(q,(0,-.019,.125),(.0125*n,.0095*n,.0115)),.010)
        for m in (1,-1): d=join(d,ball(q,(m*.0150*n,-.022,.121),(.0100*n,.0085*n,.0110)),.006)
        for m in (1,-1): d=cut(d,ball(q,(m*.0092*n,-.0262,.1335),(.0052*n,.0040*n,.0080)),.003)
        q=q0
        for m in (1,-1):
            d=cut(d,ball(q,(m*k['eyex'],k['eyey']-.001,.096),(.024,.0165,.020)),.012)
            lid=np.linalg.norm(q-s.eye(m),axis=1)-(k['eyer']+.0030)
            d=join(d,lid,.008)
            o=s.lids(q,m); front=(q[:,2]>.070)
            near=np.linalg.norm(q-s.eye(m),axis=1)-(k['eyer']+.0075)
            d=np.where(front,np.maximum(d,-np.maximum(near,-o)),d)   # åpningen
            x,y,z=k['earpos']; e=q-V(m*x,y,z); w,h=k['ear']; R=rot(yaw=m*-28); e=e@R
            er=ball(e,(0,0,0),(.0100,h,w)); er=cut(er,ball(e,(m*.0095,.001,.004),(.0085,h*.70,w*.66)),.004); d=join(d,er,.006)
        L=s.lip(q); x=np.abs(q[:,0]); wide=k['wide']
        gr=np.abs(q[:,1]-L)-.0011*smooth(wide*1.05,wide*.6,x); open_=k['grin']*smooth(-.006,.020,q[:,0]*k.get('grinside',1))*.0095*smooth(wide,wide*.72,x)
        gr=np.where((q[:,2]>.05)&(x<wide),np.maximum(np.abs(q[:,1]-L+open_*.5)-.0012-open_*.5,0),1.)
        d=join(d,-(-ball(q,(0,-.046,k['muzz']),(mx+.001,my+.001,mz+.001))),.004)
        depth=.0045+.009*(open_>.0015)
        d=np.where(gr<.004,np.maximum(d,np.minimum(depth,.004-gr)*1.0 - 0 + (d-0)*1.0) if False else d+np.clip(1-gr/.0025,0,1)*depth,d)
        return d*s.size
    def zones(s,p):
        q=s.loc(p);k=s.k
        face=np.hypot(q[:,0]/.066,(q[:,1]-.004)/.036); m=np.hypot(q[:,0]/.066,(q[:,1]+.052)/.054)
        bare=np.where(q[:,2]>.030,np.minimum(face,m),9)
        return q,bare
class EyeShape:
    def __init__(s,h): s.h=h
    def __call__(s,p):
        q=s.h.loc(p); return np.min([np.linalg.norm(q-s.h.eye(m),axis=1)-s.h.k['eyer'] for m in (1,-1)],0)*s.h.size
def eye_colour(h,iris,ring,gaze=(0,0),white=(.80,.74,.64),glow=False,pup=.0040,ir_=1.0):
    def c(p,n,o):
        q=h.loc(p); out=np.zeros((len(p),3),np.float32)+vec(*white)
        for m in (1,-1):
            e=q-h.eye(m); mine=(q[:,0]*m>0)
            g=e[:,:2]-V(gaze[0],gaze[1]); r=np.hypot(g[:,0],g[:,1])/ir_; a=np.arctan2(g[:,1],g[:,0])
            thr=.8+.4*noise(np.stack([a*9,r*60,a*0],1),1,2)
            c1=f.mix(np.zeros((len(p),3),np.float32)+vec(*white)*(1-.55*smooth(.010,.019,np.abs(e[:,0])))[:,None],vec(*ring),smooth(.0112,.0100,r))
            ir=f.mix(vec(*iris)*.55,vec(*iris)*1.25,smooth(.006,-.006,g[:,1]))*thr[:,None]
            c1=f.mix(c1,ir,smooth(.0098,.0086,r)); c1=f.mix(c1,vec(.012,.01,.012),smooth(pup+.0006,pup-.0004,r))
            c1=f.mix(c1,c1*.42,smooth(.004,-.0015,h.lids(q,m))*(e[:,1]>0)[:,]*1.)       # skygge fra lokket
            c1=f.mix(c1,vec(1.,.98,.92),smooth(.0025,.0017,np.hypot(e[:,0]-gaze[0]+.0036,e[:,1]-gaze[1]-.0038)))
            out=np.where(mine[:,None],c1,out)
        return out
    return c
# --- deler
PARTS=[]
def grid(shape,low,high,step,far=.045):
    c=max(step*4,.016); ax=[np.arange(a,b+c,c,np.float32) for a,b in zip(low,high)]
    g=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3); v=np.concatenate([shape(x) for x in np.array_split(g,max(1,len(g)//200000))]).reshape([len(a) for a in ax])
    fx=[np.arange(a,b,step,np.float32) for a,b in zip(low,high)]; ix=[np.clip(np.round((u-a)/c).astype(int),0,len(w)-1) for u,a,w in zip(fx,low,ax)]
    out=v[np.ix_(*ix)].astype(np.float32); m=np.abs(out)<far; w=np.argwhere(m); pts=w.astype(np.float32)*step+V(*low)
    out[m]=np.concatenate([shape(x) for x in np.array_split(pts,max(1,len(pts)//200000))]); return out
def part(name,shape,colour,low,high,step,tris,size,glow=0,tint=None,ao=1.0,smooth_=True):
    from skimage.measure import marching_cubes
    v=grid(shape,low,high,step); P,F,_,_=marching_cubes(v,0,spacing=(step,)*3)
    a,b,c=(P[F[:,i]] for i in range(3))
    if np.einsum('ij,ij->i',a,np.cross(b,c)).sum()<0: F=F[:,::-1]
    P=P+V(*low); body=f.make_mesh(name,P,F,tris,spread=50)
    img=f.paint(body,size,shape,colour)
    me=body.data; me.calc_loop_triangles(); tri=np.array([t.loops[:] for t in me.loop_triangles]); vi=np.array([l.vertex_index for l in me.loops]); uv=np.empty(len(me.loops)*2,np.float32); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    co=f.points_of(me); n=f.normals_of(shape,co,.004)
    idx=tri.reshape(-1); d=dict(name=name,p=co[vi[idx]],n=n[vi[idx]],uv=uv[idx],c=np.ones((len(idx),3),np.float32),glow=glow,img=img,size=size); PARTS.append(d)
    print(name,len(tri),flush=True); return d,co,n,shape
def sample(d,count,keep,seed=1,gap=.012):
    r=np.random.default_rng(seed); P=d['p'].reshape(-1,3,3);N=d['n'].reshape(-1,3,3);U=d['uv'].reshape(-1,3,2)
    A=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1); i=r.choice(len(P),count*8,p=A/A.sum()); w=r.dirichlet((1,1,1),len(i)).astype(np.float32)[:,:,None]
    p=(P[i]*w).sum(1); n=(N[i]*w).sum(1); u=(U[i]*w).sum(1); k=keep(p); ok=r.random(len(p))<k; p,n,u=p[ok],n[ok],u[ok]
    from scipy.spatial import cKDTree
    t=cKDTree(p); taken=np.zeros(len(p),bool); out=[]
    for j in range(len(p)):
        if taken[j]: continue
        out.append(j); taken[t.query_ball_point(p[j],gap)]=True
        if len(out)>=count: break
    return p[out],n[out],u[out]
def tufts(d,count,keep,way,length,width,lift=.35,seed=1,gap=.012,root=.62,tip=1.35,tipc=None):
    """Spisse lokker som stikker ut av omrisset, med fargen fra stedet de vokser."""
    p,n,u=sample(d,count,keep,seed,gap); r=np.random.default_rng(seed+9); m=len(p)
    D=way(p); D=D-(np.einsum('ij,ij->i',D,n))[:,None]*n; D/=np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-5)
    D=D+r.normal(0,.16,(m,3)); L=(length(p) if callable(length) else np.full(m,length))*r.uniform(.7,1.3,m); W=(width(p) if callable(width) else np.full(m,width))*r.uniform(.8,1.2,m)
    S=np.cross(n,D); S/=np.maximum(np.linalg.norm(S,axis=1,keepdims=True),1e-5)
    b=p-n*.006; a1=b-S*W[:,None]*.5; a2=b+S*W[:,None]*.5; a3=b+n*W[:,None]*.55
    mid=p+D*L[:,None]*.5+n*(L*lift*.62)[:,None]; q=.62; e1=mid-S*W[:,None]*.5*q; e2=mid+S*W[:,None]*.5*q; e3=mid+n*W[:,None]*.40*q
    T=p+D*L[:,None]+n*(L*lift*.75)[:,None]
    tri=[(a1,a3,e3),(a1,e3,e1),(a3,a2,e2),(a3,e2,e3),(e1,e3,T),(e3,e2,T)]
    lev={0:root,1:(root+1)/2+.08,2:tip}; lv=[(0,0,1),(0,1,1),(0,0,1),(0,1,1),(1,1,2),(1,1,2)]
    sid=[(-1,0,0),(-1,0,-1),(0,1,1),(0,1,0),(-1,0,0),(0,1,0)]
    P=np.stack([x for t in tri for x in t],1).reshape(-1,3); N=np.stack([n+S*(.75*k) for t in sid for k in t],1).reshape(-1,3); N/=np.linalg.norm(N,axis=1,keepdims=True)
    va=r.uniform(.88,1.12,m)[:,None]; C=np.stack([np.repeat((va*lev[k]),3,1)*(vec(*tipc) if tipc is not None and k==2 else 1) for t in lv for k in t],1).reshape(-1,3)
    d['p']=np.concatenate([d['p'],P]);d['n']=np.concatenate([d['n'],N]);d['uv']=np.concatenate([d['uv'],np.repeat(u,18,0)]);d['c']=np.concatenate([d['c'],C]); print('  lokker',m,'trekanter',m*6,flush=True)
def save(name):
    out=[];blob=b''
    for d in PARTS:
        cv2.imwrite(f'ut/{name}-{d["name"]}.png',(np.clip(d['img'][::-1,:,::-1],0,1)*255).astype(np.uint8))
        e={'name':d['name'],'n':len(d['p']),'at':len(blob),'glow':d['glow']}
        for k in ('p','n','uv','c'): blob+=d[k].astype(np.float32).tobytes()
        out.append(e)
    open(f'ut/{name}.bin','wb').write(blob); json.dump(out,open(f'ut/{name}.json','w')); print(name,'trekanter',sum(len(d['p'])//3 for d in PARTS))
def start():
    bpy.ops.wm.read_factory_settings(use_empty=True)
