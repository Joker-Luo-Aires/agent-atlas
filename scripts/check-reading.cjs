/* Offline user journeys. Generate a test PDF in a disposable Chrome context. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'../docs'),origin='http://127.0.0.1:4179';
const pdfURL=require('../docs/data/pdfs.json').spada[0].url;
async function run(){
 const b=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await b.newPage({locale:'zh-CN',viewport:{width:1366,height:768},reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',err=>errors.push(err.message));
  p.setDefaultTimeout(7000);
  // Each reflowed page should span at least the height of the phone reader.
  await p.setContent([1,2,3].map(n=>'<section style="break-before:page"><h1>Example assembly '+n+'</h1><p>'+('Independent tests for page '+n+'. ').repeat(44)+'</p></section>').join(''));
  const pdf=await p.pdf({format:'Letter'});
  let resume,block=true,radarFailed=false;
  const radarGate=new Promise(resolve=>resume=resolve);
  await p.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.href===pdfURL)return route.fulfill({body:pdf,contentType:'application/pdf',headers:{'Access-Control-Allow-Origin':'*'}});
   const f=path.resolve(root,url.pathname.slice(1)||'index.html');
   if(url.origin!==origin||!f.startsWith(root+path.sep))return route.abort();
   if(url.pathname.endsWith('abstracts.json')&&block)return route.abort();
   if(url.pathname.endsWith('radar.json')){
    await radarGate;
    if(radarFailed)return route.abort();
   }
   return route.fulfill({path:f});
  });
  const goto=hash=>p.goto(origin+'/'+hash,{waitUntil:'domcontentloaded'});
  const click=sel=>p.locator(sel).first().click();
  const head='.entry[data-id=spada]',read=head+' .open-version';
  const seen=sel=>p.locator(sel).first().waitFor();
  const nav=async target=>{await click('#nav a[href="#'+target+'"]');await seen('#nav [aria-current][href="#'+target+'"]')};
  const ids=()=>p.locator('.entry').evaluateAll(rows=>rows.map(x=>x.dataset.id));
  const at=n=>p.waitForFunction(n=>Number(document.querySelector('#pdf-jump input')?.value)===n,n);
  await goto('#library?scope=abstract&q=RAG');
  await seen('.load-warning');
  assert.equal(await p.locator('.empty h3').count(),0);
  assert(await p.locator('.export-results').isDisabled());
  block=false;await click('[data-act=retry-data]');await seen('.entry .excerpt');
  assert.equal(await p.innerText('.result-tools b'),'14');
  assert.equal(await p.inputValue('#searchbox input'),'RAG');
  resume();await nav('radar');
  await click('[data-filter=tab][data-value=selected]');await seen('.empty a[href="#radar"]');
  radarFailed=true;await p.reload();await seen('[data-act=retry-radar]');
  radarFailed=false;await click('[data-act=retry-radar]');await seen('.empty a[href="#radar"]');await click('.empty a');await seen('.candidate');
  console.log('Slow radar, retry, partial search and empty selection passed');
  const start='#library?q=CFD&pub=journal&rank=elite',item='.entry[data-id=turboagent] ',tag='[data-filter=tag][data-value="多智能体"]';
  await goto(start);await click(item+tag);const chosen=await ids();
  assert(chosen.length>0);
  await goto(start);await click(item+'h3 a');await click('.source-details summary');await click('#paper '+tag);
  await p.waitForSelector('#paper',{state:'hidden'});assert.deepEqual(await ids(),chosen);
  assert.equal(await p.inputValue('#searchbox input'),'CFD');
  await goto('#library?q=SPADA');await click(head+' h3 a');
  await click('#paper [data-lang=en]');await click('#paper .source-details summary');
  const relative='#paper .related .quick-row';await p.locator(relative).first().scrollIntoViewIfNeeded();
  const top=await p.locator('#paper').evaluate(el=>el.scrollTop);
  await click(relative);await p.goBack();await seen('#paper .dlg-body[data-id=spada]');
  assert.equal(await p.getAttribute('#abstract-text','lang'),'en');
  assert(await p.locator('.source-details[open]').count());
  assert(Math.abs(await p.locator('#paper').evaluate(el=>el.scrollTop)-top)<3);
  await click('#paper .main-actions [data-act=read-pdf]');await seen('.pdf-sheet canvas');
  await p.goBack();await seen('#paper[open]');await p.waitForSelector('#pdf-reader',{state:'hidden'});
  await p.goForward();await seen('#pdf-reader[open] .pdf-sheet canvas');
  await click('[data-pdf=exit]');await click('#paper [data-act=close-paper]');
  await seen(read);
  console.log('Filters, related paper, PDF back and forward passed',chosen.length);
  await nav('shelf');await nav('library');
  await p.setViewportSize({width:390,height:844});
  await p.fill('#searchbox input','SPADA');await click(read);await seen('.textLayer span');
  await click('[data-pdf=next]');await at(2);
  const text='.pdf-sheet[data-page="2"] .textLayer span';
  await seen(text);
  await p.locator(text).first().evaluate(el=>{
   const r=new Range();r.selectNodeContents(el);
   const sel=window.getSelection();sel.removeAllRanges();sel.addRange(r);
  });
  await click('[data-pdf=quote]');
  await seen('#pdf-reader .note-links button');
  assert.match(await p.inputValue('#pdf-note'),/【正式版 · 第 2 页】「Example assembly 2」/);
  await p.waitForFunction(()=>CSS.highlights.get('paper-quotes')?.size===1);
  await click('#pdf-reader .note-links button');await at(2);
  await click('[data-pdf=text]');await seen('.pdf-sheet[data-page="2"] .pdf-text');await at(2);
  await p.goBack();await p.waitForSelector('#pdf-reader',{state:'hidden'});
  assert.equal(new URL(p.url()).hash,'#library?q=SPADA');
  await nav('shelf');await click('.reading-resume button');await seen('.pdf-text');await at(2);
  await click('[data-pdf=notes]');await click('[data-pdf=anchor]');
  await p.waitForFunction(()=>document.querySelector('#pdf-note').value.split('第 2 页').length===3);
  await click('[data-pdf=exit]');await click('.reading-resume a');await click('#paper .note-links button');await at(2);await seen('.textLayer span');
  assert.deepEqual(errors,[]);
  console.log('Mobile quote, highlight, page note, version links and reading resume passed');
 }finally{await b.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
