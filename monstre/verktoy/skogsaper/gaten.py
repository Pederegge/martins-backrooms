from felles import *
start()
J=dict(pelvis=(-.030,.66,-.03),belly=(-.022,.81,-.010),chest=(0,.985,-.005),neck=(.004,1.135,.035),head=(.0,1.24,.055),
 shL=(.215,1.065,-.005),elL=(.375,.860,-.095),wrL=(.262,.665,.045),shR=(-.220,1.085,.005),elR=(-.385,.900,-.060),wrR=(-.400,.905,.165),
 hipL=(.090,.63,-.02),knL=(.165,.365,.060),anL=(.205,.105,.015),hipR=(-.140,.64,-.03),knR=(-.150,.360,.000),anR=(-.150,.105,-.060))
F=Fig(J,dict(bulk=.93,waist=.88,pec=.8,arm=.98,delt=.95,fore=1.05,leg=.92))
hL=Hand(J['wrL'],(-.45,-.88,.05),(-.95,.4,-.1),1,curl=.30,size=1.22,thumb=.2)
hR=Hand(J['wrR'],(.02,-.42,.90),(0,-.9,-.4),-1,curl=(.75,.8,.8,.85),spread=.5,size=1.30,thumb=.35)
H=Head((0.010,1.290,.090),rot(yaw=-10,pitch=2,roll=-7),1.42,tilt=.16,up=.20,low=-.46,curve=5.0,smirk=.20,brow=.0220,browdrop=.006,muz=(.058,.042,.064),muzz=.082,wide=.050,eyer=.0235,eyex=.0375,cheek=1.12,grin=1.0,cockL=.30,cockR=-.12,ear=(.036,.046),earpos=(.112,.006,-.006),jaw=.96)
def bare(p):
    b=np.zeros(len(p),np.float32)
    for h in (hL,hR): q=h.loc(p); b=np.maximum(b,smooth(-.012,.020,q[:,1]+.02*(noise(p,60)-.5))*(np.linalg.norm(q,axis=1)<.27)*(h(p)<.02))
    return b
def shirt(p,w): return ((w!=2)&(w!=4)&(w!=1)&(w!=3))*smooth(1.115,1.10,p[:,1]-.25*np.abs(p[:,0]))*1.
def body(p):
    d=F.smoothbody(p); d=join(join(d,hL(p),.02),hR(p),.02)
    t,an,D,w,T=F.flow(p); s=shirt(p,w); fur=(1-bare(p))*(1-s)
    hid=((w==1)|(w==3))*(T<1.72)+((w==2)|(w==4))*(p[:,1]>.33); fur=fur*(1-hid)
    return d+hid*.012-fur*.004-s*.008-s*.003*np.sin(p[:,1]*70+4*noise(p,8))+fur*.013*clump(t,an,w)*.8
DARK,MID,TIP=vec(.065,.030,.024),vec(.26,.105,.050),vec(.58,.29,.12)
def ramp(k): return f.mix(f.mix(DARK,MID,smooth(.22,.55,k)),TIP,.85*smooth(.58,.90,k))
def furc(p):
    t,an,D,w,T=F.flow(p); a,b=strands(t,an,w); c=clump(t,an,w); return ramp(.45*a+.32*b+.45*(1-c)-.10)
SK=vec(.33,.205,.165)
def skin(p,base=SK): return f.mix(base*.78,base*1.22,.55*noise(p,30,2)+.45*noise(p,(70,240,70),2))
def light(c,o,n,k=1.1): return c*(o**k*(.80+.25*smooth(-1,1,n[:,1])))[:,None]
def bodyc(p,n,o):
    c=furc(p); b=bare(p); w=F.flow(p)[3]; s=skin(p,vec(.20,.125,.105)); na=np.minimum(hL.nails(p),hR.nails(p)); s=f.mix(s,vec(.42,.32,.28),smooth(.002,-.001,na)*(np.minimum(hL(p),hR(p))<.01))
    c=f.mix(c,s,b); sh=shirt(p,w); c=f.mix(c,vec(.86,.83,.76)*(.92+.12*noise(p,(300,300,300)))[:,None],sh)
    # trykk på skjorta: et lyn
    x,y=p[:,0]-.0,p[:,1]-.935; z=np.where(y>0,np.abs(x-.10*y-.004)-.016,np.abs(x-.10*y+.010)-.016*(1+y/.06)); c=f.mix(c,vec(.90,.62,.05),sh*(p[:,2]>0)*smooth(.001,-.001,z)*(np.abs(y)<.058))
    return light(c,o,n)
