// Optional end-to-end checks. Uses the local Pages files and blocks all off-site requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const docs=path.resolve(__dirname,'../docs');
const origin='http://127.0.0.1:4179';
const totals=require('../docs/data/library.json');
const abstracts=require('../docs/data/abstracts.json');

async function exercise(browser,width){
 const page=await browser.newPage({viewport:{width,height:844},locale:'zh-CN',
  hasTouch:width<500,isMobile:width<500,reducedMotion:'reduce',serviceWorkers:'block'});
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 page.setDefaultTimeout(6000);
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  const file=path.resolve(docs,url.pathname.slice(1)||'index.html');
  if(url.origin!==origin||!file.startsWith(docs+path.sep))return route.abort();
  return route.fulfill({path:file});
 });
 const $=selector=>page.locator(selector).first();
 const click=selector=>$(selector).click();
 const close=async dialog=>{
  await click('#'+dialog+' [data-act=close-'+dialog+']');
  await $('#'+dialog).waitFor({state:'hidden'});
 };
 const count=async n=>assert.equal(Number(await $('.result-tools b').textContent()),n);
 const fits=async selector=>assert(await $(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+1),width+' '+selector);
 try{
  await page.goto(origin+'/');
  await count(totals.length);
  await fits('html');
  const article='.entry[data-id=spada]';
  await click(article+' [data-act=save]');
  await click('#nav [href="#shelf"]');
  await $('.shelf-strip').waitFor();
  await $(article+' select').focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  assert.equal(await $(article+' select').inputValue(),'已读');
  await page.reload();
  assert.equal(await $(article+' select').inputValue(),'已读');
  await click('#nav [href="#library"]');
  await $('.library-overview').waitFor();
  await click('.filter-tool');
  await click('#panel [data-filter=area][data-value=design]');
  await $('#panel [data-select=resource]').selectOption('evidence');
  await fits('#panel');
  await click('[data-act=apply-filters]');
  await count(totals.filter(p=>p.area==='design'&&(p.detail?.chart||abstracts[p.id].evidence)).length);
  await click('.match .reset');
  await $('#searchbox select').selectOption('abstract');
  await $('#searchbox input').fill('scientific equation discovery');
  assert.equal(await page.locator('#directions small').evaluateAll(nodes=>nodes.reduce((total,n)=>total+Number(n.textContent),0)),Number(await $('.result-tools b').textContent()));
  const match='.entry[data-id=srscientist] .excerpt';
  await click(match+' button');
  await $('#paper[open] .abstract-text mark').waitFor();
  assert.equal(await $('.abstract-text').getAttribute('lang'),'en');
  await $('.section select').selectOption('experiment');
  assert(await $('.experiment').evaluate(el=>el.getBoundingClientRect().top<innerHeight));
  await fits('#paper');
  await close('paper');
  await click('.match .reset');
  await count(totals.length);
  for(const id of ['turboagent','spada','mech'])await click('.entry[data-id='+id+'] .compare-entry');
  await click('#compare-bar [data-act=compare]');
  await fits('.table-wrap');
  await click('.comparison [data-open]');
  await close('paper');
  await $('#panel.compare[open]').waitFor();
  assert.equal(await page.locator('.comparison th').count(),3);
  await close('panel');
  await click('#compare-bar [data-act=clear-compare]');
  await page.evaluate(()=>window.scrollTo(0,700));
  await $('.list-tools').waitFor();
  await fits('.toolbar .wrap');
  await click('.entry[data-id=mech] h3 a');
  await close('paper');
  await page.waitForFunction(()=>Math.abs(scrollY-700)<3);
  await click('[data-act=return-search]');
  assert(await $('#searchbox input').evaluate(el=>el===document.activeElement));
  await click('#theme');
  if(width>=800){
   for(const mode of ['grid','dense','list']){
    await click('[data-act='+mode+']');
    await fits('.stack.'+mode);
   }
  }else{
   await click('[data-act=more]');
   await click('[data-act=density]');
   await fits('.stack.dense');
  }
  await page.goto(origin+'/#map?node=sim&networkTag=CFD&rank=elite');
  const expected=parseInt(await $('.graph-title span').textContent());
  await click('.graph-bottom a');
  await $('.results').waitFor();
  await count(expected);
  assert.deepEqual(errors,[]);
  console.log(width+'px library, shelf, search, reader, comparison and map checks passed.');
 }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{for(const width of [1280,390,320])await exercise(browser,width)}
 finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
