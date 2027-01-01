from felles import *
start()
J=dict(pelvis=(.015,.60,-.045),belly=(.01,.75,-.02),chest=(0,.94,.010),neck=(0,1.10,.070),head=(.0,1.20,.075),
 shL=(.225,1.055,.030),elL=(.345,.765,-.035),wrL=(.335,.475,.095),shR=(-.225,1.075,.035),elR=(-.380,.825,.03),wrR=(-.385,.965,.285),
 hipL=(.110,.57,-.04),knL=(.185,.335,.065),anL=(.200,.08,-.03),hipR=(-.095,.575,-.04),knR=(-.150,.325,.040),anR=(-.160,.08,-.075))
F=Fig(J,dict(bulk=1.0,waist=.90,pec=1.0,arm=1.10,delt=1.08,fore=1.16,leg=1.0))
hL=Hand(J['wrL'],(.04,-1,.18),(-1,0,.1),1,curl=(.42,.5,.55,.62),size=1.22,thumb=.35)
hR=Hand(J['wrR'],(.10,.30,1),(.95,.1,-.3),-1,curl=1.28,spread=.1,size=1.22,thumb=.9)
grip=hR.w+hR.R@V(0,.088,.045)
H=Head((0.0,1.245,.140),rot(yaw=-14,pitch=5,roll=2),1.26,tilt=.26,up=.22,low=-.60,curve=-2.5,ear=(.032,.042),earpos=(.108,.006,-.004),brow=.0255,browdrop=.010,muz=(.058,.044,.064),muzz=.088,wide=.049,eyer=.0225,eyex=.0365,cheek=1.1)
def bare(p):
    b=np.zeros(len(p),np.float32)
    for h in (hL,hR): q=h.loc(p); b=np.maximum(b,smooth(-.002,.028,q[:,1]+.02*(noise(p,60)-.5))*(np.linalg.norm(q,axis=1)<.24)*(h(p)<.02))
    return np.maximum(b,smooth(.075,.050,p[:,1]+.02*(noise(p,60)-.5)))
def body(p):
    d=F.smoothbody(p)
    d=join(d,hL(p),.02);d=join(d,hR(p),.02)
    d=join(d,foot_ape(p,J['anL'],(.35,1),1,1.12),.03);d=join(d,foot_ape(p,J['anR'],(-.25,1),-1,1.12),.03)
    t,an,D,w,T=F.flow(p); fur=1-bare(p)
    mant=smooth(.84,1.02,p[:,1])*(w!=2)*(w!=4)
    return d-fur*(.004+.010*mant)+fur*(.011+.008*mant)*clump(t,an,w)*.8
DARK,MID,TIP=vec(.060,.028,.020),vec(.27,.100,.040),vec(.66,.31,.10)
SK=vec(.105,.070,.062)
def furc(p,o):
    t,an,D,w,T=F.flow(p); a,b=strands(t,an,w); c=clump(t,an,w)
    k=.50*a+.35*b+.42*(1-c)-.12
    x=f.mix(DARK,MID,smooth(.25,.62,k)); x=f.mix(x,TIP,.85*smooth(.60,.92,k))
    limb=smooth(1.1,1.8,T)*(w>0); x=x*(1-.62*limb)[:,None]          # mørke underarmer og legger
    front=smooth(.03,.10,p[:,2])*smooth(.15,.06,np.abs(p[:,0]))*(w==0)*smooth(1.04,.95,p[:,1])
    return f.mix(x,x*vec(1.35,1.5,1.6)+vec(.05,.045,.04)*(k[:,None]),.75*front)
def skin(p,n,o,base=SK):
    w=noise(p,(70,240,70),2); s=noise(p,30,2)
    return f.mix(base*.72,base*1.45,.55*s+.45*w)
def bodyc(p,n,o):
    c=furc(p,o); b=bare(p); s=skin(p,n,o)
    na=np.minimum(hL.nails(p),hR.nails(p)); s=f.mix(s,vec(.16,.13,.11),smooth(.002,-.001,na)*(np.minimum(hL(p),hR(p))<.01))
    c=f.mix(c,s,b); return c*(o**1.25*(.80+.25*smooth(-1,1,n[:,1])))[:,None]
B=((-.56,-.01,-.34),(.56,1.27,.52))
d,co,n,_=part('kropp',body,bodyc,*B,.0060,11000,2048)
way=lambda p:F.flow(p)[2]+V(0,-.35,0)
def keep(p):
    t,an,D,w,T=F.flow(p); m=(1-bare(p))*(1-.9*((w>0)&(p[:,1]<.10)))
    wear=(p[:,1]>.44)&(p[:,1]<.71)&(w!=1)&(w!=3); return m*(.35+.65*smooth(.78,.98,p[:,1]))*~wear
