import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { clear, distance, key, TILE } from './simulation.mjs';
const $=id=>document.getElementById(id), colors={Fire:0xff914c,Storm:0xbb8bff,Frost:0x57dfff,Void:0xee547a};
const mesh=(g,m)=>new THREE.Mesh(g,m), v=(x,y,z)=>new THREE.Vector3(x,y,z);
export async function createRenderer(progress){
 const canvas=$('game'), renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.setSize(innerWidth,innerHeight,false);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.32;
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x080b13);scene.fog=new THREE.FogExp2(0x080b13,.024);
 const camera=new THREE.PerspectiveCamera(49,innerWidth/innerHeight,.1,175);
 const hemi=new THREE.HemisphereLight(0xb3c9ff,0x463344,2.0);scene.add(hemi);
 const moon=new THREE.DirectionalLight(0xe1e3ff,2.6);moon.position.set(8,18,10);moon.castShadow=true;moon.shadow.mapSize.set(2048,2048);Object.assign(moon.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:55});moon.shadow.bias=-.0004;moon.shadow.normalBias=.035;scene.add(moon,moon.target);
 const fill=new THREE.PointLight(0x829aff,16,15,2);scene.add(fill);
 const torchLights=Array.from({length:5},()=>{const l=new THREE.PointLight(0xffa04e,32,12,2);scene.add(l);return l});
 const root=new THREE.Group();scene.add(root);
 const manifest=await fetch('./assets/models.json').then(r=>{if(!r.ok)throw Error('Missing asset manifest');return r.json()});
 const loader=new GLTFLoader(),models=new Map();let n=0;
 await Promise.all(manifest.files.map(async f=>{const g=await loader.loadAsync('./assets/models/'+f.name);models.set(f.name.slice(0,-4),g);progress(++n,manifest.files.length)}));
 function model(name){const g=models.get(name);if(!g)throw Error('Unregistered model: '+name);return g}
 function boxInfo(obj){obj.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(obj),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());return {box,size,center}}
 const templates=new Map();
 function normalized(name,dimensions){const id=name+JSON.stringify(dimensions);if(templates.has(id))return templates.get(id);const obj=model(name).scene.clone(true),{box,size,center}=boxInfo(obj);const group=new THREE.Group(),sx=dimensions.x?dimensions.x/Math.max(.01,size.x):dimensions.h?dimensions.h/Math.max(.01,size.y):1,sy=dimensions.y?dimensions.y/Math.max(.01,size.y):dimensions.h?dimensions.h/Math.max(.01,size.y):sx,sz=dimensions.z?dimensions.z/Math.max(.01,size.z):sx;obj.scale.set(sx,sy,sz);obj.position.set(-center.x*sx,-box.min.y*sy,-center.z*sz);group.add(obj);group.updateMatrixWorld(true);templates.set(id,group);return group}
 // Batch static geometry into instanced meshes instead of drawing hundreds of independent tile models.
 const batches=new Map(),torches=[];function placement(name,dims,x,y,z,rotation=0){const id=name+JSON.stringify(dims);if(!batches.has(id))batches.set(id,{template:normalized(name,dims),poses:[]});const t=new THREE.Object3D();t.position.set(x,y,z);t.rotation.y=rotation;t.updateMatrix();batches.get(id).poses.push(t.matrix.clone())}
 function bake(){for(const {template,poses} of batches.values()){template.updateMatrixWorld(true);template.traverse(o=>{if(!o.isMesh)return;const im=new THREE.InstancedMesh(o.geometry,o.material,poses.length);im.receiveShadow=true;im.castShadow=true;const local=o.matrixWorld.clone();for(let i=0;i<poses.length;i++)im.setMatrixAt(i,new THREE.Matrix4().multiplyMatrices(poses[i],local));im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();root.add(im)})}}
 const actorMap=new Map(),dropMap=new Map(),shotMap=new Map(),particles=[],rings=[],floats=[];
 const mapCanvas=$('minimap'),mc=mapCanvas.getContext('2d'),ray=new THREE.Raycaster(),plane=new THREE.Plane(v(0,1,0),0),mouse=new THREE.Vector2(),aim=v(0,0,-1);
 const ringGeo=new THREE.RingGeometry(.86,1,48),sphereGeo=new THREE.SphereGeometry(.11,10,8),fxMats=new Map();
 const fxMat=c=>{if(!fxMats.has(c))fxMats.set(c,new THREE.MeshBasicMaterial({color:c}));return fxMats.get(c)};
 let active=null,gate=null,gateLight=null,track=v(0,0,0),shake=0,zoom=1;
 function character(name,height){const g=model(name),body=cloneRig(g.scene),{box,size,center}=boxInfo(body),s=height/Math.max(.01,size.y),group=new THREE.Group();body.scale.setScalar(s);body.position.set(-center.x*s,-box.min.y*s,-center.z*s);group.add(body);body.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});const mixer=new THREE.AnimationMixer(body),clips=g.animations;
 const find=(...patterns)=>patterns.map(p=>clips.find(c=>p.test(c.name))).find(Boolean);
 const actions={idle:find(/idle/i,/standing/i),run:find(/(^|[_ ])run/i,/walk/i),attack:find(/attack.*(1h|melee|shoot|cast)/i,/attack/i,/cast/i)};
 for(const k of Object.keys(actions))if(actions[k])actions[k]=mixer.clipAction(actions[k]);
 let current=null;const play=k=>{const a=actions[k]||actions.idle||actions.run;if(!a||current===a)return;if(current)current.fadeOut(.12);a.reset().fadeIn(.12).play();current=a};play('idle');return {group,body,mixer,play};}
 function addActor(e,isPlayer){const name=isPlayer?({Fire:'Knight',Storm:'Mage',Frost:'Rogue_Hooded'}[e.power]):e.type==='Wraith'?'Skeleton_Mage':e.type==='Sentinel'?'Skeleton_Warrior':'Skeleton_Minion';const h=e.boss?3.5:e.marked?2.6:isPlayer?2.05:1.85;const a=character(name,h);a.group.position.set(e.x,0,e.z);root.add(a.group);if(e.marked||e.boss||isPlayer){const c=isPlayer?colors[e.power]:0xff9957;const r=mesh(ringGeo,new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.65,side:THREE.DoubleSide,depthWrite:false}));r.rotation.x=-Math.PI/2;r.scale.setScalar(e.boss?1.2:.75);r.position.y=.055;a.group.add(r)}if(!isPlayer){const bar=new THREE.Group(),bg=mesh(new THREE.PlaneGeometry(.95,.075),new THREE.MeshBasicMaterial({color:0x191017,depthTest:false})),fg=mesh(new THREE.PlaneGeometry(.91,.05),new THREE.MeshBasicMaterial({color:e.marked||e.boss?0xffc179:0xe85c70,depthTest:false}));fg.position.z=.001;bar.add(bg,fg);bar.position.set(0,h+.32,0);a.group.add(bar);a.bar=bar;a.fg=fg;a.height=h;}actorMap.set(e,a);return a}
 function disposeTransient(){for(const a of actorMap.values()){a.mixer.stopAllAction();a.mixer.uncacheRoot(a.body);if(a.bar){a.bar.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose()}})}a.group.traverse(o=>{if(o.isMesh&&o.geometry===ringGeo)o.material.dispose()});}for(const r of rings)r.obj.material.dispose();for(const o of root.children)if(o.isInstancedMesh)o.dispose();root.clear();actorMap.clear();dropMap.clear();shotMap.clear();particles.length=0;rings.length=0;for(const f of floats)f.el.remove();floats.length=0;batches.clear();torches.length=0;}
 function rebuild(r){disposeTransient();active=r;const map=r.map;
 // Floor is actual artist-made 3D geometry, with ruined accents and directional boundary walls.
 for(const k of map.tiles){const [x,z]=k.split(',').map(Number),salt=Math.abs((x*73856093^z*19349663^map.depth*83492791)>>>0);placement(salt%13===0?'floor_tile_large_rocks':'floor_tile_large',{x:4,z:4,y:.26},x*4,-.26,z*4,(salt%4)*Math.PI/2);
 for(const [dx,dz,angle] of [[0,-1,0],[1,0,Math.PI/2],[0,1,Math.PI],[-1,0,-Math.PI/2]])if(!map.tiles.has(key(x+dx,z+dz))){const cut=dz===1?1.0:3.3;placement('wall',{x:4,y:cut,z:.55},x*4+dx*2,0,z*4+dz*2,angle);if(dz===-1&&salt%3===0){const px=x*4,pz=z*4-1.62;placement('torch_lit',{h:1.05},px,1.8,pz);torches.push(v(px,2.5,pz+.25));}if(dz===-1&&salt%9===0)placement('banner_patternA_red',{h:1.8},x*4,1.1,z*4-1.6);}}
 for(const room of map.rooms){for(const side of [-1,1]){const x=(room.x+(side===-1?0:room.w-1))*4,z=(room.z+Math.floor(room.h/2))*4;placement('pillar_decorated',{h:3.0},x,0,z);placement('barrel_large',{h:.95},x+side*-1.1,0,z+2.6);placement('crates_stacked',{h:1.25},x,0,z-2.7);}}
 const gx=map.gate.x*4,gz=map.gate.z*4;placement('pillar_decorated',{h:3.8},gx-2.2,0,gz);placement('pillar_decorated',{h:3.8},gx+2.2,0,gz);placement('chest_gold',{h:1.05},gx+3,0,gz-3);placement('stairs_wide',{x:3,y:.45,z:2.0},gx,-.1,gz-1.6);
 bake();
 gate=mesh(new THREE.TorusGeometry(1.35,.065,10,64),new THREE.MeshBasicMaterial({color:0x615273,transparent:true,opacity:.85}));gate.rotation.x=-Math.PI/2;gate.position.set(gx,.075,gz);root.add(gate);gateLight=new THREE.PointLight(0x69edcb,0,12,2);gateLight.position.set(gx,2,gz);root.add(gateLight);
 addActor(r.player,true);for(const e of r.enemies)addActor(e,false);track.set(r.player.x,0,r.player.z);camera.position.set(track.x,12,track.z+13);camera.lookAt(track.x,0,track.z-1);
 }
 function effect(x,z,color,size=1){const obj=mesh(ringGeo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));obj.rotation.x=-Math.PI/2;obj.position.set(x,.1,z);obj.scale.setScalar(size);root.add(obj);rings.push({obj,t:.42,max:.42,size});for(let i=0;i<12;i++){const p=mesh(sphereGeo,fxMat(color));p.scale.setScalar(.35+Math.random()*.75);p.position.set(x,.6,z);root.add(p);const angle=Math.random()*Math.PI*2;particles.push({obj:p,vel:v(Math.sin(angle)*(2+Math.random()*4),2+Math.random()*2,Math.cos(angle)*(2+Math.random()*4)),t:.35+Math.random()*.3})}}
 function event(e){if(e.type==='hit'){const c=e.player?0xff5362:colors[e.kind]||0xffe5b6;effect(e.x,e.z,c,.35);const el=document.createElement('span');el.className='damage';el.style.color=e.player?'#ff7881':'#ffe2a8';el.textContent=Math.round(e.amount);$('floatLayer').append(el);floats.push({el,pos:v(e.x,2.4,e.z),t:.7});if(e.player)shake=.18;}else if(['kill','burst','dash','loot'].includes(e.type)){effect(e.x,e.z,e.type==='burst'?colors[e.kind]:e.type==='loot'?0xffcf70:0xa78cff,e.type==='burst'?1.9:.8);if(e.type==='burst')shake=.13;}}
 function sync(r,dt){
 if(active!==r)rebuild(r);
 const p=r.player;track.lerp(v(p.x,0,p.z),1-Math.exp(-dt*9));const sh=shake>0?Math.sin(performance.now()*.08)*shake:0;shake=Math.max(0,shake-dt);
 camera.position.set(track.x+sh,12.8*zoom,track.z+12.5*zoom);camera.lookAt(track.x,0,track.z-1.6);
 moon.position.set(p.x+7,16,p.z+8);moon.target.position.set(p.x,0,p.z);moon.target.updateMatrixWorld();fill.position.set(p.x,2.3,p.z);
 const nearest=[...torches].sort((a,b)=>a.distanceToSquared(track)-b.distanceToSquared(track)).slice(0,torchLights.length);for(let i=0;i<torchLights.length;i++){const l=torchLights[i];l.visible=!!nearest[i];if(nearest[i]){l.position.copy(nearest[i]);l.intensity=30+Math.sin(performance.now()*.008+i)*5;}}
 for(const [e,a] of actorMap){if(e.dead){a.group.visible=false;continue}a.group.position.set(e.x,0,e.z);a.group.rotation.y=e.face||0;a.play(e.attack>0?'attack':e.moving?'run':'idle');a.mixer.update(dt);if(a.bar){a.bar.quaternion.copy(a.group.quaternion).invert().multiply(camera.quaternion);const hp=Math.max(0,e.hp/e.max);a.fg.scale.x=hp;a.fg.position.x=-(1-hp)*.455;}}
 const alive=clear(r);gate.material.color.setHex(alive?0x6dffdb:0x6e526c);gateLight.intensity=alive?35:0;
 const syncItems=(items,map,make,update)=>{const ids=new Set();for(const item of items){ids.add(item.id);let obj=map.get(item.id);if(!obj){obj=make(item);map.set(item.id,obj);root.add(obj)}update(obj,item)}for(const [id,obj] of map)if(!ids.has(id)){root.remove(obj);map.delete(id)}};
 syncItems(r.drops,dropMap,d=>{const name=d.type==='weapon'?'sword_shield_gold':d.type==='potion'?'bottle_A_green':'coin_stack_large';return normalized(name,{h:d.type==='weapon'?.75:.45}).clone(true)},(o,d)=>{o.position.set(d.x,.15+Math.sin(performance.now()*.004+d.x)*.12,d.z);o.rotation.y=performance.now()*.0018});
 syncItems(r.shots,shotMap,s=>{const g=new THREE.Group(),c=colors[s.kind]||colors.Void;const head=mesh(sphereGeo,fxMat(c));head.scale.setScalar(1.5);g.add(head);const tail=mesh(new THREE.CapsuleGeometry(.045,.45,2,5),fxMat(c));tail.rotation.x=Math.PI/2;tail.position.z=-.3;g.add(tail);return g},(o,s)=>{o.position.set(s.x,1.1,s.z);o.rotation.y=Math.atan2(s.vx,s.vz)});
 for(let i=particles.length-1;i>=0;i--){const f=particles[i];f.t-=dt;f.vel.y-=dt*9;f.obj.position.addScaledVector(f.vel,dt);f.obj.scale.multiplyScalar(Math.pow(.18,dt));if(f.t<=0){root.remove(f.obj);particles.splice(i,1)}}
 for(let i=rings.length-1;i>=0;i--){const f=rings[i];f.t-=dt;f.obj.material.opacity=Math.max(0,f.t/f.max)*.7;f.obj.scale.setScalar(f.size*(1+(1-f.t/f.max)*3));if(f.t<=0){root.remove(f.obj);f.obj.material.dispose();rings.splice(i,1)}}
 for(let i=floats.length-1;i>=0;i--){const f=floats[i];f.t-=dt;f.pos.y+=dt*1.2;const pos=f.pos.clone().project(camera);f.el.style.transform='translate('+((pos.x+1)*innerWidth/2)+'px,'+((1-pos.y)*innerHeight/2)+'px)';f.el.style.opacity=Math.max(0,f.t/.7);if(f.t<=0){f.el.remove();floats.splice(i,1)}}
 }
 function pointer(clientX,clientY){mouse.set(clientX/innerWidth*2-1,1-clientY/innerHeight*2);ray.setFromCamera(mouse,camera);ray.ray.intersectPlane(plane,aim);return {aimX:aim.x,aimZ:aim.z}}
 function minimap(r){const w=mapCanvas.width,h=mapCanvas.height;mc.clearRect(0,0,w,h);const sx=5,ox=w/2,oz=h-24;mc.fillStyle='#211f30';for(const k of r.map.tiles){const [x,z]=k.split(',').map(Number);mc.fillRect(ox+x*sx,oz+(z-10)*sx,sx-1,sx-1)}mc.fillStyle='#db6a75';for(const e of r.enemies)if(!e.dead)mc.fillRect(ox+e.x/4*sx,oz+(e.z/4-10)*sx,3,3);mc.fillStyle=clear(r)?'#7cf9db':'#9585b2';mc.fillRect(ox+r.map.gate.x*sx,oz+(r.map.gate.z-10)*sx,5,5);mc.fillStyle='#fff0c0';mc.beginPath();mc.arc(ox+r.player.x/4*sx,oz+(r.player.z/4-10)*sx,3,0,Math.PI*2);mc.fill()}
 addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()});canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=Math.max(.75,Math.min(1.35,zoom+e.deltaY*.0007))},{passive:false});
 return {rebuild,sync,event,pointer,minimap,draw:()=>renderer.render(scene,camera)};
}
