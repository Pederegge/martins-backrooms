from felles import *
start()
J=dict(pelvis=(.02,.430,-.150),belly=(.015,.535,-.060),chest=(0,.665,.070),neck=(0,.775,.185),head=(.0,.80,.215),
 shL=(.225,.745,.115),elL=(.470,.640,-.030),wrL=(.500,.875,.115),shR=(-.225,.725,.130),elR=(-.400,.440,.080),wrR=(-.330,.185,.300),
 hipL=(.105,.42,-.140),knL=(.275,.420,.150),anL=(.250,.085,-.030),hipR=(-.090,.42,-.150),knR=(-.225,.330,.090),anR=(-.215,.085,-.150))
F=Fig(J,dict(bulk=.92,waist=.80,pec=.95,arm=1.04,delt=1.05,fore=1.15,leg=.98))
hL=Hand(J['wrL'],(-.25,.75,.45),(-.55,-.35,.75),1,curl=1.22,spread=.1,size=1.24,thumb=.9)
hR=Hand(J['wrR'],(-.05,-.80,.45),(0,-.5,-.85),-1,curl=(1.0,1.05,1.1,1.1),spread=.3,size=1.28,thumb=.45)
TL=[(.0,.44,-.26),(.03,.36,-.46),(.12,.38,-.68),(.24,.58,-.80),(.30,.84,-.74),(.24,1.02,-.60),(.12,1.02,-.54),(.08,.93,-.58)]
def spl(P,n):
    from scipy.interpolate import splprep,splev
    t,_=splprep(np.array(P).T,s=0); return np.stack(splev(np.linspace(0,1,n),t),1).astype(np.float32)
TLs=spl(TL,26); tr=np.interp(np.linspace(0,1,26),[0,.2,.8,1],[.050,.036,.030,.018])
F.bones.append(('tail',list(TLs)))
H=Head((0.0,.885,.300),rot(yaw=-10,pitch=8,roll=4),1.30,tilt=.30,up=.2,low=-.5,brow=.022,browdrop=.008,wide=.045,ear=(.030,.046),earpos=(.108,.022,-.02))
def bare(p):
    b=np.zeros(len(p),np.float32)
    for h in (hL,hR): q=h.loc(p); b=np.maximum(b,smooth(-.03,.030,q[:,1]+.04*(noise(p,40)-.5))*(np.linalg.norm(q,axis=1)<.27)*(h(p)<.02))
    return np.maximum(b,smooth(.085,.055,p[:,1]+.02*(noise(p,60)-.5)))
def body(p):
    d=F.smoothbody(p); d=join(join(d,hL(p),.02),hR(p),.02); d=join(d,tube(p,TLs,tr),.04)
    d=join(d,foot_ape(p,J['anL'],(.35,1),1,1.18),.03);d=join(d,foot_ape(p,J['anR'],(-.35,1),-1,1.18),.03)
    t,an,D,w,T=F.flow(p); fur=1-bare(p); back=smooth(.03,-.05,p[:,2]-.6*(p[:,1]-.6))*(w==0); sh=np.exp(-((np.linalg.norm(np.minimum(np.abs(p-F.J['shL']),9),axis=1))/.12)**2)+np.exp(-((np.linalg.norm(p-F.J['shR'],axis=1))/.12)**2)
    return d-fur*(.003+.008*sh)+fur*(.010+.006*sh)*clump(t,an,w)*.8
DARK,MID,TIP=vec(.012,.013,.022),vec(.050,.052,.085),vec(.17,.18,.27)
GL=vec(.10,1.0,.72)
def ramp(k): return f.mix(f.mix(DARK,MID,smooth(.25,.62,k)),TIP,.8*smooth(.62,.95,k))
def furc(p):
    t,an,D,w,T=F.flow(p); a,b=strands(t,an,w); c=clump(t,an,w); return ramp(.48*a+.34*b+.44*(1-c)-.12)
