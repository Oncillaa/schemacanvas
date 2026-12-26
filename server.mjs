// Small loopback-only server for the standalone browser app. No filesystem listing or writes.
import http from 'node:http';
import {readFile} from 'node:fs/promises';
const root=new URL('./',import.meta.url);
const assets=new Map([
 ['index.html','text/html'],['sw.js','application/javascript'],['src/app.mjs','application/javascript'],['src/strings.mjs','application/javascript'],['src/model.mjs','application/javascript'],['src/demo.mjs','application/javascript'],['src/style.css','text/css'],['assets/rainline-hero.jpg','image/jpeg'],['assets/rainline-loop.webp','image/webp'],['docs/mark.svg','image/svg+xml'],['examples/field-atlas.json','application/json']
]);
const raw=process.env.PORT??'4173';if(!/^\d+$/.test(raw)||Number(raw)>65535)throw new Error('PORT must be 0–65535.');
const base=process.env.BASE_PATH??'/';
if(!/^\/(?:[A-Za-z0-9_-]+\/)*$/.test(base))throw new Error('BASE_PATH must be / or a slash-terminated simple path.');
const server=http.createServer(async(req,res)=>{
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'}).end();return;}
 let path;try{path=new URL(req.url,'http://127.0.0.1').pathname;}catch{res.writeHead(400).end();return;}
 if(!path.startsWith(base)){res.writeHead(404).end();return;}const asset=path.slice(base.length)||'index.html';
 if(!assets.has(asset)){res.writeHead(404).end();return;}try{
  const file=await readFile(new URL(asset,root));res.writeHead(200,{'Content-Type':assets.get(asset)+'; charset=utf-8','Content-Length':file.length,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:file);
 }catch{res.writeHead(500).end();}
});
server.listen(Number(raw),'127.0.0.1',()=>console.log('SchemaCanvas: http://127.0.0.1:'+server.address().port+base));
