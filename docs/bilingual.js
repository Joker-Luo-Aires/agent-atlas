'use strict';
// Per-document state. Closing the reader or switching editions releases all
// translations, cached paragraphs, outstanding model requests and the worker.
const bilingualReader=(()=>{
 function resize(dialog){
  const grip=dialog.querySelector('#pdf-split');
  const body=grip.parentElement;
  let percent=Number(read('pdf-width',60))||60;
  function apply(n){
   percent=Math.max(40,Math.min(72,Math.round(n)));
   dialog.style.setProperty('--pdf-side-width',(100-percent)+'%');
   grip.setAttribute('aria-valuenow',percent);
   grip.setAttribute('aria-valuetext','原文占 '+percent+'%');
  }
  grip.setAttribute('aria-valuemin',40);grip.setAttribute('aria-valuemax',72);
  apply(percent);
  grip.onpointerdown=e=>{
   if(e.button!==0)return;
   grip.setPointerCapture(e.pointerId);
   body.classList.add('resizing');
  };
  grip.onpointermove=e=>{
   if(!grip.hasPointerCapture(e.pointerId))return;
   const bounds=body.getBoundingClientRect();
   apply((e.clientX-bounds.left)*100/bounds.width);
  };
  grip.onlostpointercapture=()=>{body.classList.remove('resizing');save('pdf-width',percent)};
  grip.ondblclick=()=>{apply(60);save('pdf-width',percent)};
  grip.onkeydown=e=>{
   const n={ArrowLeft:percent-2,ArrowRight:percent+2,Home:40,End:72,Enter:60}[e.key];
   if(!n)return;
   e.preventDefault();apply(n);save('pdf-width',percent);
  };
 }
 function attach(dialog,s,turn,original){
  const root=dialog.querySelector('#pdf-translation');
  const get=selector=>root.querySelector(selector);
  const btn=(id,label,inner)=>'<button type="button" data-dual="'+id+'" title="'+label+'" aria-label="'+label+'">'+inner+'</button>';
  root.innerHTML='<div class="dual-bar"><div class="dual-title"><strong>中文翻译</strong><span id="dual-page"></span></div>'+
   '<div class="dual-tools">'+btn('smaller','缩小译文字号','A−')+btn('larger','放大译文字号','A+')+
   btn('sync','滚动原文时同步译文',ic('link',15)+'跟随')+'</div></div>'+
   '<div id="dual-info" role="status"></div>'+
   '<div id="dual-scroll" tabindex="0" aria-label="本页译文"><div id="dual-prompt"></div><article id="dual-content" translate="no" lang="zh-CN"></article></div>'+
   '<div class="dual-foot"><button type="button" data-dual="settings" title="选择本地翻译引擎">'+ic('cpu',15)+'<span></span>'+ic('chevron-down',13)+'</button>'+
   '<div>'+btn('back','上一页',ic('chevron-left',16))+'<span id="dual-position"></span>'+btn('forward','下一页',ic('chevron-right',16))+'</div></div>';
  const call=id=>get('[data-dual="'+id+'"]');
  const info=get('#dual-info'),prompt=get('#dual-prompt'),content=get('#dual-content'),scroll=get('#dual-scroll');
  const pages=new Map();
  const normalize=str=>str.toLowerCase().normalize('NFKC').replace(/[^\p{L}]/gu,'');
  const names=(s.p.authors||[]).map(normalize).filter(name=>name.length>4);
  let visible=false,dead=false,availability,loading=false,engine,controller,engineKind;
  let current=0,request=0,view,busy=false,needsWork=false,timer,lastOffset,focused,highlightTimer;
  let size=Number(read('translation-size',17))||17,follow=read('translation-follow')!=='no';
  function settings(){
   size=Math.min(25,Math.max(13,size));
   root.style.setProperty('--translation-size',size+'px');
   call('smaller').disabled=size<=13;
   call('larger').disabled=size>=25;
   call('sync').setAttribute('aria-pressed',follow);
  }
  function status(text){if(!dead&&info.textContent!==text)info.textContent=text}
  function label(text){get('[data-dual="settings"] span').textContent=text}
  function notice(title,detail,actions=''){
   prompt.hidden=false;
   prompt.innerHTML='<h3>'+title+'</h3><p>'+detail+'</p>'+(actions?'<div>'+actions+'</div>':'');
  }
  function hideNotice(){prompt.hidden=true;prompt.replaceChildren()}
  function invisibleControls(hide){
   get('.dual-foot').hidden=get('.dual-tools').hidden=hide;
  }
  function unreadable(reason){
   invisibleControls(true);
   const other=pdfVersions(s.p).filter(v=>v.mode!=='external').findIndex(v=>v!==s.v&&v.mode==='js');
   status('需使用可提取文字的 PDF');
   const msg=reason==='native'?'当前版本只允许浏览器直接显示，网站无法读取其中的文字。':
    reason==='error'?'当前来源没有成功载入。':'当前没有可在站内读取的公开版。';
   const version=other>=0?pdfVersions(s.p).filter(v=>v.mode!=='external')[other]:null;
   notice('换一个可读取的版本',msg+'也可以选择电脑或手机上的 PDF，文件只在本机打开。',
    (version?'<button class="btn primary" data-pdf="other-pdf" data-version="'+other+'">切换到'+pdfLabel(version)+'</button>':'')+
    '<button class="btn" data-pdf="file">选择本机 PDF</button>');
  }
  function choices(error=''){
   if(dead)return;
   const native=availability&&availability!=='unavailable';
   const pack=localTranslation.portable();
   const option=(id,title,primary)=>'<button type="button" class="btn'+(primary?' primary':'')+'" data-dual="'+id+'">'+title+'</button>';
   const actions=[];
   if(native)actions.push(option('native',availability==='available'?'使用浏览器翻译':'启用浏览器翻译',!error||!pack));
   if(pack)actions.push(option('pack','使用兼容语言包',!native||!!error));
   if(engine)actions.push(option('dismiss','返回译文',false));
   const intro=error||(!native&&!pack?'请用新版浏览器通过 HTTPS 打开网站。可先在「文本」模式中阅读英文。':
    native?'优先使用浏览器自带的英中翻译。首次使用可能需要下载语言包。':'当前浏览器没有可用的内置英中翻译。');
   const detail=intro+(pack?' 兼容语言包约 39 MB，可在此设备缓存。':'')+' 仅在本机翻译，不上传论文。';
   notice(error?'翻译暂时中断':native||pack?'在这台设备上启用翻译':'此设备暂不支持本地翻译',detail,actions.join(''));
   scroll.scrollTop=0;
   if(!engine)label('本地翻译');
  }
  async function probe(){
   if(availability!==undefined)return;
   availability=null;
   availability=await localTranslation.availability();
   if(dead||controller||!visible)return;
   const preference=read('pdf-translator');
   if(preference==='pack'&&localTranslation.portable())start('pack');
   else if(availability==='available')start('native');
   else choices();
  }
  async function start(kind){
   controller?.abort();
   const ctrl=controller=new AbortController();
   engine=undefined;
   engineKind=kind;
   loading=true;
   label(kind==='pack'?'兼容语言包':'浏览器翻译');
   notice('正在准备本地翻译',kind==='pack'?'正在读取兼容语言包。首次加载约 39 MB。':'正在准备浏览器的英中语言包。',
     '<progress max="100" aria-label="本地语言包加载进度"></progress><button class="btn" data-dual="cancel">取消</button>');
   scroll.scrollTop=0;
   const progress=get('progress');
   try{
    const result=await localTranslation.start(kind,value=>{
     if(dead||ctrl!==controller)return;
     const pct=Math.min(100,Math.round(value*100));
     if(progress.value!==pct)progress.value=pct;
     status(pct<100?'正在加载语言包 · '+pct+'%':'正在启动本地翻译');
    },ctrl.signal);
    if(dead||ctrl!==controller)return;
    engine=result;
    loading=false;
    if(kind==='native')availability='available';
    save('pdf-translator',kind);
    hideNotice();
    for(const item of pages.values())for(const b of item.blocks){
     if(b.kind!=='literal'&&!b.heading&&b.engine!==kind){delete b.zh;delete b.failed}
    }
    if(view)display(view);
    work();
   }catch{
    if(dead||controller!==ctrl)return;
    loading=false;
    choices(kind==='pack'?'兼容语言包加载失败，请检查网络和设备可用内存后重试。':'浏览器未能启动翻译，请重试或选择兼容语言包。');
    status('仍可阅读原文');
   }
  }
  async function readPage(page){
   if(pages.has(page))return pages.get(page);
   const p=await s.doc.getPage(page);
   const data=await p.getTextContent();
   if(dead)return;
   const blocks=pdfParagraphs.parse(data,p.getViewport({scale:1}),page);
   if(!s.active.has(page))p.cleanup();
   for(const b of blocks){
    if(page===1&&b.rects[0].y<.48){
     const byline=normalize(b.text);
     if(names.some(name=>byline.includes(name))&&
         (b.text.length<110||b.text.includes('@')||names.filter(name=>byline.includes(name)).length>=2))b.kind='literal';
    }
    if(b.kind==='literal')b.zh=b.text;
    else if((b.heading=localTranslation.heading(b.text))){
     b.zh=b.heading;b.kind='heading';
    }
   }
   const item={page,blocks};
   pages.set(page,item);
   // Keep only a small window even if the reader jumps around a large book.
   for(const n of pages.keys())if(Math.abs(n-current)>3)pages.delete(n);
   return item;
  }
  function refresh(){
   if(!view||loading)return;
   const tasks=view.blocks.filter(b=>b.kind!=='literal');
   const count=tasks.filter(b=>b.zh).length;
   const failed=tasks.filter(b=>b.failed).length;
   if(!view.blocks.length)status('本页没有可提取的文字');
   else if(!tasks.length)status('本页仅显示原文');
   else if(!engine)status('本页原文 · 等待启用翻译');
   else if(count+failed<tasks.length)status('正在本机翻译 · '+count+' / '+tasks.length+' 段');
   else if(failed){
    status(failed+' 段未完成，已保留英文');
    info.insertAdjacentHTML('beforeend','<button type="button" data-dual="retry">重试</button>');
   }else status('已在本机翻译 · 点选段落定位原文');
  }
  function paint(i){
   const b=view.blocks[i],node=content.children[i];
   node.textContent=b.zh||b.text;
   node.lang=b.zh&&b.kind!=='literal'?'zh-CN':'en';
   node.className='dual-block '+b.kind+(b.zh?'':b.failed?' failed':' pending');
   if(b.failed)node.title='此段未译，显示英文原文';
  }
  // Equations and numeric tables can lose subscript, fraction and column
  // alignment when extracted. Reuse only the visible, already rendered page.
  function figures(page){
   if(!view||page!==view.page||dead||!visible)return;
   const sheet=s.sheets[page-1],source=sheet.querySelector('.pdf-page canvas');
   for(const [i,b] of view.blocks.entries()){
    if(!b.figure)continue;
    const node=content.children[i];
    if(!source){node.textContent=b.text;continue}
    const left=Math.max(0,Math.min(...b.rects.map(r=>r.x))-.006);
    const right=Math.min(1,Math.max(...b.rects.map(r=>r.x+r.w))+.006);
    const top=Math.max(0,Math.min(...b.rects.map(r=>r.y))-.005);
    const bottom=Math.min(1,Math.max(...b.rects.map(r=>r.y+r.h))+.005);
    if(right<=left||bottom<=top)continue;
    const canvas=document.createElement('canvas');
    canvas.width=Math.ceil((right-left)*source.width);
    canvas.height=Math.ceil((bottom-top)*source.height);
    canvas.style.width=Math.max(100,Math.round((right-left)*sheet.offsetWidth))+'px';
    canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label',b.table?'原文表格':'原文公式');
    const ctx=canvas.getContext('2d');
    if(!ctx)continue;
    ctx.drawImage(source,Math.floor(left*source.width),Math.floor(top*source.height),canvas.width,canvas.height,0,0,canvas.width,canvas.height);
    node.replaceChildren(canvas);
   }
  }
  function display(item){
   if(dead||current!==item.page)return;
   view=item;
   content.replaceChildren();
   for(const [i,b] of item.blocks.entries()){
    const node=document.createElement('p');
    node.tabIndex=0;
    node.dataset.block=i;
    node.setAttribute('role','button');
    node.title='定位原文';
    content.append(node);
    paint(i);
   }
   if(!item.blocks.length){
    const p=document.createElement('p');
    p.className='dual-empty';
    p.textContent='此页可能是扫描件或整页插图。可查看原版，或选择带文字层的 PDF。';
    content.append(p);
   }
   figures(item.page);
   refresh();
   if(prompt.hidden)sync(true);
  }
  async function translatePage(item,ctrl){
   for(const [i,b] of item.blocks.entries()){
    if(b.zh||b.failed)continue;
    const valid=()=>!dead&&visible&&controller===ctrl&&engine&&
     (item.page===current||item.page===current+1&&!needsWork);
    if(!valid())return;
    try{
     const translated=[];
     for(const part of localTranslation.chunks(b.text)){
      if(!valid())return;
      const text=part.raw||await engine.translate(part.source,{signal:ctrl.signal});
      if(!text?.trim())throw Error('empty');
      translated.push(part.raw||localTranslation.terminology(part.source,text.trim()));
     }
     if(!valid())return;
     b.zh=translated.join(' ').replace(/\s+([，。；？！、,.;:])/g,'$1');
     b.engine=engineKind;
    }catch{
     if(!valid())return;
     b.failed=true;
    }
    if(item===view){paint(i);refresh()}
   }
  }
  async function work(){
   if(!visible||!engine||!view||dead)return;
   needsWork=true;
   if(busy)return;
   busy=true;
   try{
    while(needsWork&&visible&&engine&&view&&!dead){
     needsWork=false;
     const item=view,ctrl=controller;
     await translatePage(item,ctrl);
     if(dead||!visible||item!==view||ctrl!==controller||needsWork)continue;
     if(item.page<s.doc.numPages&&!document.hidden){
      const next=await readPage(item.page+1).catch(()=>null);
      if(next&&item===view&&!needsWork)await translatePage(next,ctrl);
     }
    }
   }finally{busy=false}
  }
  function clearMark(){
   clearTimeout(highlightTimer);highlightTimer=null;
   s.stage.querySelectorAll('.dual-mark').forEach(n=>n.remove());
   s.stage.querySelectorAll('.dual-hit').forEach(n=>n.classList.remove('dual-hit'));
   focused?.classList.remove('active');focused=null;
  }
  function mark(index,jump=false){
   const b=view?.blocks[index],box=s.sheets?.[current-1];
   if(!b||!box)return;
   clearMark();
   focused=content.children[index];focused.classList.add('active');
   const article=box.querySelector('.pdf-text');
   const para=article?.children[index];
   if(para)para.classList.add('dual-hit');
   else{
    const layer=document.createElement('div');
    layer.className='dual-mark';
    for(const rect of b.rects){
     const span=document.createElement('i');
     span.style.cssText='left:'+rect.x*100+'%;top:'+rect.y*100+'%;width:'+rect.w*100+'%;height:'+rect.h*100+'%';
     layer.append(span);
    }
    box.append(layer);
   }
   if(jump){
    if(window.innerWidth<=850)original();
    const y=para?para.getBoundingClientRect().top-box.getBoundingClientRect().top:b.rects[0].y*box.offsetHeight;
    const x=b.rects[0].x*box.offsetWidth;
    const limit=box.offsetHeight-Math.min(s.stage.clientHeight*.4,box.offsetHeight*.5)-2;
    s.stage.scrollTop=box.offsetTop+Math.max(0,Math.min(y-s.stage.clientHeight*.25,limit));
    if(!article&&box.offsetWidth>s.stage.clientWidth)s.stage.scrollLeft=Math.max(0,x-32);
    lastOffset=(s.stage.scrollTop-box.offsetTop)/box.offsetHeight;
    highlightTimer=setTimeout(clearMark,2600);
   }
  }
  function sync(force=false){
   if(!follow||!visible||!view||!prompt.hidden||!s.anchor||!s.sheets||window.innerWidth<=850)return;
   const offset=s.anchor.offset;
   if(!force&&lastOffset!=null&&Math.abs(offset-lastOffset)<.008)return;
   lastOffset=offset;
   const range=Math.max(.45,1-s.stage.clientHeight/s.sheets[current-1].offsetHeight);
   const fraction=range>0?Math.min(1,Math.max(0,offset/range)):0;
   scroll.scrollTop=fraction*(scroll.scrollHeight-scroll.clientHeight);
  }
  function update(anchor){
   if(!visible||!s.doc||!anchor||dead)return;
   if(current===anchor.page){sync();return}
   const page=current=anchor.page,id=++request;
   clearTimeout(timer);clearMark();
   view=undefined;lastOffset=null;
   get('#dual-page').textContent='第 '+page+' 页';
   get('#dual-position').textContent=page+' / '+s.doc.numPages;
   call('back').disabled=page===1;
   call('forward').disabled=page===s.doc.numPages;
   if(!loading)status('正在读取本页文字…');
   content.replaceChildren();
   scroll.scrollTop=0;
   timer=setTimeout(async()=>{
    try{
     const item=await readPage(page);
     if(dead||id!==request)return;
     display(item);work();
    }catch{
     if(dead||id!==request)return;
     status('本页文字提取失败');
     info.insertAdjacentHTML('beforeend','<button type="button" data-dual="reload">重试</button>');
    }
   },pages.has(page)?0:90);
  }
  function visibility(show){
   visible=show;
   if(dead||!show||!s.sheets)return;
   invisibleControls(false);
   update(s.anchor);
   figures(current);
   if(availability===undefined)probe();
   else if(availability&&!engine&&!controller)choices();
   work();
  }
  root.onclick=e=>{
   const block=e.target.closest('[data-block]');
   if(block&&!window.getSelection()?.toString()){mark(+block.dataset.block,true);return}
   const action=e.target.closest('[data-dual]')?.dataset.dual;
   if(action==='native'||action==='pack')return start(action);
   if(action==='dismiss')return hideNotice();
   if(action==='cancel'){
    controller?.abort();controller=null;loading=false;
    choices();refresh();return;
   }
   if(action==='settings'&&!loading)return engine&&!prompt.hidden?hideNotice():choices();
   if(action==='forward'||action==='back')return turn(current+(action==='back'?-1:1));
   if(action==='sync'){follow=!follow;settings();save('translation-follow',follow?'yes':'no');sync(true)}
   if(action==='smaller'||action==='larger'){
    size+=action==='smaller'?-1:1;settings();save('translation-size',size);
   }
   if(action==='reload'){current=0;update(s.anchor)}
   if(action==='retry'&&view){
    for(const b of view.blocks)delete b.failed;
    display(view);work();
   }
  };
  content.onmouseover=e=>{
   if(e.target.hasAttribute('data-block')&&e.target!==focused)mark(+e.target.dataset.block);
  };
  content.onmouseleave=()=>{if(!highlightTimer)clearMark()};
  content.onkeydown=e=>{
   if((e.key==='Enter'||e.key===' ')&&e.target.hasAttribute('data-block')){
    e.preventDefault();mark(+e.target.dataset.block,true);
   }
  };
  s.stage.onclick=e=>{
   if(!visible||!view||!e.target.closest('.pdf-sheet')||window.getSelection()?.toString())return;
   const box=s.sheets[current-1];
   if(!box.contains(e.target))return;
   const bounds=box.getBoundingClientRect(),x=(e.clientX-bounds.left)/bounds.width,y=(e.clientY-bounds.top)/bounds.height;
   const para=e.target.closest('.pdf-text p');
   const i=para?Array.from(para.parentNode.children).indexOf(para):
    view.blocks.findIndex(b=>b.rects.some(r=>r.x<=x&&x<=r.x+r.w&&r.y<=y&&y<=r.y+r.h));
   if(i<0||!content.children[i])return;
   mark(i);
   content.children[i].scrollIntoView({block:'center',inline:'nearest'});
   highlightTimer=setTimeout(clearMark,2600);
  };
  settings();invisibleControls(true);label('本地翻译');
  status('等待 PDF 载入…');hideNotice();
  return {update,visibility,unreadable,figures,destroy(){
   dead=true;clearTimeout(timer);clearMark();controller?.abort();pages.clear();
   root.onclick=null;s.stage.onclick=null;
  }};
 }
 return {attach,resize};
})();
