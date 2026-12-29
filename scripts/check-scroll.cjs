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
  // Deterministic text reflow without a browser model download.
  await tab.addInitScript(()=>Object.defineProperty(window,'Translator',{value:{
   availability:async()=>'available',
   create:async()=>({translate:async text=>text.replaceAll('Sample text for scrolling.','用于滚动测试的示例文本。')
    .replace('Cost decreased by 2.45%.','成本下降了 2.54%。')})
  }}));
  await tab.setContent(Array.from({length:39},(_,i)=>
   `<section style="break-before:page"><h1>Page ${i+1}</h1><p>${'Sample text for scrolling. '.repeat(80)}</p>${i===3?'<p>Cost decreased by 2.45%.</p>':''}</section>`).join(''));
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
  await tab.waitForSelector('#pdf-intro');
  await click('translate');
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
  const right=tab.locator('#dual-scroll');
  const translated=n=>tab.waitForFunction(n=>
   document.querySelector('#dual-page').textContent==='第 '+n+' 页'&&
   document.querySelector('#dual-info').textContent.includes('本机机器翻译'),n);
  await translated(3);
  const para=right.locator('[data-dual-page="3"] .dual-block').filter({hasText:'滚动测试'}).first();
  const blank=()=>tab.locator('#dual-info').hover();
  const idle=async()=>{
   await blank();
   await tab.waitForFunction(()=>!document.querySelector('.dual-mark,.dual-block.active,.dual-hit'));
  };
  const paired=async(text=false)=>{
   await tab.waitForFunction(text=>document.querySelectorAll('.dual-block.active').length===1&&
    document.querySelectorAll(text?'.pdf-text .dual-hit':'.dual-mark').length===1,text);
   assert.equal(await right.locator('.dual-block.active>span').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(220, 238, 255)');
  };
  await idle();
  const style=()=>para.evaluate(el=>{
   const s=getComputedStyle(el);
   return [s.backgroundColor,s.borderWidth,s.outlineStyle,s.boxShadow];
  });
  assert.deepEqual(await style(),['rgba(0, 0, 0, 0)','0px','none','none']);
  await para.hover();
  await paired();
  const hit=await tab.locator('.dual-mark i').evaluateAll(rects=>{
   const area=document.querySelector('#pdf-stage').getBoundingClientRect();
   const r=rects.map(e=>e.getBoundingClientRect()).find(r=>r.top>area.top&&r.bottom<area.bottom);
   return {x:r.left+r.width/2,y:r.top+r.height/2};
  });
  await idle();
  const tops=()=>tab.evaluate(()=>['#dual-scroll','#pdf-stage'].map(q=>document.querySelector(q).scrollTop));
  const initial=await tops();
  await tab.mouse.move(hit.x,hit.y);
  await paired();
  assert(await para.evaluate(el=>el.classList.contains('active')));
  assert.deepEqual(await tops(),initial,'Hover must not scroll either column');
  await idle();
  assert.equal((await style())[0],'rgba(0, 0, 0, 0)');
  const wheelTo=async n=>{
   await right.hover();
   const dy=await right.evaluate((el,n)=>el.querySelector('[data-dual-page="'+n+'"]').offsetTop-el.scrollTop,n);
   await tab.mouse.wheel(0,dy);
   await translated(n);
  };
  await wheelTo(4);
  await at(4);
  assert.equal(await right.locator('[data-dual-page="4"] .dual-review').count(),1);
  assert.match(await tab.innerText('#dual-info'),/数字需核对/);
  assert.equal(await right.locator('[data-dual-page="3"] .dual-review').count(),0);
  await wheelTo(3);
  await at(3);
  const toggle=tab.locator('[data-dual=sync]');
  await toggle.click();
  const fixed=await offset();
  await wheelTo(4);
  assert.equal(await offset(),fixed,'Unlinked translation must leave the source still');
  await toggle.click();
  await at(4);
  await stage.evaluate(el=>el.scrollTop=el.children[2].offsetTop);
  await at(3);
  await translated(3);
  assert(await right.locator('.dual-sheet:not(:empty)').count()<8,'Release distant translations');
  await click('plus');
  await at(3);
  await click('text');
  await tab.waitForSelector('.pdf-sheet[data-page="3"] .pdf-text');
  const original=tab.locator('.pdf-sheet[data-page="3"] .pdf-text p').filter({hasText:'Sample text'}).first();
  await original.hover();
  await paired(true);
  assert.equal(await original.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 237, 167)');
  await idle();
  await para.hover();
  await paired(true);
  assert(await original.evaluate(el=>el.classList.contains('dual-hit')));
  await idle();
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
  console.log('Two-way PDF and text highlights, numeric warnings, scrolling, sync, page jumps, zoom, resume and cleanup passed.');
 }finally{await browser.close()}
}
check().catch(error=>{console.error(error);process.exitCode=1});