B=((-.56,.05,-.34),(.56,1.30,.46))
d,co,n,_=part('kropp',body,bodyc,*B,.0060,9000,2048)
def keep(p):
    t,an,D,w,T=F.flow(p); leg=((w==2)|(w==4)); return (1-bare(p))*(1-shirt(p,w))*np.where(leg,(p[:,1]<.31)&(p[:,1]>.12),(p[:,1]>1.07)|((np.abs(p[:,0])>.24)&(T>1.70)))
tufts(d,260,keep,lambda p:F.flow(p)[2],.045,.018,lift=.35,gap=.014)
# hodet: korte sider, langt hår bakover
def hairz(q): return smooth(.066,.050,np.abs(q[:,0]))*smooth(.030,.060,q[:,1])
def headf(p):
    q,b=H.zones(p); fur=smooth(.98,1.22,b)*(np.abs(q[:,0])<.098); d=H(p); an=np.arctan2(q[:,0],q[:,2]+.02)*.09; c=clump(-q[:,1]-.8*q[:,2],an,np.zeros(len(p)))
    return d-fur*(.003+.016*hairz(q))+fur*.007*c*.8
def headc(p,n,o):
    q,b=H.zones(p); fur=smooth(.94,1.10,b+.2*(noise(q,(160,60,80),2)-.5)); an=np.arctan2(q[:,0],q[:,2]+.02)*.09; z=np.zeros(len(p)); a,bb=strands(-q[:,1]-.8*q[:,2],an,z,1.2); k=.45*a+.35*bb+.45*(1-clump(-q[:,1]-.8*q[:,2],an,z))-.10
    x=ramp(k); side=(1-hairz(q)); x=f.mix(x,vec(.60,.46,.28)*(.45+.95*np.clip(k,0,1))[:,None],.85*hairz(q)*smooth(.055,.075,q[:,1])); x=x*(1-.42*side*smooth(.0,.02,q[:,1])*smooth(.05,.0,q[:,2]))[:,None]
    line=np.min([np.abs(q[:,1]-.040-.30*q[:,2]-j) for j in (0,.013)],0); x=f.mix(x,DARK*.55,.9*smooth(.0024,.0014,line)*(np.abs(q[:,0])>.055)*(q[:,2]<.045)*(q[:,2]>-.055))  # to barberte striper
    s=skin(p); muz=smooth(1.05,.7,np.hypot(q[:,0]/.064,(q[:,1]+.056)/.046))*(q[:,2]>.05); s=f.mix(s,vec(.60,.41,.32)*(.92+.16*noise(q,60,2))[:,None],.85*muz)
    ch=np.hypot((np.abs(q[:,0])-.050)/.022,(q[:,1]+.018)/.016); s=f.mix(s,vec(.48,.20,.16),.30*smooth(1.2,.1,ch))
    L=H.lip(q); wd=np.abs(q[:,0])<.051; op=smooth(-.006,.020,q[:,0])*.0095*smooth(.050,.036,np.abs(q[:,0])); inside=(np.abs(q[:,1]-L+op*.5)<op*.5+.0006)&(op>.0012)&(q[:,2]>.05); s*=(1-.7*smooth(.0045,.0008,np.abs(q[:,1]-L+op*.5)-op*.5)*wd*(q[:,2]>.05))[:,None]
    teeth=vec(.93,.89,.78)*(1-.45*smooth(.0014,.0005,np.abs((q[:,0]*100+.25)%.95-.475)/100*1.))[:,None]; s=np.where(inside[:,None],teeth*(np.clip(o,.62,1)/np.maximum(o,.12))[:,None],s)
    for m in (1,-1): e=np.hypot((q[:,0]-m*.0375)/.032,(q[:,1]-.006)/.024); s*=(1-.30*smooth(1.1,.6,e))[:,None]
    nos=np.hypot(q[:,0]/.024,(q[:,1]+.020)/.012); s=f.mix(s,s*vec(.55,.42,.42),smooth(1.1,.7,nos)*(q[:,2]>.10))
    fur=fur*(np.abs(q[:,0])<.098); c=f.mix(s,x,fur)
    for m in (1,-1):  # tydelige bryn
        by=.0385+(.0075 if m>0 else -.0050)+.16*(np.abs(q[:,0])-.036)*(1 if m>0 else 1.6)-6*(np.abs(q[:,0])-.040)**2; br=smooth(.0062,.0044,np.abs(q[:,1]-by)+.002*(noise(q,(300,90,90))-.5))*(q[:,0]*m>.010)*(q[:,0]*m<.068)*(q[:,2]>.03); c=f.mix(c,DARK*.42,.95*br)
    pl=(np.abs((q[:,0]+.052)*.9+(q[:,1]+.016)*.42)<.0140)&(np.abs(-(q[:,0]+.052)*.42+(q[:,1]+.016)*.9)<.0050)&(q[:,2]>.02); c=f.mix(c,vec(.90,.80,.62),.95*pl)   # plaster
    return light(c,o,n,.95)
