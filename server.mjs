import http from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=path.dirname(fileURLToPath(import.meta.url)),port=41731;
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'};
http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://127.0.0.1');if(url.pathname==='/health'){res.writeHead(200,{'Content-Type':'text/plain'});res.end('SoulChain-3D-0.4');return}
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return}
 const rel=decodeURIComponent(url.pathname).replace(/^\/+/, '')||'index.html';const file=path.resolve(root,rel);
 if(!file.startsWith(root+path.sep)||!mime[path.extname(file)]||rel.split(/[\\/]/).some(x=>x.startsWith('.'))){res.writeHead(403);res.end();return}
 const info=await stat(file);if(!info.isFile())throw Error('not file');
 res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
 if(req.method==='HEAD'){res.end();return}createReadStream(file).on('error',()=>res.destroy()).pipe(res);
 }catch{if(!res.headersSent)res.writeHead(404);res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('SoulChain running at http://127.0.0.1:'+port+'/'));
