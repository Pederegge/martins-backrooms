# Lager verden/modeller/touchplus.glb: begge kontrollerne med ett nett hver, farge per hjørne og hvilken del hvert hjørne hører til.
import json,struct,io,sys
import numpy as np
from PIL import Image
P=sys.argv[1];OUT=sys.argv[2]
PART={'trigger':1,'squeeze':2,'thumbstick':3,'a_button':4,'x_button':4,'b_button':5,'y_button':5}
def quat(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def load(f):
    b=open(f,'rb').read();n=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+n]);B=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];t={5126:'<f4',5123:'<u2',5125:'<u4'}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        return np.frombuffer(B,t,a['count']*c,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,c)
    v=j['bufferViews'][j['images'][0]['bufferView']];img=np.asarray(Image.open(io.BytesIO(B[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGB'));print(img.shape)
    out=[]
    def go(i,M):
        nd=j['nodes'][i];L=np.eye(4);L[:3,:3]=quat(nd.get('rotation',[0,0,0,1]))*np.array(nd.get('scale',[1,1,1]));L[:3,3]=nd.get('translation',[0,0,0]);W=M@L
        if 'mesh' in nd:
            for p in j['meshes'][nd['mesh']]['primitives']:
                a=p['attributes'];pos=acc(a['POSITION'])@W[:3,:3].T+W[:3,3];nm=acc(a['NORMAL'])@np.linalg.inv(W[:3,:3]);nm/=np.linalg.norm(nm,axis=1,keepdims=True)+1e-9
                uv=acc(a['TEXCOORD_0'])%1;h,w=img.shape[:2];c=img[np.clip((uv[:,1]*h).astype(int),0,h-1),np.clip((uv[:,0]*w).astype(int),0,w-1)]
                out.append((nd['name'],pos,nm,c,PART.get(nd['name'],0),acc(p['indices']).ravel()))
        for k in nd.get('children',[]):go(k,W)
    s=j['scenes'][0]['nodes']
    for i in s:go(i,np.eye(4))
    return out
blob=b'';views=[];accs=[];meshes=[];nodes=[]
def put(a,typ,comp,target,mm=False,norm=False):
    global blob
    while len(blob)%4:blob+=b'\0'
    views.append(dict(buffer=0,byteOffset=len(blob),byteLength=a.nbytes,target=target));blob+=a.tobytes()
    d=dict(bufferView=len(views)-1,componentType=comp,count=len(a),type=typ)
    if mm:d['min']=a.min(0).tolist();d['max']=a.max(0).tolist()
    if norm:d['normalized']=True
    accs.append(d);return len(accs)-1
for side,f in (('L','left'),('R','right')):
    ps=load(f'{P}/{f}.glb');off=0;I=[];cols=[[] for _ in range(4)]
    for name,pos,nm,c,part,ix in ps:
        mid=(pos.min(0)+pos.max(0))/2;print(side,name,part,np.round(mid,4),np.round(pos.min(0),3),np.round(pos.max(0),3),len(ix)//3)
        I.append(ix.astype(int)+off);off+=len(pos)
        cols[0].append(pos);cols[1].append(nm);cols[2].append(np.c_[c,np.full(len(c),255)]);cols[3].append(np.tile(np.r_[mid,part],(len(pos),1)))
    a=dict(POSITION=put(np.concatenate(cols[0]).astype('<f4'),'VEC3',5126,34962,True),NORMAL=put(np.concatenate(cols[1]).astype('<f4'),'VEC3',5126,34962),COLOR_0=put(np.concatenate(cols[2]).astype('u1'),'VEC4',5121,34962,norm=True),_PART=put(np.concatenate(cols[3]).astype('<f4'),'VEC4',5126,34962))
    meshes.append(dict(primitives=[dict(attributes=a,indices=put(np.concatenate(I).astype('<u2').reshape(-1,1),'SCALAR',5123,34963))]));nodes.append(dict(name=side,mesh=len(meshes)-1))
while len(blob)%4:blob+=b'\0'
j=json.dumps(dict(asset=dict(version='2.0',generator='WebXR Input Profiles, MIT, Copyright (c) 2019 Amazon',copyright='MIT License, Copyright (c) 2019 Amazon'),scene=0,scenes=[dict(nodes=[0,1])],nodes=nodes,meshes=meshes,accessors=accs,bufferViews=views,buffers=[dict(byteLength=len(blob))])).encode()
j+=b' '*(-len(j)%4)
open(OUT,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(blob))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