def ln(p):
    w=F.flow(p)[3]; return .034+.050*smooth(.92,1.06,p[:,1])*(np.abs(p[:,0])>.07)+.016*((w==1)|(w==3))
tufts(d,1050,keep,way,ln,lambda p:ln(p)*.40,lift=.30,gap=.017)
# hodet
def headf(p):
    q,b=H.zones(p); fur=smooth(.95,1.25,b)*(np.abs(q[:,0])<.096)
    d=H(p); an=np.arctan2(q[:,0],q[:,2]+.02)*.09; t=-q[:,1]; c=clump(t-.8*q[:,2],an,np.zeros(len(p)))
    crest=np.exp(-(q[:,0]/.022)**2)*smooth(.06,.02,q[:,2])*smooth(.02,.09,q[:,1])
    wr=(1-fur)*(.0011*(noise(q,(60,260,60),2)-.5)+.0016*np.sin(q[:,0]*0+q[:,1]*520)*smooth(.020,.034,q[:,1])*smooth(.055,.03,np.abs(q[:,0]))*0)
    return d-fur*(.004+.010*crest)+fur*.010*c*.8+wr
def headc(p,n,o):
    q,b=H.zones(p); fur=smooth(.92,1.12,b+.25*(noise(q,(160,60,80),2)-.5))
    an=np.arctan2(q[:,0],q[:,2]+.02)*.09; z=np.zeros(len(p)); a,bb=strands(-q[:,1]-.8*q[:,2],an,z,1.2); k=.5*a+.4*bb+.42*(1-clump(-q[:,1]-.8*q[:,2],an,z))-.12
    x=f.mix(DARK,MID,smooth(.25,.62,k)); x=f.mix(x,TIP,.85*smooth(.60,.92,k))
    fur=fur*(np.abs(q[:,0])<.100); s=skin(p,n,o,vec(.135,.088,.074)); muz=smooth(1.0,.6,np.hypot(q[:,0]/.062,(q[:,1]+.058)/.046))*(q[:,2]>.05); s=f.mix(s,s*vec(1.75,1.55,1.45),.8*muz)
    s*= (1-.55*smooth(.004,.0,np.abs(q[:,1]-H.lip(q)))*(np.abs(q[:,0])<.046)*(q[:,2]>.05))[:,None]
    for m in (1,-1): e=np.hypot((q[:,0]-m*.0345)/.030,(q[:,1]-.006)/.021); s*=(1-.55*smooth(1.1,.6,e))[:,None]
    # aske: en bred stripe over øynene og tre fingre ned kinnet
    ash=smooth(.017,.012,np.abs(q[:,1]-.008+.10*q[:,0]**2*8)+.006*(noise(q,(120,500,120),2)-.3))*(q[:,2]>.03)
    fing=np.max([smooth(.0042,.0026,np.abs(q[:,0]-x-.10*q[:,1])+.003*(noise(q,(400,80,100),2)-.4))*smooth(-.060+.01*i,-.045,q[:,1])*smooth(.0,-.006,q[:,1]) for i,x in enumerate((.040,.052,.064))],0)*(q[:,2]>.02)
    paint=np.maximum(ash*.0,fing)
    c=f.mix(s,x,fur); band=ash*(1-.0*fur)*smooth(.0,.3,noise(q,(90,300,90),2)-.12)
    c=f.mix(c,vec(.62,.58,.50)*(.75+.4*noise(q,90,2))[:,None],np.maximum(.86*band,.9*paint)*(o>.3))
    sc=smooth(.0022,.0008,np.abs(q[:,0]+.030+.35*(q[:,1]-.01))+.001*noise(q,200))*smooth(-.040,-.030,q[:,1])*smooth(.052,.044,q[:,1])*(q[:,2]>.03); c=f.mix(c,vec(.40,.22,.19),.95*sc)
    return c*(o**1.05*(.82+.22*smooth(-1,1,n[:,1])))[:,None]
c=H.at; hb=(c-.170,c+.235)
d,co,n,_=part('hode',headf,headc,*hb,.0030,8000,1024)
def hk(p):
    q,b=H.zones(p); return smooth(1.12,1.35,b)*(np.hypot(np.abs(q[:,0])-.110,q[:,1]-.006)>.048)*(q[:,1]>-.10)
def hw(p):
    q=H.loc(p); l=np.stack([np.sign(q[:,0])*.35*smooth(0,.05,np.abs(q[:,0])),-.55+.9*smooth(.05,.11,q[:,1]),-np.ones(len(q))*.9],1); return l@H.R.T
