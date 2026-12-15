'use strict';
// Run with Node 22+, Playwright and Chromium (set EDGE=1 for installed Edge).
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const C = require('../app/collation/core.js');
const P = require('../app/collation/图版校验.js');
const {convert,header} = require('../app/collation/预填待核.cjs');
const root = path.resolve(__dirname, '..');
const page = pathToFileURL(path.join(root, '03_战役空间对读.html')).href;
const read = f => fs.readFileSync(path.join(root, f),'utf8').replace(/^\uFEFF/,'');
const input = obj => ({name:'sample.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(obj))});

async function run(){
  const tsv = read('app/collation/批量试填.tsv');
  assert.equal(C.batch(tsv).length,3);
  assert.equal(header,read('app/collation/空表.tsv').trim());
  const rows = tsv.trim().split(/\r?\n/).slice(1).map(x=>x+'\t示例\t日期\t参见\t自编');
  const {doc} = await convert([header,...rows].join('\n'));
  const cases = await C.unpack(doc);
  assert.equal(cases.length,2);
  for(const c of cases){
    assert(c.sources.every(r=>r.review==='待核' && !r.quote));
    assert(c.issues.every(q=>!q.judgment && !q.assumption));
  }
  await assert.rejects(convert([header,...rows,rows[0].replace('参见','另见')].join('\n')),/冲突/);
  const checked = JSON.parse(read('示例/A-v1.checked.json'));
  const items = checked.book.pages.map(p=>({
    ...p,id:checked.book.key+'#'+p.pdf,title:checked.book.title,
    edition:checked.book.edition,sha256:checked.book.sha256
  }));
  const evidence = {kind:'evidence-v1',items,seal:await C.seal(items)};
  for(const data of [checked,evidence]){
    const imported=await C.legacy(data,'自编');
    assert.equal(imported.length,items.length);
    assert(imported.every(row=>row.s.review==='待核'&&!row.s.quote));
    await assert.rejects(C.legacy({...data,seal:'invalid'},'自编'),/校验/);
  }
  const browser = await chromium.launch({channel:process.env.EDGE?'msedge':'chrome'});
  try{
    const p = await browser.newPage({offline:true,acceptDownloads:true,viewport:{width:1380,height:960}});
    p.setDefaultTimeout(20000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
    p.on('dialog',d=>d.accept());
    const l = selector=>p.locator(selector).first();
    const act = key=>l('[data-a="'+key+'"]').click();
    const map = key=>l('[data-map="'+key+'"]').click();
    const contains = (selector,t)=>p.waitForFunction(([s,text])=>document.querySelector(s)?.textContent.includes(text),[selector,t]);
    const save = async()=>{
      const [download] = await Promise.all([p.waitForEvent('download'),act('save')]);
      return JSON.parse(fs.readFileSync(await download.path(),'utf8'));
    };
    await p.goto(page);
    await l('#plot[data-render]').waitFor();
    const render = await l('#plot').getAttribute('data-render');
    assert(['flat','three'].includes(render));
    assert.equal(await p.locator('#features button').count(),7);
    const original = await save();
    const seed = await C.unpack(original);
    const plate = await p.evaluate(()=>JSON.parse(document.getElementById('bundled').textContent));
    await P.verify(seed[0],plate);
    await assert.rejects(P.verify(seed[0],{...plate,binding:'broken'}),/校验/);
    assert.equal(seed.length,3);
    assert.equal(seed.flatMap(c=>c.sources).length,21);
    for(const c of seed){
      assert(c.sources.every(s=>!s.memo && !s.prior && s.url.startsWith('https://')));
      assert(c.issues.every(q=>!q.memo && !q.assumption && q.judgment?.by==='示例判读'));
    }
    await map('pick/up');await map('prove');
    await l('#plot[data-render=scan]').waitFor();
    await contains('#inspect','上橋');
    await map('model');await map('if');await map('mute/down');
    await contains('.hypResult','上桥');
    await map('model');
    assert.deepEqual(await save(),original);
    await map('q/cs-q5');
    await contains('#paper','这张街道图');
    const talk={schema:'campaign-1',title:'自编练习',period:'未标',sources:{s:['虚构资料','']},
      steps:[{question:'有无确切日期？',refs:[['s','查找日期']],detail:'叙述不应导入'}]};
    await act('load');await l('input[name=items]').setInputFiles(input(talk));await l('#do').click();
    await contains('#inner','讲解待核');await l('#do').click();await l('#pane').waitFor({state:'hidden'});
    const updated = await save(),added=(await C.unpack(updated)).at(-1);
    assert.equal(added.name,'自编练习 · 讲解待核');
    assert(!JSON.stringify(added).includes(talk.steps[0].detail));
    assert(added.sources.length===1 && added.sources.every(s=>s.review==='待核' && !s.raw && !s.quote));
    await act('restore');await l('[name=project]').setInputFiles(input({...doc,sha256:'invalid'}));
    await l('#do').click();await contains('#notice','校验');await l('.dlgHead .x').click();
    assert.deepEqual(await save(),updated);
    await p.goto('about:blank');await p.goto(page+'#flat');await l('#plot[data-render=flat]').waitFor();
    assert.deepEqual(errors,[]);
    console.log('PASS collation',render,'+ flat, 01/02 imports, campaign import, TSV, public samples, source verification and offline readback');
  }finally{await browser.close()}
}
run().catch(err=>{console.error(err);process.exitCode=1});
