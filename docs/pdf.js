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

// Only the selected document and its active page live in memory. No PDF bytes
// or extracted text are written to the catalog, shelf, browser storage or logs.
const pdfReader=(()=>{
 const dialog=document.querySelector('#pdf-reader');
 const get=sel=>dialog.querySelector(sel);
 const control=(name,icon,label)=>`<button type="button" data-pdf="${name}" title="${label}" aria-label="${label}">${ic(icon,18)}</button>`;
 const ctl=name=>get(`[data-pdf="${name}"]`);
 let session,observer,resizeTimer;
 function release(){
  const prev=session;
  session=null;
  clearTimeout(resizeTimer);
  if(!prev)return;
  prev.paint?.cancel();
  prev.layer?.cancel();
  prev.load?.destroy().catch(()=>{});
  if(prev.frame)prev.frame.remove();
 }
 function close(){
  if(!dialog.open)return;
  release();
  observer?.disconnect();
  dialog.close();
  dialog.replaceChildren();
 }
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 function guide(p){
  return `<aside class="pdf-side" aria-label="导读与笔记">
   <div class="pdf-by">${ranks(p)} ${esc(p.venue)} · ${esc(p.date.slice(0,4))}</div>
   <h3>${esc(p.zh||p.title)}</h3>${p.zh?`<p lang="en">${esc(p.title)}</p>`:''}
   ${readerGuide(p)}
   ${p.level?`<label for="pdf-note">阅读笔记</label><textarea id="pdf-note" rows="5" maxlength="16000" placeholder="记下关键证据和疑问…">${esc($('#my-note')?.value??read('note-'+p.id))}</textarea><small id="pdf-saved">仅存此浏览器</small>`:''}
   </aside>`;
 }
 function open(p,page){
  if(!p)return;
  const all=pdfVersions(p),allowed=all.filter(v=>v.mode!=='external');
  const version=(page&&allowed.find(v=>v.kind==='arxiv'))||allowed[0];
  const external=all.find(v=>v.mode==='external');
  const sidebar=window.innerWidth>1020&&read('pdf-guide','yes')!=='no';
  dialog.className=sidebar?'with-guide':'';
  dialog.innerHTML=`<header class="pdf-top">
   <button data-pdf="exit" autofocus>${ic('chevron-left',19)}详情</button>
   <h2 id="pdf-title">${esc(p.zh||p.title)}</h2>
   <button data-pdf="guide" aria-pressed="${sidebar}" aria-controls="pdf-guide">${ic('panel-left',17)}导读</button>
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
    <div><button data-pdf="text" aria-pressed="false" title="显示可供浏览器翻译的本页文字">文本</button>${control('search','search','查找全文')}</div>
   </div>
   <form id="pdf-search" hidden>
    <input aria-label="查找全文" type="search" maxlength="120" placeholder="搜索原文，按回车查找" required>
    <button>查找</button><output aria-live="polite"></output>
    ${control('up','chevron-left','上一处匹配页')}${control('down','chevron-right','下一处匹配页')}${control('hide','x','关闭搜索')}
   </form>
   <div id="pdf-stage" tabindex="0" aria-label="原文阅读区"></div>
   <div class="pdf-info"><span id="pdf-status" role="status"></span>
   <a hidden id="pdf-full" target="_blank" rel="noopener noreferrer" title="打开适合用浏览器整页翻译的英文文本">英文全文 ${ic('arrow-up-right',14)}</a></div>
  </div><div id="pdf-guide">${guide(p)}</div></div>`;
  const editor=get('#pdf-note');
  if(editor)editor.oninput=()=>{
   const other=$('#my-note');
   if(other){
    other.value=editor.value;
    other.dispatchEvent(new Event('input'));
    get('#pdf-saved').textContent=$('#note-status').textContent;
   }
  };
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
  };
  get('#pdf-search').onsubmit=e=>{e.preventDefault();search(session)};
  dialog.showModal();
  observer=new ResizeObserver(()=>{
   const s=session;
   if(!s?.doc||s.text||s.width===s.stage.clientWidth||!s.stage.clientWidth)return;
   clearTimeout(resizeTimer);
   resizeTimer=setTimeout(()=>{if(session===s&&s.doc&&!s.text)draw(s,true)},120);
  });
  observer.observe(get('#pdf-stage'));
  if(version)select.value=String(allowed.indexOf(version));
  load(p,version,Number(page));
  if(!version)pick.click();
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
  const s=session={p,v,stage,zoom:1,text:false,revision:0,find:0};
  const link=get('#pdf-link');
  stage.replaceChildren();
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
   message('暂时没有能直接嵌入的公开版本。已有 PDF 时，可以在这里对照导读阅读。',pdfVersions(p)[0]?.url||src(p));
   return;
  }
  if(v.mode==='native'){
   const f=s.frame=document.createElement('iframe');
   f.title=p.title;
   f.referrerPolicy='no-referrer';
   f.src=v.url;
   stage.append(f);
   status(pdfVersions(p).length>1?'正在使用浏览器 PDF 工具。切换到 arXiv 版可查找全文、提取文本和续读。':'若原文未显示，请在新标签页打开，或选择本机 PDF 使用文本模式。');
   return;
  }
  s.key='pdf-page-'+p.id+'-'+(v.url||('local-'+v.file.size+'-'+v.file.lastModified));
  s.page=page||Number(read(s.key,'1'))||1;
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
   get('.pdf-commands').hidden=false;
   get('#pdf-jump span').textContent='/ '+s.doc.numPages;
   turn(s,s.page);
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
   status('阅读器不会上传文件或保存全文。');
  }
 }
 function turn(s,num){
  if(!s?.doc)return;
  s.page=Math.min(s.doc.numPages,Math.max(1,Math.trunc(num)||1));
  get('#pdf-jump input').value=s.page;
  ctl('prev').disabled=s.page===1;
  ctl('next').disabled=s.page===s.doc.numPages;
  draw(s);
 }
 function textView(s,content){
  const article=document.createElement('article');
  article.className='pdf-text';
  article.lang='en';
  article.translate=true;
  article.style.fontSize=18*s.zoom+'px';
  paperText.fill(article,content,s.query);
  if(!article.childElementCount)article.textContent='此页没有可提取的文字，请切回 PDF 查看图像。';
  return article;
 }
 async function draw(s,keep=false){
  const rev=++s.revision;
  const stale=()=>session!==s||s.revision!==rev;
  s.paint?.cancel();s.layer?.cancel();
  const {stage,page,zoom}=s;
  const offset=keep?stage.scrollTop/Math.max(1,stage.scrollHeight):0;
  s.width=stage.clientWidth;
  ctl('fit').textContent=zoom===1?(s.text?'字号':'适宽'):Math.round(zoom*100)+'%';
  ctl('minus').disabled=zoom<=.65;
  ctl('plus').disabled=zoom>=3;
  ctl('text').textContent=s.text?'原版':'文本';
  ctl('text').setAttribute('aria-pressed',s.text);
  ctl('text').title=s.text?'返回原版排版':'显示可供浏览器翻译的本页文字';
  stage.setAttribute('aria-busy','true');
  try{
   const pdfPage=await s.doc.getPage(page);
   if(stale())return;
   let view;
   if(s.text){
    const content=await pdfPage.getTextContent();
    if(stale())return;
    view=textView(s,content);
   }else{
    const unit=pdfPage.getViewport({scale:1});
    const width=Math.max(240,Math.min(1050,s.width-(s.width>650?60:20)));
    const viewport=pdfPage.getViewport({scale:width*zoom/unit.width});
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(10000000/(viewport.width*viewport.height)));
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil(viewport.width*ratio);
    canvas.height=Math.ceil(viewport.height*ratio);
    view=document.createElement('div');
    view.className='pdf-page';
    view.style.width=viewport.width+'px';
    view.style.height=viewport.height+'px';
    view.style.setProperty('--total-scale-factor',viewport.scale*pdfPage.userUnit);
    const layer=document.createElement('div');
    layer.className='textLayer';layer.translate=false;
    view.append(canvas,layer);
    s.paint=pdfPage.render({canvas,viewport,transform:[ratio,0,0,ratio,0,0]});
    await s.paint.promise;
    if(stale())return;
    s.layer=new s.api.TextLayer({textContentSource:pdfPage.streamTextContent(),container:layer,viewport});
    s.layer.render().catch(()=>{if(!stale())layer.remove()});
   }
   if(stale())return;
   stage.replaceChildren(view);
   stage.scrollTo(0,offset*stage.scrollHeight);
   if(s.text&&!keep)view.querySelector('mark')?.scrollIntoView({block:'center'});
   if(s.last!==page){save(s.key,page);s.last=page}
   const hint=s.text?'可尝试浏览器翻译，公式和分栏请对照原版':'页码仅记在此浏览器';
   status(`${pdfLabel(s.v)} · 第 ${page} / ${s.doc.numPages} 页 · ${hint}`);
   if(s.shown&&s.shown!==pdfPage)s.shown.cleanup();
   s.shown=pdfPage;
  }catch{
   if(!stale())message('此页渲染失败，可以尝试切换阅读模式或外开原文。',s.v.url,true);
  }finally{if(!stale())stage.removeAttribute('aria-busy')}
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
    const text=paperText.extract(await p.getTextContent()).replace(/\s+/g,' ').toLowerCase();
    if(s!==session||id!==s.find)return;
    if(text.includes(term))hits.push(page);
    if(page!==s.page)p.cleanup();
   }catch{skipped++}
  }
  if(s!==session||id!==s.find)return;
  s.skipped=skipped;
  if(hits.length)match(s,0);
  else{
   output.textContent=skipped?'未匹配，部分页不可读':'未找到';
   if(s.text)draw(s,true);
  }
 }
 function match(s,i){
  if(!s.hits?.length)return;
  const n=s.hits.length;
  s.hit=(i+n)%n;
  get('#pdf-search output').textContent=`${s.hit+1}/${n} 页${s.skipped?' *':''}`;
  ctl('up').disabled=ctl('down').disabled=n<2;
  s.text=true;turn(s,s.hits[s.hit]);
 }
 function find(show){
  get('#pdf-search').hidden=!show;
  if(show)get('#pdf-search input').focus();
  else{
   session.find++;session.query='';
   session.hits=[];
   ctl('up').disabled=ctl('down').disabled=true;
   get('#pdf-search output').textContent='';
   if(session.text)draw(session,true);
  }
 }
 dialog.addEventListener('click',e=>{
  e.stopPropagation();
  const btn=e.target.closest('[data-pdf]');
  if(!btn)return;
  const action=btn.dataset.pdf;
  const s=session;
  if(action==='exit')return close();
  if(action==='file')return get('#pdf-file').click();
  if(action==='guide'){
   const show=dialog.classList.toggle('with-guide');
   btn.setAttribute('aria-pressed',show);
   if(window.innerWidth>1020)save('pdf-guide',show?'yes':'no');
   return;
  }
  if(action==='retry')return load(s.p,s.v,s.page);
  if(!s?.doc)return;
  if(action==='prev'||action==='next')return turn(s,s.page+(action==='prev'?-1:1));
  if(action==='search'||action==='hide')return find(action==='search'&&get('#pdf-search').hidden);
  if(action==='up'||action==='down')return match(s,s.hit+(action==='up'?-1:1));
  if(action==='text')s.text=!s.text;
  else if(action==='fit')s.zoom=1;
  else if(action==='minus'||action==='plus')s.zoom=Math.min(3,Math.max(.65,Math.round(s.zoom*(action==='minus'?.8:1.25)*100)/100));
  else return;
  draw(s,true);
 });
 dialog.addEventListener('keydown',e=>{
  if(!session?.doc||e.isComposing)return;
  if(e.key==='Escape'&&!get('#pdf-search').hidden){e.preventDefault();find(false);return}
  if(e.target.closest('textarea,input,select'))return;
  if(e.key==='f'&&(e.ctrlKey||e.metaKey)){e.preventDefault();find(true);return}
  if(['ArrowLeft','ArrowRight'].includes(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
   e.preventDefault();turn(session,session.page+(e.key==='ArrowLeft'?-1:1));
  }
 });
 return {open,close};
})();
