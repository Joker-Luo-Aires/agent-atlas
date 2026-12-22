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
   btn('sync','同步滚动原文和译文',ic('link',15)+'跟随')+'</div></div>'+
   '<div id="dual-info" role="status"></div>'+
   '<div id="dual-prompt"></div><div id="dual-scroll" tabindex="0" aria-label="连续阅读译文"><article id="dual-content" translate="no" lang="zh-CN"></article></div>'+
   '<div class="dual-foot"><button type="button" data-dual="settings" title="选择本地翻译引擎">'+ic('cpu',15)+'<span></span>'+ic('chevron-down',13)+'</button>'+
   '<div>'+btn('back','上一页',ic('chevron-left',16))+'<span id="dual-position"></span>'+btn('forward','下一页',ic('chevron-right',16))+'</div></div>';
  const call=id=>get('[data-dual="'+id+'"]');
  const info=get('#dual-info'),prompt=get('#dual-prompt'),content=get('#dual-content'),scroll=get('#dual-scroll');
  const pages=new Map(),sources=new Map(),pending=new Map(),mounted=new Set(),sheets=[];
  const normalize=str=>str.toLowerCase().normalize('NFKC').replace(/[^\p{L}]/gu,'');
  const names=(s.p.authors||[]).map(normalize).filter(name=>name.length>4);
  let visible=false,dead=false,availability,loading=false,engine,controller,engineKind;
  let current=0,busy=false,frame,focused,highlightTimer,low=1,high=1;
  let pointer,hoverFrame;
  let rightTop=0,sourceTop=-1,direction=1;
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
   status('正在准备本地翻译…');
   label(kind==='pack'?'兼容语言包':'浏览器翻译');
   notice('正在准备本地翻译',kind==='pack'?'正在读取兼容语言包。首次加载约 39 MB。':'正在准备浏览器的英中语言包。',
     '<progress max="100" aria-label="本地语言包加载进度"></progress><button class="btn" data-dual="cancel">取消</button>');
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
    preserve(()=>{for(const n of mounted)if(pages.has(n))display(pages.get(n))});
    refresh();
    renderWindow();
   }catch{
    if(dead||controller!==ctrl)return;
    loading=false;
    choices(kind==='pack'?'兼容语言包加载失败，请检查网络和设备可用内存后重试。':'浏览器未能启动翻译，请重试或选择兼容语言包。');
    status('仍可阅读原文');
   }
  }
  async function extract(page){
   const p=await s.doc.getPage(page);
   const data=await p.getTextContent();
   if(dead)return;
   const blocks=pdfParagraphs.parse(data,p.getViewport({scale:1}),page);
   if(!s.active.has(page))p.cleanup();
   for(const b of blocks){
    if(page===1&&b.rects[0].y<.48){
     const byline=normalize(b.text);
     if(/\b(?:university|institute|laboratory|department)\b/i.test(b.text)&&b.text.includes('@'))b.kind='literal';
     if(names.some(name=>byline.includes(name))&&
         (b.text.length<110||b.text.includes('@')||names.filter(name=>byline.includes(name)).length>=2))b.kind='literal';
    }
    if(b.kind==='literal')b.zh=b.text;
    else if((b.heading=localTranslation.heading(b.text))){
     b.zh=b.heading;b.kind='heading';
    }
   }
   return blocks;
  }
  function source(page){
   if(!sources.has(page))sources.set(page,extract(page));
   return sources.get(page);
  }
  async function readPage(page){
   const raw=await source(page);
   if(dead)return;
   const blocks=raw.map(b=>({...b}));
   if(blocks.length>1){
    const first=blocks[0],last=blocks.at(-1);
    const [prev,next]=await Promise.all([
     page>1&&first.kind==='body'&&/^[a-z]/.test(first.text)?source(page-1).catch(()=>null):null,
     page<sheets.length&&last.kind==='body'&&/[a-z],?$/.test(last.text)?source(page+1).catch(()=>null):null
    ]);
    first.source=pdfParagraphs.continuation(prev,raw)?.[1];
    last.source=pdfParagraphs.continuation(raw,next)?.[0];
   }
   return {page,blocks};
  }
  function refresh(){
   if(loading)return;
   const view=pages.get(current);
   if(!view)return status('正在读取本页文字…');
   if(view.error)return status('本页文字提取失败');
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
   }else{
    const review=tasks.filter(b=>b.review).length;
    status('本机机器翻译 · '+(review?review+' 段数字需核对':'点击段落核对原文'));
   }
  }
  function paint(item,i){
   const b=item.blocks[i],node=sheets[item.page-1].children[i];
   const ink=document.createElement('span');
   ink.textContent=b.zh||b.source||b.text;
   node.replaceChildren(ink);
   node.lang=b.zh&&b.kind!=='literal'?'zh-CN':'en';
   node.className='dual-block '+b.kind+(b.zh?'':b.failed?' failed':' pending');
   if(node===focused)node.classList.add('active');
   if(b.zh&&b.review){
    const tip=document.createElement('small');
    tip.className='dual-review';tip.textContent='小数或百分比可能有误，点击核对';
    node.append(tip);
   }
   if(b.failed)node.title='此段未译，显示英文原文';
   else node.removeAttribute('title');
  }
  // Equations and numeric tables can lose subscript, fraction and column
  // alignment when extracted. Reuse only the visible, already rendered page.
  function drawFigures(page){
   const view=pages.get(page);
   if(!view||!mounted.has(page)||dead||!visible)return;
   const sheet=s.sheets[page-1],source=sheet.querySelector('.pdf-page canvas');
   for(const [i,b] of view.blocks.entries()){
    if(!b.figure)continue;
    const node=sheets[page-1].children[i];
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
  function figures(page){
   if(mounted.has(page)&&pages.get(page)?.blocks.some(b=>b.figure))preserve(()=>drawFigures(page));
   scheduleHover();
  }
  function display(item){
   const {page,blocks}=item,section=sheets[page-1];
   section.style.height='';
   section.removeAttribute('aria-busy');
   section.replaceChildren();
   mounted.add(page);
   if(item.error){
    section.innerHTML='<p class="dual-empty">未能提取本页文字。<button type="button" class="btn" data-dual="reload">重试</button></p>';
    return;
   }
   for(const [i,b] of blocks.entries()){
    const node=document.createElement('p');
    node.tabIndex=0;
    node.dataset.block=i;
    node.setAttribute('role','button');
    section.append(node);
    paint(item,i);
   }
   if(!blocks.length){
    const p=document.createElement('p');
    p.className='dual-empty';
    p.textContent='此页可能是扫描件或整页插图。可查看原版，或选择带文字层的 PDF。';
    section.append(p);
   }
   drawFigures(page);
  }
  // The current page takes priority. Re-evaluate after each paragraph so a
  // fast scroll can change direction without waiting for a whole page.
  function nextJob(){
   if(!pages.has(current))return;
   const order=[current];
   for(let n=low;n<=high;n++)if(n!==current)order.push(n);
   if(!document.hidden)order.push(current+direction);
   for(const n of order){
    const item=pages.get(n);
    const i=item?.blocks.findIndex(b=>!b.zh&&!b.failed);
    if(i>=0)return {item,i};
   }
  }
  async function work(){
   if(busy)return;
   busy=true;
   try{
    while(!dead&&visible&&engine){
     const job=nextJob();
     if(!job)break;
     const {item,i}=job,b=item.blocks[i],ctrl=controller;
     const valid=()=>!dead&&visible&&controller===ctrl&&pages.get(item.page)===item;
     try{
      const translated=[];
      for(const part of localTranslation.chunks(b.source||b.text)){
       if(!valid()||item.page!==current&&nextJob()?.item!==item)break;
       translated.push(part.raw||await localTranslation.translate(engine,part.source,ctrl.signal));
      }
      if(!valid()||nextJob()?.item!==item)continue;
      b.zh=translated.join(' ').replace(/\s+([，。；？！、,.;:])/g,'$1').replace(/。 (?=\[[\d, –—-]+\]。)/g,' ')
       .replace(/([。！？])\s+(?=[\u3400-\u9fff])/g,'$1');
      b.review=localTranslation.numbersDiffer(b.source||b.text,b.zh);
      b.engine=engineKind;
     }catch{
      if(!valid())continue;
      b.failed=true;
     }
     if(mounted.has(item.page))preserve(()=>paint(item,i));
     if(item.page===current)refresh();
    }
   }finally{busy=false}
  }
  function clearMark(){
   if(!focused)return;
   clearTimeout(highlightTimer);highlightTimer=null;
   s.stage.querySelectorAll('.dual-mark').forEach(n=>n.remove());
   s.stage.querySelectorAll('.dual-hit').forEach(n=>n.classList.remove('dual-hit'));
   focused?.classList.remove('active');focused=null;
  }
  function mark(page,index,jump=false){
   const b=pages.get(page)?.blocks[index],box=s.sheets?.[page-1];
   if(!b||!box||!mounted.has(page))return;
   const node=sheets[page-1].children[index];
   if(!node)return;
   if(jump&&window.innerWidth<=850)original();
   if(!jump&&focused===node&&box.querySelector('.dual-hit,.dual-mark'))return;
   clearMark();
   focused=node;
   focused.classList.add('active');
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
    const y=para?para.getBoundingClientRect().top-box.getBoundingClientRect().top:b.rects[0].y*box.offsetHeight;
    const x=b.rects[0].x*box.offsetWidth;
    const limit=box.offsetHeight-Math.min(s.stage.clientHeight*.4,box.offsetHeight*.5)-2;
    moveSource(box.offsetTop+Math.max(0,Math.min(y-s.stage.clientHeight*.25,limit)));
    if(!article&&box.offsetWidth>s.stage.clientWidth)s.stage.scrollLeft=Math.max(0,x-32);
    if(!pointer)highlightTimer=setTimeout(clearMark,2600);
   }
  }

  // Hit-test the same PDF line rectangles for hover and click. Text mode
  // preserves the parsed paragraph order, including nested search matches.
  function sourceIndex(box,target,x,y){
   const para=target.closest('.pdf-text p');
   if(para)return Array.from(para.parentNode.children).indexOf(para);
   if(box.querySelector('.pdf-text'))return -1;
   const item=pages.get(Number(box.dataset.page));
   if(!item)return -1;
   const {left,top,width,height}=box.getBoundingClientRect();
   x=(x-left)/width;y=(y-top)/height;
   return item.blocks.findIndex(b=>b.rects.some(r=>r.x<=x&&x<=r.x+r.w&&r.y-r.h*.09<=y&&y<=r.y+r.h*1.09));
  }
  function scheduleHover(){
   if(!pointer||hoverFrame||!visible||dead)return;
   hoverFrame=requestAnimationFrame(()=>{
    hoverFrame=0;
    if(!pointer||dead||!visible)return;
    const {x,y}=pointer,target=document.elementFromPoint(x,y);
    const block=target?.closest('.dual-sheet [data-block]');
    const box=target?.closest('.pdf-sheet');
    const page=block?pageFor(block):Number(box?.dataset.page);
    if(!mounted.has(page))return clearMark();
    const i=block?Number(block.dataset.block):sourceIndex(box,target,x,y);
    if(i<0)return clearMark();
    mark(page,i);
   });
  }
  function hover(e){
   if(!visible||e.pointerType==='touch'||e.buttons)return;
   pointer={x:e.clientX,y:e.clientY};
   scheduleHover();
  }
  function unhover(){
   pointer=null;
   if(!highlightTimer)clearMark();
  }

  // Both columns use native scrolling. Retain a measured space for each
  // unloaded page and only mount text/canvases near the current viewport.
  function initSheets(){
   const initial=Math.max(680,scroll.clientHeight*1.5);
   for(let page=1;page<=s.doc.numPages;page++){
    const section=document.createElement('section');
    section.className='dual-sheet';
    section.dataset.dualPage=page;
    section.setAttribute('aria-label','第 '+page+' 页');
    section.setAttribute('aria-busy','true');
    section.style.height=initial+'px';
    sheets.push(section);
   }
   content.append(...sheets);
  }
  function pageAt(y){
   let lo=0,hi=sheets.length;
   while(lo+1<hi){
    const mid=(lo+hi)>>1;
    if(sheets[mid].offsetTop<=y)lo=mid;
    else hi=mid;
   }
   return lo+1;
  }
  function moveRight(top){
   scroll.scrollTop=top;
   rightTop=scroll.scrollTop;
  }
  function moveSource(top){
   s.stage.scrollTop=top;
   sourceTop=s.stage.scrollTop;
  }
  // An earlier page may shrink while it is being translated. Keep the
  // first visible paragraph stationary instead of jumping to the new offset.
  function preserve(change){
   if(!visible||!sheets.length){change();return}
   const top=scroll.scrollTop;
   const sheet=sheets[pageAt(top+Math.min(30,scroll.clientHeight*.1))-1];
   const node=sheet.offsetTop>=top?sheet:Array.from(sheet.children).find(p=>p.offsetTop+p.offsetHeight>top)||sheet;
   const delta=top-node.offsetTop,adjust=top-sheet.offsetTop;
   change();
   const target=node.isConnected?node.offsetTop+delta:sheet.offsetTop+adjust;
   if(Math.abs(target-top)>.5)moveRight(target);
   scheduleHover();
  }
  function scheduleWindow(){
   if(!frame&&visible&&!dead)frame=requestAnimationFrame(()=>{
    frame=0;if(visible&&!dead)renderWindow();
   });
  }
  async function mount(page){
   let item=pages.get(page);
   if(!item){
    try{item=await readPage(page)}
    catch{item={page,blocks:[],error:true}}
   }
   if(!item||dead||!visible||page<low-1||page>high+1)return;
   pages.set(page,item);
   preserve(()=>display(item));
   if(page===current)refresh();
   scheduleWindow();
   work();
  }
  function ensure(page){
   if(mounted.has(page))return;
   if(!pending.has(page))pending.set(page,mount(page).finally(()=>pending.delete(page)));
   return pending.get(page);
  }
  function renderWindow(){
   if(!visible||dead||!sheets.length)return;
   low=pageAt(scroll.scrollTop+1);
   high=pageAt(scroll.scrollTop+scroll.clientHeight-1);
   const first=Math.max(1,low-1),last=Math.min(sheets.length,high+1);
   for(const page of mounted){
    if(page>=first&&page<=last)continue;
    const section=sheets[page-1];
    section.style.height=section.offsetHeight+'px';
    section.setAttribute('aria-busy','true');
    section.replaceChildren();
    mounted.delete(page);
   }
   for(const n of pages.keys())if(n<first-2||n>last+2)pages.delete(n);
   for(const n of sources.keys())if(n<first-3||n>last+3)sources.delete(n);
   if(current>=first&&current<=last)ensure(current);
   for(let n=first;n<=last;n++)ensure(n);
   scheduleHover();
   work();
  }
  function setCurrent(page){
   if(page===current)return;
   if(current)direction=page>current?1:-1;
   current=page;
   clearMark();
   get('#dual-page').textContent='第 '+page+' 页';
   get('#dual-position').textContent=page+' / '+sheets.length;
   call('back').disabled=page===1;
   call('forward').disabled=page===sheets.length;
   refresh();
  }
  const linked=()=>follow||window.innerWidth<=850;
  // Align the point where each viewport changes its page number. Page
  // heights differ between PDF, English text and the reflowed translation.
  function bounds(host,list,page){
   const box=list[page-1],prev=list[page-2],next=list[page];
   const line=el=>Math.min(host.clientHeight*.4,el.offsetHeight*.5);
   const start=prev?box.offsetTop-line(prev):0;
   const end=next?next.offsetTop-line(box):host.scrollHeight-host.clientHeight;
   return {start,top:box.offsetTop,end};
  }
  function mapped(host,list,other,otherList,page){
   const from=bounds(host,list,page),to=bounds(other,otherList,page);
   const delta=host.scrollTop-from.top;
   const span=b=>Math.max(1,delta<0?b.top-b.start:b.end-b.top);
   const y=to.top+delta*span(to)/span(from);
   return Math.max(to.start+1,Math.min(y,to.end-(page<list.length?2:0)));
  }
  function jump(page){
   page=Math.max(1,Math.min(sheets.length,page));
   setCurrent(page);
   moveRight(sheets[page-1].offsetTop);
   renderWindow();
  }
  function onScroll(){
   if(!visible||dead||!sheets.length||Math.abs(scroll.scrollTop-rightTop)<.5)return;
   const top=rightTop=scroll.scrollTop;
   const end=top+scroll.clientHeight>=scroll.scrollHeight-1;
   const first=sheets[pageAt(top+1)-1];
   const line=Math.min(scroll.clientHeight*.4,first.offsetHeight*.5);
   const page=top<=1?1:end?sheets.length:pageAt(top+line);
   setCurrent(page);
   if(linked())moveSource(mapped(scroll,sheets,s.stage,s.sheets,page));
   scheduleWindow();
  }
  scroll.onscroll=onScroll;
  function update(anchor,force=false){
   if(!visible||!s.doc||!anchor||dead||!sheets.length)return;
   scheduleHover();
   const top=s.stage.scrollTop;
   if(!force&&Math.abs(top-sourceTop)<.5)return;
   sourceTop=top;
   if(!linked()&&current)return;
   setCurrent(anchor.page);
   moveRight(mapped(s.stage,s.sheets,scroll,sheets,current));
   scheduleWindow();
  }
  function visibility(show){
   visible=show;
   if(!show){pointer=null;clearMark()}
   if(dead||!show||!s.sheets)return;
   invisibleControls(false);
   if(!sheets.length)initSheets();
   if(!current||linked()&&sourceTop!==s.stage.scrollTop)update(s.anchor,true);
   renderWindow();
   if(availability===undefined)probe();
   else if(availability&&!engine&&!controller)choices();
  }
  const pageFor=node=>Number(node.closest('.dual-sheet').dataset.dualPage);
  root.onclick=e=>{
   const block=e.target.closest('[data-block]');
   if(block&&!window.getSelection()?.toString()){mark(pageFor(block),+block.dataset.block,true);return}
   const action=e.target.closest('[data-dual]')?.dataset.dual;
   if(action==='native'||action==='pack')return start(action);
   if(action==='dismiss')return hideNotice();
   if(action==='cancel'){
    controller?.abort();controller=null;loading=false;
    choices();refresh();return;
   }
   if(action==='settings'&&!loading)return engine&&!prompt.hidden?hideNotice():choices();
   if(action==='forward'||action==='back'){
    jump(current+(action==='back'?-1:1));
    if(linked())turn(current);
   }
   if(action==='sync'){
    follow=!follow;settings();save('translation-follow',follow?'yes':'no');
    if(follow)moveSource(mapped(scroll,sheets,s.stage,s.sheets,current));
   }
   if(action==='smaller'||action==='larger'){
    size+=action==='smaller'?-1:1;preserve(settings);save('translation-size',size);scheduleWindow();
   }
   if(action==='reload'){
    const page=pageFor(e.target);pages.delete(page);sources.delete(page);mounted.delete(page);ensure(page);
   }
   if(action==='retry'&&pages.has(current)){
    for(const b of pages.get(current).blocks)delete b.failed;
    refresh();work();
   }
  };
  for(const pane of [s.stage,content]){
   pane.onpointerover=pane.onpointermove=hover;
   pane.onpointerleave=pane.onpointercancel=unhover;
  }
  content.onkeydown=e=>{
   if((e.key==='Enter'||e.key===' ')&&e.target.hasAttribute('data-block')){
    e.preventDefault();mark(pageFor(e.target),+e.target.dataset.block,true);
   }
  };
  s.stage.onclick=async e=>{
   const box=e.target.closest('.pdf-sheet');
   if(!visible||!box||window.getSelection()?.toString())return;
   const page=Number(box.dataset.page);
   if(!mounted.has(page)){
    jump(page);
    await ensure(page);
   }
   const item=pages.get(page);
   if(!item||!mounted.has(page)||dead)return;
   const i=sourceIndex(box,e.target,e.clientX,e.clientY);
   if(i<0||!sheets[page-1].children[i])return;
   setCurrent(page);
   mark(page,i);
   moveRight(focused.offsetTop-Math.max(0,(scroll.clientHeight-focused.offsetHeight)/2));
   scheduleWindow();
   if(!pointer)highlightTimer=setTimeout(clearMark,2600);
  };
  settings();invisibleControls(true);label('本地翻译');
  status('等待 PDF 载入…');hideNotice();
  return {update,visibility,unreadable,figures,destroy(){
   dead=true;cancelAnimationFrame(frame);clearMark();controller?.abort();pages.clear();sources.clear();
   cancelAnimationFrame(hoverFrame);
   for(const pane of [s.stage,content])pane.onpointermove=pane.onpointerover=pane.onpointerleave=pane.onpointercancel=null;
   root.onclick=null;s.stage.onclick=null;scroll.onscroll=null;
  }};
 }
 return {attach,resize};
})();