c=H.at; d,co,n,_=part('hode',headf,headc,c-.205,c+.262,.0033,8500,1024)
def hk(p): q,b=H.zones(p); return (np.hypot(np.abs(q[:,0])-.112,q[:,1]-.006)>.052)*hairz(q)*1.+.55*(smooth(-.01,-.05,q[:,1])*smooth(1.15,1.35,b)*(q[:,1]>-.09)*(np.abs(q[:,0])>.05)*(np.abs(q[:,0])<.092))
def hw(p):
    q=H.loc(p); top=hairz(q)[:,None]; l=np.stack([.55+q[:,0]*2,.55+.7*smooth(-.02,.06,q[:,2]),-np.ones(len(q))],1)*top+(1-top)*V(0,-.7,-.7)+0*l_ if False else np.stack([.55+q[:,0]*2,.55+.7*smooth(-.02,.06,q[:,2]),-np.ones(len(q))],1)*top+(1-top)*V(0,-.7,-.7); return l@H.R.T
def hl(p): q=H.loc(p); return .036+.062*hairz(q)*smooth(-.08,.04,q[:,2])
tufts(d,300,hk,hw,hl,lambda p:hl(p)*.38,lift=.55,gap=.015,seed=4,tip=1.9,tipc=(1.15,1.25,1.35))
part('oye',EyeShape(H),eye_colour(H,(.88,.50,.08),(.13,.06,.02),gaze=(-.0010,-.0012),white=(.70,.62,.50),pup=.0056,ir_=1.28),c-.15,c+.15,.0036,800,256)
# jakke, bukse
tone=[vec(.028,.120,.135),vec(.93,.66,.06),vec(.80,.76,.66),vec(.050,.052,.066)]
def tarm(p,a):
    A,B_=F.J['el'+a],F.J['wr'+a]; v=B_-A; return (p-A)@v/(v@v)
def jac(p):
    y=p[:,1]; base=join(F.torso(p),mus(p,(-.02,.73,-.01),(-.01,.98,-.01),.150,1.05),.05)
    ang=np.arctan2(p[:,0],p[:,2]); fold=.0045*np.sin(y*62+2.2*np.sin(ang*2)+5*noise(p,7))*smooth(1.02,.88,y)
    d=base-.022+fold; op=np.where(p[:,2]>-.02,.036+.16*smooth(.72,1.12,y)*.45,-1); d=np.maximum(d,.690-y); d=np.maximum(d,(y-1.120+.10*p[:,2]))
    d=join(np.maximum(d,-(np.abs(p[:,0]+.012)-op)*-1*-1) if False else np.maximum(d,op-np.abs(p[:,0]+.012)),np.full(len(p),9.),.01)
    for a in 'LR':
        s=F.arm(p,a); t=tarm(p,a); T=F.flow(p)[4]; ab=np.linalg.norm(p-F.J['el'+a],axis=1); fo=.0065*np.sin(ab*88+3*noise(p,9)+np.where(t>0,0,1.5))*smooth(.22,.05,ab)
        d=join(d,np.maximum(s-.021+fo,t-.80),.022)
        cu=np.maximum(s-.024-.0016*np.sin(np.arctan2(p[:,0]-F.J['wr'+a][0],p[:,2]-F.J['wr'+a][2])*26),np.abs(t-.83)-.085); d=np.minimum(d,cu)
    rib=np.maximum(np.maximum(base-.025-.0016*np.sin(ang*70),np.abs(y-.700)-.026),op-.002-np.abs(p[:,0]+.012)); d=np.minimum(d,rib)
    pts=[];
    for i in range(17):
        a_=(i-8)/8*2.55+pi; pts.append(V(.094*sin(a_)+.002,1.128+.022*cos(a_-pi)*1.-.018*(abs(i-8)>6),.018+.098*cos(a_)))
    return np.minimum(d,tube(p,pts,[.020]*17))
