function makeCore(){
 const powers=["Fire","Storm","Frost"];
 const fresh=()=>({version:1,bank:0,best:0,expeditions:0,deaths:0,revenge:0,vitality:0,nemeses:[]});
 const integer=(x,max=100000000)=>Number.isSafeInteger(x)&&x>=0?Math.min(x,max):0;
 function load(raw){try{const a=JSON.parse(raw);if(!a||a.version!==1)return fresh();const w=fresh();for(const k of ["bank","best","expeditions","deaths","revenge"])w[k]=integer(a[k]);w.vitality=integer(a.vitality,5);const seen=new Set();if(Array.isArray(a.nemeses))for(const n of a.nemeses.slice(0,100)){if(!n||typeof n.id!=="string"||!n.id||n.id.length>80||seen.has(n.id)||!["Skeleton","Wraith","Sentinel"].includes(n.type)||!Number.isSafeInteger(n.kills)||n.kills<1||!Array.isArray(n.powers))continue;seen.add(n.id);w.nemeses.push({id:n.id,type:n.type,kills:integer(n.kills),relic:integer(n.relic),depth:Math.max(1,integer(n.depth)),powers:[...new Set(n.powers.filter(x=>powers.includes(x)))]});}return w;}catch{return fresh()}}
 function fall(w,e,p){let n=w.nemeses.find(n=>n.id===e.id);if(!n){n={id:e.id,type:e.type,kills:0,relic:0,depth:1,powers:[]};w.nemeses.unshift(n)}n.kills++;n.relic+=integer(p.relic);n.depth=Math.max(n.depth,p.depth);for(const power of [p.power,p.secondary])if(powers.includes(power)&&!n.powers.includes(power))n.powers.push(power);w.deaths++;return n}
 function reclaim(w,id){const i=w.nemeses.findIndex(n=>n.id===id);if(i<0)return 0;const [n]=w.nemeses.splice(i,1);w.revenge++;return n.relic}
 function extract(w,loot,depth){w.bank+=integer(loot);w.best=Math.max(w.best,integer(depth));w.expeditions++}
 const rank=n=>n.kills>=10?"Soul King":n.kills>=4?"Overlord":n.kills>=2?"Soul Hunter":"Marked";
 const fuse=(a,b)=>({"Fire,Storm":"Plasma Cascade","Fire,Frost":"Thermal Rupture","Frost,Storm":"Frozen Singularity"}[[a,b].sort().join(",")]||"");
 const upgrade=w=>{if(w.vitality>=5||w.bank<20)return false;w.bank-=20;w.vitality++;return true};
 const startHP=w=>100+w.vitality*10;
 return {fresh,load,fall,reclaim,extract,rank,powers,fuse,upgrade,startHP}
}
export const worldRules = makeCore();
