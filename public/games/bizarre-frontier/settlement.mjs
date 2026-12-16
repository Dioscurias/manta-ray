export const buildings=[
 {x:-150,z:-24,w:21,d:17,h:10,name:'SALOON'},
 {x:-125,z:-24,w:18,d:16,h:9,name:'GENERAL STORE'},
 {x:-100,z:-24,w:19,d:16,h:9,name:'SHERIFF'},
 {x:-75,z:-24,w:17,d:15,h:9,name:'POST'},
 {x:-145,z:28,w:21,d:16,h:9,name:'STABLES'},
 {x:-92,z:30,w:25,d:18,h:10,name:'RUSTWATER'},
 {x:-212,z:185,w:23,d:17,h:10,name:'COTTONWOOD'},
 {x:-181,z:209,w:16,d:13,h:8,name:'BUNKHOUSE'}
];
export const buildingAt=(x,z,pad=0)=>buildings.find(b=>Math.abs(x-b.x)<b.w/2+pad&&z>b.z-b.d/2-pad&&z<b.z+b.d/2+pad);
export function wallColliders(b){const points=[];const line=(ax,az,bx,bz)=>{const n=Math.ceil(Math.hypot(bx-ax,bz-az)/.8);for(let i=0;i<=n;i++)points.push({x:b.x+ax+(bx-ax)*i/n,z:b.z+az+(bz-az)*i/n,r:.35});};const x=b.w/2,z=b.d/2;line(-x,-z,x,-z);line(-x,-z,-x,z);line(x,-z,x,z);line(-x,z,-3.5,z);line(3.5,z,x,z);return points;}
export const forestTrailZ=x=>-70+Math.sin((x+300)*.04)*9;
export function woodlandTrees(){const trees=[];let seed=701;const random=()=>{seed=seed*16807%2147483647;return(seed-1)/2147483646;};for(let i=0;i<145;i++){const x=-300+(random()-.5)*130,z=-70+(random()-.5)*110;if(((x+300)/65)**2+((z+70)/55)**2>1||Math.abs(z-forestTrailZ(x))<7||Math.hypot(x+305,z+38)<13)continue;trees.push({x,z,h:11+random()*10,angle:random()*6.28});}return trees;}