def skin(p,base=vec(.055,.050,.060)): return f.mix(base*.65,base*1.6,.55*noise(p,30,2)+.45*noise(p,(70,240,70),2))
def light(c,o,n,k=1.1): return c*(o**k*(.80+.25*smooth(-1,1,n[:,1])))[:,None]
glowpts=[]
def spill(p,k=.055):
    from scipy.spatial import cKDTree
    d,_=TREE.query(p); return np.exp(-(d/k)**1.2)
def on(shape,o,dr,lo=.0,hi=.30,at=.004):
    r=np.linspace(hi,lo,150)[:,None]; s=shape(V(*o)+r*unit(dr)); i=np.argmax(s<at); return V(*o)+r[i]*unit(dr)
# de lysende merkene følger kroppen
LINES=[]
for a in 'LR':
    A,B_,C=F.J['sh'+a],F.J['el'+a],F.J['wr'+a]; m=1 if a=='L' else -1
    for u,(P,Q,lo,hi) in enumerate(((A,B_,.05,.92),(B_,C,.15,.92))):
        v=unit(Q-P); e=unit(np.cross(v,(0,0,1))*-m+V(0,0,.5)); e=unit(e-(e@v)*v); g=np.cross(v,e)
        for off in ((0,) if u==0 else (.0,)):
            L=[]
            for t in np.linspace(lo,hi,15): an=.5*sin(t*9)+off; L.append(on(body,P+(Q-P)*t,e*cos(an)+g*sin(an),hi=.14))
            LINES.append((L,.0060))
        for t in ((.30,.55,.8) if u else (.35,.62)):
            LINES.append(([on(body,P+(Q-P)*t,e*cos(x)+g*sin(x),hi=.14) for x in np.linspace(-1.15,1.15,11)],.0046))
up=unit(F.J['neck']-F.J['pelvis']); fw=F.fwd
for m in (1,-1):
    LINES.append(([on(body,F.J['chest']+up*(.05-.10*t)+V(m*(.03+.13*sin(t*2.4)),0,0),fw,hi=.26) for t in np.linspace(0,1,12)],.0055))
    LINES.append(([on(body,F.J['hip'+('L' if m>0 else 'R')]*(1-t)+F.J['kn'+('L' if m>0 else 'R')]*t,V(m*.9,.5,.1+.5*sin(t*8)),hi=.16) for t in np.linspace(.25,.95,11)],.0055))
from scipy.spatial import cKDTree
TREE=cKDTree(np.concatenate([np.array(L)[:-1]*(1-s)+np.array(L)[1:]*s for L,_ in LINES for s in (0,.25,.5,.75)]))
def bodyc(p,n,o):
    c=f.mix(furc(p),skin(p),bare(p)); na=np.minimum(hL.nails(p),hR.nails(p)); c=f.mix(c,vec(.20,.19,.20),smooth(.002,-.001,na)*(np.minimum(hL(p),hR(p))<.01)); return light(c,o,n)+GL*(.34*spill(p,.030))[:,None]*vec(.5,1,1)
B=((-.60,-.01,-.90),(.62,1.12,.52))
d,co,n,_=part('kropp',body,bodyc,*B,.0065,12500,2048)
def ln(p): w=F.flow(p)[3]; return .040+.045*smooth(.60,.76,p[:,1])*(w!=5)*(p[:,2]<.16)+.030*(w==5)
tufts(d,1150,lambda p:(1-bare(p))*(.45+.55*smooth(.45,.7,p[:,1]))*(TREE.query(p)[0]>.016),lambda p:F.flow(p)[2]*np.where((F.flow(p)[3]==0),1,1)[:,None]+V(0,-.2,-.25),ln,lambda p:ln(p)*.36,lift=.42,gap=.017,tip=1.6)
def headf(p):
    q,b=H.zones(p); fur=smooth(.95,1.25,b)*(np.abs(q[:,0])<.096); an=np.arctan2(q[:,0],q[:,2]+.02)*.09; return H(p)-fur*.004+fur*.009*clump(-q[:,1]-.8*q[:,2],an,np.zeros(len(p)))
