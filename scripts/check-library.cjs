// Optional end-to-end checks. Uses the local Pages files and blocks all off-site requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const docs=path.resolve(__dirname,'../docs');
const origin='http://127.0.0.1:4179';
const totals=require('../docs/data/library.json');
const abstracts=require('../docs/data/abstracts.json');

async function checkAppearance(page,width){
 const hash='#library?q=agent&scope=title&resource=pdf&sort=az';
 const readIds=()=>page.locator('.stack .entry').evaluateAll(rows=>rows.map(row=>row.dataset.id));
 await page.goto(origin+'/'+hash);
 await page.locator('.stack .entry').first().waitFor();
 const ids=await readIds();
 const check=async (dark=false)=>{
  await page.locator('.stack .entry').first().waitFor();
  const wide=page.viewportSize().width>=981;
  await page.locator((wide?'.toolbar':'#rail')+' #nav [href="#library"][aria-current]').waitFor();
  assert.equal(await page.locator('#nav').count(),1);
  assert.equal(await page.locator('#appearance,#appearance-menu,[data-skin]').count(),0);
  assert.equal(await page.locator('html[data-theme=dark]').count(),Number(dark));
  assert.equal(new URL(page.url()).hash,hash);
  assert.equal(await page.locator('#searchbox input').inputValue(),'agent');
  assert.equal(await page.locator('#searchbox select').inputValue(),'title');
  assert.equal(await page.locator('.filters-line [data-select=resource]').inputValue(),'pdf');
  assert.equal(await page.locator('.bar [data-select=sort]').inputValue(),'az');
  assert.deepEqual(await readIds(),ids);
  return page.locator('.stack .entry').first().evaluate(row=>{
   const {color,backgroundColor,padding,borderRadius}=getComputedStyle(row);
   return {color,backgroundColor,padding,borderRadius,width:row.clientWidth};
  });
 };
 // Legacy preview URLs and saved choices must not override the one shared layout.
 const baseline=await check();
 await page.goto(origin+'/?skin=ink'+hash);
 assert.deepEqual(await check(),baseline);
 await page.evaluate(()=>localStorage.setItem('atlas-skin','air'));
 await page.goto(origin+'/'+hash);
 await page.reload();
 assert.deepEqual(await check(),baseline);
 // Clicking the sticky control should leave the same article in view.
 const paper=page.locator('.stack .entry').nth(5);
 const distance=()=>paper.evaluate(row=>row.getBoundingClientRect().top);
 await paper.evaluate(row=>row.scrollIntoView({block:'center'}));
 await page.locator('.list-tools').waitFor();
 const position=await distance();
 const toggle=page.locator('#theme');
 const box=await toggle.boundingBox();
 await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
 const dark=await check(true);
 assert.notEqual(dark.backgroundColor,baseline.backgroundColor,'The paper background must reflect dark mode');
 assert(Math.abs(await distance()-position)<3,'Changing theme must preserve the reading position');
 await page.reload();
 assert.deepEqual(await check(true),dark);
 await toggle.click();
 assert.deepEqual(await check(),baseline);
 await page.evaluate(()=>window.scrollTo(0,0));
 if(width>=981){
  await page.locator('.modes [data-act=grid]').click();
  for(const w of [980,981,390,width]){
   await page.setViewportSize({width:w,height:844});
   await check();
   await page.locator('.stack.grid').waitFor();
  }
  await page.locator('.modes [data-act=list]').click();
  assert.deepEqual(await check(),baseline);
 }
}

async function checkComparisonSelection(page,article){
 const card=page.locator(article);
 const compare=card.locator('.compare-entry'),bookmark=card.locator('[data-act=save]');
 const check=async (selected,saved)=>{
  // Keep pointer hover independent of selection when sampling the card edges.
  await page.mouse.move(0,0);
  assert.equal(await compare.getAttribute('aria-pressed'),String(selected));
  assert.equal((await compare.innerText()).trim(),selected?'已选':'对读');
  assert.equal(await bookmark.getAttribute('aria-pressed'),String(saved));
  await page.locator('#compare-bar').waitFor({state:selected?'visible':'hidden'});
  if(selected){
   const shortcut=page.locator('.toolbar #compare-bar [data-act=compare]');
   assert(await shortcut.isVisible());
   assert.match(await shortcut.innerText(),/1\/3/);
  }
  return card.evaluate(el=>{
   const css=getComputedStyle(el);
   return [css.borderLeft,css.borderRight,css.borderTop,css.borderBottom,css.boxShadow];
  });
 };
 const edges=await check(false,false);
 await compare.click();
 assert.deepEqual(await check(true,false),edges,'Adding a comparison must not outline or stripe the card');
 await compare.click();
 assert.deepEqual(await check(false,false),edges);
 await bookmark.click();
 const bookmarked=await check(false,true);
 await compare.click();
 assert.deepEqual(await check(true,true),bookmarked);
 await compare.click();
 assert.deepEqual(await check(false,true),bookmarked,'Removing a comparison must preserve the bookmark');
}

async function exercise(browser,width){
 const page=await browser.newPage({viewport:{width,height:844},locale:'zh-CN',colorScheme:'light',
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
  await checkAppearance(page,width);
  await page.goto(origin+'/');
  await page.waitForFunction(()=>document.querySelector('#searchbox input')?.value==='');
  await count(totals.length);
  await fits('html');
  const article='.entry[data-id=spada]';
  await checkComparisonSelection(page,article);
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
  assert.equal(await page.locator('#directions a:not(.all-areas) small').evaluateAll(nodes=>nodes.reduce((total,n)=>total+Number(n.textContent),0)),Number(await $('.result-tools b').textContent()));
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
  // Center the actual link so Playwright need not scroll it out from under the sticky toolbar.
  const title=page.locator('.entry h3 [data-open]').nth(5);
  await title.evaluate(el=>el.scrollIntoView({block:'center'}));
  await $('.list-tools').waitFor();
  await fits('.toolbar .wrap');
  const before=await page.evaluate(()=>scrollY);
  await title.click();
  await close('paper');
  await page.waitForFunction(y=>Math.abs(scrollY-y)<3,before);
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
  console.log(width+'px appearance, library, shelf, search, reader, comparison and map checks passed.');
 }finally{await page.close()}
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{for(const width of [1280,390,320])await exercise(browser,width)}
 finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
