/* Optional offline browser check. Run with Playwright and Chrome installed.
   The fixture PDF is generated in memory. No paper or shelf requests leave Chrome. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const docs=path.resolve(__dirname,'../docs');
const origin='http://127.0.0.1:4179';
const source=require('../docs/data/pdfs.json').cadreview.find(v=>v.mode==='js').url;

async function check(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const tab=await browser.newPage({viewport:{width:1380,height:940}});
  const errors=[];
  tab.on('pageerror',e=>errors.push(e.message));
  await tab.setContent(Array.from({length:39},(_,i)=>
   `<section style="break-before:page"><h1>Page ${i+1}</h1><p>${'Sample text for scrolling. '.repeat(80)}</p></section>`).join(''));
  const pdf=await tab.pdf({format:'Letter'});
  await tab.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.href===source)return route.fulfill({body:pdf,contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':'*'}});
   if(url.origin!==origin)return route.abort();
   const file=path.resolve(docs,url.pathname.slice(1)||'index.html');
   if(!file.startsWith(docs+path.sep))return route.abort();
   return route.fulfill({path:file});
  });
  tab.setDefaultTimeout(10000);
  const click=key=>tab.click(`[data-pdf="${key}"]`);
  const at=page=>tab.waitForFunction(page=>{
   const box=document.querySelector(`.pdf-sheet[data-page="${page}"]`);
   return +document.querySelector('#pdf-jump input')?.value===page&&!!box?.querySelector('canvas,.pdf-text');
  },page);
  const stage=tab.locator('#pdf-stage');
  const offset=()=>stage.evaluate(el=>el.scrollTop);
  await tab.goto(origin+'/#library?id=cadreview');
  await tab.click('#paper .main-actions [data-act=read-pdf]');
  await at(1);
  assert.equal(await tab.locator('.pdf-sheet').count(),39);
  await tab.fill('#pdf-jump input','3');
  await tab.press('#pdf-jump input','Enter');
  await at(3);
  await tab.waitForSelector('.pdf-sheet[data-page="4"] canvas');
  const distance=await stage.evaluate(el=>el.children[3].offsetTop-el.children[2].offsetTop);
  await stage.hover();
  await tab.mouse.wheel(0,distance);
  await at(4);
  await tab.mouse.wheel(0,-distance);
  await at(3);
  await stage.evaluate(el=>el.scrollBy(0,200));
  const previous=await offset();
  await click('exit');
  await tab.click('#paper .main-actions [data-act=read-pdf]');
  await at(3);
  assert(Math.abs(await offset()-previous)<3,'Restore the offset inside the saved page');
  await click('plus');
  await at(3);
  await click('text');
  await tab.waitForSelector('.pdf-sheet[data-page="3"] .pdf-text');
  await stage.evaluate(el=>el.scrollTop=el.children[3].offsetTop);
  await at(4);
  await click('text');
  await tab.waitForSelector('.pdf-sheet[data-page="4"] canvas');
  await stage.evaluate(el=>el.scrollTop=el.scrollHeight);
  await at(39);
  assert(await tab.isDisabled('[data-pdf=next]'));
  assert(await stage.locator('canvas').count()<6,'Release distant canvases');
  await click('exit');
  assert.equal(await tab.locator('#pdf-reader canvas').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Continuous PDF and text scrolling, page jumps, zoom, resume and cleanup passed.');
 }finally{await browser.close()}
}
check().catch(error=>{console.error(error);process.exitCode=1});