def headc(p,n,o):
    q,b=H.zones(p); fur=smooth(.92,1.12,b)*(np.abs(q[:,0])<.098); an=np.arctan2(q[:,0],q[:,2]+.02)*.09; z=np.zeros(len(p)); a,bb=strands(-q[:,1]-.8*q[:,2],an,z,1.2); return light(f.mix(skin(p),ramp(.48*a+.34*bb+.44*(1-clump(-q[:,1]-.8*q[:,2],an,z))-.12),fur),o,n)
c=H.at; d,co,n,_=part('hode',headf,headc,c-.185,c+.205,.0036,5500,1024)
def hw(p): q=H.loc(p); return np.stack([np.sign(q[:,0])*.3,-.35+.9*smooth(.04,.11,q[:,1]),-np.ones(len(q))],1)@H.R.T
def hk(p): q,b=H.zones(p); return smooth(1.12,1.35,b)*(q[:,2]<.045)*(np.abs(q[:,0])<.098)
def hl(p): q=H.loc(p); return .040+.060*smooth(.045,.0,np.abs(q[:,0]))*smooth(.04,.10,q[:,1])
tufts(d,360,hk,hw,hl,lambda p:hl(p)*.34,lift=.5,gap=.0135,seed=4,tip=1.6)
# masken: tre, tre flater med skarpe kanter, horn og revne
def mq(p): q=H.loc(p); q[:,2]-=.0; return q
def msh(q):
    x=np.abs(q[:,0]); y=q[:,1]
    zf=.158-.55*np.maximum(x-.012,0)-7.5*np.maximum(x-.050,0)**2-1.7*np.maximum(y-.030,0)**1.35-.10*np.maximum(-y,0)
    zf=zf+.020*smooth(.016,.0,np.abs(y-.042-.42*x))+.016*smooth(.013,.003,x)*(y<.035)       # panne og neserygg
    zf=zf-.020*smooth(1.0,.55,np.hypot((x-.040)/.030,(y-.012-.46*(x-.040))/.019))            # øyegroper
    zf=zf-.0045*smooth(.0024,.0008,np.abs(y+.050-.35*x))-.0045*smooth(.0024,.0008,np.abs(y+.066-.35*x))*(x<.05)
    return zf
def outline(q):
    x=np.abs(q[:,0]);y=q[:,1]
    w=np.interp(y,[-.150,-.120,-.075,-.045,-.010,.040,.085,.120],[.004,.030,.050,.060,.092,.100,.082,.040]); return np.maximum(x-w,y-.128+.6*np.abs(x-.03))
def slit(q): x=np.abs(q[:,0]); y=q[:,1]-.010-.46*(x-.042); return np.maximum(np.maximum(y-.0045,-y-.0085*(1-((x-.042)/.029)**2)),np.abs(x-.042)-.029)
def mask(p):
    q=mq(p); zf=msh(q); chip=.005*(noise(q,(45,45,45),2)-.5)
    d=np.maximum(np.maximum(q[:,2]-zf,zf-.020-q[:,2])*.72,outline(q)+chip); d=np.maximum(d,-slit(q)*.9)
    crack=np.abs(q[:,0]-.052-.012*np.sin(q[:,1]*90)-.25*(q[:,1]-.08))-.0022; d=np.maximum(d,-np.maximum(crack,.050-q[:,1])*.8)
    for m in (1,-1):
        h=spl([(m*.050,.085,.080),(m*.085,.145,.075),(m*.135,.190,.050),(m*.150,.255,.020),(m*.120,.310,.010)],14); r=np.linspace(.022,.0025,14); hd=tube(q,h,r); an=f.along(q,h); hd=hd+.0022*np.sin(an*4.2)*(an<10); hd=np.where((m<0)&(q[:,1]>.215+.10*(q[:,0]+.15)+.012*(noise(q,90)-.5)),np.maximum(hd,.004),hd); d=join(d,hd,.010)
        t1=[(m*.030,-.098,.120),(m*.034,-.128,.128),(m*.026,-.150,.138)]; d=np.minimum(d,tube(q,t1,(.0090,.0070,.0012)))
    return d*H.size
