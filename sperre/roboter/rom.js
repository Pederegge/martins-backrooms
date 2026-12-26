// Fin rute rundt møbler. N.go({x,z},opts) som T.walk.
window.N={
 path(tx,tz){const g=T.game,b=g.bane,F=b.furniture,S=0.25;const k=(i,j)=>i*1000+j;const ok=(i,j)=>{const x=i*S,z=j*S;const cx=Math.floor(x/2),cy=Math.floor(z/2);if(!b.floorAt(cx,cy)||b.holeAt?.(cx,cy)||(b.isInside&&!b.isInside(x,z)))return false;if(F&&F.around(x,z).some(f=>F.constructor.distance(f,x,z)<0.3))return false;for(const[ax,az]of[[.3,0],[-.3,0],[0,.3],[0,-.3]])if(N.wall(x,z,x+ax,z+az))return false;return true;};
  const s=[Math.round(g.head.x/S),Math.round(g.head.z/S)],e=[Math.round(tx/S),Math.round(tz/S)];const from=new Map([[k(...s),null]]),q=[s],memo=new Map();const can=(i,j)=>{const m=k(i,j);if(!memo.has(m))memo.set(m,ok(i,j));return memo.get(m);};let end=null,best=1e9,bn=null;
  while(q.length){const c=q.shift();const d=Math.hypot(c[0]-e[0],c[1]-e[1]);if(d<best){best=d;bn=c;}if(d<=2){end=c;break;}for(const[a,bb]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]]){const n=[c[0]+a,c[1]+bb],m=k(...n);if(from.has(m)||!can(...n))continue;if(N.wall(c[0]*S,c[1]*S,n[0]*S,n[1]*S))continue;from.set(m,c);q.push(n);}}
  end=end||(best<8?bn:null);if(!end)return null;const o=[];for(let c=end;c;c=from.get(k(...c)))o.unshift({x:c[0]*S,z:c[1]*S});return o;},
 wall(ax,az,bx,bz){const b=T.game.bane;return b.wallsBetween(ax,az,bx,bz)>0;},
 async go(tx,tz,{run=true,near=0.4,limit=60,until}={}){const g=T.game,bane=g.bane,t0=T.t,before=T.each;let way=null,i=0,still=0,last=[g.head.x,g.head.z],stuck=0,hit=false,where=[],side=0;const stop=until&&new Function('game','return ('+until+')');
  T.each=(dt)=>{before?.(dt);if(g.trip||g.scare||g.stuck||g.light){way=null;T.keys();return;}if(Math.hypot(tx-g.head.x,tz-g.head.z)<near){hit=true;T.keys();return;}if(!way){way=N.path(tx,tz);i=0;if(!way){T.keys();return;}}
   while(i<way.length-1&&Math.hypot(way[i].x-g.head.x,way[i].z-g.head.z)<0.45)i++;const a=i<way.length-1?way[i]:Math.hypot(way.at(-1).x-g.head.x,way.at(-1).z-g.head.z)>0.4?way.at(-1):{x:tx,z:tz};still+=dt;side-=dt;if(still>1){if(Math.hypot(g.head.x-last[0],g.head.z-last[1])<0.3){stuck++;where.push(g.head.toArray().map(v=>+v.toFixed(1)).join());way=null;side=0.5;}last=[g.head.x,g.head.z];still=0;if(!way)return;}T.face(a.x,a.z);T.keys('KeyW',...(run?['ShiftLeft']:[]),...(side>0?[stuck%2?'KeyA':'KeyD']:[]));};
  const r=await T.run(limit,{until:()=>hit||g.bane!==bane||stop?.(g)});T.each=before;T.keys();return{ok:hit,t:r.t,stuck,where,noPath:!way&&!hit};}
};
N.secret=false;
N.wall=(ax,az,bx,bz)=>{const b=T.game.bane;if(!N.secret)return b.wallsBetween(ax,az,bx,bz)>0;const own=Object.hasOwn(b,'edge')?b.edge:null;const e=b.edge;b.edge=(...a)=>{const v=e.apply(b,a);return v===2?0:v;};try{return b.wallsBetween(ax,az,bx,bz)>0;}finally{if(own)b.edge=own;else delete b.edge;}};
// Rett fram til et sted på et dekk
N.to=async(x,z,{limit=12,near=0.35,run=false,jump=false,until}={})=>{const g=T.game,b=g.bane;let hit=false;const stop=until&&new Function('game','return ('+until+')');T.each=()=>{if(g.trip){T.keys();return;}if(Math.hypot(x-g.head.x,z-g.head.z)<near){hit=true;T.keys();return;}T.face(x,z);T.keys('KeyW',...(run?['ShiftLeft']:[]),...(jump?['KeyV']:[]));};const r=await T.run(limit,{until:()=>hit||g.bane!==b||stop?.(g)});T.each=null;T.keys();return[hit,r.t,g.head.toArray().map(v=>+v.toFixed(2)).join()];};
// Slenger seg: står ved kanten, venter på tauet, svinger og slipper mot målet
N.swing=async(tx,tz,{limit=25,out=1.5,fast=0.8,ropes=1}={})=>{const g=T.game,sec=g.quest.chapter??{falls:0},f0=sec.falls;let ph=0,grabs=[],n=0,air=0,lastS=null;T.each=(dt)=>{if(g.trip){T.keys();ph=3;return;}T.face(tx,tz);const L=g.slings;
 if(ph===0){T.keys('KeyV');if(L.held){ph=1;n++;lastS=L.held.sling;grabs.push(+T.t.toFixed(1));}}
 else if(ph===1){if(!L.held){ph=2;return;}const{speed,sling}=L.held;const dx=tx-g.head.x,dz=tz-g.head.z,d=Math.hypot(dx,dz)||1;const v=(speed.x*dx+speed.z*dz)/d;const past=((g.head.x-sling.top.x)*dx+(g.head.z-sling.top.z)*dz)/d;T.keys('KeyV');
  const more=n<ropes;let near=true;if(more){const o=L.list.find(s=>s!==sling&&Math.hypot(s.top.x-(sling.top.x+dx/d*5.6),s.top.z-(sling.top.z+dz/d*5.6))<1.5);near=o&&Math.hypot(o.end.x-g.head.x,o.end.z-g.head.z)<2.4;}
  const end=sling.rail?Math.hypot(sling.top.x-sling.rail.x,sling.top.z-sling.rail.z)<0.15:(past>out&&v>(more?1.2:fast)&&near);if(end){ph=more?4:2;air=0;T.keys();}}
 else if(ph===4){air+=dt;T.keys('KeyW',...(air>0.12?['KeyV']:[]));if(L.held){ph=1;n++;grabs.push(+T.t.toFixed(1));}}
 else {air+=dt;T.keys('KeyW',...(N.v&&air>0.35?['KeyV']:[]));}};
 const r=await T.run(limit,{until:()=>(ph===2||ph===3)&&!g.trip&&g.fallSpeed===0&&Math.abs(g.low-g.baseAt(g.head.x,g.head.z))<0.05&&!L_(g)});T.each=null;T.keys();return{ph,n,t:r.t,falls:sec.falls-f0,at:g.head.toArray().map(v=>+v.toFixed(2)).join()};};
window.L_=(g)=>g.slings?.held;
