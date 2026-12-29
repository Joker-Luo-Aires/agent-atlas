// Exercise real local downloads, concurrent tabs and a full quota in a disposable Chrome profile.
const {chromium}=require('playwright');
const fs=require('node:fs/promises'),path=require('node:path'),assert=require('node:assert/strict');
const docs=path.resolve(__dirname,'../docs'),origin='http://127.0.0.1:4179/';
const open='.shelf-extra [data-act=notes]',backup='[data-notebook=backup]',confirm='[data-notebook=confirm]';
const status='[data-notebook-status]',cancel='[data-notebook=cancel]';
const checkText=(page,selector,part)=>page.waitForFunction(([s,t])=>document.querySelector(s)?.textContent.includes(t),[selector,part]);
const read=(page,id)=>page.evaluate(id=>localStorage.getItem('atlas-note-'+id),id);
const send=(page,data)=>page.setInputFiles('[data-notebook-file]',{
 name:'notes.json',mimeType:'application/json',buffer:Buffer.from(typeof data==='string'?data:JSON.stringify(data))
});
async function test(browser){
 const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:360,height:740},isMobile:true,hasTouch:true});
 ctx.setDefaultTimeout(6000);
 const errors=[];
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
 await ctx.route('**/*',route=>{
  const u=new URL(route.request().url());
  const file=path.resolve(docs,u.pathname.slice(1)||'index.html');
  if(u.origin+'/'!==origin||!file.startsWith(docs+path.sep))return route.abort();
  return route.fulfill({path:file});
 });
 const a=await ctx.newPage(),b=await ctx.newPage();
 await a.goto(origin+'#shelf');
 await a.waitForSelector(open);
 const original='保留换行\n<b id="not-markup">仅为文字</b>';
 await a.evaluate(text=>{
  localStorage.setItem('atlas-note-react',text);
  localStorage.setItem('atlas-note-unknown','不属于论文库');
  localStorage.setItem('atlas-shelf','[["spada","已读"]]');
 },original);
 await a.tap(open);
 const [download]=await Promise.all([a.waitForEvent('download'),a.tap(backup)]);
 const file=JSON.parse(await fs.readFile(await download.path(),'utf8'));
 assert.deepEqual(file.notes,[{id:'react',text:original}]);
 assert.equal(JSON.stringify(file).includes('spada'),false);
 await a.evaluate(()=>{
  localStorage.removeItem('atlas-note-react');
  localStorage.setItem('atlas-note-mech','已有笔记');
  sessionStorage.setItem('atlas-note-drafts-v1',JSON.stringify([['spada',{text:'本页草稿',base:''}]]));
 });
 await a.reload();
 await a.tap(open);
 await a.tap(backup);
 await checkText(a,status,'草稿');
 await send(a,'{');
 await checkText(a,status,'无法读取');
 await send(a,{...file,version:0});
 await checkText(a,status,'版本不匹配');
 const [picker]=await Promise.all([a.waitForEvent('filechooser'),a.tap('[data-notebook=choose]')]);
 await picker.setFiles({name:'notes.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
 await checkText(a,confirm,'1 篇');
 await a.tap(cancel);
 assert.equal(await read(a,'react'),null);
 const mixed={...file,notes:[...file.notes,...['spada','mech','foam2','turboagent','text2cad'].map(id=>({id,text:'备份 '+id})),
  {id:'rag',text:'a'.repeat(16001)},{id:'agent95',text:3},{id:'autogen',text:'版本一'},{id:'autogen',text:'版本二'},
  {id:'__proto__',text:'无效'},null,{id:'harness',text:'  '}]};
 await send(a,mixed);
 await checkText(a,confirm,'4 篇');
 await checkText(a,'#panel','跳过 7 条');
 assert.equal(await read(a,'text2cad'),null);
 // One paper is edited after preview. A second is locked for an active save.
 await b.goto(origin+'#library?id=turboagent');
 await b.fill('#my-note','另一页刚写入的笔记');
 await checkText(b,'#note-status','已保存');
 await b.evaluate(()=>new Promise(ready=>{
  navigator.locks.request('atlas-note-foam2',()=>new Promise(done=>{window.unlock=done;ready()}));
 }));
 await a.tap(confirm);
 await checkText(a,status,'已恢复 2 篇');
 await checkText(a,status,'正在编辑');
 await b.evaluate(()=>window.unlock());
 assert.equal(await read(a,'react'),original);
 assert.equal(await a.locator('#not-markup').count(),0);
 assert.equal(await read(a,'text2cad'),'备份 text2cad');
 assert.equal(await read(a,'mech'),'已有笔记');
 assert.equal(await read(a,'turboagent'),'另一页刚写入的笔记');
 for(const id of ['spada','foam2','rag','agent95','autogen','__proto__','harness'])assert.equal(await read(a,id),null);
 assert.equal(await a.evaluate(()=>localStorage.getItem('atlas-shelf')),'[["spada","已读"]]');
 await b.close();
 await send(a,{...file,notes:[{id:'foam2',text:'备份内容'}]});
 await checkText(a,confirm,'1 篇');
 await a.evaluate(()=>{
  let n=0;
  for(let step=5*1024*1024;step;step=Math.floor(step/2)){
   try{localStorage.setItem('test-fill','x'.repeat(n+step));n+=step}
   catch(e){if(e.name!=='QuotaExceededError')throw e}
  }
 });
 await a.tap(confirm);
 await checkText(a,status,'写入失败');
 assert.equal(await read(a,'foam2'),null);
 assert.equal(await read(a,'mech'),'已有笔记');
 await a.evaluate(()=>Object.defineProperty(navigator,'locks',{value:undefined}));
 await send(a,{...file,notes:[{id:'foam2',text:'备份内容'}]});
 await checkText(a,'#panel','无法协调多个标签页');
 assert.equal(await a.locator(confirm).count(),0);
 assert.deepEqual(errors,[]);
}
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{await test(browser);console.log('Notebook backup, preview, conflicts, locks and quota checks passed.')}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