def maskc(p,n,o):
    q=mq(p); x=np.abs(q[:,0]);y=q[:,1]; g=noise(q,(120,12,60),3); wood=f.mix(vec(.12,.075,.045),vec(.86,.74,.54),smooth(.25,.75,g))
    wood=wood*(1-.55*smooth(.62,.75,noise(q,(16,16,16),3)))[:,None]
    red=vec(.46,.075,.035)*(.7+.6*g)[:,None]; bl=vec(.030,.032,.042)*(.8+.6*g)[:,None]
    wear=smooth(.24,.34,noise(q,(60,60,60),3))
    c=wood; c=f.mix(c,red,wear*((np.abs(y-.075-.55*(x-.03))<.0085)|(np.abs(y-.098-.55*(x-.03))<.0050))*(x<.085)); c=f.mix(c,red,wear*(np.abs(y+.025+.7*(x-.05))<.0075)*(x>.034)); c=f.mix(c,bl,wear*(np.hypot((x-.040)/.036,(y-.010-.46*(x-.040))/.021)<1)*.95); c=f.mix(c,bl,wear*(x<.0060)*(y>.05)); c=f.mix(c,bl,wear*(y<-.108))
    horn=(y>.128)|(x>.100); c=np.where(horn[:,None],f.mix(vec(.07,.055,.05),vec(.50,.42,.32),smooth(.14,.27,y)*.8+.25*g),c)
    tooth=(y<-.100)&(np.abs(x-.030)<.012)&(q[:,2]>msh(q)-.004); c=np.where(tooth[:,None],vec(.86,.80,.64),c)
    edge=smooth(-.007,-.002,outline(q))*(y<.13)*(x<.099); c=f.mix(c,vec(.80,.70,.52),.5*edge)
    e=np.exp(-(np.maximum(slit(q),0)/.009)); return light(c,o,n,1.2)+GL*(.75*e)[:,None]*vec(.4,1,1)
part('maske',mask,maskc,c-.25,c+.44,.0036,8500,1024)
def eyeglow(p): q=mq(p); return np.maximum(np.maximum(np.abs(q[:,2]-(msh(q)-.013))-.003,slit(q)-.004),-9)*H.size
part('glo1',eyeglow,lambda p,n,o:f.mix(np.zeros((len(p),3),np.float32)+vec(.12,.95,.66),vec(.90,1.,.94),smooth(-.004,-.0105,slit(mq(p)))),c-.14,c+.22,.0026,500,256,glow=1)
def lines(p): return np.min([tube(p,L,[r*.35]+[r]*(len(L)-2)+[r*.35]) for L,r in LINES],0)
part('glo2',lines,lambda p,n,o:f.mix(np.zeros((len(p),3),np.float32)+vec(.05,.62,.46),vec(.30,1.,.80),noise(p,14,2)),(-.62,.10,-.35),(.62,1.05,.48),.0042,6500,512,glow=1)
# kniv av glass, tau, ringer og hoftetøy
gp=hL.w+hL.R@V(0,.098,.050); ax=unit(np.cross(hL.R[:,1],hL.R[:,2])); ax=ax*(1 if ax[0]<0 else -1)
ax=unit(V(-.62,.74,.25)); KR=frame(ax,V(0,.4,-1))
def knife(p):
    q=(p-gp)@KR; y=q[:,1]; h=np.maximum(np.hypot(q[:,0],q[:,2])-.0135-.0018*np.sin(y*420),np.abs(y)-.075); pom=np.linalg.norm(q-V(0,-.085,0),axis=1)-.020
    cx=.55*np.maximum(y-.07,0)**2*3; wd=.044*smooth(.05,.13,y)*(1-smooth(.20,.40,y))+.001; bl=np.maximum(np.abs(q[:,0]-cx)-wd,np.abs(q[:,2])-.0095*(1-.85*np.abs(q[:,0]-cx)/np.maximum(wd,.003)))+.003*(noise(p,60)-.5); bl=np.maximum(bl*.7,np.maximum(.065-y,y-.385)); return np.minimum(np.minimum(h,pom),bl)
