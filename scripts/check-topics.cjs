// Exercise the local-only collections in an isolated browser with no off-site requests.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const docs=path.resolve(__dirname,'../docs'),origin='http://127.0.0.1:4179';

async function check(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  page.setDefaultTimeout(4000);
  const errors=[],requests=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   requests.push(decodeURIComponent(url.href));
   if(url.origin!==origin||url.pathname.includes('..'))return route.abort();
   return route.fulfill({path:path.join(docs,url.pathname==='/'?'index.html':url.pathname)});
  });
  const click=selector=>page.locator(selector).first().click();
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('atlas-topics')||'[]'));
  const shelf=()=>page.evaluate(()=>localStorage.getItem('atlas-shelf'));
  const editor='#panel[open] [data-topic-editor]',list='#panel[open] [data-topic-list]';
  const add=async name=>{
   await page.fill(editor+' form input',name);
   await click(editor+' [type=submit]');
  };
  const fit=()=>page.evaluate(()=>['#panel','#paper'].every(s=>{
   const el=document.querySelector(s);return !el.open||el.scrollWidth<=el.clientWidth+1;
  }));
  const name='私有专题 <em>测试</em> & 冷却设计',second='流体仿真';
  await page.goto(origin+'/#library?id=react');
  await click('#paper [data-topic-paper]');
  const before=await shelf();
  await add(name);await add(second);
  assert.equal(await page.locator(editor+' em').count(),0);
  await add(' '+second+' ');
  assert.deepEqual(await read(),[[name,['react']],[second,['react']]]);
  assert(await fit());
  await click(editor+' input[type=checkbox]');
  assert.deepEqual(await read(),[[name,[]],[second,['react']]]);
  await click(editor+' input[type=checkbox]');
  await click(editor+' [data-act=close-panel]');
  await page.reload();
  await page.waitForSelector('#paper [data-topic-paper]');
  assert.match(await page.innerText('#paper [data-topic-paper]'),/2/);
  await page.goto(origin+'/#shelf');
  await click('.shelf-extra [data-act=topics]');
  await page.locator(list).waitFor();
  await page.locator(list+' summary').nth(1).click();
  assert(await fit());
  await page.locator(list+' [data-open]').nth(1).click();
  await page.locator('#paper[open]').waitFor();
  assert(!decodeURIComponent(page.url()).includes('私有专题'));
  await page.keyboard.press('Escape');
  await page.locator(list).waitFor();
  assert.equal(await page.locator(list+' details[open]').count(),2);
  assert.equal(await page.evaluate(()=>document.activeElement.closest('details')?.dataset.topic),second);
  await click(list+' [data-topic-remove]');
  assert.deepEqual(await read(),[[name,[]],[second,['react']]]);
  await click(list+' [data-topic-delete]');
  assert.deepEqual(await read(),[[second,['react']]]);
  assert.equal(await shelf(),before);
  assert(!requests.some(url=>url.includes('私有专题')));
  await page.evaluate(()=>{
   const original=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){
    if(k==='atlas-topics'){
     Storage.prototype.setItem=original;
     throw new Error('Storage unavailable');
    }
    return original.call(this,k,v);
   };
  });
  await click(list+' [data-topic-remove]');
  assert.match(await page.innerText('#panel .paper-status'),/保存失败/);
  assert.deepEqual(await read(),[[second,['react']]]);
  await page.evaluate(()=>localStorage.setItem('atlas-topics','{bad'));
  await page.reload();
  await click('.shelf-extra [data-act=topics]');
  await page.locator('#panel [role=alert]').waitFor();
  assert.equal(await page.evaluate(()=>localStorage.getItem('atlas-topics')),'{bad');
  assert.deepEqual(errors,[]);
  console.log('Local topic checks passed: assignment, removal, return, mobile layout and storage isolation.');
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1});
