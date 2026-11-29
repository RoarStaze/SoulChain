import { readFileSync } from "node:fs";
function verify(html){
 const js=html.split("<script>")[1].split("</script>")[0];const c=new Function(js.split("\n(function game()")[0]+"\nreturn makeCore();")();
 const tests=[];function check(name,ok){if(!ok)throw Error(name);tests.push(name)}
 const w=c.fresh();c.fall(w,{id:"a",type:"Skeleton"},{power:"Fire",relic:4,depth:2});check("death records captured loot",w.nemeses[0].relic===4&&w.deaths===1);
 c.fall(w,{id:"a",type:"Skeleton"},{power:"Storm",secondary:"Frost",relic:3,depth:3});check("same foe evolves and inherits both powers",w.nemeses.length===1&&w.nemeses[0].kills===2&&w.nemeses[0].relic===7&&w.nemeses[0].powers.length===3);
 check("saved ancestry survives reload",c.load(JSON.stringify(w)).nemeses[0].powers.length===3);check("revenge reclaims once",c.reclaim(w,"a")===7&&c.reclaim(w,"a")===0&&w.revenge===1);
 c.extract(w,12,3);check("extract updates bank and best depth",w.bank===12&&w.best===3&&w.expeditions===1);
 check("corrupted save falls back",c.load("{").bank===0);check("malformed enemy removed",c.load('{"version":1,"nemeses":[{"id":"bad"}]}').nemeses.length===0);
 check("insufficient relics cannot buy vitality",!c.upgrade(w)&&w.bank===12);c.extract(w,108,4);check("upgrade spends twenty",c.upgrade(w)&&w.bank===100&&c.startHP(w)===110);for(let i=0;i<4;i++)c.upgrade(w);check("vitality caps and persists",!c.upgrade(w)&&c.load(JSON.stringify(w)).vitality===5&&w.bank===20);
 check("fusion pairs are symmetric",c.fuse("Fire","Storm")==="Plasma Cascade"&&c.fuse("Storm","Fire")==="Plasma Cascade"&&c.fuse("Frost","Storm")==="Frozen Singularity"&&c.fuse("Fire","Fire")==="");
 // Simulated DOM/canvas/input/frame loop. This is not a graphical browser test.
 let next,store={},elements=new Map(),events={};const noop=()=>{};
 class El{constructor(){this.style={};this.dataset={};this.events={};this.children=[];}addEventListener(n,fn){this.events[n]=fn}append(...a){this.children.push(...a)}replaceChildren(){this.children=[]}blur(){}focus(){}setPointerCapture(){}getBoundingClientRect(){return {left:0,top:0,width:960,height:600}}getContext(){return new Proxy({createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop})}}
 const get=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id)};
 const buttons=["Fire","Storm","Frost"].map(power=>{const b=new El();b.dataset.power=power;return b});
 const document={getElementById:get,createElement:()=>new El(),querySelectorAll:()=>buttons};const window={addEventListener:(n,f)=>{events[n]=f}};
 const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}};const raf=f=>{next=f};
 let seed=18;const math=Object.create(Math);math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
 new Function("document","window","localStorage","requestAnimationFrame","HTMLButtonElement","Math",js)(document,window,localStorage,raf,El,math);
 let t=0;function tick(n){for(let i=0;i<n;i++){t+=1000/60;next(t)}}
 check("camp renders",get("overlay").hidden===false);buttons[0].events.click();check("class choice starts combat",get("overlay").hidden===true&&get("hp").textContent==="100 / 100");
 events.keydown({key:"Escape",target:null,preventDefault:noop});check("escape opens pause overlay",get("overlay").hidden===false&&get("resume").hidden===false);
 events.keydown({key:"Escape",target:null,preventDefault:noop});check("escape resumes expedition",get("overlay").hidden===true);
 tick(15);get("game").events.pointermove({clientX:480,clientY:96});get("game").events.pointerdown({clientX:480,clientY:96,button:0,pointerId:1});events.keydown({key:"q",target:null,preventDefault:noop});tick(90);events.keyup({key:"q"});get("game").events.pointerup();check("cast consumes mana",get("mana").textContent!=="100 / 100");tick(60*90);
 check("idle character eventually dies",get("overlay").hidden===false);const saved=JSON.parse(store["soulchain-world-v1"]);check("death persists to storage",saved.deaths===1&&saved.nemeses.length===1);
 get("return").events.click();buttons[1].events.click();tick(15);check("nemesis returns on next expedition",get("nemeses").children.length===1&&get("objective").textContent.includes("8 enemies"));
 return tests;
}
const html = readFileSync(new URL("../legacy2d.html", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../assets/manifest.json", import.meta.url), "utf8"));
const passed = verify(html);
if (!html.includes("#game{position:fixed;inset:0;width:100%;height:100%")) throw Error("game canvas is not full viewport");
passed.push("game canvas occupies entire viewport");
if (manifest.files.length !== 104 || manifest.files.some(f => !/^[a-f0-9]{40}$/.test(f.sha) || !html.includes(f.name))) throw Error("invalid pinned sprite manifest");
passed.push("all 104 pinned sprite frames referenced by art loader");
for (const name of passed) console.log("PASS", name);
console.log(passed.length + " checks passed");
