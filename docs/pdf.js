'use strict';
// Manifest order is bibliographic priority. A publisher may allow linking only.
let pdfIndex={};
function pdfVersions(p){
 if(Object.hasOwn(pdfIndex,p.id))return pdfIndex[p.id];
 return /^\d{4}\.\d{4,5}$/.test(p.arxiv)?[{kind:'arxiv',mode:'js',url:'https://arxiv.org/pdf/'+p.arxiv}]:[];
}
function pdfLabel(v){
 return v.kind==='published'?'正式版':v.kind==='arxiv'?'arXiv 版':'本机 PDF';
}
function arxivId(p){
 return p.arxiv||pdfVersions(p).find(v=>v.kind==='arxiv')?.url.split('/').pop();
}
function edition(p,large=false){
 const first=pdfIndex[p.id]?.[0];
 if(!first)return '';
 const label=pdfLabel(first);
 const img=`<img src="covers/${encodeURIComponent(p.id)}.webp" alt="${label}论文首页" decoding="async"${large?'':' loading="lazy"'}>`;
 if(!large)return `<div class="edition" title="${label}首页">${img}<small>${label}</small></div>`;
 const attr=`class="cover-preview" title="${label} · 共 ${first.pages} 页"`;
 const content=img+`<span>${label} · ${first.pages} 页</span>`;
 return first.mode==='external'?`<a ${attr} target="_blank" rel="noopener noreferrer" href="${esc(first.url)}" aria-label="新标签页打开正式版 PDF">${content}</a>`:
 `<button ${attr} data-act="read-pdf" aria-label="阅读${label} PDF">${content}</button>`;
}
function pdfActions(p){
 const vs=pdfVersions(p),best=vs[0],available=vs.find(v=>v.mode!=='external');
 const published=formalUrl(p);
 const action=(label,primary=false)=>`<button class="btn${primary?' primary':''}" data-act="read-pdf">${ic('book-open',17)}${label}</button>`;
 if(best?.kind==='published'&&best.mode!=='external')return action('阅读 PDF',true)+ext(src(p),'出版页','btn');
 const label=best?.mode==='external'?'正式版 PDF':published?'出版页':'arXiv';
 const link=ext(best?.mode==='external'?best.url:src(p),label,'btn'+(published?' primary':''));
 if(!published&&available)return action('阅读 PDF',true)+link;
 return link+action(available?'站内读 arXiv':'读本机 PDF');
}
function pdfEvidence(p,url,label){
 const page=url.match(/#page=(\d+)$/)?.[1];
 if(!page||!pdfVersions(p).some(v=>v.kind==='arxiv'&&v.url+'#page='+page===url))return ext(url,esc(label),'soft-link');
 return `<a class="soft-link" title="站内阅读 arXiv 版第 ${page} 页" href="${esc(url)}" data-act="read-pdf" data-page="${page}" target="_blank" rel="noopener noreferrer">${esc(label)} · 第 ${page} 页${ic('book-open',14)}</a>`;
}

// Only visible sheets and their immediate neighbors keep canvases. No PDF bytes
// or extracted text are written to the catalog, shelf, browser storage or logs.
const pdfReader=(()=>{
 const dialog=document.querySelector('#pdf-reader');
 const get=sel=>dialog.querySelector(sel);
 const control=(name,icon,label)=>`<button type="button" data-pdf="${name}" title="${label}" aria-label="${label}">${ic(icon,18)}</button>`;
 const ctl=name=>get(`[data-pdf="${name}"]`);
 let session,observer,resizeTimer;
 // Anchors are plain text, so editing, backup and Markdown export agree.
 const markers=text=>[...text.matchAll(/【(正式版|arXiv 版|本机 PDF) · 第 (\d{1,5}) 页】(?:「([^」\n]+)」)?/g)];
 function noteLinks(editor){
  const list=editor.parentElement.querySelector('.note-links');
  if(!list)return;
  const links=new Set();
  for(const [,label,n] of markers(editor.value)){
   if(!+n)continue;
   const kind=label==='正式版'?'published':label==='arXiv 版'?'arxiv':'local';
   const p=index.get(editor.dataset.noteId);
   if(kind==='local'||!p||!pdfVersions(p).some(v=>v.kind===kind&&v.mode==='js'&&(!v.pages||v.pages>=+n)))continue;
   links.add(`<button type="button" class="soft-link" data-act="read-pdf" data-version="${kind}" data-page="${n}">${ic('book-open',14)}${label} · 第 ${n} 页</button>`);
  }
  const body=[...links].join('');
  if(list.lastLinks!==body){list.innerHTML=body;list.lastLinks=body}
  list.hidden=!body;
  if(editor.id==='pdf-note'&&session?.sheets)highlightQuotes(session);
 }
 // Highlight only exact, single-page quotations that can still be located.
 function highlightQuotes(s){
  if(s!==session||!globalThis.CSS?.highlights||!globalThis.Highlight)return;
  const ranges=[],quotes=markers(get('#pdf-note')?.value||'');
  for(const [,label,n,quote] of quotes){
   if(!quote||label!==pdfLabel(s.v)||s.v.kind==='local')continue;
   const layer=s.sheets[n-1]?.querySelector('.textLayer,.pdf-text');
   if(!layer)continue;
   const walker=document.createTreeWalker(layer,NodeFilter.SHOW_TEXT);
   const offsets=[];let text='';
   for(let node;node=walker.nextNode();){
    offsets.push({node,at:text.length});
    text+=node.data.replace(/\s/g,'');
   }
   const key=quote.replace(/\s/g,''),start=text.indexOf(key),end=start+key.length-1;
   if(start<0||key.length<2||text.indexOf(key,start+1)>=0)continue;
   const locate=i=>{
    const part=offsets.findLast(part=>part.at<=i);
    let pos=i-part.at;
    for(let j=0;j<part.node.length;j++)if(!/\s/.test(part.node.data[j])&&pos--===0)return [part.node,j];
   };
   const a=locate(start),b=locate(end);
   if(!a||!b)continue;
   const range=new Range();
   range.setStart(...a);range.setEnd(b[0],b[1]+1);
   ranges.push(range);
  }
  CSS.highlights.set('paper-quotes',new Highlight(...ranges));
 }
 function addAnchor(s,selection){
  const editor=get('#pdf-note');
  if(!editor||!s?.sheets)return;
  const anchor='【'+pdfLabel(s.v)+' · 第 '+(selection?.page||s.page)+' 页】';
  const entry=(editor.value.trim()?'\n\n':'')+anchor+(selection?'「'+selection.text+'」\n':' ');
  showPane('notes');
  if(editor.value.length+entry.length>editor.maxLength){
   get('#pdf-saved').textContent='超出笔记字数限制，未插入。请缩短摘录。';
   return;
  }
  editor.value+=entry;
  editor.dispatchEvent(new Event('input'));
  editor.focus();editor.scrollTop=editor.scrollHeight;
 }
 document.addEventListener('selectionchange',()=>{
  if(!session?.sheets||!get('#pdf-note'))return;
  const sel=window.getSelection();
  const range=sel?.rangeCount&&!sel.isCollapsed?sel.getRangeAt(0):null;
  const sheet=range?.startContainer.parentElement?.closest('#pdf-stage .pdf-sheet');
  const text=sheet&&sheet.contains(range.endContainer)?sel.toString().replace(/\s+/g,' ').trim():'';
  session.selection=text?{text,page:Number(sheet.dataset.page)}:null;
  ctl('quote').hidden=!text;
 });
 function release(){
  const prev=session;
  session=null;
  clearTimeout(resizeTimer);
  if(!prev)return;
  globalThis.CSS?.highlights?.delete('paper-quotes');
  prev.dual?.destroy();
  prev.stage.onscroll=null;
  cancelAnimationFrame(prev.frameRequest);
  clearTimeout(prev.rememberTimer);
  if(prev.sheets){
   remember(prev);
   if(prev.v.url)save('pdf-last-'+prev.p.id,prev.v.kind);
   for(const job of prev.active.values())discard(prev,job);
  }
  prev.load?.destroy().catch(()=>{});
  if(prev.frame)prev.frame.remove();
 }
 function close(){
  if(!dialog.open)return;
  release();
  observer?.disconnect();
  dialog.close();
  dialog.replaceChildren();
  if(isShelf()&&!paper.open)renderContent();
 }
 function exitReader(){
  if(history.state?.reader)history.back();
  else close();
 }
 dialog.addEventListener('cancel',e=>{e.preventDefault();exitReader()});
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&session?.sheets)remember(session);
 });
 function guide(p){
  return `<aside class="pdf-side" id="pdf-intro" aria-label="论文导读">
   <div class="pdf-by">${ranks(p)} ${esc(p.venue)} · ${esc(p.date.slice(0,4))}</div>
   <h3>${esc(p.zh||p.title)}</h3>${p.zh?`<p lang="en">${esc(p.title)}</p>`:''}
   ${readerGuide(p)}
   </aside>
   ${p.level?`<aside class="pdf-side" id="pdf-notes" hidden ${withId(p.id)}><div class="note-head"><label for="pdf-note">阅读笔记</label><button class="soft-link" data-pdf="anchor" hidden>插入页码</button></div><textarea id="pdf-note" rows="12" maxlength="16000" placeholder="记下关键证据和疑问…"></textarea>${noteTools('pdf-saved')}</aside>`:''}`;
 }
 function showPane(name,rememberChoice=false){
  const narrow=window.innerWidth<=850;
  dialog.dataset.pane=name;
  dialog.classList.toggle('with-guide',name!=='original');
  for(const button of dialog.querySelectorAll('.pdf-panes button'))button.setAttribute('aria-pressed',button.dataset.pdf===name);
  get('#pdf-intro').hidden=name!=='guide';
  if(get('#pdf-notes'))get('#pdf-notes').hidden=name!=='notes';
  get('#pdf-translation').hidden=name!=='translate';
  if(rememberChoice&&!narrow)save('pdf-pane',name);
  session?.dual?.visibility(name==='translate');
 }
 function open(p,page,fromHistory=false,kind){
  if(!p)return;
  if(!fromHistory)history.pushState({reader:{id:p.id,page,kind}},'');
  const fromDetail=paper.open&&s.id===p.id;
  if(!fromDetail&&p.level)rememberPaper(p);
  const all=pdfVersions(p),allowed=all.filter(v=>v.mode!=='external');
  const version=((page||kind)&&allowed.find(v=>v.kind===(kind||'arxiv')))||allowed[0];
  const external=all.find(v=>v.mode==='external');
  const initialPane=read('pdf-guide')==='no'?'original':read('pdf-translator')?'translate':'guide';
  const pane=window.innerWidth<=850?'original':read('pdf-pane',initialPane);
  dialog.className='';
  dialog.innerHTML=`<header class="pdf-top">
   <button data-pdf="exit" autofocus>${ic('chevron-left',19)}${fromDetail?'详情':'返回'}</button>
   <h2 id="pdf-title">${esc(p.zh||p.title)}</h2>
   <div class="pdf-panes" role="group" aria-label="阅读模式">
    <button data-pdf="original" aria-controls="pdf-stage">原文</button>
    <button data-pdf="translate" aria-controls="pdf-translation">${ic('globe',15)}<span>译文</span></button>
    <button data-pdf="guide" aria-controls="pdf-intro">导读</button>
    ${p.level?'<button data-pdf="notes" aria-controls="pdf-notes">笔记</button>':''}
   </div>
  </header>
  <div class="pdf-source">
    <select id="pdf-version" aria-label="选择 PDF 版本"></select>
    <span id="pdf-origin"></span>
    <div>${external?ext(external.url,'正式版 PDF'):formalUrl(p)?ext(src(p),'出版页'):''}
    <a id="pdf-link" target="_blank" rel="noopener noreferrer">外开原文 ${ic('arrow-up-right',14)}</a>
    <button data-pdf="file" title="选择本机文件，仅在浏览器里打开">${ic('folder-open',16)}本机 PDF</button>
    <input hidden id="pdf-file" type="file" accept="application/pdf,.pdf"></div>
  </div>
  <div class="pdf-body"><div class="pdf-main">
   <div class="pdf-commands" hidden>
    <div>${control('prev','chevron-left','上一页')}<form id="pdf-jump"><input aria-label="页码" inputmode="numeric" pattern="[0-9]+" required size="3" autocomplete="off"><span></span></form>${control('next','chevron-right','下一页')}</div>
    <div>${control('minus','minus','缩小')}<button data-pdf="fit" title="恢复适合宽度">适宽</button>${control('plus','plus','放大')}</div>
    <div><button data-pdf="text" aria-pressed="false" title="切换到可复制的连续文本">文本</button>${control('search','search','查找全文')}</div>
   </div>
   <form id="pdf-search" hidden>
    <input aria-label="查找全文" type="search" maxlength="120" placeholder="搜索原文，按回车查找" required>
    <button>查找</button><output aria-live="polite"></output>
    ${control('up','chevron-left','上一处匹配页')}${control('down','chevron-right','下一处匹配页')}${control('hide','x','关闭搜索')}
   </form>
   <div id="pdf-stage" tabindex="0" aria-label="原文阅读区"></div>
   <button class="btn primary" data-pdf="quote" hidden>${ic('notebook-text',16)}摘录到笔记</button>
   <div class="pdf-info"><span id="pdf-status" role="status"></span>
   <a hidden id="pdf-full" target="_blank" rel="noopener noreferrer" title="打开适合用浏览器整页翻译的英文文本">英文全文 ${ic('arrow-up-right',14)}</a></div>
  </div><div id="pdf-split" role="separator" aria-orientation="vertical" aria-label="调整原文宽度" tabindex="0"></div>
  <div id="pdf-guide"><aside id="pdf-translation" aria-label="中文翻译" hidden></aside>${guide(p)}</div></div>`;
  bilingualReader.resize(dialog);
  ctl('quote').onmousedown=e=>e.preventDefault();
  showPane(['guide','original','translate',...(p.level?['notes']:[])].includes(pane)?pane:'translate');
  if(p.level)bindNote(p,get('#pdf-note'));
  const select=get('#pdf-version');
  for(const [i,v] of allowed.entries())select.add(new Option(pdfLabel(v),String(i)));
  select.onchange=()=>load(p,allowed[select.value]);
  const pick=get('#pdf-file');
  pick.onchange=()=>{
   const file=pick.files[0];
   if(!file)return;
   const local={kind:'local',mode:'js',file};
   if(allowed.at(-1)?.kind==='local')allowed.pop();
   allowed.push(local);
   const i=allowed.length-1;
   select.options[i]=new Option('本机 PDF',String(i));
   select.value=String(i);
   pick.value='';
   load(p,local);
  };
  get('#pdf-jump').onsubmit=e=>{
   e.preventDefault();
   turn(session,Number(get('#pdf-jump input').value));
   get('#pdf-stage').focus({preventScroll:true});
  };
  get('#pdf-search').onsubmit=e=>{e.preventDefault();search(session)};
  dialog.showModal();
  observer=new ResizeObserver(()=>{
   const s=session;
   if(!s?.sheets||!s.stage.clientWidth)return;
   if(s.width===s.stage.clientWidth&&!s.needsLayout)return schedule(s);
   clearTimeout(resizeTimer);
   resizeTimer=setTimeout(()=>{if(session===s&&s.stage.clientWidth)layout(s)},100);
  });
  observer.observe(get('#pdf-stage'));
  if(version)select.value=String(allowed.indexOf(version));
  load(p,version,Number(page));
  if(!version&&!fromHistory)pick.click();
 }
 function status(message){get('#pdf-status').textContent=message}
 function message(text,link,retry=false){
  get('#pdf-stage').innerHTML=`<div class="pdf-message">${ic('file-text',35)}<p>${esc(text)}</p><div>
   ${link?ext(link,'外开原文','btn primary'):''}
   ${retry?'<button class="btn" data-pdf="retry">重试</button>':''}
   <button class="btn" data-pdf="file">选择本机 PDF</button></div></div>`;
 }
 async function load(p,v,page,canRetry=true){
  release();
  const stage=get('#pdf-stage');
  ctl('quote').hidden=true;
  if(ctl('anchor'))ctl('anchor').hidden=true;
  const preferText=window.innerWidth<=850&&!page&&v?.mode==='js'&&read('mobile-pdf-view')==='text';
  const s=session={p,v,stage,zoom:1,text:preferText,find:0,active:new Map()};
  s.dual=bilingualReader.attach(dialog,s,n=>turn(s,n),()=>showPane('original'));
  const link=get('#pdf-link');
  stage.replaceChildren();
  stage.removeAttribute('aria-busy');
  const full=get('#pdf-full');
  full.hidden=v?.mode!=='js'||!v.url||!Object.hasOwn(pdfIndex,p.id);
  if(!full.hidden)full.href='text.html?'+new URLSearchParams({id:p.id,version:v.kind});
  get('.pdf-commands').hidden=get('#pdf-search').hidden=true;
  get('#pdf-search input').value='';
  get('#pdf-search output').textContent='';
  ctl('up').disabled=ctl('down').disabled=true;
  get('#pdf-version').hidden=!v;
  get('#pdf-version').disabled=get('#pdf-version').length<2;
  get('#pdf-origin').textContent=v?.url?new URL(v.url).hostname:v?.file?.name||'本机阅读';
  link.hidden=!v?.url;
  if(v?.url)link.href=v.url;
  status('本机文件仅在当前浏览器中读取，不会上传。');
  if(!v){
   s.dual.unreadable('local');
   message('暂时没有能直接嵌入的公开版本。已有 PDF 时，可以在这里对照导读阅读。',pdfVersions(p)[0]?.url||src(p));
   return;
  }
  if(v.mode==='native'){
   s.dual.unreadable('native');
   const f=s.frame=document.createElement('iframe');
   f.title=p.title;
   f.referrerPolicy='no-referrer';
   f.src=v.url;
   stage.append(f);
   status(pdfVersions(p).length>1?'正在使用浏览器 PDF 工具。切换到 arXiv 版可查找全文、提取文本和续读。':'若原文未显示，请在新标签页打开，或选择本机 PDF 使用文本模式。');
   return;
  }
  s.key='pdf-page-'+p.id+'-'+(v.url||('local-'+v.file.size+'-'+v.file.lastModified));
  const savedPage=Number(read(s.key,'1'))||1;
  s.page=page||savedPage;
  stage.innerHTML='<div class="pdf-message" role="status"><p>正在打开 PDF…</p></div>';
  status(v.file?'仅在本机打开':v.kind==='arxiv'&&formalUrl(p)?'当前阅读 arXiv 版，正式发表信息见出版方。':'直接从原始来源读取');
  try{
   const api=s.api=await paperText.engine();
   if(session!==s)return;
   const input=v.file?{data:new Uint8Array(await v.file.arrayBuffer())}:{url:v.url};
   if(session!==s)return;
   s.load=paperText.open(api,input);
   s.load.onProgress=({loaded,total})=>{
    if(session!==s||s.doc||!total)return;
    const target=stage.querySelector('p');
    if(target)target.textContent=`正在打开 PDF · ${Math.min(100,Math.round(loaded*100/total))}%`;
   };
   s.doc=await s.load.promise;
   if(session!==s)return;
   s.page=pageNumber(s,s.page);
   const first=await s.doc.getPage(s.page);
   if(session!==s)return;
   const size=first.getViewport({scale:1});
   s.aspect=size.height/size.width;
   s.sheets=Array.from({length:s.doc.numPages},(_,i)=>{
    const box=document.createElement('div');
    box.className='pdf-sheet';
    box.dataset.page=i+1;
    box.setAttribute('role','group');
    box.setAttribute('aria-label',`第 ${i+1} 页`);
    return box;
   });
   stage.replaceChildren(...s.sheets);
   stage.onscroll=()=>schedule(s);
   get('.pdf-commands').hidden=false;
   if(ctl('anchor'))ctl('anchor').hidden=false;
   get('#pdf-jump span').textContent='/ '+s.doc.numPages;
   const offset=page?0:Number(read(s.key+'-offset','0'));
   layout(s,{page:s.page,offset:Number.isFinite(offset)?Math.max(-1,Math.min(1,offset)):0});
   s.dual.visibility(dialog.dataset.pane==='translate');
  }catch(error){
   if(session!==s)return;
   if(canRetry&&v.url&&/fetch|network|connection|load failed/i.test(error.message)){
    status('来源连接中断，正在重试…');
    await new Promise(resolve=>setTimeout(resolve,1300));
    if(session===s)return load(p,v,page,false);
    return;
   }
   const msg=error.name==='PasswordException'?'该文件需要密码，请用本机 PDF 软件打开。':v.file?'无法解析文件，请检查 PDF 是否完整。':'原文暂时无法载入。可以重试、外开原文，或在本机选择 PDF。';
   message(msg,v.url,true);
   s.dual.unreadable('error');
   status('阅读器不会上传文件或保存全文。');
  }
 }
 function pageNumber(s,num){
  return Math.min(s.doc.numPages,Math.max(1,Math.trunc(num)||1));
 }
 // A sheet stays in the scroll flow even after its canvas is released.
 // Binary search lets a scrollbar drag jump directly to a distant page.
 function pageAt(s,y){
  let lo=0,hi=s.sheets.length;
  while(lo+1<hi){
   const mid=(lo+hi)>>1;
   if(s.sheets[mid].offsetTop<=y)lo=mid;
   else hi=mid;
  }
  return lo+1;
 }
 function position(s){
  const {stage}=s;
  if(!stage.clientHeight||!s.width)return s.anchor;
  const top=stage.scrollTop;
  const end=top+stage.clientHeight>=stage.scrollHeight-1;
  // A short text-only page may fit entirely above the normal reading line.
  const first=s.sheets[pageAt(s,top+6)-1];
  const line=Math.min(stage.clientHeight*.4,first.offsetHeight*.5);
  const page=top<=1?1:end?s.sheets.length:pageAt(s,top+line);
  const box=s.sheets[page-1];
  return {page,offset:(top-box.offsetTop)/Math.max(1,box.offsetHeight)};
 }
 function restorePosition(s,anchor){
  const box=s.sheets[anchor.page-1];
  s.stage.scrollTop=box.offsetTop+(anchor.offset?anchor.offset*box.offsetHeight:-6);
 }
 function remember(s){
  const anchor=position(s);
  if(!anchor)return;
  save(s.key,anchor.page);
  save(s.key+'-offset',anchor.offset.toFixed(6));
 }
 function turn(s,num,showMatch=false){
  if(!s?.sheets)return;
  const page=pageNumber(s,num);
  s.matchPage=showMatch?page:null;
  const anchor={page,offset:0};
  if(s.text!==s.textLayout||s.query!==s.highlight)return layout(s,anchor);
  restorePosition(s,anchor);
  update(s,true);
  if(showMatch)revealMatch(s,page);
 }
 function revealMatch(s,page){
  if(s.matchPage!==page)return;
  const mark=s.sheets[page-1].querySelector('mark');
  if(!mark)return;
  s.matchPage=null;
  const offset=mark.getBoundingClientRect().top-s.stage.getBoundingClientRect().top;
  s.stage.scrollTop+=offset-s.stage.clientHeight*.4;
 }
 function schedule(s){
  if(s.frameRequest||s!==session)return;
  s.frameRequest=requestAnimationFrame(()=>{
   s.frameRequest=0;
   if(session===s)update(s);
  });
 }
 function update(s,force=false){
  const {stage}=s;
  if(!stage.clientHeight||!s.width)return;
  const top=stage.scrollTop;
  const anchor=s.anchor=position(s);
  const page=anchor.page;
  if(force||page!==s.page){
   s.page=page;
   get('#pdf-jump input').value=page;
   if(ctl('anchor'))ctl('anchor').textContent='插入第 '+page+' 页';
   ctl('prev').disabled=page===1;
   ctl('next').disabled=page===s.sheets.length;
   const hint=s.text?'可尝试浏览器翻译，公式和分栏请对照原版':'进度仅记在此浏览器';
   status(`${pdfLabel(s.v)} · 第 ${page} / ${s.sheets.length} 页 · ${hint}`);
  }
  clearTimeout(s.rememberTimer);
  s.rememberTimer=setTimeout(()=>remember(s),220);
  const first=pageNumber(s,pageAt(s,top+6)-1);
  const last=pageNumber(s,pageAt(s,top+stage.clientHeight)+1);
  for(const job of s.active.values()){
   if(job.page<first||job.page>last)discard(s,job);
  }
  if(!s.active.has(page))renderPage(s,page);
  for(let i=first;i<=last;i++)if(!s.active.has(i))renderPage(s,i);
  s.dual.update(anchor,force);
 }
 function discard(s,job){
  s.active.delete(job.page);
  job.paint?.cancel();
  job.layer?.cancel();
  job.box.replaceChildren();
  job.box.removeAttribute('aria-busy');
  job.pdfPage?.cleanup();
 }
 function textView(s,content,blocks){
  const article=document.createElement('article');
  article.className='pdf-text';
  article.lang='en';
  article.translate=true;
  article.style.fontSize=18*s.zoom+'px';
  paperText.fill(article,content,s.query,blocks);
  if(!article.childElementCount)article.textContent='此页没有可提取的文字，请切回 PDF 查看图像。';
  return article;
 }
 function layout(s,anchor=s.anchor){
  const {stage,zoom}=s;
  s.anchor=anchor;
  if(!stage.clientWidth)return;
  s.needsLayout=false;
  for(const job of s.active.values())discard(s,job);
  s.width=stage.clientWidth;
  s.textLayout=s.text;
  s.highlight=s.query;
  ctl('fit').textContent=zoom===1?(s.text?'字号':'适宽'):Math.round(zoom*100)+'%';
  ctl('minus').disabled=zoom<=.65;
  ctl('plus').disabled=zoom>=3;
  ctl('text').textContent=s.text?'原版':'文本';
  ctl('text').setAttribute('aria-pressed',s.text);
  ctl('text').title=s.text?'返回原版排版':'切换到可复制的连续文本';
  const width=Math.max(240,Math.min(1050,s.width-(s.width>650?60:20)));
  s.pageWidth=s.text?Math.min(780,s.width):width*zoom;
  s.estimate=s.text?Math.max(480,1400*zoom*700/s.pageWidth):s.pageWidth*s.aspect;
  for(const box of s.sheets){
   box.style.width=s.pageWidth+'px';
   box.style.height=(s.text?s.estimate:s.pageWidth*(box.aspect||s.aspect))+'px';
  }
  stage.scrollLeft=0;
  restorePosition(s,anchor);
  update(s,true);
 }
 async function renderPage(s,page){
  const box=s.sheets[page-1];
  const job={page,box};
  s.active.set(page,job);
  const stale=()=>session!==s||s.active.get(page)!==job;
  box.setAttribute('aria-busy','true');
  try{
   const pdfPage=await s.doc.getPage(page);
   if(stale())return;
   job.pdfPage=pdfPage;
   let view;
   if(s.text){
    const content=await pdfPage.getTextContent();
    if(stale())return;
    view=textView(s,content,pdfParagraphs.parse(content,pdfPage.getViewport({scale:1}),page));
   }else{
    const unit=pdfPage.getViewport({scale:1});
    box.aspect=unit.height/unit.width;
    const viewport=pdfPage.getViewport({scale:s.pageWidth/unit.width});
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(8000000/(viewport.width*viewport.height)));
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(viewport.width*ratio);
    canvas.height=Math.ceil(viewport.height*ratio);
    view=document.createElement('div');
    view.className='pdf-page';
    view.style.height=viewport.height+'px';
    view.style.setProperty('--total-scale-factor',viewport.scale*pdfPage.userUnit);
    const layer=document.createElement('div');
    layer.className='textLayer';layer.translate=false;
    view.append(canvas,layer);
    job.paint=pdfPage.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0]});
    await job.paint.promise;
    if(stale())return;
    job.layer=new s.api.TextLayer({textContentSource:pdfPage.streamTextContent(),container:layer,viewport});
    job.layer.render().then(()=>{if(!stale())highlightQuotes(s)}).catch(()=>{if(!stale())layer.remove()});
   }
   // Landscape inserts and extracted text can differ from the initial estimate.
   // Keep the line being read fixed when a sheet above it changes height.
   const anchor=position(s);
   box.replaceChildren(view);
   if(s.text)highlightQuotes(s);
   s.dual.figures(page);
   const height=s.text?view.offsetHeight:parseFloat(view.style.height);
   if(!height)s.needsLayout=true;
   if(height&&Math.abs(height-parseFloat(box.style.height))>.01){
    box.style.height=height+'px';
    if(page<=anchor.page)restorePosition(s,anchor);
    schedule(s);
   }
   revealMatch(s,page);
  }catch{
   if(stale())return;
   box.innerHTML=`<div class="pdf-message"><p>第 ${page} 页未能载入</p><button class="btn" data-pdf="retry-page">重新加载此页</button></div>`;
  }finally{if(!stale())box.removeAttribute('aria-busy')}
 }
 async function search(s){
  if(!s?.doc)return;
  const term=get('#pdf-search input').value.trim().toLowerCase();
  if(!term)return;
  const id=++s.find;
  const hits=s.hits=[];
  const output=get('#pdf-search output');
  ctl('up').disabled=ctl('down').disabled=true;
  s.query=term;
  let skipped=0;
  for(let page=1;page<=s.doc.numPages;page++){
   if(s!==session||id!==s.find)return;
   output.textContent=`${page}/${s.doc.numPages} 页`;
   try{
    const p=await s.doc.getPage(page);
    const content=await p.getTextContent();
    const text=pdfParagraphs.parse(content,p.getViewport({scale:1}),page).map(b=>b.text).join(' ').replace(/\s+/g,' ').toLowerCase();
    if(s!==session||id!==s.find)return;
    if(text.includes(term))hits.push(page);
    if(!s.active.has(page))p.cleanup();
   }catch{skipped++}
  }
  if(s!==session||id!==s.find)return;
  s.skipped=skipped;
  if(hits.length)match(s,0);
  else{
   output.textContent=skipped?'未匹配，部分页不可读':'未找到';
   if(s.text)layout(s);
  }
 }
 function match(s,i){
  if(!s.hits?.length)return;
  const n=s.hits.length;
  s.hit=(i+n)%n;
  get('#pdf-search output').textContent=`${s.hit+1}/${n} 页${s.skipped?' *':''}`;
  ctl('up').disabled=ctl('down').disabled=n<2;
  s.text=true;turn(s,s.hits[s.hit],true);
 }
 function find(show){
  get('#pdf-search').hidden=!show;
  if(show)get('#pdf-search input').focus();
  else{
   session.find++;session.query='';session.matchPage=null;
   session.hits=[];
   ctl('up').disabled=ctl('down').disabled=true;
   get('#pdf-search output').textContent='';
   if(session.text)layout(session);
  }
 }
 dialog.addEventListener('click',e=>{
  e.stopPropagation();
  const link=e.target.closest('.note-links [data-version]');
  if(link){
   const target=pdfVersions(session.p).find(v=>v.kind===link.dataset.version&&v.mode==='js');
   if(!target)return;
   const page=Number(link.dataset.page);
   showPane('original');
   if(target===session.v&&session.sheets)turn(session,page);
   else{
    get('#pdf-version').value=String(pdfVersions(session.p).filter(v=>v.mode!=='external').indexOf(target));
    load(session.p,target,page);
   }
   return;
  }
  const btn=e.target.closest('[data-pdf]');
  if(!btn)return;
  const action=btn.dataset.pdf;
  const s=session;
  if(action==='exit')return exitReader();
  if(action==='anchor'||action==='quote')return addAnchor(s,action==='quote'?s?.selection:null);
  if(action==='file')return get('#pdf-file').click();
  if(btn.closest('.pdf-panes'))return showPane(action===dialog.dataset.pane?'original':action,true);
  if(action==='other-pdf'){
   const select=get('#pdf-version');
   select.value=btn.dataset.version;
   return select.onchange();
  }
  if(action==='retry')return load(s.p,s.v,s.page);
  if(!s?.sheets)return;
  if(action==='retry-page'){
   const page=Number(btn.closest('.pdf-sheet').dataset.page);
   discard(s,s.active.get(page));
   return renderPage(s,page);
  }
  if(action==='prev'||action==='next')return turn(s,s.page+(action==='prev'?-1:1));
  if(action==='search'||action==='hide')return find(action==='search'&&get('#pdf-search').hidden);
  if(action==='up'||action==='down')return match(s,s.hit+(action==='up'?-1:1));
  if(action==='text'){
   s.text=!s.text;
   if(window.innerWidth<=850)save('mobile-pdf-view',s.text?'text':'page');
  }
  else if(action==='fit')s.zoom=1;
  else if(action==='minus'||action==='plus')s.zoom=Math.min(3,Math.max(.65,Math.round(s.zoom*(action==='minus'?.8:1.25)*100)/100));
  else return;
  layout(s);
 });
 dialog.addEventListener('keydown',e=>{
  if(!session?.sheets||e.isComposing)return;
  if(e.key==='Escape'&&!get('#pdf-search').hidden){e.preventDefault();find(false);return}
  if(e.target.closest('textarea,input,select,#pdf-split'))return;
  if(e.key==='f'&&(e.ctrlKey||e.metaKey)){e.preventDefault();find(true);return}
  if(['ArrowLeft','ArrowRight'].includes(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   e.preventDefault();turn(session,session.page+(e.key==='ArrowLeft'?-1:1));
  }
 });
 return {open,close,noteLinks};
})();