def gear(p):
    b=F.smoothbody(p); d=np.full(len(p),9.,np.float32)
    for a in 'LR':
        A,B_=F.J['el'+a],F.J['wr'+a]; v=B_-A; t=(p-A)@v/(v@v); r=np.linalg.norm(p-A-t[:,None]*v,axis=1); w=np.minimum(F.arm(p,a),r-.052)-.009-.003*np.abs(np.sin(t*42)); d=np.minimum(d,np.maximum(np.maximum(w,np.abs(t-.82)-.13),np.linalg.norm(p-A-v*.82,axis=1)-.13))
        A,B_=F.J['kn'+a],F.J['an'+a]; v=B_-A; t=(p-A)@v/(v@v); r=np.linalg.norm(p-A-t[:,None]*v,axis=1); d=np.minimum(d,np.maximum(np.minimum(F.leg(p,a),r-.06)-.008-.003*np.abs(np.sin(t*40)),np.abs(t-.80)-.14))
    s=(p-F.J['pelvis'])@up; ang=np.arctan2(p[:,0],(p-F.J['pelvis'])@fw); d=np.minimum(d,np.maximum(F.torso(p)-.018,np.abs(s-.045)-.022))
    fl=p-F.J['pelvis']-up*.045; z=fl@fw; y=fl[:,1]; hem=-.255+.045*(noise(np.stack([p[:,0]*40,p[:,0]*0,p[:,0]*0],1),1,2)-.5); front=np.maximum(np.maximum(np.abs(p[:,0]-.015)-.062+.10*y*-.2,np.abs(z-.150-.10*-y+.010*np.sin(p[:,0]*70))-.006),np.maximum(y-.01,hem-y)); d=np.minimum(d,front)
    return d
NP=None
def props(p): return np.minimum(knife(p),gear(p))
def propc(p,n,o):
    k=knife(p)<gear(p); q=(p-gp)@KR; y=q[:,1]; g=noise(p,(60,60,60),2); cx=.55*np.maximum(y-.07,0)**2*3; wd=.044*smooth(.05,.13,y)*(1-smooth(.20,.40,y))+.001
    bl=f.mix(vec(.020,.035,.050),vec(.10,.20,.23),g); bl=f.mix(bl,vec(.35,.95,.80),.85*smooth(.45,.98,np.abs(q[:,0]-cx)/np.maximum(wd,.003))); hd=f.mix(vec(.10,.05,.035),vec(.34,.20,.12),.5+.5*np.sin(y*420)); pm=vec(.72,.64,.48)*(.7+.5*g)[:,None]; kc=np.where((y>.068)[:,None],bl,np.where((y<-.068)[:,None],pm,hd))
    cl=f.mix(vec(.16,.035,.025),vec(.42,.10,.055),.5*g+.5*noise(p,(200,30,200),2)); rope=f.mix(vec(.16,.11,.08),vec(.50,.39,.27),.5*g+.5*noise(p,(90,300,90),2)); s=(p-F.J['pelvis'])@up; fl=(p-F.J['pelvis'])@fw; isf=(np.abs(p[:,0]-.015)<.085)&(s<.026)&(fl>.10)&(p[:,1]<.50); c=np.where(isf[:,None],cl,rope); trim=isf&(p[:,1]<.27)&(p[:,1]>.245); c=np.where(trim[:,None],vec(.62,.54,.38),c)
    return light(np.where(k[:,None],kc,c),o,n,1.)
part('ting',props,propc,(-.60,.04,-.42),(.66,1.32,.50),.0044,7500,1024)
save('c')