def trous(p):
    d=np.full(len(p),9.,np.float32); y=p[:,1]
    for a in 'LR':
        A,B_,C=F.J['hip'+a],F.J['kn'+a],F.J['an'+a]; s=join(F.leg(p,a),tube(p,[A,B_,B_+(C-B_)*.35],(.098,.080,.076)),.02); fo=.006*np.sin(y*75+3*np.sin(np.arctan2(p[:,0]-B_[0],p[:,2]-B_[2]))+4*noise(p,8))
        e=np.maximum(s-.012+fo,.285+.05*(p[:,2]-B_[2])-y); e=np.minimum(e,np.maximum(s-.019,np.abs(y-.295-.05*(p[:,2]-B_[2]))-.014)); d=join(d,e,.02)
        m=1 if a=='L' else -1; k=A*.42+B_*.58+V(m*.092,0,.004); d=join(d,rbox((p-k)@rot(yaw=m*82,roll=0),(.050,.055,.016),.010),.006); d=np.minimum(d,rbox((p-k-V(m*.012,.040,0))@rot(yaw=m*82),(.053,.017,.010),.007))
    hip=np.maximum(join(F.torso(p),mus(p,J['pelvis'],V(*J['pelvis'])+V(0,.05,0),.13,1.2),.04)-.012,np.maximum(y-.735,.55-y)); return join(d,hip,.03)
def shoe(p,a):
    m=1 if a=='L' else -1; an=F.J['an'+a]; d_=unit(V(.38 if m>0 else -.22,0,1)); R=np.stack([np.cross(V(0,1,0),d_),V(0,1,0),d_],1); q=(p-V(an[0],0,an[2]))@R; return q
def shoes(p):
    d=np.full(len(p),9.,np.float32)
    for a in 'LR':
        q=shoe(p,a); w=.060-.010*smooth(.04,-.05,q[:,2]); sole=join(rbox(q-V(0,.022,.052),(.058,.021,.140),.018),ball(q,(0,.030,.150),(.062,.030,.055)),.012); sole=np.maximum(sole,.0-q[:,1])
        sole=sole+.0022*(np.sin(q[:,2]*230)>.2)*(q[:,1]<.022)
        up_=join(ball(q,(0,.052,.125),(.056,.046,.072)),tube(q,[(0,.070,-.030),(0,.075,.050),(0,.062,.110)],(.050,.050,.044)),.03); up_=join(up_,tube(q,[(0,.07,-.022),(0,.150,-.018)],(.050,.052)),.03); up_=np.maximum(up_,.036-q[:,1]); up_=np.maximum(up_,q[:,1]-.165)
        up_=np.maximum(up_,-tube(q,[(0,.14,-.018),(0,.20,-.018)],(.034,.038)))
        lace=np.full(len(p),9.,np.float32)
        for i in range(5):
            y,z=.158-.019*i-.0035*i*i*.5,.035+.019*i; lace=np.minimum(lace,tube(q,[(-.026,y-.012,z),(0,y,z+.006),(.026,y-.012,z)],(.0052,)*3))
        tong=np.maximum(ball(q,(0,.150,.032),(.030,.052,.014)),-9); d=np.minimum(d,np.minimum(np.minimum(sole,up_),np.minimum(lace,tong)))
    return d