def hl(p): q=H.loc(p); return .030+.040*np.exp(-(q[:,0]/.03)**2)*smooth(.05,.10,q[:,1])+.030*smooth(-.01,-.06,q[:,1])
tufts(d,420,hk,hw,hl,lambda p:hl(p)*.36,lift=.42,gap=.0125,seed=4)
part('oye',EyeShape(H),eye_colour(H,(.80,.40,.06),(.10,.05,.02),gaze=(-.0005,.0002),white=(.20,.125,.08)),c-.13,c+.13,.0035,700,256)
# klær og utstyr
up=unit(F.J['neck']-F.J['pelvis'])
def strap_d(p):  # reim på skrå over brystet
    k=V(.62,.78,0.); k/=np.linalg.norm(k); return np.abs((p-V(0,.91,0))@V(.60,.80,0))
def wear(p):
    b=F.smoothbody(p)
    st=np.maximum(np.abs(b-.017)-.0075,strap_d(p)-.026); st=np.where(p[:,1]<1.13,st,9)
    folds=.006*np.sin(np.arctan2(p[:,0],p[:,2])*13+3*noise(p,9))*smooth(.64,.52,p[:,1])
    ang=np.arctan2(p[:,0],p[:,2]); hem=.475+.030*np.sin(ang*3+1)+.045*(noise(np.stack([ang*7,ang*0,ang*0],1),1,2)-.5)
    q=p.copy(); core=tube(p,[(.015,.72,-.03),(.015,.46,-.01)],(.130,.196)); lo=np.maximum(np.minimum(b-.016,core)-.004+folds,np.maximum(p[:,1]-.695,hem-p[:,1]))
    lo=np.maximum(lo,-(np.minimum(b-.016,core)+.006+folds)) if False else lo
    belt=np.maximum(b-.034,np.abs(p[:,1]-.680-.05*p[:,0])-.021); belt=np.maximum(belt,-b)
    d=np.minimum(join(-(-lo),st,.004),belt)
    A,B_=F.J['elL'],F.J['wrL']
    for a in 'LR':
        A,B_=F.J['el'+a],F.J['wr'+a]; v=unit(B_-A); t=(p-A)@v/np.linalg.norm(B_-A); r=np.linalg.norm(p-A-((p-A)@v)[:,None]*v,axis=1)
        w=np.minimum(F.arm(p,a),r-.056)-.019-.004*np.abs(np.sin(t*21+np.arctan2(p[:,0]-A[0],p[:,2]-A[2])*.5)); d=np.minimum(d,np.maximum(w,np.abs(t-.66)-.21))
    pouch=rbox((p-V(.158,.615,.040))@rot(yaw=50,roll=-6),(.045,.050,.028),.016); return np.minimum(d,pouch)
def wearc(p,n,o):
    b=F.smoothbody(p); g=noise(p,26,3); fine=noise(p,(210,210,210),2)
    hide=f.mix(vec(.135,.070,.036),vec(.33,.19,.10),.6*g+.4*fine)
    arm=(np.abs(p[:,0])>.255)&(np.linalg.norm(p-F.J['shR'],axis=1)>.20); wrap=f.mix(vec(.20,.155,.11),vec(.46,.38,.27),.5*g+.5*noise(p,(60,420,60),2)); hide=f.mix(hide,wrap,arm*1.)
    belt=(np.abs(p[:,1]-.680-.05*p[:,0])<.022)&~arm; st=(strap_d(p)<.027)&(p[:,1]>.71)&~arm
    lea=f.mix(vec(.050,.026,.018),vec(.15,.080,.046),.5*g+.5*fine); c=f.mix(hide,lea,(belt|st)*1.)
    edge=np.where(st,strap_d(p)/.026,np.where(belt,np.abs(p[:,1]-.680-.05*p[:,0])/.021,0)); c=f.mix(c,vec(.42,.27,.15),.6*smooth(.80,.97,edge))
    s=smooth(.0022,.0012,np.abs(edge*.024-.017))*((p[:,1]*90+p[:,0]*90)%1<.6)*(st|belt); c=f.mix(c,vec(.62,.52,.36),.8*s)
    pouch=rbox((p-V(.158,.615,.040))@rot(yaw=50,roll=-6),(.045,.050,.028),.016)<.003; c=f.mix(c,lea*1.5,pouch*1.)
    low=smooth(.52,.46,p[:,1])*~arm; c=c*(1-.35*low)[:,None]
    return c*(o**1.2*(.8+.25*smooth(-1,1,n[:,1])))[:,None]
