import * as T from '../vendor/three.module.js';
// Elliptical sections swept along a curved anatomical centerline. Shared rings
// eliminate the hard cylinder/sphere intersections of the previous model.
export function organicLimb(points,radii,{depth=.9,fold=.002,segments=40,sides=24}={}){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),frames=path.computeFrenetFrames(segments,false),vertices=[],uv=[],indices=[];
 for(let j=0;j<=segments;j++){const t=j/segments,p=path.getPoint(t),k=t*(radii.length-1),i=Math.min(radii.length-2,Math.floor(k)),r=T.MathUtils.lerp(radii[i],radii[i+1],k-i);for(let a=0;a<=sides;a++){const theta=a/sides*Math.PI*2,wr=fold*Math.sin(t*45+theta*3)*Math.sin(Math.PI*t),v=p.clone().addScaledVector(frames.normals[j],Math.cos(theta)*(r+wr)).addScaledVector(frames.binormals[j],Math.sin(theta)*(r+wr)*depth);vertices.push(v.x,v.y,v.z);uv.push(a/sides,t*2);}if(j)for(let a=0;a<sides;a++){const b=(j-1)*(sides+1)+a,c=b+sides+1;indices.push(b,b+1,c,b+1,c+1,c);}}
 // Close both ends; their normals are shared only inside hidden cuffs/joints.
 for(const [ring,reverse]of [[0,true],[segments,false]]){const center=vertices.length/3,p=path.getPoint(ring/segments);vertices.push(p.x,p.y,p.z);uv.push(.5,ring/segments);for(let a=0;a<sides;a++){const b=ring*(sides+1)+a;indices.push(...(reverse?[center,b+1,b]:[center,b,b+1]));}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
export function palmGeometry(){
 const g=new T.SphereGeometry(1,32,24),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x*.038*(.88+.12*(z+1)/2),y*.022*(1-.15*Math.abs(z)),z*.052);}
 g.computeVertexNormals();return g;
}
export function faceGeometry(){
 const g=new T.SphereGeometry(1,64,48),p=g.attributes.position;
 const bump=(v,c,w)=>Math.exp(-(((v-c)/w)**2));
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),jaw=y<-.15?1+(y+.15)*.12:1;let px=x*.099*jaw,py=Math.max(-.122,y*.14),pz=z*.097;
 if(z<0){const front=Math.pow(-z,5);pz-=front*(.022*bump(x,0,.15)*bump(y,-.05,.38)+.018*bump(x,0,.21)*bump(y,-.23,.12)+.006*bump(y,.26,.1));pz+=front*.009*(bump(x,.4,.19)+bump(x,-.4,.19))*bump(y,.17,.12);pz-=front*.006*bump(y,-.64,.15);}
 p.setXYZ(i,px,py,pz);}
 g.computeVertexNormals();return g;
}
