import { worldRules as core } from './world.mjs';
export const TILE=4, clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z), key=(x,z)=>x+','+z;
let uid=0;const id=()=>Date.now().toString(36)+'-'+uid++;
export function createMap(depth){
 const tiles=new Set(),rooms=[],add=(x,z,w,h)=>{for(let i=x;i<x+w;i++)for(let j=z;j<z+h;j++)tiles.add(key(i,j))},room=(x,z,w,h)=>{add(x,z,w,h);rooms.push({x,z,w,h})},offset=depth%2? -3:3;
 room(-4,5,9,7);add(-1,1,3,5);room(-5,-5,11,7);add(offset-1,-10,3,5);room(offset-5,-17,11,8);add(offset-1,-20,3,3);room(offset-3,-24,7,5);
 return {tiles,rooms,start:{x:0,z:10},gate:{x:offset,z:-22},depth};
}
export function walkable(map,x,z,r=.32){for(const dx of [-r,r])for(const dz of [-r,r])if(!map.tiles.has(key(Math.floor((x+dx+2)/4),Math.floor((z+dz+2)/4))))return false;return true}
export function moveBody(map,b,dx,dz,r=.32){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.28));for(let i=0;i<n;i++){if(walkable(map,b.x+dx/n,b.z,r))b.x+=dx/n;if(walkable(map,b.x,b.z+dz/n,r))b.z+=dz/n}}
function spawn(r,type,x,z,marked=null,boss=false){const hp=(type==='Sentinel'?90:type==='Wraith'?52:65)+r.depth*11+(marked?Math.min(450,marked.kills*65):0)+(boss?320:0);r.enemies.push({id:marked?.id||id(),type,x,z,hp,max:hp,marked:!!marked,boss,kills:marked?.kills||0,powers:marked?.powers||[],cd:0.6+r.random(),slow:0,face:0,dead:false,moving:false,attack:0});}
export function createRun(world,power,depth=1,random=Math.random,previous=null){
 const map=createMap(depth),player=previous||{power,secondary:'',fusion:'',hp:core.startHP(world),max:core.startHP(world),mana:100,relic:0,weapon:0,potions:2,kills:0,canFuse:false,cd:0,dash:0,burst:0,inv:0,face:0,attack:0,moving:false};
 player.x=map.start.x*4;player.z=map.start.z*4;player.inv=.8;
 const r={world,player,map,depth,random,state:'run',enemies:[],drops:[],shots:[],events:[],time:0};const types=['Skeleton','Wraith','Sentinel'];
 for(let i=0;i<map.rooms.length;i++){const room=map.rooms[i],n=i===0?4:i===3?3:5+Math.min(3,depth-1);for(let j=0;j<n;j++){const x=(room.x+1+((j*3+i)%Math.max(1,room.w-2)))*4,z=(room.z+1+((j*2)%Math.max(1,room.h-2)))*4;spawn(r,types[(j+i+depth)%3],x,z)}}
 const marks=[...world.nemeses].reverse();if(marks.length){const m=marks[(depth-1)%marks.length];spawn(r,m.type,-8,28,m)}
 if(depth%3===0)spawn(r,'Sentinel',map.gate.x*4,map.gate.z*4+4,null,true);return r;
}
export function damage(r,target,amount,source,kind){
 if(r.state!=='run'||target.dead||target.hp<=0||target===r.player&&target.inv>0&&amount<900)return false;
 target.hp=Math.max(0,target.hp-amount);r.events.push({type:'hit',x:target.x,z:target.z,amount,kind,player:target===r.player});
 if(target===r.player){target.inv=.48;if(!target.hp){r.state='dead';r.nemesis=core.fall(r.world,source,{power:target.power,secondary:target.secondary,relic:target.relic,depth:r.depth});r.events.push({type:'death'})}return true}
 if(kind==='Frost')target.slow=1.4;if(target.hp>0)return true;target.dead=true;r.player.kills++;
 const recovered=target.marked?core.reclaim(r.world,target.id):0;r.drops.push({id:id(),type:'relic',value:2+Math.floor(r.random()*4)+Math.floor(r.depth/2)+recovered,x:target.x,z:target.z});
 if(target.marked||target.boss||r.random()<.14)r.drops.push({id:id(),type:'weapon',value:Math.min(6,1+Math.floor(r.depth/2)+(target.boss?1:0)),x:target.x+.6,z:target.z});else if(r.random()<.13)r.drops.push({id:id(),type:'potion',value:1,x:target.x+.6,z:target.z});
 if(r.player.kills===7){r.player.canFuse=true;r.player.max+=20;r.player.hp=Math.min(r.player.max,r.player.hp+35);r.events.push({type:'fusion'})}
 if(r.player.kills===18){r.player.max+=20;r.player.hp=r.player.max;r.events.push({type:'ascend'})}
 r.events.push({type:'kill',x:target.x,z:target.z,recovered,marked:target.marked});if(r.enemies.every(e=>e.dead))r.events.push({type:'gate'});return true;
}
export function collect(r,d){if(d.type==='relic')r.player.relic+=d.value;else if(d.type==='weapon'){if(d.value>r.player.weapon){r.player.weapon=d.value;r.events.push({type:'equip',tier:d.value})}else r.player.relic+=3}else if(d.type==='potion')r.player.potions=Math.min(5,r.player.potions+1);r.events.push({type:'loot',kind:d.type,x:d.x,z:d.z})}
export function usePotion(r){const p=r.player;if(r.state!=='run'||p.potions<1||p.hp>=p.max)return false;p.potions--;p.hp=Math.min(p.max,p.hp+45);r.events.push({type:'heal'});return true}
export function fuseRun(r,secondary){const p=r.player;if(r.state!=='run'||!p.canFuse||p.fusion)return false;const f=core.fuse(p.power,secondary);if(!f)return false;p.secondary=secondary;p.fusion=f;return true}
export const clear=r=>r.enemies.every(e=>e.dead);
const nearGate=r=>distance(r.player,{x:r.map.gate.x*4,z:r.map.gate.z*4})<3.5;
export function descend(r){if(r.state!=='run'||!clear(r)||!nearGate(r))return null;r.state='transition';r.player.hp=Math.min(r.player.max,r.player.hp+20);return createRun(r.world,r.player.power,r.depth+1,r.random,r.player)}
export function extractRun(r){if(r.state!=='run'||!clear(r)||!nearGate(r))return false;core.extract(r.world,r.player.relic,r.depth);r.state='extracted';return true}
function shoot(r,owner,a,kind,speed,dmg){r.shots.push({id:id(),x:owner.x+Math.sin(a)*.65,z:owner.z+Math.cos(a)*.65,vx:Math.sin(a)*speed,vz:Math.cos(a)*speed,owner,kind,damage:dmg,ttl:1.8})}
export function tick(r,dt,input={}){
 if(r.state!=='run')return;dt=clamp(dt,0,.05);r.time+=dt;const p=r.player;
 for(const k of ['cd','burst','dash','inv','attack'])p[k]=Math.max(0,p[k]-dt);p.mana=Math.min(100,p.mana+dt*14);
 const dx=input.dx||0,dz=input.dz||0,len=Math.hypot(dx,dz)||1;p.moving=!!(dx||dz);
 if(Number.isFinite(input.aimX)&&Number.isFinite(input.aimZ))p.face=Math.atan2(input.aimX-p.x,input.aimZ-p.z);
 moveBody(r.map,p,dx/len*6.6*dt,dz/len*6.6*dt);
 if(input.dash&&p.dash<=0){p.dash=1.5;p.inv=.35;const a=p.moving?Math.atan2(dx,dz):p.face;moveBody(r.map,p,Math.sin(a)*3.2,Math.cos(a)*3.2);r.events.push({type:'dash',x:p.x,z:p.z})}
 if(input.attack&&p.cd<=0){p.cd=p.power==='Storm'?.20:.28;p.attack=.25;r.events.push({type:'attack'});shoot(r,p,p.face,p.power,30,(p.power==='Fire'?25:20)+p.weapon*5+(p.kills>=18?9:0));if(p.fusion)for(const a of [-.16,.16])shoot(r,p,p.face+a,p.secondary,26,11+p.weapon*3)}
 if(input.burst&&p.burst<=0&&p.mana>=28){p.burst=1.2;p.mana-=28;r.events.push({type:'burst',x:p.x,z:p.z,kind:p.power});for(let i=0;i<12;i++)shoot(r,p,i*Math.PI/6,p.power,19,23+p.weapon*4);if(p.fusion)for(const e of r.enemies)if(!e.dead&&distance(p,e)<5)damage(r,e,35+p.weapon*5,p,p.secondary)}
 for(const e of r.enemies){if(e.dead)continue;e.cd-=dt;e.slow=Math.max(0,e.slow-dt);e.attack=Math.max(0,e.attack-dt);const d=distance(p,e);e.moving=false;if(d>18)continue;e.face=Math.atan2(p.x-e.x,p.z-e.z);const ranged=e.type==='Wraith'||e.boss||e.marked,stop=ranged?5:1.4;
 if(d>stop){e.moving=true;const speed=(e.type==='Sentinel'?3.1:4.0)*(e.slow>0?.55:1)*dt,ox=e.x,oz=e.z;moveBody(r.map,e,Math.sin(e.face)*speed,Math.cos(e.face)*speed,.4);if(Math.hypot(ox-e.x,oz-e.z)<.001)moveBody(r.map,e,Math.sin(e.face+1.2)*speed,Math.cos(e.face+1.2)*speed,.4)}
 for(const other of r.enemies){if(other===e||other.dead)continue;const sep=distance(e,other);if(sep>0&&sep<.9)moveBody(r.map,e,(e.x-other.x)/sep*dt,(e.z-other.z)/sep*dt,.4)}
 if(e.cd<=0&&d<1.6){e.cd=1;e.attack=.4;damage(r,p,10+r.depth*1.6,e)}else if(ranged&&e.cd<=0&&d<10){e.cd=e.boss?1:1.65;e.attack=.4;const kind=e.powers[Math.floor(r.random()*e.powers.length)]||'Void';for(const a of e.boss?[-.4,-.2,0,.2,.4]:e.marked?[-.2,0,.2]:[0])shoot(r,e,e.face+a,kind,kind==='Storm'?16:10,10+r.depth)}
 if(r.state!=='run')return;
 }
 for(const s of r.shots){s.x+=s.vx*dt;s.z+=s.vz*dt;s.ttl-=dt;if(!walkable(r.map,s.x,s.z,.04)){s.ttl=0;continue}if(s.owner===p){for(const e of r.enemies)if(!e.dead&&distance(s,e)<(e.boss?.95:.65)){damage(r,e,s.damage,p,s.kind);s.ttl=0;break}}else if(distance(s,p)<.65){damage(r,p,s.damage,s.owner,s.kind);s.ttl=0;if(r.state!=='run')return}}
 r.shots=r.shots.filter(s=>s.ttl>0);
 for(const d of r.drops){let dist=distance(d,p);if(dist<3&&dist>.1){d.x+=(p.x-d.x)/dist*dt*9;d.z+=(p.z-d.z)/dist*dt*9}if(dist<.65){collect(r,d);d.collected=true}}r.drops=r.drops.filter(d=>!d.collected);
}
