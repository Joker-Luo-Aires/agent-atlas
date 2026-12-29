// Offline Chrome checks. Only this disposable context's storage and downloads are used.
const {chromium}=require('playwright');
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const docs=path.resolve(__dirname,'../docs');
const origin='http://127.0.0.1:4179/';
const paper='.entry[data-id=spada]';
const errors=[];
async function download(page,button){
 const [file]=await Promise.all([page.waitForEvent('download'),page.click(button)]);
 return fs.readFile(await file.path(),'utf8');
}
const hasText=(page,selector,text)=>page.waitForFunction(([q,t])=>document.querySelector(q)?.textContent.includes(t),[selector,text]);
const hasNote=(page,text)=>page.waitForFunction(t=>document.querySelector('#my-note')?.value===t,text);
async function checkNotes(a,b){
 await a.goto(origin+'#library');
 const bookmark=a.locator(paper+' [data-act=save]');
 if(await bookmark.getAttribute('aria-pressed')==='false')await bookmark.click();
 await a.click('#nav [href="#shelf"]');
 await hasText(a,'#note-count','0');
 await a.click(paper+' h3 [data-open]');
 await a.fill('#my-note','初稿');
 await hasText(a,'#note-status','已保存');
 await a.locator('#my-note').blur();
 await hasText(a,'#note-count','1');
 await b.goto(origin+'#library?id=spada');
 await hasNote(b,'初稿');
 await b.fill('#my-note','补充证据');
 await hasNote(a,'补充证据');
 assert((await download(a,'#paper [data-act=note-export]')).includes('补充证据'));

 // Hold the article lock so both edits start from the exact same revision.
 await a.evaluate(()=>new Promise(ready=>{
  navigator.locks.request('atlas-note-spada',()=>new Promise(finish=>{window.unlock=finish;ready()}));
 }));
 await a.fill('#my-note','版本甲');
 await a.locator('#my-note').blur();
 await b.fill('#my-note','版本乙');
 await a.evaluate(()=>window.unlock());
 await b.locator('#paper .note-recovery').waitFor();
 await b.selectOption('#paper .progress select','已读');
 await b.reload();
 await hasNote(b,'版本乙');
 assert.equal(await b.inputValue('#paper .note-recovery textarea'),'版本甲');
 const both=await download(b,'#paper [data-act=note-export]');
 assert(both.includes('版本甲')&&both.includes('版本乙'));
 await b.click('#paper [data-note=merge]');
 await b.locator('#paper .note-recovery').waitFor({state:'hidden'});
 const merged='版本甲\n\n版本乙';
 await hasNote(a,merged);
 // Chrome's real IME path must keep partial phonetic input private and intact.
 await a.bringToFront();
 await a.press('#my-note','Control+End');
 const cdp=await a.context().newCDPSession(a);
 await cdp.send('Input.imeSetComposition',{text:'xian',selectionStart:4,selectionEnd:4});
 assert.equal(await b.inputValue('#my-note'),merged);
 await b.fill('#my-note','另一个版本');
 await hasText(a,'#note-status','其他标签页');
 assert.equal(await a.inputValue('#my-note'),merged+'xian');
 await cdp.send('Input.insertText',{text:'限制'});
 await a.locator('#paper .note-recovery').waitFor();
 assert.equal(await a.inputValue('#my-note'),merged+'限制');
 assert.equal(await a.inputValue('#paper .note-recovery textarea'),'另一个版本');
 await cdp.detach();
 await a.click('#paper [data-note=merge]');
 await a.locator('#paper .note-recovery').waitFor({state:'hidden'});
 await b.locator('#my-note').blur();
 await hasNote(b,'另一个版本\n\n'+merged+'限制');
 await a.click('#paper [data-act=close-paper]');
 await a.locator('#paper').waitFor({state:'hidden'});
 await a.click('.shelf-extra [data-act=notes]');
 assert((await download(a,'#panel [data-act=all-notes]')).includes(merged));
 await b.fill('#my-note','');
 await hasText(a,'#note-count','0');
 await hasText(a,'#panel','无需先收藏');
 await a.click('#panel [data-act=close-panel]');
}
async function checkPdf(a){
 await a.click('#nav [href="#library"]');
 await a.click(paper+' [data-act=read-pdf]');
 await a.click('[data-pdf=notes]');
 await a.fill('#pdf-note','原文笔记');
 await hasText(a,'#pdf-saved','已保存');
 assert((await download(a,'#pdf-notes [data-act=note-export]')).includes('原文笔记'));
 await a.click('[data-pdf=exit]');
 await a.click(paper+' h3 [data-open]');
 await hasNote(a,'原文笔记');
 await a.locator('#paper [data-act=read-pdf]').first().click();
 await a.fill('#pdf-note','原文与详情一致');
 await hasNote(a,'原文与详情一致');
 await a.click('[data-pdf=exit]');
 await a.click('#paper [data-act=close-paper]');
 await a.locator('#paper').waitFor({state:'hidden'});
}
async function checkComparison(a,b){
 const toggle=(p,id)=>p.click('.entry[data-id='+id+'] .compare-entry');
 for(const id of ['turboagent','spada'])await toggle(a,id);
 await a.click('#compare-bar [data-act=compare]');
 const button='#panel [data-act=compare-export]';
 const before=await download(a,button);
 assert(!before.includes('实验数据 · 作者报告'));
 assert.equal(await a.locator('.compare-measures').count(),0);
 await b.goto(origin+'#library');
 for(const id of ['spada','mech'])await toggle(b,id);
 await a.locator('.compare-changed').waitFor();
 assert.equal(await download(a,button),before);
 await b.click('#compare-bar [data-act=clear-compare]');
 await a.locator('#compare-bar').waitFor({state:'hidden'});
 assert.equal(await download(a,button),before);
 await a.click('.compare-changed [data-act=compare]');
 assert.equal(await a.locator('.comparison').count(),0);
 await a.click('#panel [data-act=close-panel]');
}
async function checkExperiments(a){
 const lib=require('../docs/data/library.json'),articles=require('../docs/data/abstracts.json');
 const hasResults=p=>p.detail?.chart||articles[p.id]?.evidence;
 const examples=lib.filter(hasResults),blank=lib.find(p=>!hasResults(p));
 for(let i=0;i<examples.length;i+=2){
  const pair=examples.slice(i,i+2);
  await a.evaluate(ids=>localStorage.setItem('atlas-compare',JSON.stringify(ids)),[blank,...pair].map(p=>p.id));
  await a.reload();
  await a.click('#compare-bar [data-act=compare]');
  const md=await download(a,'#panel [data-act=compare-export]');
  const row=a.locator('.comparison tr:has(.compare-measures)');
  const text=await row.textContent();
  for(const result of [text,md])assert(result.includes('本站尚未整理'));
  for(const [j,p] of pair.entries()){
   const chart=p.detail?.chart,e=articles[p.id]?.evidence,d=chart||e;
   const cell=row.locator('td').nth(j+1);
   const rendered=await cell.locator('.compare-measures [role=row]').evaluateAll(rows=>
    rows.map(row=>[...row.children].map(span=>span.textContent)));
   const values=chart?chart.rows.map(([label,n])=>[label,n+'%']):[e.columns,...e.rows];
   assert.deepEqual(rendered,values,p.id);
   for(const line of values)assert(md.includes(line.join(' · ')),p.id);
   for(const field of [d.title,chart?.caption,e?.setup,e?.analysis,e?.caution].filter(Boolean)){
    assert(md.includes(field)&&text.includes(field),p.id);
   }
   for(const [,url] of e?.links||[])assert(md.includes(url),p.id);
  }
  await a.click('#panel [data-act=close-panel]');
 }
}
async function checkFullStorage(a){
 await a.click(paper+' h3 [data-open]');
 await hasNote(a,'原文与详情一致');
 // Fill only the disposable test origin until even one more byte is rejected.
 await a.evaluate(()=>{
  let n=0;
  for(let step=5*1024*1024;step;step=Math.floor(step/2)){
   try{localStorage.setItem('test','x'.repeat(n+step));n+=step}
   catch(e){if(e.name!=='QuotaExceededError')throw e}
  }
 });
 const draft='存储满时仍可导出、重试或刷新找回的临时草稿';
 await a.fill('#my-note',draft);
 await a.locator('#paper .note-recovery').waitFor();
 await a.selectOption('#paper .progress select','在读');
 await hasNote(a,draft);
 await a.reload();
 await hasNote(a,draft);
 const text=await download(a,'#paper [data-act=note-export]');
 assert(text.includes(draft)&&text.includes('原文与详情一致'));
 await a.evaluate(()=>localStorage.removeItem('test'));
 await a.click('#paper [data-note=retry]');
 await a.locator('#paper .note-recovery').waitFor({state:'hidden'});
 await a.reload();
 await hasNote(a,draft);
 assert(!await a.locator('#paper .note-recovery').isVisible());
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const ctx=await browser.newContext({serviceWorkers:'block',reducedMotion:'reduce',viewport:{width:1280,height:844}});
  ctx.setDefaultTimeout(6000);
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await ctx.route('**/*',route=>{
   const url=new URL(route.request().url());
   const file=path.resolve(docs,url.pathname.slice(1)||'index.html');
   if(url.origin+'/'!==origin||!file.startsWith(docs+path.sep))return route.abort();
   return route.fulfill({path:file});
  });
  const a=await ctx.newPage(),b=await ctx.newPage();
  await checkNotes(a,b);
  await checkPdf(a);
  await checkComparison(a,b);
  await b.close();
  await checkExperiments(a);
  await checkFullStorage(a);
  assert.deepEqual(errors,[]);
  console.log('Two-tab and IME conflicts, PDF notes, comparison snapshots, experiment exports and full-storage checks passed.');
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
