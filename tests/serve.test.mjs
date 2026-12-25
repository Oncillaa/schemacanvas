import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
async function start(base) {const cwd=fileURLToPath(new URL('../',import.meta.url)),proc=spawn(process.execPath,['server.mjs'],{cwd,env:{...process.env,PORT:'0',BASE_PATH:base},stdio:['ignore','pipe','inherit']});const r=createInterface({input:proc.stdout});const [line]=await once(r,'line');r.close();const url=line.split(' ').at(-1);return {proc,url};}
test('real standalone entry works under a nested Pages-like path and only serves app files',async t=>{
 const {proc,url}=await start('/apps/schemacanvas/');t.after(async()=>{proc.kill();await once(proc,'exit');});
 const entry=await fetch(url);assert.equal(entry.status,200);assert.match(entry.headers.get('content-type'),/text\/html/);const html=await entry.text();assert.match(html,/src="\.\/src\/app\.mjs"/);
 for(const p of ['src/app.mjs','src/strings.mjs','src/model.mjs','src/demo.mjs','src/style.css','docs/mark.svg','sw.js','examples/field-atlas.json'])assert.equal((await fetch(new URL(p,url))).status,200,p);
 assert.equal((await fetch(new URL('index.html',url),{method:'HEAD'})).status,200);assert.equal((await fetch(new URL('anything',url))).status,404);assert.equal((await fetch(new URL('package.json',url))).status,404);assert.equal((await fetch(new URL('/',url))).status,404);assert.equal((await fetch(url,{method:'POST'})).status,405);
});
