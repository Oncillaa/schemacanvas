import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
const run=promisify(execFile);
test('portable entry is self-contained and deterministic with a matching inline CSP digest',async t=>{
 const temp=await mkdtemp(join(tmpdir(),'schemacanvas-test-'));t.after(()=>rm(temp,{recursive:true,force:true}));
 const file=join(temp,'SchemaCanvas.html'),script=fileURLToPath(new URL('../tools/build-portable.mjs',import.meta.url));
 await run(process.execPath,[script,file]);const a=await readFile(file,'utf8');
 await run(process.execPath,[script,file]);assert.equal(a,await readFile(file,'utf8'));
 const inline=a.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1];assert.ok(inline);assert.doesNotMatch(inline,/^import\s/m);
 const digest=createHash('sha256').update(inline).digest('base64');assert.ok(a.includes("script-src 'sha256-"+digest+"'"));
 assert.doesNotMatch(a,/<script[^>]+src=/i);assert.doesNotMatch(a,/<link[^>]+rel="stylesheet"/i);assert.match(a,/worker-src 'none'/);assert.match(a,/MIT License/);assert.match(a,/Copyright \(c\) 2026 Oncilla/);
  const shell = a.split('<script type="module">')[0];
  assert.match(shell, /<img[^>]+src="data:image\/svg\+xml;base64,/i);
  assert.match(shell, /<link[^>]+rel="icon"[^>]+href="data:image\/svg\+xml;base64,/i);
  assert.doesNotMatch(shell, /(?:src|href)=["']\.\//i);

});
