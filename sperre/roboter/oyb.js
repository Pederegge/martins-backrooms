// Bot for øya: tar busken, nøklene, vennen og flukten til portalen. Unngår vaktenes syn slik et barn med radar ville gjort.
C.log=[]; C.note=(w)=>C.log.push(T.t.toFixed(1)+' '+w); C.taken=0; C.alarms=0; C.stand=0;
C.island=()=>{ const g=T.game,c=g.quest.chapter; C.c=c;
  if(C.crate!==false&&!c.owned) return {what:'busk',x:30.6,z:50.4,near:0.8};
  const head=g.head; const far=(p)=>Math.hypot(p.x-head.x,p.z-head.z);
  const n=c.gates.findIndex(q=>!q.open);
  if(n>=0) { const p=[...c.wanted].sort((a,b)=>far(a)-far(b))[0]; return {what:c.has(n)?'port':'nøkkel',x:p.x,z:p.z,near:c.has(n)?0.6:0.5}; }
  if(!c.cage.freed) return {what:'bur',x:c.cage.lock.at.x+Math.sin(c.cage.heading)*0.9,z:c.cage.lock.at.z+Math.cos(c.cage.heading)*0.9,near:0.7};
  return {what:'portal',x:c.portal.x,z:c.portal.z,near:0.4}; };
C.risk=(x,z)=>{ let k=0; for(const w of C.c?.guards??[]) { if(!w.up) continue; const d=Math.hypot(x-w.x,z-w.z); if(d>12) continue; const a=Math.abs(Math.atan2(Math.sin(Math.atan2(x-w.x,z-w.z)-w.heading),Math.cos(Math.atan2(x-w.x,z-w.z)-w.heading))); if(d<2.6) k+=8; if(a<0.8&&!w.bane.walls.some(()=>false)) k+=C.sees(w,x,z)?5:0; }
  for(const l of C.c?.lamps??[]) if(Math.hypot(x-l.spot.x,z-l.spot.z)<3.2) k+=4; return k; };
C.sees=(w,x,z)=>C.clear(w.bane,{x:w.x,y:w.y+1.65,z:w.z},{x,y:T.game.bane.earth(x,z)+0.75,z});
C.turnO=async(limit=10)=>{ const g=T.game,q=C.island(); if(!C.clear) C.clear=(await import('/verden/snik.js')).clear; const c=C.c; const from=T.t; let last='';
  const fails=C.stucks.length;
  if(q.what==='bur'&&Math.hypot(q.x-g.head.x,q.z-g.head.z)<0.9){ T.each=()=>{if(T.vr) C.vrHold(c.cage.lock.at); else {T.face(c.cage.lock.at.x,c.cage.lock.at.z,c.cage.lock.at.y);T.keys('Space');}}; await T.run(4,{until:()=>c.cage.freed}); T.each=null;T.keys(); return q.what+' holder '+c.cage.freed; }
  // vent hvis neste to sekunder er farlige
  if(!c.alarm&&C.careful!==false){ T.each=()=>{T.keys(...(C.crate!==false&&c.owned?['KeyC']:[]));}; const wait=()=>{ const p=C.path(q.x,q.z,null,{cost:C.risk,near:q.near}); C.way=p; if(!p) return true; return p.slice(0,9).every(s=>C.risk(s.x,s.z)<4); }; let n=0; while(g.bane.key==='oya'&&!wait()&&n++<12&&!c.alarm) await T.run(0.5); C.stand+=n*0.5; T.each=null; T.keys(); if(g.bane.key!=='oya') return 'videre'; } // porten kan føre deg videre mens du venter
  const r=await C.go(q.x,q.z,{near:q.near,limit:c.alarm?3:1.5,cost:C.risk,until:()=>g.trip});
  return q.what+' '+JSON.stringify(r); };
C.vrHold=(p)=>{ const g=T.game,d=T.vr.device,h=d.position; const w=g.camera.matrixWorld; const V=g.head.constructor; const v=new V(p.x-g.head.x,p.y-g.head.y,p.z-g.head.z).applyAxisAngle(new V(0,1,0),-g.body.rotation.y); T.vr.move({R:[h.x+v.x,h.y+v.y,h.z+v.z+0.05]}); };
C.flee=async()=>{ const g=T.game,c=C.c,h=g.head; C.fled=(C.fled??0)+1; let best=null,cost=1e9; for(let i=0;i<60;i++){ const a=i*2.4,r=8+(i%6)*4; const [x,z]=[h.x+Math.sin(a)*r,h.z+Math.cos(a)*r]; if(C.spot(x,z,g.bane.earth(x,z))===null) continue; let k=r*0.6; for(const w of c.guards){ if(!w.up) continue; const d=Math.hypot(w.x-x,w.z-z); if(d<4) k+=30; k+=C.sees(w,x,z)?14:0; k-=Math.min(d,16)*1.2; } if(k<cost){const p=C.path(x,z,null,{near:0.6,max:9000}); if(!p) continue; k+=p.length*0.35; if(k<cost){cost=k;best={x,z};}} }
  if(!best) { await C.go(33,46,{limit:2}); return 'fast'; } const lives=C.taken; const r=await C.go(best.x,best.z,{near:0.7,limit:9,until:()=>g.trip||!c.alarm});
  if(!g.trip&&c.alarm&&c.lost>0.5){ C.hid=(C.hid??0)+1; if(T.vr){const d=T.vr.device.position; const y=d.y; T.each=()=>{T.vr.move({head:[d.x,y-0.55,d.z]});}; await T.run(4,{until:()=>g.trip||!c.alarm||c.lost<0.3}); T.vr.move({head:[d.x,y,d.z]});} else {T.each=()=>T.keys('KeyC'); await T.run(4,{until:()=>g.trip||!c.alarm||c.lost<0.3});} T.each=null;T.keys(); }
  if(!c.alarm&&!g.trip) C.escapes=(C.escapes??0)+1; return 'flukt'; };
{ const was=C.turnO; C.turnO=async()=>{ if(!C.clear) C.clear=(await import('/verden/snik.js')).clear; if(C.c?.alarm&&!T.game.trip&&!(C.c.fleeing&&C.c.lost>0.5)) return C.flee(); return was(); }; }