def cloth(p): return np.minimum(np.minimum(jac(p),trous(p)),shoes(p))
def clothc(p,n,o):
    y=p[:,1]; j,t,s=jac(p),trous(p),shoes(p); g=noise(p,24,3); w=noise(p,(330,330,330),2); teal,yel,cre,blk=tone
    J_=teal*(.62+.75*g*1.0+.25*w)[:,None]; 
    ang=np.arctan2(p[:,0],p[:,2]); 
    for a in 'LR':
        k=tarm(p,a); arm=F.arm(p,a)<.04; m=1 if a=='L' else -1; far=np.abs(p[:,0])>.232-.05*(y<.9); J_=np.where((arm&far&(p[:,0]*m>0))[:,None],cre*(.72+.45*g+.15*w)[:,None],J_)
        cu=arm&(np.abs(k-.83)<.088)&(p[:,0]*m>0); st=np.abs(((k-.83)/.085+1)%.9-.45)<.14; J_=np.where(cu[:,None],np.where(st[:,None],yel,teal*.75),J_)
    hem=(y<.728)&(np.abs(p[:,0])<.25); J_=np.where(hem[:,None],np.where((np.abs(y-.700)<.0062)[:,None],yel,teal*.75),J_); col=(y>1.105)&(np.hypot(p[:,0],p[:,2]-.018)<.125); J_=np.where(col[:,None],np.where((np.abs(y-1.133-.02*np.cos(ang+pi))<.005)[:,None],yel,teal*.8),J_)
    zip_=np.abs(np.abs(p[:,0]+.012)-(.036+.16*smooth(.72,1.12,y)*.45)); J_=np.where(((zip_<.006)&(p[:,2]>.05)&(y<1.10))[:,None],np.where(((y*160)%1<.55)[:,None],vec(.75,.70,.55),vec(.10,.10,.10)),J_)
    # merket på ryggen: et ape-øye i en sirkel, og ett lite på brystet
    r=np.hypot(p[:,0]+.004,y-.945); bk=p[:,2]<-.05; J_=np.where((bk&(r<.098))[:,None],yel*(.85+.2*g)[:,None],J_); J_=np.where((bk&(r<.086))[:,None],vec(.03,.035,.045),J_); x=p[:,0]+.004; Y=y-.945
    eye=np.maximum(np.hypot(x,Y-.045)-.076,np.hypot(x,Y+.045)-.076); J_=np.where((bk&(eye<0))[:,None],cre,J_); J_=np.where((bk&(np.hypot(x,Y)<.026))[:,None],vec(.86,.22,.08),J_); J_=np.where((bk&(np.hypot(x/.45,Y)<.018))[:,None],vec(.02,.02,.02),J_)
    r2=np.hypot(p[:,0]-.118,y-.985); J_=np.where(((p[:,2]>.0)&(r2<.021))[:,None],yel,J_); J_=np.where(((p[:,2]>.0)&(r2<.012))[:,None],vec(.86,.22,.08),J_)
    T=blk*(.65+.7*g+.25*w)[:,None]; seam=np.abs(np.abs(p[:,0]+.02)-.20)<.002; T=f.mix(T,yel,.9*(np.abs(y-.295)<.003))
    S=np.zeros((len(p),3),np.float32)+cre*1.08; 
    for a in 'LR':
        q=shoe(p,a); me=(np.abs(q[:,0])<.075)&(q[:,1]<.21)&(q[:,2]>-.09)&(q[:,2]<.215); c_=np.zeros((len(p),3),np.float32)+cre*1.05; sw=(np.abs(q[:,0])>.030)&(np.abs(q[:,1]-.050-.35*(.115-q[:,2])-.02)<.0135)&(q[:,2]>-.03)&(q[:,2]<.12); c_=np.where(sw[:,None],vec(.86,.22,.08),c_); he=(q[:,2]<-.030)&(q[:,1]>.045); c_=np.where(he[:,None],teal*1.25,c_); toe=(q[:,2]>.120)&(q[:,1]>.040); c_=np.where(toe[:,None],teal*1.25,c_); c_=np.where((q[:,1]>.150)[:,None],yel,c_)
        c_=np.where((q[:,1]<.040)[:,None],vec(.93,.90,.82),c_); c_=np.where((q[:,1]<.013)[:,None],yel,c_); la=(np.abs(q[:,0])<.030)&(q[:,2]>.02)&(q[:,2]<.125)&(q[:,1]>.07); c_=np.where(la[:,None],np.where((((q[:,2]-.026)/.019)%1<.55)[:,None],vec(.95,.93,.88),teal*.6),c_); S=np.where(me[:,None],c_*(.86+.2*noise(q,40,3)-.25*smooth(.03,.0,q[:,1])*noise(q,22))[:,None],S)
    c=np.where((s<np.minimum(j,t))[:,None],S,np.where((t<j)[:,None],T,J_)); return light(c,o,n,1.15)
