C.log=[]; C.note=(w)=>{C.log.push(T.t.toFixed(1)+' '+w);};
C.storm=(skill=1)=>{ let last='',blink=0,shot=0; T.each=(dt)=>{ const g=T.game,c=g.quest.chapter,r=g.quest.finale; if(!r?.steer){T.keys();return;}
  const st=r.stage+(r.stage==='start'?r.step:'')+(r.limbs?' arm'+r.left+' hode'+r.skull:'')+' skrog'+r.hull+' rak'+r.gun.load+(r.wave?' bølge':'')+(r.chase?' '+r.chase.part:''); if(st!==last){C.note(st+' z'+r.z.toFixed(0));last=st;}
  if(r.stage==='start'){ const part=['tank','choke','cord','gas'][r.step]; const p=r.spot(part); T.face(p.x,p.z,p.y); blink+=dt; if(part==='cord'){ if(blink%0.7<0.3) T.keys('Space'); else T.keys(); } else T.keys('Space'); return; }
  if(r.stage!=='fart'){T.keys();return;}
  // styring: velg sida med lavest fare
  const a=r.attack; let best=r.side,cost=1e9; for(let s=-16;s<=16;s+=1){ let k=Math.abs(s-r.side)*0.25+Math.abs(s)*0.05; for(const o of r.course){const p=o.mesh.position,d=r.z-p.z; if(o.hit||d<-3||d>34) continue; const gap=Math.abs(p.x-(r.home.x+s)); if(gap<o.r+1.6) k+=40*(1-d/45);} if(a.kind==='slag'&&!a.done&&Math.abs(s-a.x)<3) k+=60; if(a.kind==='syre'&&!a.done) for(const q of a.spots) if(Math.abs(s-q)<2.8) k+=50; const w=r.gun.owned?r.crateAt:r.raftAt; if(w) k+=Math.abs(w.x-r.home.x-s)*1.2; if(k<cost){cost=k;best=s;} }
  const d=best-r.side; const keys=[]; if(d>0.5) keys.push('KeyD'); if(d<-0.5) keys.push('KeyA'); T.keys(...keys);
  if(r.gun.owned&&r.gun.load&&!r.dead&&a.up>0.9){ let t=null; if(r.left){ const l=r.sores.filter((_,i)=>r.limbs[i]); t=l.sort((p,q)=>p.position.distanceTo(g.head)-q.position.distanceTo(g.head))[0].position; } else t=r.target.position; T.face(t.x,t.z,t.y+0.6); shot+=dt; if(shot>1.6/skill&&!(a.guard>0)){ shot=0; r.clicked=true; C.shots=(C.shots??0)+1; } }
  else if(r.gun.owned||!r.dead) T.face(r.x,r.z-30,2);
 }; };
C.wet=[];