d,co,n,_=part('klaer',wear,wearc,(-.52,.38,-.34),(.52,1.18,.40),.0050,7500,1024)
# spydet, tenner på snor og fjær
sx,sz=grip[0],grip[2]
def spear(p):
    w=.006*np.sin(p[:,1]*7)+.003*np.sin(p[:,1]*19); q=p-V(sx,0,sz)-np.stack([w,w*0,w*.6],1)
    sh=np.maximum(np.hypot(q[:,0],q[:,2])-.0135-.003*smooth(.012,.0,np.abs((q[:,1]+.03)%.235-.03)),np.maximum(q[:,1]-1.60,.01-q[:,1]))
    y=q[:,1]-1.56; wd=.040*smooth(-.01,.07,y)*(1-np.clip((y-.06)/.22,0,1))**.75+.002; chip=.006*(noise(p,(55,55,55),1)-.5)
    bl=np.maximum(np.abs(q[:,0]+.0)/1.0-wd+chip,np.abs(q[:,2])-.013*(1-np.abs(q[:,0])/np.maximum(wd,.004)*.85)+chip*.4); bl=np.maximum(bl*.7,np.maximum(-y,y-.285))
    lash=np.maximum(np.hypot(q[:,0],q[:,2])-.0195-.002*np.sin(q[:,1]*620),np.abs(q[:,1]-1.545)-.045)
    d=np.minimum(np.minimum(sh,bl),lash)
    for i,(dx,l) in enumerate(((.028,.15),(-.030,.19),(.010,.23))):
        fe=q-V(dx*.6,1.50-l*.5,.022); fe[:,0]-=(-(fe[:,1]-l*.5))*dx*2.2; d=np.minimum(d,ball(fe,(0,0,0),(.013,l*.55,.0035)))
    # tenner på snor rundt halsen
    return d
CH=[]
for i in range(9):
    a=(i-4)/4*1.02; CH.append((a,.050+.018*(i%2)))
def neck(p):
    b=F.smoothbody(p)
    line=[]; d=np.full(len(p),9.,np.float32)
    pts=[]
    for i in range(23):
        a=(i-11)/11*1.45; y=1.085-.125*cos(a*1.05); dr=V(sin(a),0,cos(a)); r=np.linspace(.03,.30,120); s_=F.smoothbody(V(0,y,.03)+r[:,None]*dr); k=np.argmax(s_>.020); pts.append(V(0,y,.03)+r[k]*dr)
    d=tube(p,pts,[.0045]*23)
    for j,i in enumerate(range(3,20,2)):
        q=pts[i]; o=unit(V(q[0],0,q[2])); L=.034+.020*(j%2)+(.022 if j==4 else 0); d=np.minimum(d,tube(p,[q,q+V(0,-L*.5,0)+o*.008,q+V(0,-L,0)+o*.004],(.0095,.0078,.0012)))
    return d
def props(p): return np.minimum(spear(p),neck(p))
def propc(p,n,o):
    q=p-V(sx,0,sz); isn=neck(p)<spear(p); y=q[:,1]
    wood=f.mix(vec(.17,.085,.040),vec(.42,.26,.13),.6*noise(p,(190,9,190),3)+.4*noise(p,40)); wood=f.mix(wood,vec(.07,.035,.02),smooth(.010,.0,np.abs((y+.03)%.235-.03)))
    st=f.mix(vec(.025,.030,.045),vec(.16,.19,.24),noise(p,(50,50,50),2)**1.3); w=.040*(1-np.clip((y-1.62)/.22,0,1))**.75; st=f.mix(st,vec(.62,.68,.74),.8*smooth(.55,.98,np.abs(q[:,0])/np.maximum(w,.004)))
    cord=f.mix(vec(.25,.17,.10),vec(.62,.50,.34),.5+.5*np.sin(y*620))
    c=np.where((y>1.592)[:,None],st,wood); c=np.where((np.abs(y-1.545)<.048)[:,None]&(np.hypot(q[:,0],q[:,2])<.024)[:,None],cord,c)
    fe=(y<1.50)&(y>1.22)&(np.hypot(q[:,0],q[:,2])>.0185); red=f.mix(vec(.09,.22,.21),vec(.16,.46,.42),noise(p,(60,300,60),2)); red=f.mix(red,vec(.80,.76,.64),smooth(1.33,1.27,y)); c=np.where(fe[:,None],red,c)
    bone=f.mix(vec(.50,.40,.27),vec(.90,.84,.70),noise(p,(60,20,60),2)); cordn=np.zeros_like(bone)+vec(.06,.035,.025)
    c=np.where(isn[:,None],bone,c); return c*(o**.9*(.8+.25*smooth(-1,1,n[:,1])))[:,None]
part('ting',props,propc,(-.56,.0,-.25),(.32,1.88,.52),.0040,5200,1024)
save('a')
