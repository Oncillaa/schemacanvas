// Bundle our own five modules/styles into one standalone entry. No third-party bundler.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { basename, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url);
const read = (file) => readFile(new URL(file, root), 'utf8');
const modules = ['model','demo','strings','app'];
let script = '';
for (const part of modules) {
  const code = (await read('src/'+part+'.mjs'))
    .replace(/^import\s+[\s\S]*?\s+from\s+['"][^'"]+['"];?\s*$/gm,'')
    .replace(/^export\s+(?=(?:const|function|let|class)\b)/gm,'');
  if (/<\/script\b/i.test(code)) throw new Error('Unescaped HTML script boundary');
  script += '\n// --- '+part+' ---\n'+code+'\n';
}
const hash = createHash('sha256').update(script).digest('base64');
const icon = 'data:image/svg+xml;base64,'+Buffer.from(await read('docs/mark.svg')).toString('base64');
const css = await read('src/style.css');
const license = await read('LICENSE');
const html = (await read('index.html'))
  .replaceAll("./docs/mark.svg", icon)
  .replace(/<!doctype html>/i,()=> '<!doctype html>\n<!--\n'+license+'\n-->')
  .replace(/<link\b(?=[^>]+rel=['"]icon['"])[^>]*>/i, () => '<link rel="icon" href="'+icon+'">')
  .replace(/<link\b(?=[^>]+rel=['"]stylesheet['"])[^>]*>/i, () => '<style>\n'+css+'\n</style>')
  .replace(/<script\b(?=[^>]+src=['"].*?app\.mjs['"])[^>]*>\s*<\/script>/i, () => '<script type="module">'+script+'</script>')
  .replace("script-src 'self'", "script-src 'sha256-"+hash+"'")
  .replace("worker-src 'self'", "worker-src 'none'");
if (!html.includes('<script type="module">'+script+'</script>') || !html.includes('<style>\n'+css)) throw new Error('Static entry changed. Review the portable packer.');
const dest = resolve(process.argv[2] || fileURLToPath(new URL('../dist/SchemaCanvas.html',import.meta.url)));
if(basename(dest)!=='SchemaCanvas.html') throw new Error('Output must be named SchemaCanvas.html');
await mkdir(dirname(dest),{recursive:true}); await writeFile(dest, html);
console.log('Portable HTML: '+dest+' ('+Buffer.byteLength(html)+' bytes)');
