import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {FORMAT,VERSION,validate,validateIdent,stringify,parse,ddl,stats,nextName,removeTable,removeColumn,targets,clampPoint,LIMITS,clone} from '../src/model.mjs';
import {demo} from '../src/demo.mjs';
import {texts,errorText} from '../src/strings.mjs';
const bad=(change,re)=>()=>{const d=demo();change(d);assert.throws(()=>validate(d),re);};
test('field atlas fixture is synthetic, deterministic and matches the bundled example',async()=>{
 const file=await readFile(new URL('../examples/field-atlas.json',import.meta.url),'utf8');
 assert.equal(file,stringify(demo()));assert.deepEqual(parse(file),demo());assert.deepEqual(stats(demo()),{tables:4,columns:15,refs:3});
});
test('fresh demo and cloned data have independent object graphs',()=>{const a=demo(),b=clone(a);b.tables[0].columns[0].name='other';assert.equal(demo().tables[0].columns[0].name,'id');assert.equal(a.tables[0].columns[0].name,'id');});
test('empty schema is supported and emits no tables',()=>{const d={format:FORMAT,version:VERSION,name:'Пустая схема',tables:[]};assert.deepEqual(parse(stringify(d)),d);assert.doesNotMatch(ddl(d),/CREATE TABLE/);});
test('PK, nullability and table-level compatible foreign keys are emitted',()=>{const s=ddl(demo());assert.match(s,/"id" INTEGER PRIMARY KEY NOT NULL/);assert.match(s,/  "elevation" REAL\n/);assert.match(s,/FOREIGN KEY \("station_id"\) REFERENCES "stations" \("id"\)/);assert.equal((s.match(/CREATE TABLE/g)??[]).length,4);assert.match(s,/PRAGMA foreign_keys = ON;/);});
test('reserved SQL words are double-quoted when used as ordinary identifiers',()=>{const d=demo();d.tables[0].name='select';d.tables[0].columns[0].name='where';assert.match(ddl(d),/CREATE TABLE "select"/);assert.match(ddl(d),/REFERENCES "select" \("where"\)/);});
test('workspace titles are not interpolated into generated SQL',()=>{const d=demo();d.name='<b>edition</b>';assert.equal(ddl(d),ddl(demo()));});
test('stable references follow renames of their parent and target column',()=>{const d=demo();d.tables[0].name='site';d.tables[0].columns[0].name='site_key';assert.match(ddl(d),/REFERENCES "site" \("site_key"\)/);});
test('nullable foreign keys and self-referencing parents are supported',()=>{const d=demo();const t=d.tables[0];t.columns.push({id:'parent',name:'parent_id',type:'INTEGER',pk:false,required:false,ref:{table:t.id,column:'id'}});assert.match(ddl(d),/  "parent_id" INTEGER,\n  FOREIGN KEY \("parent_id"\) REFERENCES "stations" \("id"\)/);});
test('arbitrary declaration order and circular relationships survive export',()=>{const d=demo();d.tables.reverse();d.tables.find(x=>x.id==='stations').columns.push({id:'visit',name:'last_visit',type:'INTEGER',pk:false,required:false,ref:{table:'visits',column:'id'}});assert.equal(stats(validate(d)).refs,4);});
test('a table without a primary key remains valid but is not a relation target',()=>{const d=removeTable(demo(),'readings');d.tables.find(t=>t.id==='probes').columns[0].pk=false;validate(d);assert.ok(!targets(d,'INTEGER').some(v=>v.ref.table==='probes'));});
test('target choices only include the matching type and primary key',()=>{assert.equal(targets(demo(),'REAL').length,0);assert.deepEqual(targets(demo(),'INTEGER').map(x=>x.label),['probes.id','readings.id','stations.id','visits.id']);});
test('removing the parent table clears only its inbound references',()=>{const d=demo(),e=removeTable(d,'visits');assert.equal(stats(e).refs,1);assert.equal(e.tables.find(t=>t.id==='readings').columns[1].ref,null);assert.equal(stats(d).refs,3);assert.ok(!ddl(e).includes('REFERENCES "visits"'));});
test('removing a column clears inbound references and preserves the source document',()=>{const d=demo(),e=removeColumn(d,'stations','id');assert.equal(e.tables[0].columns.length,3);assert.equal(e.tables[1].columns[1].ref,null);assert.equal(stats(d).refs,3);});
test('cannot remove the only column, or remove non-existent entities',()=>{let d=demo();d.tables[0].columns=d.tables[0].columns.slice(0,1);assert.throws(()=>removeColumn(d,'stations','id'),/1–32/);assert.throws(()=>removeTable(d,'absent'),/not found/);assert.throws(()=>removeColumn(d,'absent','id'),/not found/);assert.throws(()=>removeColumn(d,'stations','absent'),/not found/);});
test('new names use the first free suffix ignoring case',()=>{assert.equal(nextName([],'field'),'field');assert.equal(nextName(['FIELD','FIELD_2','field_4'],'field'),'field_3');});
test('coordinates are integral and clamped without wrapping',()=>{assert.deepEqual(clampPoint(-40,99999),{x:0,y:LIMITS.y});assert.deepEqual(clampPoint(30.6,22.2),{x:31,y:22});});
test('identity grammar and length bound are explicit',()=>{for(const n of ['_','select','a_19','a'.repeat(63)])assert.equal(validateIdent(n),n);for(const n of ['',null,'77','a b','a-b','таблица','x'.repeat(64)])assert.throws(()=>validateIdent(n));});
test('parse rejects invalid JSON and files larger than the UTF-8 byte limit',()=>{assert.throws(()=>parse('{'),/Invalid JSON/);assert.throws(()=>parse('ж'.repeat(262145)),/KiB/);});
test('unrecognized format and future versions fail closed',()=>{assert.throws(()=>parse('{}'),/v1/);const d=demo();d.version=9;assert.throws(()=>parse(JSON.stringify(d)),/v1/);});
for(const [name,change,re] of [
 ['unknown document key',d=>d.note='value',/v1/],['wrong workspace title',d=>d.name=' title',/Workspace/],
 ['multiline workspace title',d=>d.name='first\nsecond',/Workspace/],['bidi control in workspace title',d=>d.name='hello\u202edoc',/Workspace/],
 ['table count beyond maximum',d=>d.tables=Array(25).fill(d.tables[0]),/24/],['duplicate table IDs',d=>d.tables[1].id=d.tables[0].id,/table ID/],
 ['mixed-case table name collision',d=>d.tables[1].name='STATIONS',/unique/],['sqlite_ namespace',d=>d.tables[1].name='SqLiTe_reserved',/reserved/],
 ['fractional position',d=>d.tables[0].x=.3,/position/],['out-of-range position',d=>d.tables[0].y=2300,/position/],
 ['zero columns',d=>d.tables[0].columns=[],/1–32/],['more than 32 columns',d=>d.tables[0].columns=Array(33).fill(d.tables[0].columns[0]),/1–32/],
 ['unknown table key',d=>d.tables[0].rows=[],/structure/],['unknown column key',d=>d.tables[0].columns[0].value=11,/structure/],
 ['duplicate column IDs',d=>d.tables[0].columns[1].id='id',/column ID/],['mixed-case column name collision',d=>d.tables[0].columns[1].name='ID',/unique/],
 ['invalid identifier punctuation',d=>d.tables[0].columns[1].name='value (m)',/ASCII/],['unknown type',d=>d.tables[0].columns[1].type='DATETIME',/type/],
 ['non-boolean nullability',d=>d.tables[0].columns[1].required='yes',/flags/],['nullable primary key',d=>d.tables[0].columns[0].required=false,/NOT NULL/],
 ['multiple primary keys',d=>d.tables[0].columns[1].pk=true,/single-column/],['primitive reference',d=>d.tables[1].columns[1].ref='stations',/reference/],
 ['unrecognized relation property',d=>d.tables[1].columns[1].ref.action='cascade',/reference/],['missing FK table',d=>d.tables[1].columns[1].ref.table='missing',/existing/],
 ['missing FK column',d=>d.tables[1].columns[1].ref.column='missing',/existing/],['non-PK target',d=>d.tables[1].columns[1].ref.column='name',/existing/],
 ['FK type mismatch',d=>d.tables[1].columns[1].type='REAL',/same type/],['invalid schema ID uppercase',d=>d.tables[0].id='ID',/table ID/]
]) test('rejects '+name,bad(change,re));
test('both UI languages have matching keys and errors have a localized fallback',()=>{assert.deepEqual(Object.keys(texts.en).sort(),Object.keys(texts.ru).sort());assert.equal(errorText('Invalid JSON.','ru'),'Некорректный JSON.');assert.equal(errorText('Unspecified','ru'),'Unspecified');});
