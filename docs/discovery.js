'use strict';
const foldSearch=str=>String(str).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const normalize=str=>foldSearch(str).replace(/[^\p{L}\p{N}]/gu,'');
// Short terms need boundaries. Keep CoT intact and recognise CADBench, ChatCFD and LLMs.
const shortWord=word=>/^(?:[a-z]{1,3}|scie|esci)$/.test(word);
function* technicalWords(str){
 for(const m of str.matchAll(/[A-Za-z]+/g)){
  const text=m[0],word=text.toLowerCase();
  if(shortWord(word))yield [word,m.index];
  if(!/[A-Z]/.test(text)||!/[a-z]/.test(text))continue;
  for(const part of text.matchAll(/[A-Z]{2,}(?=[A-Z][a-z]|s$|$)|[A-Z]?[a-z]+|[A-Z]+/g)){
   const term=part[0].toLowerCase();
   if(term.length>1&&term!==word&&shortWord(term))yield [term,m.index+part.index];
  }
 }
}
const authorParts=new Map(),titleWords=new Set();
function continuesName(name,word){
 const companions=authorParts.get(word);
 // A word like "code" may be a topic or part of the byline "MiniMax Code".
 return companions&&(!titleWords.has(word)||name.every(w=>companions.has(w)));
}
const abstractSources=p=>[['zh-CN',articles[p.id]?.zh||p.translation],['en',articles[p.id]?.en||p.abstract]];
function sourceKey(url){
 const [path,query]=url.split('#')[0].split('?');
 // Keep record identifiers (e.g. OpenReview) but ignore tracking parameters and page anchors.
 const param=query?.split('&').find(v=>/^(?:article)?id=/i.test(v));
 return path.replace(/^https?:\/\//i,'').replace(/\/$/,'')+(param?'?'+param:'');
}
// Keep fields separate so a query cannot accidentally span a title and an author.
function corpus(p){
 const guide=articles[p.id]||{},r=grades(p),ax=arxivId(p);
 const links=[p.edition,guide.url,...pdfVersions(p).map(v=>v.url)].filter(Boolean);
 const fields={
  title:[p.title,p.zh],author:[p.authors],venue:[p.venue,r.name],
  year:[p.date.slice(0,4)],id:[p.id,p.doi,ax,links.map(sourceKey)],
  tag:[p.tags,p.type],rank:[rankText(p),r.cas?'中科院'+'一二三四'[r.cas-1]+'区':''],
  abstract:abstractSources(p).map(([,str])=>str),
  summary:[p.summary,levels[p.level||0],'L'+(p.level||0),p.date,p.first,p.area==='sim'?areas.sim[2]:[areas[p.area][0],areas[p.area][2]]],
  text:[p.notes,p.detail?.question,p.detail?.steps,p.detail?.sections,p.detail?.chart?.title,
   guide.problem,guide.method,guide.finding,guide.evidence?.title,guide.evidence?.analysis,guide.limit,guide.check]
 };
 const keys={words:{},doi:p.doi?.toLowerCase(),arxiv:ax};
 for(const [key,values] of Object.entries(fields)){
  const parts=values.flat(Infinity).filter(Boolean);
  keys[key]=parts.map(normalize).join('|');
  const words=keys.words[key]=new Set();
  for(const [word] of technicalWords(parts.join(' ')))words.add(word);
 }
 // A name token or a full name must match one author, not part of another name.
 keys.names=p.authors.map(name=>[normalize(name),...name.split(/\s+/).map(normalize),...foldSearch(name).split(/[^\p{L}]+/u)]);
 for(const parts of keys.names)for(const word of new Set(parts)){
  if(!authorParts.has(word))authorParts.set(word,new Set());
  const companions=authorParts.get(word);
  for(const token of parts)companions.add(token);
 }
 for(const word of foldSearch(p.title).split(/[^a-z]+/))titleWords.add(word);
 return keys;
}
const aliases=[
 ['多智能体','multi-agent','多代理','多人协作智能体'],['规划','planning'],['故障检测','fault detection'],['仿真','simulation'],['工程设计','engineering design'],['工具调用','tool use','tool calling'],
 ['计算流体力学','CFD','流体仿真','computational fluid dynamics'],['有限元','FEA','FEM','finite element'],['检索增强','RAG','retrieval augmented','Self-RAG'],
 ['时间序列','时序','time series'],['压气机','compressor'],['记忆','memory'],['综述','survey','review'],
 ['智能体','agent'],['大语言模型','LLM','large language model'],['自主科研','自动科研','科学智能体','AI Scientist'],
 ['深度精读','核心精读','L3'],['重要解读','L2'],['普通收录','L1'],['强化学习','reinforcement learning','RL'],
 ['故障诊断','fault diagnosis'],['优化','optimization'],['制造','manufacturing'],['建模','modelling','modeling'],['多目标','multiobjective'],['科研智能体','research agent','scientific agent'],
 ['计算机辅助设计','CAD','computer-aided design'],['计算机辅助工程','CAE','computer-aided engineering'],['模型上下文协议','MCP','model context protocol'],
 ['贝叶斯优化','bayesian optimization'],['数字孪生','digital twin'],['模型预测控制','MPC'],
 ['代理模型','surrogate'],['剩余寿命','RUL','remaining useful life'],['基准','benchmark'],['设计','design']
].map(row=>row.map(normalize));
// A broad CFD query can find software-specific papers. OpenFOAM itself is a narrower query.
const expansions=new Map();
for(const row of aliases){
 const variants=row.includes('cfd')?[...row,'openfoam']:row;
 for(const word of row)expansions.set(word,variants);
}
const fields={题名:'title',标题:'title',作者:'author',年份:'year',来源:'venue',标签:'tag',等级:'rank',doi:'doi',arxiv:'arxiv',摘要:'abstract',abstract:'abstract'};
const weights={id:30,title:19,tag:15,author:12,venue:11,year:10,rank:10,summary:6,text:3};
const mainFields=Object.keys(weights),searchFields=[...mainFields,'abstract'];
// Limit colon prefixes to supported fields so titles like "Agent S: An Open ..." stay searchable.
const queryPattern=new RegExp('(-?)(?:('+[...Object.keys(fields),...mainFields].join('|')+'):\\s*)?("[^"]*"?|\\S+)','giu');
function identifier(raw,field){
 if(field&&!['id','doi','arxiv'].includes(field))return;
 try{raw=decodeURIComponent(raw)}catch{}
 const ref=raw.split(/[?#]/)[0];
 const ax=ref.match(/^(?:(?:https?:\/\/)?(?:[\w-]+\.)?arxiv\.org\/(?:abs|html|pdf)\/|(?:.*\/)?10\.48550\/arxiv\.)?(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?[./]?$/i);
 if(ax&&(field!=='doi'||/10\.48550/i.test(ref)))return ['arxiv',ax[1]];
 const doi=ref.match(/(?:^|\/)(10\.\d{4,9}\/.+)$/i);
 if(doi&&field!=='arxiv')return ['doi',doi[1].toLowerCase().replace(/\.pdf$|[./]$/,'')];
 if(/^https?:\/\//i.test(raw))return ['id',normalize(sourceKey(raw))];
 if(field==='doi'||field==='arxiv')return [field,raw.toLowerCase()];
}
function tokens(value,scope=''){
 const terms=[];
 const query=value.normalize('NFKC').replace(/[“”]/g,'"')
  .replace(/\b(doi|arxiv)\s+(?=10\.\d{4,9}\/|\d{4}\.\d{4,5})/gi,'$1:')
  .replace(/\bccf\s+([abc])\b/gi,'ccf$1').replace(/中科院\s*([1-4一二三四])\s*区/g,'中科院$1区');
 for(const hit of query.matchAll(queryPattern)){
  const key=hit[2]?.toLowerCase();
  const explicit=fields[key]||key||'',raw=hit[3];
  const [field,word]=identifier(raw.replace(/^"|"$/g,''),explicit||scope)||[explicit||scope,normalize(raw)];
  if(!word)continue;
  // Join known name components in 作者:Yue Li. A new author: field starts a coauthor,
  // and an unrelated keyword or quoted phrase (作者:Yao "ReAct") stays independent.
  const prev=terms.at(-1),quoted=raw.startsWith('"');
  if(prev?.name&&!explicit&&!hit[1]&&((scope==='author'&&!prev.exclude)||(!quoted&&continuesName(prev.name,word)))){
   prev.name.push(word);
   continue;
  }
  if(field==='author'&&!quoted){
   terms.push({exclude:!!hit[1],field,word,variants:[word],name:[word]});
   continue;
  }
  const variants=!quoted&&!field&&expansions.get(word);
  terms.push({exclude:!!hit[1],field,word,variants:variants||[word]});
 }
 return terms;
}
function relevance(p,terms,defaults=searchFields){
 let score=0,byAbstract=false;
 for(const {exclude,field,word,variants,name} of terms){
  let best=0;
  for(const key of field?[field]:defaults){
   // Abstracts supplement missing terms without changing the scores of existing hits.
   if(key==='abstract'&&best)break;
   const value=p.keys[key];
   if(!value)continue;
   const contains=v=>{
    if(!field&&/^l[1-3]$/.test(v))return key==='summary'&&v==='l'+p.level;
    if(key==='id')return value.includes(v)&&value.split('|').includes(v);
    // Do not turn a truncated link into a different paper. Prefixes like doi:10.1016 still work.
    if(key==='doi')return v.includes('/')?value===v:value.startsWith(v);
    if(key==='arxiv')return /^\d{4}\.\d{4,5}$/.test(v)?value===v:value.startsWith(v);
    if(key==='author'&&(name||((field||v.length<=3)&&/^[a-z]+$/.test(v)))){
     return p.keys.names.some(parts=>name?name.every(w=>parts.includes(w)):parts.includes(v));
    }
    return shortWord(v)?p.keys.words[key].has(v):value.includes(v);
   };
   const exact=contains(word);
   if(!exact&&(variants.length===1||!variants.some(contains)))continue;
   if(key==='abstract'&&!field)byAbstract=true;
   let points=weights[key]||(key==='abstract'?2:30);
   if(key==='title'&&value.split('|').some(v=>v.startsWith(word)))points+=6;
   best=Math.max(best,points*(exact?1:.64));
  }
  if(exclude?best:!best)return null;
  score+=best;
 }
 return {p,score,byAbstract};
}
function searchRows(base,q,scope=''){
 const parts=tokens(q,scope);
 if(!parts.length)return base.slice();
 return base.map(p=>relevance(p,parts)).filter(Boolean)
  .sort((a,b)=>a.byAbstract-b.byAbstract||b.score-a.score).map(row=>row.p);
}
// Compute offsets only for visible cards. Preserve punctuation and original spelling in the excerpt.
function abstractSpan(str,word){
 if(shortWord(word)){
  for(const [term,i] of technicalWords(str))if(term===word)return [i,i+word.length];
  return;
 }
 const i=normalize(str).indexOf(word);
 if(i===-1)return;
 let pos=0,offset=0,start;
 for(const ch of str){
  pos+=normalize(ch).length;
  if(pos>i&&start===undefined)start=offset;
  offset+=ch.length;
  if(pos>=i+word.length)return [start,offset];
 }
}
function matchedAbstract(p,q,scope=''){
 if(!q)return null;
 const terms=tokens(q,scope).filter(t=>!t.exclude&&(t.field==='abstract'||
  (!t.field&&!relevance(p,[t],mainFields))));
 for(const t of terms)for(const word of new Set([t.word,...t.variants])){
  for(const [lang,str] of abstractSources(p)){
   if(!str)continue;
   const span=abstractSpan(str,word);
   if(!span)continue;
   const [from,to]=span,margin=lang==='en'?72:36;
   const before=(from>margin?'…':'')+str.slice(Math.max(0,from-margin),from);
   const after=str.slice(to,to+margin)+(to+margin<str.length?'…':'');
   return {before,match:str.slice(from,to),after,lang,from,to};
  }
 }
 return null;
}
const countsById=new Map();
const citedCount=p=>countsById.get(p.id)||0;
const pool=()=>isRadar()?feed.items:isShelf()?[...shelf.keys()].reverse().map(id=>index.get(id)).filter(Boolean):lib;
function results(base=pool()){
 const items=searchRows(base,s.q,s.scope).filter(p=>match(p));
 if(s.sort==='new'||s.sort==='old'){
  // Within a year/month, list records missing the next date component last in both directions.
  const direction=s.sort==='new'?-1:1;
  items.sort((a,b)=>a.date.startsWith(b.date)||b.date.startsWith(a.date)
   ?b.date.length-a.date.length:direction*a.date.localeCompare(b.date));
 }
 if(s.sort==='az')items.sort((a,b)=>a.title.localeCompare(b.title));
 if(s.sort==='cited')items.sort((a,b)=>citedCount(b)-citedCount(a));
 return items;
}
function activeFlags(){
 return [['area',areas[s.area]?.[0]],['pub',s.pub&&pubOptions.find(x=>x[0]===s.pub)[1]],
  ['rank',s.rank&&rankOptions.find(x=>x[0]===s.rank)[1]],['resource',s.resource&&resources.find(x=>x[0]===s.resource)[1]],
  ['type',s.type],['tag',s.tag],['year',s.year],['q',s.q&&((s.scope?scopes.find(x=>x[0]===s.scope)[1]+' · ':'')+s.q)]].filter(([,v])=>v);
}
function searchHint(){
 return ({title:'输入中文或英文题名',author:'输入作者姓名，如 Yao',abstract:'在中英文摘要中查找',venue:'输入期刊或会议名称'})[s.scope]||
  (isRadar()?'题名、摘要、作者或编号':isShelf()?'搜索已收藏的论文':'论文、作者、关键词或 DOI');
}
function search(){
 return `<form role="search" id="searchbox">${ic('search',19)}${select('scope','检索范围',scopes)}<input type="search" enterkeyhint="search" autocomplete="off" aria-label="搜索论文" maxlength="320" value="${esc(s.q)}" placeholder="${searchHint()}">
 <button type="button" data-act="clear" aria-label="清空搜索" ${s.q?'':'hidden'}>${ic('x',17)}</button><kbd>/</kbd><button type="submit" class="search-go" aria-label="搜索" title="搜索">${ic('arrow-right',18)}<span>搜索</span></button></form>`
}
function bindSearch(){
 const form=$('#searchbox');
 if(!form)return;
 const field=form.querySelector('input');
 field.oninput=e=>{
  if(e?.isComposing)return;
  form.querySelector('[data-act=clear]').hidden=!field.value;
  change({q:field.value},true);
 };
 field.oncompositionend=()=>field.oninput();
 form.onsubmit=e=>{e.preventDefault();field.blur();focusResults(true)};
}
function filterBar(count,flags){
 const years=[...new Set(lib.map(p=>p.date.slice(0,4)))].sort().reverse();
 const saved=bookmarks().some(row=>row[0]===bookmarkUrl());
 return `<div class="filters-line">
 <button class="filter-tool" data-act="filters">${ic('sliders-horizontal',16)}筛选</button>
 ${select('pub','发表类型',pubOptions)}
 ${select('rank','期刊分区和 CCF 等级',rankOptions)}
 ${!isRadar()?select('year','发表年份',[['','全部年份'],...years.map(y=>[y,y])])+select('resource','阅读资料',resources):''}
 <div class="result-tools"><span role="status">共 <b>${count}</b> 篇</span>
 ${!isRadar()?iconBtn('titles','book-text','切换中英文主标题',17):''}
 <button class="export-results" data-act="export" title="导出检索结果" aria-label="导出检索结果" ${count?'':'disabled'}>${ic('download',16)}<span>导出</span></button></div></div>
 ${flags.length||s.tab?`<div class="match active">${flags.map(([k,v])=>filterBtn(k,'',esc(v)+ic('x',13),false)).join('')}
 <button class="reset" data-act="reset">重置</button>
 ${libPage()?`<button data-act="pin-search">${ic(saved?'check':'plus',14)}${saved?'已保存检索':'保存检索'}</button>`:''}</div>`:''}`;
}
function filterPanel(keep=false){
 const top=keep?panel.scrollTop:0;
 const current=keep?document.activeElement?.dataset:null;
 popup('筛选论文',`<div class="filters">${sidebar(searchRows(pool(),s.q,s.scope))}</div>
 <div class="drawer-end"><button class="btn" data-act="reset">重置</button>
 <button class="btn primary" data-act="apply-filters">查看 ${results().length} 篇论文</button></div>`,true);
 panel.scrollTop=top;
 if(current?.select||current?.filter){
  const same=[...panel.querySelectorAll('[data-filter],[data-select]')].find(({dataset:d})=>
   current.select?d.select===current.select:d.filter===current.filter&&d.value===current.value);
  same?.focus({preventScroll:true});
 }
}
function localArray(key){
 try{const a=JSON.parse(read(key,'[]'));return Array.isArray(a)?a:[]}catch{return []}
}
const bookmarks=()=>localArray('searches').filter(a=>Array.isArray(a)&&typeof a[0]==='string'&&a[0].startsWith('#library?')&&typeof a[1]==='string');
const bookmarkUrl=()=>link({p:1,id:''});
function pinSearch(){
 const rows=bookmarks(),url=bookmarkUrl();
 if(rows.some(row=>row[0]===url))return showBookmarks();
 const label=[...activeFlags().map(([,x])=>x),s.tab==='survey'?'综述':levels[s.tab]].filter(Boolean).join(' · ');
 rows.unshift([url,label]);
 save('searches',JSON.stringify(rows));
 toast('检索已保存在此浏览器');renderContent();
}
function showBookmarks(){
 popup('保存的检索',`<p>可在论文库搜索或筛选后保存。打开时会检索最新的正式库。</p>
 ${bookmarks().map(([url,label],i)=>`<div class="pin-row"><a data-act="goto" href="${esc(url)}">${ic('search',16)}${esc(label)}</a>${iconBtn('unpin','trash2','移除检索',17,`data-item="${i}"`)}</div>`).join('')||'<p>还没有保存的检索。</p>'}`);
}
function navigation(){
 $('#nav').innerHTML=Object.entries(pages).map(([key,[name,icon]])=>`<a href="#${key}" ${s.view===key?'aria-current="page"':''}>${ic(icon,20)}<span>${name}</span>${key==='radar'?`<small>${feed.checked?feed.items.length:''}</small>`:key==='shelf'?'<small id="shelf-size"></small>':''}</a>`).join('');
 $('#crumb').innerHTML=`${iconBtn('collapse','panel-left','折叠或展开侧边栏',19,`aria-controls="rail" aria-expanded="${!document.body.classList.contains('compact')}"`)}
 <a class="mini-brand" href="#library"><i class="monogram" aria-hidden="true"></i>Agent Atlas</a>
 <b>${pages[s.view][0]}</b><span id="section-label"></span>`;
 $('#quick').innerHTML=`<button class="spotlight" data-act="find" aria-label="快速查找" title="全库搜索">${ic('search',18)}<span>快速查找</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K'}</kbd></button>`;
 if(libPage()||isRadar()||isShelf())$('#crumb').insertAdjacentHTML('beforeend',`<div class="list-tools">
 <button data-act="return-search" aria-label="回到检索" title="回到检索">${ic('arrow-up',16)}<span>回到检索</span></button><button data-act="sticky-filters" aria-label="筛选" title="筛选">${ic('sliders-horizontal',16)}<span>筛选</span></button></div>`);
 $('#tools').innerHTML=`<button data-act="history" title="最近阅读" aria-label="最近阅读" class="icon-btn">${ic('history',18)}<span>最近阅读</span></button>
 <button data-act="compare" title="论文对读" aria-label="论文对读" class="icon-btn">${ic('scale',18)}<span>论文对读</span></button>
 ${iconBtn('help','circle-help','使用指南',19)}
 ${iconBtn('more','ellipsis','更多工具',20,'aria-haspopup="dialog"')}`;
 arrangeDesk();
}
function arrangeDesk(){
 const brand=$('.brand'),nav=$('#nav');
 const wide=matchMedia('(min-width:981px)').matches;
 if(wide&&!nav.closest('.toolbar')){
  $('.toolbar .wrap').prepend(brand,nav);
 }else if(!wide&&nav.closest('.toolbar')){
  $('#rail').prepend(brand);$('.rail-scroll').prepend(nav);
 }
}
function moreTools(){
 const tool=(act,icon,label)=>`<button data-act="${act}">${ic(icon,20)}${label}${ic('chevron-right',16)}</button>`;
 popup('更多工具',`<div class="tool-menu">
 ${tool('history','history','最近阅读')}${tool('bookmarks','search','保存的检索')}${tool('topics','folder-open','我的专题')}${tool('notes','notebook-text','我的笔记')}
 ${$('.results')?tool('density',mode==='dense'?'layout-list':'rows3',mode==='dense'?'显示完整列表':'精简列表'):''}
 ${libPage()||isShelf()?tool('titles','book-text',read('title','zh')==='zh'?'英文题名优先':'中文题名优先'):''}
 <a data-act="goto" href="#library?rank=elite">${ic('star',20)}一区 / CCF A${ic('chevron-right',16)}</a>
 <a data-act="goto" href="#map?graph=cite&focus=mech">${ic('workflow',20)}论文引用${ic('chevron-right',16)}</a>
 ${tool('help','circle-help','使用指南')}</div>`);
}
function updateSide(){
 if(!$('#section-label'))return;
 $('#shelf-size').textContent=shelf.size||'';
 $('#section-label').innerHTML=(s.area||s.route||s.node)?ic('chevron-right',14)+areas[s.area||s.route||s.node][0]:'';
 const current=libPage()?s.area:s.view==='paths'?s.route||'general':s.view==='map'?s.node:'';
 // These links preserve the current search and replace only the area filter.
 const candidates=libPage()?searchRows(lib,s.q,s.scope).filter(p=>match(p,'area')):lib;
 const all=libPage()?`<a class="all-areas" href="${esc(link({area:'',p:1,id:''}))}" ${current?'':'aria-current="true"'}>${ic('layers',18)}全部方向<small>${candidates.length}</small></a>`:'';
 $('#directions').innerHTML=all+Object.entries(areas).map(([id,[name,icon]])=>{
  const url=s.view==='paths'?'#paths?route='+id:s.view==='map'?'#map?'+(s.graph==='time'?'graph=time&':'')+'node='+id:libPage()?link({area:current===id?'':id,p:1,id:''}):'#library?area='+id;
  return `<a href="${esc(url)}" style="--tone:${areaTone[id]}" ${current===id?'aria-current="true"':''}>${ic(icon,18)}${name}<small>${candidates.filter(p=>p.area===id).length}</small></a>`;
 }).join('');
 $('#shortcuts').innerHTML=`
 <a href="#library?rank=elite">${ic('star')}一区 / CCF A<small>${lib.filter(p=>rankMatch(p,'elite')).length}</small></a>
 <a href="#map?graph=cite&focus=mech">${ic('workflow')}论文引用</a>
 <button data-act="bookmarks">${ic('search')}保存的检索</button>
 <button data-act="topics">${ic('folder-open')}我的专题</button>
 <button data-act="notes">${ic('notebook-text')}我的笔记</button>`;
 updateComparison();
}
function help(){
 popup('使用指南',`<div class="standards">
 <h3>从一个研究问题开始</h3><p>打开<a data-act="goto" href="#paths">学习指南</a>选择研究方向。每个方向都有一条阅读路线、一组论文对读和四道自测题。点论文右上角的书签加入书架。</p>
 <h3>组合检索</h3><p>按 / 聚焦搜索框，Ctrl K 或 ⌘ K 随时搜索全库。综合检索包括中英文摘要，仅靠摘要命中的论文排在后面。搜索框左侧可限定题名、作者、摘要或来源，也可粘贴 DOI 或 arXiv 链接。</p>
 <p>空格连接多个条件，用双引号关闭同义词扩展，用减号排除。手写字段优先于左侧选项。「作者:Shunyu Yao」按同一人的姓名匹配，「作者:Yao 作者:Zhao」检索共同署名的论文。</p>
 <div class="examples help-examples">${['CFD 多智能体','来源:ICML 年份:2026','作者:Yao "ReAct"','CAD -综述','标签:有限元','rank:CCFA'].map(q=>`<a data-act="goto" href="#library?q=${encodeURIComponent(q)}">${esc(q)}</a>`).join('')}</div>
 <h3>找依据，做对比</h3><p>用「阅读资料」筛选站内 PDF、双语摘要、实验图表或按全文整理的导读。PDF 版本以阅读器为准，出版方可能限制访问。点「库内被引」查看当前选集内的引用关系。点「对读」选两到三篇横向比较。列表右上角可切换中英文主标题或导出全部匹配结果。</p>
 <h3>追踪前沿</h3><p><a data-act="goto" href="#radar">论文雷达</a>每天按题名筛选候选，检索智能体运行框架和效率时还会参考摘要。用「设置关注」创建本机关注词，再从匹配结果里挑选希望收录的论文。</p>
 <h3>双语摘要</h3><p>详情先显示研究问题、方法和关键发现。点「英文原文」核对作者措辞。输入「摘要:符号回归」或「abstract:"symbolic regression"」可检索已收录的摘要。</p>
 <h3>对照阅读 PDF</h3><p>打开 PDF 后点「译文」，选择浏览器翻译或兼容语言包（约 39 MB）。两者都在本机运行。悬停任一侧的段落，英文标黄，中文标浅蓝。点击段落可定位对照，看到数字提示时请核对原文。滚动任一栏可连续翻页，关闭「跟随」可分别滚动。手机上滑动译文即可跨页。若出版方只允许直接显示 PDF，请换用可读取的版本或本机文件。扫描页需先有文字层。</p>
 <h3>专题与证据</h3><p>在论文目录选「阅读状态与专题」，同一篇可以加入多个本机专题。对读时，有实验图表的论文会展示作者报告的指标和条件。不同数据集和预算下的数字不能直接排名。</p>
 <p>在支持文字提取的站内 PDF 中，选中同一页的文字后点「摘录到笔记」。也可以在笔记里插入当前页码。点笔记下方的页码可回到对应的在线版本。手机可以用「文本」切换到单栏阅读。</p>
 <h3>在其他设备上阅读</h3><p>打开<a data-act="goto" href="#shelf">我的书架</a>查看已发布的收藏和进度。站主可点「发布到公开书架」到 GitHub 确认。笔记、专题和阅读历史只存本机。换设备前，到「我的笔记」备份 JSON，再在新设备恢复。恢复会跳过已有笔记。</p>
 <div class="actions"><button class="btn" data-act="bookmarks">保存的检索</button><button class="btn" data-act="notes">我的笔记</button><button class="btn" data-act="standards">分区说明</button>${ext('https://github.com/Joker-Luo-Aires/agent-atlas#readme','项目说明','btn')}</div></div>`);
}
function finder(){
 popup('快速查找',`<input class="spot-input" type="search" maxlength="320" placeholder="搜索全库，↑ ↓ 选择，回车打开" autocomplete="off" aria-label="全库搜索"><div class="quick-list"></div>`);
 const input=$('.spot-input'),box=$('.quick-list');
 let active=0;
 function show(){
  const q=input.value.trim(),items=searchRows(lib,q);
  active=0;
  const partial=missingData.has('abstracts');
  const status=!q?'推荐阅读':partial?(items.length?'已匹配 '+items.length+' 篇':'检索未完成'):'找到 '+items.length+' 篇';
  box.innerHTML=`<small role="status">${status}${partial?' · 摘要和导读暂未载入，结果可能不完整。':''}</small>`+items.slice(0,7).map(p=>quickRow(p)).join('')+
   (q?`<a class="soft-link" data-act="goto" href="#library?q=${encodeURIComponent(q)}">在论文库查看全部结果 ${ic('arrow-right',15)}</a>`:'');
  box.querySelector('a')?.classList.add('active');
 }
 input.oninput=show;
 input.onkeydown=e=>{
  if(e.isComposing)return;
  const links=box.querySelectorAll('a');
  if(e.key==='Enter'){e.preventDefault();links[active]?.click()}
  if(!['ArrowUp','ArrowDown'].includes(e.key)||!links.length)return;
  e.preventDefault();
  links[active].classList.remove('active');
  active=(active+(e.key==='ArrowDown'?1:-1)+links.length)%links.length;
  links[active].classList.add('active');links[active].scrollIntoView({block:'nearest'});
 };
 show();input.focus();
}
function handleDiscovery(action,button){
 switch(action){
  case 'watch':watchPanel();break;
  case 'watch-add':{
   const editor=$('#watch-form textarea');
   const lines=editor.value.trim().split('\n').filter(Boolean);
   if(!lines.includes(button.dataset.term))lines.push(button.dataset.term);
   editor.value=lines.join('\n');editor.oninput();break;
  }
  case 'find':finder();break;
  case 'return-search':window.scrollTo(0,0);$('#searchbox input').focus({preventScroll:true});break;
  case 'more':moreTools();break;
  case 'density':
   closePanel();mode=mode==='dense'?'list':'dense';save('mode',mode);list();focusResults(true);break;
  case 'collapse':{
   const collapsed=document.body.classList.toggle('compact');
   save('compact',collapsed?'1':'0');
   button.setAttribute('aria-expanded',String(!collapsed));break;
  }
  case 'titles':
   if(panel.open)closePanel();
   save('title',read('title','zh')==='zh'?'en':'zh');list();break;
  case 'help':help();break;
  case 'pin-search':pinSearch();break;
  case 'bookmarks':showBookmarks();break;
  case 'unpin':{
   const rows=bookmarks();rows.splice(Number(button.dataset.item),1);save('searches',JSON.stringify(rows));
   renderContent();showBookmarks();break;
  }
  case 'goto':closePanel();window.scrollTo(0,0);break;
  default:return false;
 }
 return true;
}
// List changes rebuild the controls. Preserve keyboard focus and move only the selection background.
function switchSegment(group,button,update){
 const index=Array.from(button.parentElement.children).indexOf(button);
 const old=$(group+' [aria-pressed=true]').getBoundingClientRect();
 const focused=button===document.activeElement;
 update();
 if(focused)$(group).children[index]?.focus({preventScroll:true});
 if(!old.width||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const next=$(group+' [aria-pressed=true]'),rect=next.getBoundingClientRect();
 if(!rect.width||old.left===rect.left)return;
 next.style.setProperty('--offset',(old.left-rect.left)+'px');
 next.style.setProperty('--scale',old.width/rect.width);
 next.classList.add('sliding');
}
function prepareDesk(){
 matchMedia('(min-width:981px)').addEventListener?.('change',arrangeDesk);
 for(const edges of Object.values(citations))for(const [id] of edges)countsById.set(id,(countsById.get(id)||0)+1);
 if(read('compact')==='1')document.body.classList.add('compact');
 const toolbar=$('.toolbar');
 const pinToolbar=()=>{
  toolbar.classList.toggle('pinned',window.scrollY>8);
  toolbar.classList.toggle('past-search',window.scrollY>240);
 };
 pinToolbar();
 window.addEventListener('scroll',pinToolbar,{passive:true});
 matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change',event=>{
  if(!read('theme')){
   document.documentElement.dataset.theme=event.matches?'dark':'light';
   theme();
  }
 });
 document.addEventListener('keydown',e=>{
  if(paper.open||panel.open||$('#pdf-reader').open||e.isComposing)return;
  const keyboard=e.key.toLowerCase();
  if((e.metaKey||e.ctrlKey)&&keyboard==='k'){e.preventDefault();finder();return}
  if(e.target.matches('input,select,textarea')||e.ctrlKey||e.metaKey||e.altKey)return;
  const group=e.target.closest('.tabs,.modes');
  if(group&&['arrowleft','arrowright','home','end'].includes(keyboard)){
   e.preventDefault();
   const options=Array.from(group.children),i=options.indexOf(e.target);
   const move=keyboard==='arrowleft'?-1:1;
   const next=keyboard==='home'?0:keyboard==='end'?options.length-1:(i+move+options.length)%options.length;
   options[next].focus();
   if(options[next].getAttribute('aria-pressed')!=='true')options[next].click();
   return;
  }
  if(keyboard==='/'){
   e.preventDefault();const field=$('#searchbox input');
   if(field)field.focus();else finder();
  }
  if(keyboard==='?')help();
 });
}
function watchRules(){
 return localArray('watch').filter(q=>typeof q==='string'&&q.length<=100&&tokens(q).some(t=>!t.exclude));
}
function watched(p,rules=watchRules()){
 return rules.filter(rule=>relevance(p,tokens(rule)));
}
function watchPanel(){
 popup('关注新论文',`<form id="watch-form" class="standards">
 <p>每天追踪的候选中，符合任一行的论文会出现在「我关注的」。同一行内的词需要同时满足。关注内容只保存在此浏览器。</p>
 <textarea aria-label="关注词" placeholder="CFD&#10;CAD&#10;多智能体 制造&#10;AI Scientist" maxlength="1000">${esc(watchRules().join('\n'))}</textarea>
 <div class="actions">${['CFD','CAD','故障诊断','AI Scientist','多智能体','时间序列'].map(q=>`<button class="btn" type="button" data-act="watch-add" data-term="${q}">${ic('plus',14)}${q}</button>`).join('')}</div>
 <p id="watch-preview"></p>
 <button class="btn primary">保存并查看</button></form>`);
 const editor=$('#watch-form textarea');
 const queries=()=>[...new Set(editor.value.split('\n').map(q=>q.trim()).filter(Boolean))];
 editor.oninput=()=>{
  const rules=queries();
  const valid=rules.every(q=>q.length<=100&&tokens(q).some(t=>!t.exclude));
  $('#watch-preview').textContent=valid?'当前匹配 '+feed.items.filter(p=>watched(p,rules).length).length+' 篇候选。清空并保存可取消关注。':'每行至少有一个要查找的词，最多 100 个字符。';
  $('#watch-form .primary').disabled=!valid;
 };
 editor.oninput();
 $('#watch-form').onsubmit=e=>{
  e.preventDefault();
  const rules=queries();save('watch',JSON.stringify(rules));closePanel();
  history.replaceState(null,'',rules.length?'#radar?tab=watch':'#radar');render();
 };
}
