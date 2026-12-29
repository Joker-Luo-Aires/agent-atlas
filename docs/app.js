'use strict';
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic = (name,n=18) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const read = (k,d='') => {try{return localStorage.getItem('atlas-'+k)??d}catch{return d}};
const save = (k,v) => {
 try{localStorage.setItem('atlas-'+k,v);return true}
 catch{toast('本机保存失败，请检查浏览器存储权限或可用空间');return false}
};
const areas={
  design:['工程设计与优化','drafting-compass','设计 优化 逆向 engineering design optimization'],
  sim:['CAD / CAE / CFD','box','仿真 数值模拟 建模 simulation 计算机辅助'],
  industry:['工业数据与决策','chart-no-axes-combined','工业 数据分析 决策 industry industrial data analysis'],
  science:['自主科研','flask-conical','科学研究 AI scientist 自动科研 autonomous science'],
  other:['其他工程应用','factory','智能制造 工业控制 engineering manufacturing'],
  general:['通用智能体','brain-circuit','general agents 智能体基础']
};
const pages={library:['论文库','library-big'],paths:['学习指南','graduation-cap'],map:['研究图谱','network'],radar:['论文雷达','radar'],shelf:['我的书架','bookmark']};
const states=['待读','在读','已读','已复现'];
const levels=['候选','普通收录','重要解读','核心精读'];
const scopes=[['','综合'],['title','题名'],['author','作者'],['abstract','摘要'],['venue','来源']];
const resources=[['','阅读资料'],['pdf','站内 PDF'],['dual','双语摘要'],['evidence','实验图表'],['full','全文导读']];
const readableVersion=p=>pdfVersions(p).find(v=>v.mode!=='external');
function hasResource(p,key){
 const a=articles[p.id];
 if(key==='pdf')return !!readableVersion(p);
 if(key==='dual')return !!(a?.zh&&a.en);
 if(key==='evidence')return !!(a?.evidence||p.detail?.chart);
 if(key==='full')return a?.basis==='全文';
 return true;
}
const iconBtn=(action,icon,label,size=19,attr='')=>`<button class="icon-btn" data-act="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${attr}>${ic(icon,size)}</button>`;
const routes=[
 ['general','认识智能体的基本机制','从规划和行动开始，分清工具、记忆与协作分别解决什么问题。',[
 ['agent95','回到智能体的定义','一个会回答问题的模型还需要哪些能力才能独立执行任务？'],['agent-survey','先建立概念框架','用角色、记忆、规划和行动描述一个智能体。'],['react','看懂一次交互','观察工具返回怎样改变下一步决策。'],['toolformer','学习工具选择','模型怎样判断何时需要外部工具？'],['reflexion','复用失败经验','区分一次任务里的修正与多次尝试之间的学习。'],['autogen','组织多个角色','画出消息从提出需求到交付结果的路径。'],['matter','设计公平的评测','控制调用成本，再讨论复杂性带来的收益。']]],
 ['design','从设计目标到物理验证','沿着桁架、翼型和压气机三个案例，追踪谁提出方案、谁判断方案好坏。',[
 ['llambo','给搜索一个起点','只有少量观测时，背景知识可以在哪些环节起作用？'],['mech','从简单结构出发','记录每次迭代向有限元程序提交的变量。'],['airfoil','引入设计知识','区分专家知识和求解器反馈的作用。'],['caragents','处理外形与性能的冲突','判断哪些偏好只能由设计师给出。'],['turboagent','读懂生成与优化的分工','对照 CFD 核查代理性能和目标命中率。'],['physdesign','检验真实收益','在相同时间和仿真预算下比较最终设计。']]],
 ['sim','自动建模与仿真如何验收','把自动化分为建模、求解、修复和验证四步，对照各步的证据。',[
 ['text2cad','从文字获得可编辑几何','定位几何尺寸第一次进入模型的位置。'],['spada','检验多零件约束','让一组独立测试检查生成程序的装配关系。'],['cadfea','从外形检查到物理检查','区分单条约束通过和整体通过。'],['metacfd','搭建一个 CFD 算例','整理配置文件之间的依赖。'],['foam2','把流程拆成工具','从消融实验估计审查节点的贡献。'],['harness','回到简单基线','检查单智能体在相同预算下的效果。'],['caebench','换一批工况再试','代码能否复用于未见的物理场景？']]],
 ['industry','从工业数据到诊断决策','让每次清洗、预测和根因判断都能回溯到原始信号。',[
 ['timesurvey','认识时序任务','预测、诊断和决策需要怎样的输入？'],['datainter','拆解分析流程','标记哪些步骤需要重新执行。'],['tss','自动选择预测模型','检查预处理与验证边界，寻找未来信息泄漏。'],['tracebench','定位问题根源','观察哪些干预能区分相关信号和根因。'],['phm','把预测工具接入智能体','区分工具选用、运行成功和结果精度。'],['specialist','检验融合收益','保留最强单独组件作为对照。']]],
 ['science','让科研过程可以复核','从一篇文献出发，跟踪问题形成、实验、写作和评审。',[
 ['agent-primer','认识科研流程','确定智能体接手的知识检索、物理仿真或实验环节。'],['paperqa','给证据留出处','检查每条结论能否在原文中找到。'],['researchagent','从文献提炼问题','查验评审反馈能否提升新颖性。'],['scientist','跑通一次研究流程','逆向追踪图表和实验记录。'],['scientist2','拓展实验分支','比较树搜索和顺序试验。'],['ai-nature','核对发表版证据','论文质量由谁评判？统计通过率时应使用哪个分母？'],['newton','从记忆中分离发现能力','试着改变规律，辨认系统有没有利用新实验。'],['gap','审查可复现性','对照公开材料找出仍缺失的证据。']]],
 ['other','智能体如何进入生产现场','从生产资源、系统状态到受限动作，认识工程部署的验证要求。',[
 ['manreview','浏览应用版图','辨认仿真、试验与现场数据的区别。'],['auto-manuf','映射制造资源','哪些资源可以并行调度？'],['twin','在数字孪生中观察','记录传递给决策层的状态信息。'],['agentmpc','设计控制器','区分模型预测、控制约束和执行设备的职责。'],['plc','核对控制逻辑','识别形式化规格尚未覆盖的异常条件。'],['faultcontrol','检查动作执行条件','找出硬约束的最终判定者。']]]
];
let lib=[],feed={items:[]},index=new Map(),shelf=new Map(),queue=new Map(),s={},mode=read('mode','list'),toastTimer,statusTimer;
if(!['grid','list','dense'].includes(mode))mode='list';
const libPage=()=>s.view==='library';
const isRadar=()=>s.view==='radar';
const isShelf=()=>s.view==='shelf';
const paper=$('#paper'),panel=$('#panel');
let readingOrigin,radarLoading=false;
const missingData=new Set();
const withId=id=>`data-id="${esc(id)}"`;
const src=p=>formalUrl(p)||'https://arxiv.org/abs/'+p.arxiv;
const ext=(url,label,cls='')=>`<a class="${cls}" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${label}${ic('arrow-up-right',15)}</a>`;
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('on'),2450)}
function theme(){
 const dark=document.documentElement.dataset.theme==='dark';
 const toggle=$('#theme');
 toggle.innerHTML=ic(dark?'sun':'moon',20);
 toggle.ariaLabel=toggle.title=dark?'切换至浅色模式':'切换至深色模式';
 $('meta[name="theme-color"]').content=dark?'#1b1a19':'#f0f1ec';
}
$('#theme').onclick=()=>{const v=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=v;save('theme',v);theme()};
theme();
function readState(){
 const [view,query]=location.hash.slice(1).split('?'), p=new URLSearchParams(query);
 const val=(k,opts)=>opts.includes(p.get(k))?p.get(k):'';
 s={view:Object.hasOwn(pages,view)?view:'library',q:(p.get('q')||'').slice(0,320),area:val('area',Object.keys(areas)),
  scope:val('scope',scopes.map(x=>x[0])),resource:val('resource',resources.map(x=>x[0])),
  tab:val('tab',view==='shelf'?states:view==='radar'?['watch','selected']:['3','2','1','survey']),type:val('type',['综述','方法','应用','基准','系统']),
  tag:(p.get('tag')||'').slice(0,80),year:val('year',[...new Set(lib.map(p=>p.date.slice(0,4)))]),
  pub:val('pub',pubOptions.map(x=>x[0])),rank:val('rank',rankOptions.map(x=>x[0])),
  graph:val('graph',['cite','time']),node:val('node',Object.keys(areas)),focus:index.get(p.get('focus'))?.level?p.get('focus'):'',
  networkTag:val('networkTag',lib.flatMap(row=>row.tags)),
  sort:val('sort',['new','old','az','main','cited']),p:Math.max(1,Number.parseInt(p.get('p'))||1),id:p.get('id')||'',route:val('route',Object.keys(areas))};
 if(s.view==='map'&&s.graph==='time'&&!s.node)s.node='design';
 if(isRadar()){
  if(!s.sort)s.sort='new';
  s.tag=s.type=s.year=s.resource='';
 }
}
function link(opts={}){
 const {view,...args}={...s,...opts},u=new URLSearchParams();
 Object.entries(args).forEach(([k,v])=>{if(v&&!(k==='p'&&v===1))u.set(k,v)});
 return '#'+view+(u.size?'?'+u:'');
}
function change(items,replace=false){
 const hash=link({p:1,...items});
 if(replace){history.replaceState(null,'',hash);readState();renderContent();}
 else if(location.hash===hash){render()}else location.hash=hash;
}
function hero(){
 navigation();
 const desc={map:'按技术、年代或引用关系，探索各方向的代表论文。',radar:'近 30 天自动发现的候选论文，尚未核实。点加号加入收录清单。',shelf:'浏览已发布的收藏和本机更改。笔记和最近阅读仅存于此浏览器。',paths:'选一个方向，从关键问题读到实验依据，再用对读和自测检验理解。'};
 $('#hero').className=libPage()?'hero':'hero small '+s.view;
 $('#hero').innerHTML=`<div class="wrap hero-inner"><div class="intro">
 ${libPage()?`<h1>智能体论文库</h1>${libraryOverview()}`:`<h1><span class="section-mark">${ic(pages[s.view][1],24)}</span>${pages[s.view][0]}</h1><p>${desc[s.view]}</p>`}
 ${!['paths','map'].includes(s.view)?search():''}
 </div></div>`;
 bindSearch();
}
const filterBtn=(k,v,label,active,extra='')=>`<button data-filter="${k}" data-value="${esc(v)}" class="${active?'chosen':''}" aria-pressed="${!!active}">${label}${extra}</button>`;
function sidebar(items){
 const areasNav=Object.entries({all:['全部方向','layout-grid'],...areas}).map(([k,[name,icon]])=>{
  const v=k==='all'?'':k;
  const ct=items.filter(p=>(!v||p.area===v)&&match(p,'area')).length;
  return filterBtn('area',v,`${ic(icon,18)}<span>${name}</span>`,s.area===v,`<small>${ct}</small>`);
 }).join('');
 const types=['综述','方法','应用','基准','系统'].map(x=>filterBtn('type',x,x,s.type===x||s.tab==='survey'&&x==='综述')).join('');
 const years=[...new Set(lib.map(p=>p.date.slice(0,4)))].sort().reverse();
 const counts=new Map();
 for(const p of items)if(match(p,'tag'))for(const tag of p.tags||[])counts.set(tag,(counts.get(tag)||0)+1);
 if(s.tag&&!counts.has(s.tag))counts.set(s.tag,0);
 const tags=[...counts.keys()].sort((a,b)=>counts.get(b)-counts.get(a)||a.localeCompare(b,'zh-CN'));
 return `<h2>研究方向</h2><div class="area-nav">${areasNav}</div>${pubControls(items)}`+(isRadar()?`<div class="footnote">${ic('refresh-cw',16)}<b>每日追踪</b><p>北京时间每日 13:23 计划检索 arXiv 和 Crossref。候选文献不会自动进入正式库。</p></div>`:`
 <hr><div class="paired-filters"><div><h2>发表年份</h2>${select('year','发表年份',[['','全部年份'],...years.map(y=>[y,y])])}</div>
 <div><h2>阅读资料</h2>${select('resource','阅读资料',resources.map(([v,t])=>[v,v?t+' · '+items.filter(p=>match(p,'resource')&&hasResource(p,v)).length:'不限资料']))}</div></div>
 <hr><h2>论文类型</h2><div class="chips">${types}</div>
 <hr><h2>技术标签</h2><div class="chips tags-nav">${tags.slice(0,8).map(t=>filterBtn('tag',t,esc(t),t===s.tag)).join('')}</div>
 ${select('tag','技术标签',[['','全部标签'],...tags.map(t=>[t,t+' · '+counts.get(t)])])}`);
}
function select(name,label,items,pre='',value=s[name]){
 return `<label class="select ${name}">${pre}<select aria-label="${label}" data-select="${name}">${items.map(([v,t])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(t)}</option>`).join('')}</select>${ic('chevron-down',15)}</label>`
}
function match(p,ignore=''){
 return (ignore==='resource'||hasResource(p,s.resource))&&
  (ignore==='pub'||!s.pub||(s.pub==='published'?kind(p)!=='preprint':s.pub===kind(p)))&&
  (ignore==='rank'||rankMatch(p,s.rank))&&(ignore==='area'||!s.area||s.area===p.area)&&
  (!s.type||s.type===p.type)&&(ignore==='tag'||!s.tag||p.tags?.includes(s.tag))&&(!s.year||s.year===p.date.slice(0,4))&&
  (!s.tab||(s.tab==='survey'?p.type==='综述':isShelf()?shelf.get(p.id)===s.tab:isRadar()?(s.tab==='watch'?watched(p).length>0:queue.has(p.id)):String(p.level)===s.tab));
}
function selected(){
 return feed.items.filter(p=>queue.has(p.id))
}
function tabs(){
 const opts=isRadar()?[['','全部候选'],['watch','我关注的'],['selected','已选择']]:isShelf()?[['','全部收藏'],...states.map(t=>[t,t])]:[['','全部论文'],['3','核心精读'],['2','重要解读'],['1','普通收录'],['survey','综述']];
 return opts.map(([v,t])=>filterBtn('tab',v,t,s.tab===v,v==='selected'?`<small>${queue.size}</small>`:v==='watch'&&watchRules().length?`<small>${feed.items.filter(p=>watched(p).length).length}</small>`:'')).join('');
}
function mark(p){
 const on=shelf.has(p.id),checked=queue.has(p.id);
 if(!p.level)return iconBtn('queue',checked?'check':'plus',checked?'移出收录清单':'加入收录清单',19,`${withId(p.id)} aria-pressed="${checked}"`);
 return iconBtn('save','bookmark',on?'从书架移除':'收藏到书架',20,`${withId(p.id)} aria-pressed="${on}"`);
}
function badge(p){
 if(p.level<2||!p.level)return '';
 return `<span class="level l${p.level}">${ic(p.level===3?'star':'book-open-text',13)}${levels[p.level]}</span>`
}
function meta(p){
 const author=p.authors.slice(0,2).map(a=>a.replace(/\b[A-Z]{3,}\b/g,m=>m[0]+m.slice(1).toLowerCase())).join(', ')+(p.authors.length>2?' et al.':'');
 return `<div class="meta"><span title="${esc(p.authors.join(', '))}">${esc(author)}</span><span title="${esc(p.venue)}">${esc(p.venue)}</span><time>${esc(isRadar()?p.date:p.date.slice(0,4))}</time></div>`;
}
function tagRow(p,full=false){
 const group=areas[p.area];
 return `<div class="tag-row">${badge(p)}<button class="area ${p.area}" data-filter="area" data-value="${p.area}">${group[0]}</button>
 ${(p.tags||[]).filter(t=>full||t!==group[0]).slice(0,full?99:3).map(t=>`<button data-filter="tag" data-value="${esc(t)}">${esc(t)}</button>`).join('')}
 ${full?`<span>${esc(p.type||'候选')}</span>`:''}</div>`;
}
function snippet(p){
 const hit=s.q&&matchedAbstract(p,s.q,s.scope);
 if(hit)return `<p class="excerpt" lang="${hit.lang}"><button data-open data-section="abstract" title="在摘要中定位" lang="zh-CN">摘要${ic('arrow-right',13)}</button>${esc(hit.before)}<mark>${esc(hit.match)}</mark>${esc(hit.after)}</p>`;
 return p.summary?`<p class="summary">${esc(p.summary)}</p>`:'';
}
function paperActions(p){
 if(!p.level)return ext(src(p),'原文','external');
 const v=readableVersion(p),count=citedCount(p);
 const label=v&&`在站内阅读${pdfLabel(v)} PDF`;
 return `<a class="cite-count" href="${esc(citeUrl(p.id))}" title="查看库内引用关系" aria-label="库内被引 ${count} 次，查看引用关系">${ic('workflow',15)}<span>库内被引</span>${count}</a>
 ${compareButton(p,true)}${ext(src(p),'原文','external')}
 ${v?`<button class="open-version" data-act="read-pdf" title="${label}" aria-label="${label}">${ic('book-open',15)}PDF</button>`:''}`;
}
function catalogMark(p){
 if(!p.level)return '';
 const words=p.venue.replace(/\([^)]*\)/g,'').match(/[A-Za-z0-9]+/g)||[];
 const letters=words.filter(v=>!/^(of|and|the|in|on|for|with|a|an)$/i.test(v));
 const label=letters.length>1?letters.map(v=>v[0]).join('').slice(0,5).toUpperCase():(letters[0]||'').slice(0,5);
 return `<div class="edition catalog-mark" aria-hidden="true"><div>${ic('book-open',19)}<b>${esc(label)}</b><time>${esc(p.date.slice(0,4))}</time></div><small>${esc(categories[kind(p)]||'题录')}</small></div>`;
}
function card(p){
 const cn=p.zh&&read('title','zh')==='zh';
 return `<article class="entry${p.level?'':' candidate'}" ${withId(p.id)}>
 ${edition(p)||catalogMark(p)}<div class="entry-main">
 <div class="entry-head"><h3><a href="${esc(link({id:p.id}))}" data-open ${withId(p.id)}>${esc(cn?p.zh:p.title)}</a></h3>${mark(p)}</div>
 ${p.zh?`<div class="subtitle">${esc(cn?p.title:p.zh)}</div>`:''}
 <div class="byline">${meta(p)}${ranks(p)}${!p.level&&watched(p).length?`<span class="watch-note">${ic('radio',14)}${esc(watched(p).join(' / '))}</span>`:''}</div>
 ${snippet(p)}
 <div class="entry-foot">${tagRow(p)}<div class="end">${isShelf() ? select('read','阅读进度',states.map(t=>[t,t]),'',shelf.get(p.id)):isRadar()&&queue.has(p.id)?'<span class="selected-text">已选择</span>':''}
 ${paperActions(p)}</div></div></div></article>`
}
function pager(n,current){
 if(n<=1)return '';
 let prev=0,buttons='';
 for(let i=1;i<=n;i++)if(i===1||i===n||Math.abs(i-current)<=1){
  if(i>prev+1)buttons+='<span>…</span>';
  buttons+=filterBtn('p',i,i,current===i);prev=i;
 }
 return `<div class="pager">${iconBtn('back','chevron-left','上一页',18,current===1?'disabled':'')}${buttons}${iconBtn('next','chevron-right','下一页',18,current===n?'disabled':'')}</div>`
}
function readingResume(){
 const row=recent()[0];
 if(!row||s.tab||s.q||activeFlags().length)return '';
 const available=pdfVersions(row).filter(v=>v.mode==='js');
 const last=read('pdf-last-'+row.id);
 const version=available.find(v=>v.kind===last)||available[0];
 const page=version&&Number(read('pdf-page-'+row.id+'-'+version.url));
 return `<div class="reading-resume" ${withId(row.id)}>
 <a data-open href="${esc(link({id:row.id}))}"><small>最近读过 · ${esc(row.venue)} · ${esc(row.date.slice(0,4))}</small>${esc(row.zh||row.title)}</a>
 ${page>0?`<button class="soft-link" data-act="read-pdf" data-version="${version.kind}">${ic('book-open',16)}继续读${pdfLabel(version)} · 第 ${page} 页</button>`:'<button class="soft-link" data-open>查看导读'+ic('chevron-right',15)+'</button>'}
 </div>`;
}
function list(){
 const base=pool();
 const matches=results(base);
 const count=matches.length,size=12,n=Math.max(1,Math.ceil(count/size));
 s.p=Math.min(s.p,n);
 const items=matches.slice((s.p-1)*size,s.p*size);
 const flags=activeFlags();
 const sort=isRadar()?[['new','最新发布'],['old','最早发布']]:[['',s.q?'相关程度':isShelf()?'最近收藏':'推荐排序'],['new','最新发布'],['old','最早发布'],['cited','库内被引']];
 const d=(feed.checked||'').replace('T',' ').slice(0,16);
 const radarInfo=isRadar()?`<div class="feed-status"><span>${ic('refresh-cw',15)}${d} 检索 · ${feed.completed}/${feed.total} 组完成${feed.completed===0?' · 暂时不可用':''}</span><div class="radar-actions"><button class="btn" data-act="watch">${ic('radio',16)}设置关注</button><button class="btn primary" data-act="copy-queue">${ic('clipboard-list',16)}收录清单 (${queue.size})</button></div></div>`:'';
 $('#content').innerHTML=`${radarInfo}${isShelf()?shelfBanner()+notebookLink()+readingResume():''}
 <section class="results" aria-label="论文列表">
 <div class="bar"><div class="tabs">${tabs()}</div><div class="bar-right">
 ${select('sort','排序方式',[...sort,['az','标题 A–Z']],ic('arrow-down-wide-narrow',17))}
 <div class="modes" role="group" aria-label="显示方式">${[['list','layout-list','列表视图'],['dense','rows3','精简视图'],['grid','layout-grid','网格视图']].map(([v,icon,title])=>iconBtn(v,icon,title,17,`aria-pressed="${mode===v}"`)).join('')}</div>
 </div></div>
 ${filterBar(count,flags)}
 ${dataWarning()}
 ${isRadar()&&s.tab==='watch'&&!watchRules().length?'<button class="btn" data-act="watch">添加关注词，筛选每天的候选论文</button>':''}
 <div class="stack ${mode}">${items.map(card).join('')}</div>
 ${!count?emptyResults(base):pager(n,s.p)}
 </section>`;
 if(!isRadar()&&missingData.size&&incompleteResults()){
  $('.result-tools [role=status]').textContent=count?'已匹配 '+count+' 篇':'检索未完成';
  $('.result-tools .export-results').disabled=true;
 }
}
function incompleteResults(){
 return (missingData.has('abstracts')&&(s.q||['full','dual','evidence'].includes(s.resource)))||
  (missingData.has('pdfs')&&s.resource==='pdf');
}
function dataWarning(){
 if(isRadar()||!missingData.size)return '';
 const missing=[...missingData].map(x=>x==='abstracts'?'摘要和导读':'PDF 索引').join('、');
 return `<div role="alert" class="load-warning"><span>${missing}暂未载入。${incompleteResults()?'结果可能不完整，重试后再导出。':'可先浏览题录。'}</span><button class="btn" data-act="retry-data">重试</button></div>`;
}
function emptyResults(base){
 if(isRadar()&&s.tab==='watch'&&!watchRules().length)return '';
 if(isRadar()&&s.tab==='selected'&&!queue.size)return `<div class="empty">${ic('clipboard-list',34)}<h3>还没有选择论文</h3><p>点候选论文右上角的“＋”加入收录清单。</p><a class="btn" href="#radar">浏览全部候选</a></div>`;
 if(isShelf()&&!base.length)return `<div class="empty">${ic('bookmark',34)}<h3>还没有收藏</h3><p>点论文右上角的书签即可收藏。已发布的收藏会自动出现在这里。</p><a class="btn" href="#library">浏览论文库</a></div>`;
 if(!isRadar()&&incompleteResults())return '';
 return `<div class="empty">${ic('file-search',34)}<h3>没有匹配的论文</h3><p>换个关键词，或放宽筛选条件。</p><button class="btn" data-act="reset">查看全部</button></div>`;
}
function imprint(p){
 return [p.volume&&'第 '+p.volume+' 卷',p.issue&&'第 '+p.issue+' 期',p.pages&&'第 '+p.pages.replace('-','–')+' 页',p.articleNumber&&'文章号 '+p.articleNumber].filter(Boolean).map(v=>' · '+v).join('');
}
function bib(p){
 const surname=p.authors[0].split(' ').at(-1).normalize('NFKD').replace(/[^A-Za-z]/g,'');
 const id=(surname||'Atlas')+p.date.slice(0,4)+p.id.replace(/[^a-z0-9]/gi,'');
 const published=kind(p)!=='preprint';
 const conference=['conference','track'].includes(kind(p));
 const aid=arxivId(p);
 const author=p.authors.map(a=>groupAuthor(a)?'{'+bibText(a)+'}':bibText(a)).join(' and ');
 const fields={title:'{'+bibText(p.title)+'}',author,year:p.date.slice(0,4),url:src(p)};
 if(published)fields[conference?'booktitle':'journal']=bibText(p.venue);
 if(p.volume)fields.volume=bibText(p.volume);
 if(p.issue)fields.number=bibText(p.issue);
 if(p.pages)fields.pages=bibText(p.pages).replace(/\s*[-–—]+\s*/,'--');
 if(p.articleNumber)fields.eid=bibText(p.articleNumber);
 if(p.doi)fields.doi=p.doi;
 if(aid)Object.assign(fields,{archivePrefix:'arXiv',eprint:aid});
 return '@'+(published?conference?'inproceedings':'article':'misc')+'{'+id+',\n'+Object.entries(fields).map(([k,v])=>'  '+k+' = {' +v+'}').join(',\n')+'\n}';
}
function detail(p){
 if(p.level)rememberPaper(p);
 const d=p.detail;
 const reading=d?`<section class="reading"><h3>${ic('book-open-text')} 核心精读</h3><h4>${esc(d.question)}</h4>
 <div class="steps">${d.steps.map(step=>'<span>'+esc(step)+'</span>').join(ic('arrow-right',15))}</div>
 ${d.sections.map(([head,body])=>`<h4>${esc(head)}</h4><p>${esc(body)}</p>`).join('')}${studyData(p)}</section>`:
 p.notes?`<section class="reading"><h3>${ic('book-open-text')} 重要解读</h3><h4>方法与证据</h4><p>${esc(p.notes[0])}</p><h4>阅读时留意</h4><p>${esc(p.notes[1])}</p>${p.basis?`<div class="refs">解读依据 · ${esc(p.basis)}</div>`:''}</section>`:'';
 const related=lib.filter(o=>o!==p).map(o=>[o,(o.area===p.area?2:0)+o.tags.filter(t=>p.tags?.includes(t)).length*2+(p.level&&(citations[p.id]?.some(row=>row[0]===o.id)||citations[o.id]?.some(row=>row[0]===p.id))?1:0)]).sort((a,b)=>b[1]-a[1]).slice(0,3);
 const keep=paper.open&&paper.querySelector('.dlg-body')?.dataset.id===p.id;
 const openDetails=keep&&paper.querySelector('.source-details')?.open;
 const lang=keep?paper.querySelector('.abstract-text')?.lang:matchedAbstract(p,s.q,s.scope)?.lang||'zh-CN';
 paper.innerHTML=`<div class="dlg-top"><i id="scroll-meter" aria-hidden="true"></i>${readerMenu(p)}<div class="reader-tools">${p.level?readerTools(p):''}${iconBtn('close-paper','x','关闭详情',22)}</div></div>
 <div class="dlg-body" ${withId(p.id)}>
 ${readerHeader(p,openDetails)}
 ${readerGuide(p)}${abstractBlock(p,lang)}
 ${p.level?`${reading}<div class="progress"><b>阅读状态</b>${topicButton(p)}${select('read','阅读状态',[['','未收藏'],...states.map(t=>[t,t])],'',shelf.get(p.id)||'')}</div>`:''}
 ${['ai-nature','scientist','scientist2'].includes(p.id)?`<div class="series"><button data-act="pair" data-area="science" class="soft-link">${ic('scale',17)}对读 AI Scientist 两份公开稿与 Nature 论文 ${ic('chevron-right',15)}</button></div>`:''}
 ${p.level?notesBox(p)+graphJump(p):''}
 <div class="related"><h3>相关论文</h3>${related.map(([o])=>quickRow(o)).join('')}</div>
 ${p.level?readingNav(p):''}
 </div><div role="status" class="paper-status"></div>`;
 sizeReader();
 if(!paper.open){
  paper.querySelector('[data-act=close-paper]').autofocus=true;
  paper.showModal();
 }
 bindNote(p);
 paper.scrollTop=0;
 paper.onscroll=()=>{
  const limit=paper.scrollHeight-paper.clientHeight;
  $('#scroll-meter').style.width=(limit>0?Math.min(100,Math.max(0,100*paper.scrollTop/limit)):0)+'%';
 };
 paper.onscroll();
}
function popup(title,content,drawer=false){
 panel.className=drawer?'drawer':'';
 panel.innerHTML=`<div class="dlg-top"><strong id="panel-title">${title}</strong>${iconBtn('close-panel','x','关闭',21)}</div><div class="dlg-body">${content}</div>${content.includes('class="paper-status"')?'':'<div role="status" class="paper-status"></div>'}`;
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;
}
function review(){
 const picks=selected();
 popup('收录清单',picks.length?`<p>为每篇论文选择整理深度。复制后发给 Codex，核对原文并更新公开论文库。</p>
 ${picks.map(p=>`<div class="queue" ${withId(p.id)}><b>${esc(p.title)}</b><div>${select('depth','整理深度',levels.slice(1).map((t,i)=>[String(i+1),t]),'',queue.get(p.id))}${iconBtn('remove-queue','trash2','移除候选',17)}</div></div>`).join('')}<button class="btn primary" data-act="send-queue">${ic('copy',16)}复制给 Codex</button><div class="paper-status" role="status"></div>`:'<p>点击候选论文右上角的加号，可在这里一起选择整理深度并复制收录要求。</p>');
}
function notify(text){
 if(!paper.open&&!panel.open)return toast(text);
 const n=$(panel.open?'#panel .paper-status':'#paper .paper-status');
 if(n){n.textContent=text;clearTimeout(statusTimer);statusTimer=setTimeout(()=>n.textContent='',2300)}
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);notify('已复制到剪贴板')}
 catch{popup('复制内容',`<textarea readonly aria-label="待复制内容">${esc(text)}</textarea>`);$('#panel textarea').select()}
}
const params=()=>new URLSearchParams(location.hash.split('?')[1]||'');
function renderContent(){
 updateSide();
 if(isRadar()&&!feed.checked){
  $('#content').innerHTML=radarLoading?'<div role="status" class="empty">正在载入候选论文…</div>':'<div role="alert" class="empty"><h3>候选论文暂未载入</h3><p>可继续浏览正式论文库。</p><button class="btn" data-act="retry-radar">重试</button></div>';
  return;
 }
 if(s.view==='map')renderGraph();
 else if(s.view==='paths')renderPaths();
 else list();
 const selected=$('.tracks .chosen');
 if(selected){
  const row=selected.parentElement;
  row.scrollLeft=Math.max(0,selected.offsetLeft-row.offsetLeft-(row.clientWidth-selected.offsetWidth)/2);
 }
}
function render(){
 if(panel.open)panel.close();
 readState();
 const incoming=params().get('books');
 if(incoming){
  const rows=incoming.split(',').map(v=>v.split(':')).filter(([id,i])=>index.get(id)?.level&&/^[0-3]$/.test(i));
  if(rows.length)popup('导入书架',`<p>链接里有 ${rows.length} 篇论文。合并将保留当前书架，并为重复论文保留更靠后的阅读进度。</p><button class="btn primary" data-act="merge">合并到此浏览器</button>`);
 }
 const p=index.get(s.id);
 document.title=(p?p.title:libPage()?'智能体论文库':pages[s.view][0])+' · Agent Atlas';
 hero();
 renderContent();
 if(p)detail(p);else if(paper.open)paper.close();
 if(s.id&&!p&&(!isRadar()||feed.checked))toast('这条记录可能已移出近期候选，请在论文库搜索');
}
function focusResults(force=false){
 const top=$('.results')||$('#content');
 if(top&&(force||top.getBoundingClientRect().top<0))top.scrollIntoView({block:'start'});
}
function toggle(id,map,def){
 if(map.has(id))map.delete(id);else map.set(id,def);
 persist(id,map)
}
function persist(id,map){
 const yes=map===shelf;
 const saved=yes?queueShelf(id):save('queue',JSON.stringify([...map]));
 const scroll=paper.scrollTop;
 renderContent();
 if(paper.open){detail(index.get(id));paper.scrollTop=scroll;paper.onscroll()}
 notify(!saved?'本机保存失败，改动暂留在此页面，请先备份':yes?shelfSync.feedback(id):map.has(id)?'已加入收录清单':'已移出收录清单');
}
function closePaper(){
 if(history.state?.inPaper)history.back();
 else{history.replaceState(null,'',link({id:''}));render()}
}
function closePanel(){
 panel.close();
 if(params().has('books'))history.replaceState(null,'','#shelf');
}
function filter(k,v){
 const drawer=panel.open&&panel.classList.contains('drawer');
 if(panel.open&&!drawer)closePanel();
 if(paper.open&&(libPage()||isShelf())&&['area','tag'].includes(k)){
  const target=link({id:'',p:1,[k]:s[k]===v?'':v});
  location.hash=target;
  window.scrollTo(0,0);
  return;
 }
 if(paper.open||(s.view==='paths'&&k!=='route')){paper.close();window.scrollTo(0,0);location.hash=(isRadar()?'radar':'library')+'?'+new URLSearchParams({[k]:v});return}
 if(k==='type'&&s.tab==='survey'){s.tab='';if(v==='综述')v=''}
 if(k==='tab'&&v==='survey')s.type='';
 change({[k]:k!=='route'&&k!=='p'&&s[k]===v?'':v},true);

 if(drawer)return filterPanel(true);
 if(k==='q'){$('#searchbox input').value='';$('#searchbox [data-act=clear]').hidden=true}
 if(k==='p'||k==='tag'||k==='area')focusResults(true);
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button, a, [data-open]'),c=e.target.closest('.entry');
 if(e.target.closest('input, select, label, textarea'))return;
 if(!button&&(!c||window.getSelection()?.toString()))return;
 const id=(button||c).closest('[data-id]')?.dataset.id;
 const act=button?.dataset.act;
 if(button?.matches('.skip')){
  e.preventDefault();
  const destination=$('.results')||$('#content');
  destination.tabIndex=-1;destination.focus({preventScroll:true});destination.scrollIntoView();return;
 }
 if(button?.matches('#nav a,.brand,.mini-brand,.rail a[href^="#"]')){
  if(!e.ctrlKey&&!e.metaKey){window.scrollTo(0,0);if(location.hash===button.hash)render()}
  return;
 }
 if(!button||button.hasAttribute('data-open')){
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  e.preventDefault();
  if(!paper.open)readingOrigin={hash:location.hash,restore:comparisonReturn()||topicReturn(),top:window.scrollY};
  if(panel.open)panel.close();
  if(paper.open&&button?.closest('.related')&&id!==s.id){
   // Preserve the source paper as a separate stop, including expanded metadata.
   history.replaceState({...history.state,articlePosition:{
    top:paper.scrollTop,expanded:paper.querySelector('.source-details')?.open,lang:paper.querySelector('.abstract-text')?.lang
   }},'');
   history.pushState({inPaper:true},'',link({id}));
  }else if(paper.open)history.replaceState({inPaper:history.state?.inPaper},'',link({id}));
  else history.pushState({inPaper:true},'',link({id}));
  readState();detail(index.get(id));document.title=index.get(id).title+' · Agent Atlas';
  if(button?.dataset.section==='abstract'||e.target.closest('.excerpt'))jumpToSection('abstract');
  return;
 }
 if(button.dataset.filter==='tab')return switchSegment('.tabs',button,()=>filter('tab',button.dataset.value));
 if(button.dataset.filter)return filter(button.dataset.filter,button.dataset.value);
 if(!act)return;
 if(act==='topics')return showTopics();
 if(act==='retry-radar')return fetchRadar();
 if(act==='retry-data')return retryData(button);
 if(act==='read-pdf'){
  if(button.href&&(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey))return;
  e.preventDefault();
  return pdfReader.open(index.get(id),button.dataset.page,false,button.dataset.version);
 }
 if(act==='abstract-lang')return switchAbstract(button);
 if(handleDiscovery(act,button)||handleLearning(act,button,id))return;
 if(act==='standards')return standards();
 if(act.startsWith('sync-'))return syncAction(act);
 if(act.startsWith('graph-'))return graphAction(act,button);
 if(act==='filters'||act==='sticky-filters')return filterPanel();
 if(act==='apply-filters'){closePanel();focusResults(true);return}
 if(act==='close-paper')return closePaper();
 if(act==='close-panel')return closePanel();
 if(act==='clear'){const f=$('#searchbox input');f.value='';f.oninput();return f.focus()}
 if(act==='reset'){closePanel();history.replaceState(null,'','#'+s.view);render();focusResults();return}
 if(act==='save')return toggle(id,shelf,states[0]);
 if(act==='queue')return toggle(id,queue,'1');
 if(act==='bib')return copy(bib(index.get(id)));
 if(act==='link')return copy(location.href.split('#')[0]+'#'+(index.get(id)?.level?'library':'radar')+'?id='+encodeURIComponent(id));
 if(['grid','list','dense'].includes(act))return switchSegment('.modes',button,()=>{mode=act;save('mode',mode);list()});
 if(act==='back'||act==='next')return filter('p',s.p+(act==='back'?-1:1));
 if(act==='copy-queue')return review();
 if(act==='remove-queue'){queue.delete(id);save('queue',JSON.stringify([...queue]));list();return review()}
 if(act==='send-queue')return copy('请按以下等级核实论文并收录到 Joker-Luo-Aires/agent-atlas 公开论文库。优先正式发表版，核对题名、作者和原文链接，为可取得的公开 PDF 生成真实首页缩略图和阅读入口。仓库不存放 PDF 或全文译文。\n'+selected().map(p=>`- ${levels[queue.get(p.id)]} | ${p.title} | ${src(p)}`).join('\n'));
 if(act==='share-shelf'){
  if(!shelf.size)return toast('请先收藏一篇论文');
  return copy(location.href.split('#')[0]+'#shelf?books='+[...shelf].map(([k,v])=>k+':'+states.indexOf(v)).join(','));
 }
 if(act==='merge'){
  let saved=true;
  for(const item of (params().get('books')||'').split(',')){
   const [k,i]=item.split(':');
   if(index.get(k)?.level&&/^[0-3]$/.test(i)&&states.indexOf(shelf.get(k))<Number(i)){shelf.set(k,states[Number(i)]);if(!queueShelf(k))saved=false}
  }
  closePanel();render();toast(saved?'书架已合并':'本机保存失败，合并结果暂留在此页面');
 }
});
document.addEventListener('change',e=>{
 const k=e.target.dataset.select,v=e.target.value;
 const id=e.target.closest('[data-id]')?.dataset.id;
 if(k?.startsWith('graph-'))return graphSelect(k,v);
 if(k==='section'){
  jumpToSection(v);return;
 }
 if(k==='scope'){
  change({scope:v},true);
  const input=$('#searchbox input');
  input.placeholder=searchHint();return;
 }
 if(k==='read'){
  const inDetail=paper.open,focused=e.target===document.activeElement;
  if(v)shelf.set(id,v);else shelf.delete(id);persist(id,shelf);
  if(focused)(inDetail?paper:$('#content')).querySelector(`[data-id="${CSS.escape(id)}"] select[data-select=read]`)?.focus({preventScroll:true});
  return;
 }
 if(k==='depth'){queue.set(id,v);save('queue',JSON.stringify([...queue]));return}
 if(k){
  const focused=e.target===document.activeElement&&!panel.open;
  filter(k,v);
  if(focused)$('#content').querySelector(`select[data-select="${CSS.escape(k)}"]`)?.focus({preventScroll:true});
 }
});
for(const dlg of [paper,panel]){
 dlg.addEventListener('cancel',e=>{e.preventDefault();dlg===paper?closePaper():closePanel()});
 dlg.onclick=e=>{if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg===paper?closePaper():closePanel()}};
}
function restore(key,allowed){
 try{return new Map(JSON.parse(read(key,'[]')).filter(([id,v])=>allowed.includes(v)&&index.has(id)&&(key==='shelf'?!!index.get(id).level:!index.get(id).level)))}catch{return new Map()}
}
async function loadData(name){
 const r=await fetch('data/'+name+'.json',{cache:'no-cache',signal:globalThis.AbortSignal?.timeout?.(18000)});
 if(!r.ok)throw Error(name+' '+r.status);
 return r.json();
}
async function optionalData(name){
 try{
  const data=await loadData(name);
  if(!data||typeof data!=='object'||!Object.keys(data).length)throw Error(name);
  missingData.delete(name);
  return data;
 }catch{missingData.add(name);return {}}
}
function addPapers(rows){
 for(const p of rows){p.keys=corpus(p);index.set(p.id,p)}
}
async function retryData(button){
 button.disabled=true;
 button.textContent='重试中…';
 await Promise.all([...missingData].map(async name=>{
  const data=await optionalData(name);
  if(name==='abstracts')articles=data;
  else pdfIndex=data;
 }));
 addPapers(lib);
 if(libPage()||isShelf())renderContent();
}
async function fetchRadar(){
 if(radarLoading)return;
 radarLoading=true;
 if(isRadar())renderContent();
 try{
  const data=await loadData('radar');
  if(!Array.isArray(data.items)||!data.checked)throw Error('radar');
  addPapers(data.items);
  feed=data;
  queue=restore('queue',['1','2','3']);
 }catch{feed={items:[]}}
 radarLoading=false;
 const badge=$('#nav a[href="#radar"] small');
 if(badge)badge.textContent=feed.checked?feed.items.length:'';
 if(isRadar()){
  if(s.id&&index.has(s.id)&&!paper.open)render();
  else renderContent();
 }
}
async function start(){
 [lib,venues,citations,articles,pdfIndex]=await Promise.all([loadData('library'),loadData('venues'),loadData('citations'),optionalData('abstracts'),optionalData('pdfs')]);
 addPapers(lib);
 shelf=restore('shelf',states);
 fetchRadar();
 prepareDesk();startSync();render();
 // The reader is an overlay. Its history entry keeps the paper or list URL intact.
 const resume=()=>{
  const info=history.state?.reader;
  if(info&&index.has(info.id)&&!$('#pdf-reader').open&&pdfVersions(index.get(info.id)).some(v=>v.mode!=='external')){
   pdfReader.open(index.get(info.id),info.page,true,info.kind);
  }
 };
 resume();
 window.addEventListener('popstate',()=>{
  if($('#pdf-reader').open&&!history.state?.reader)pdfReader.close();
  else if(history.state?.reader)resume();
 });
 window.addEventListener('hashchange',()=>{
  pdfReader.close();
  const origin=readingOrigin;
  if(paper.open&&index.has(params().get('id'))){
   readState();
   const row=index.get(s.id);
   detail(row);document.title=row.title+' · Agent Atlas';
   const pos=history.state?.articlePosition;
   if(pos){
    if(pos.expanded)paper.querySelector('.source-details').open=true;
    if(pos.lang==='en'||pos.lang==='zh-CN')paper.querySelector('[data-lang="'+pos.lang+'"]')?.click();
    paper.scrollTop=pos.top;
   }
   return;
  }
  readingOrigin=null;
  if(paper.open&&origin?.hash===location.hash){
   readState();paper.close();
   if(isShelf())renderContent();
   document.title=(libPage()?'智能体论文库':pages[s.view][0])+' · Agent Atlas';
   window.scrollTo(0,origin.top);
   origin.restore?.();
   return;
  }
  const before=s.view,wasReading=!!s.id;
  render();
  if(!s.id&&(before!==s.view||(!wasReading&&!location.hash.includes('?'))))window.scrollTo(0,0);
 });
}
start().catch(error=>{
 console.error(error);
 $('#content').innerHTML='<div class="empty"><h2>论文库载入失败</h2><p>请检查网络连接，然后刷新页面。</p><a class="btn" href="https://joker-luo-aires.github.io/agent-atlas/">打开在线版</a></div>'
});