part('klaer',cloth,clothc,(-.50,-.005,-.30),(.52,1.19,.32),.0050,15000,2048)
# hodetelefoner rundt halsen og brettet
hw_=hR.w+hR.R@V(0,.075,.030)
BR=rot(yaw=10,roll=-3); BC=V(-.415,.435,.255)
def board(p):
    q=(p-BC)@BR; y=q[:,1]; bend=.045*smooth(.26,.44,np.abs(y))**1.3; hx=.105*np.clip(1-smooth(.31,.445,np.abs(y))**2.2,0,1)**.5+.001
    dk=np.maximum(np.maximum(np.abs(q[:,2]+bend-.02)-.0075,np.abs(q[:,0])-hx),np.abs(y)-.435)*.8
    d=dk
    for s in (1,-1):
        d=np.minimum(d,rbox(q-V(0,s*.265,-.024+.02),(.030,.026,.020),.008)); d=np.minimum(d,tube(q,[(-.085,s*.265,-.036),(.085,s*.265,-.036)],(.0085,.0085)))
        for m in (1,-1): e=q-V(m*.090,s*.265,-.036); d=np.minimum(d,np.maximum(np.hypot(e[:,1],e[:,2])-.029,np.abs(e[:,0])-.019)-.003)
    return d
def phones(p):
    d=np.full(len(p),9.,np.float32); pts=[V(.112*sin(a),1.150+.018*cos(a),.010-.118*cos(a)) for a in np.linspace(-2.1,2.1,15)]; d=tube(p,pts,[.0095]*15)
    for m in (1,-1): e=(p-V(m*.104,1.120,.082))@rot(yaw=m*32,pitch=-18); d=np.minimum(d,np.maximum(np.hypot(e[:,0],e[:,1])-.041,np.abs(e[:,2]-.008)-.019)-.005); d=np.minimum(d,np.maximum(np.hypot(e[:,0],e[:,1])-.026,np.abs(e[:,2]-.032)-.005)-.002)
    return d
def props(p): return np.minimum(board(p),phones(p))
def propc(p,n,o):
    q=(p-BC)@BR; y=q[:,1]; g=noise(q,(50,6,50),3); wood=f.mix(vec(.42,.24,.12),vec(.76,.52,.30),g); under=q[:,2]<-.0; 
    art=np.where((np.abs(((q[:,0]*.9+y*.75)*7.5)%1-.5)<.25)[:,None],vec(.028,.150,.165),vec(.92,.64,.06)); eye=np.maximum(np.hypot(q[:,0],y-.055)-.098,np.hypot(q[:,0],y+.055)-.098); art=np.where((eye<.010)[:,None],vec(.03,.035,.045),art); art=np.where((eye<0)[:,None],vec(.88,.84,.74),art); r=np.hypot(q[:,0],y); art=np.where((r<.036)[:,None],vec(.86,.22,.08),art); art=np.where((np.hypot(q[:,0]/.45,y)<.026)[:,None],vec(.02,.02,.02),art)
    scr=smooth(.60,.68,noise(q,(38,150,38),3)); art=f.mix(art,wood,.85*scr); grip=vec(.05,.05,.055)*(.7+.8*noise(q,400))[:,None]
    side=np.abs(n@BR[:,2])<.5; c=np.where((n@BR[:,2]>0)[:,None],art,grip); c=np.where(side[:,None],wood*np.where((np.abs(((q[:,2])*330)%2-1)<.5),.8,1.15)[:,None],c)
    hub=(board(p)<.004)&(np.abs(np.abs(y)-.265)<.036)&(q[:,2]<-.004+.0); c=np.where((hub&(np.abs(q[:,0])>.066))[:,None],vec(.90,.86,.74),c); c=np.where((hub&(np.abs(q[:,0])<=.066))[:,None],vec(.34,.35,.38),c)
    ph=phones(p)<board(p); e=np.min([np.hypot(*(((p-V(m*.104,1.120,.082))@rot(yaw=m*32,pitch=-18))[:,:2].T)) for m in (1,-1)],0); pc=np.zeros_like(c)+vec(.055,.058,.07); pc=np.where((e<.047)[:,None],vec(.90,.86,.76),pc); pc=np.where((e<.030)[:,None],vec(.86,.22,.08),pc); c=np.where(ph[:,None],pc,c)
    return light(c,o,n,.9)
part('ting',props,propc,(-.56,-.01,-.16),(.20,1.20,.40),.0040,6500,1024)
save('b')
