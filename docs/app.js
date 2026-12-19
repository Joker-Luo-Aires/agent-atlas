'use strict';
const $ = sel => document.querySelector(sel);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic = (name,n=18) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
const read = (k,d='') => {try{return localStorage.getItem('atlas-'+k)??d}catch{return d}};
const save = (k,v) => {try{localStorage.setItem('atlas-'+k,v)}catch{toast('当前浏览器禁止本地存储，本次更改仅在页面打开期间有效')}};
const areas={
  design:['工程设计与优化','drafting-compass','设计 优化 逆向 engineering design optimization'],
  sim:['CAD / CAE / CFD','box','仿真 数值模拟 建模 simulation 计算机辅助'],
  industry:['工业数据与决策','chart-no-axes-combined','工业 数据分析 决策 industry industrial data analysis'],
  science:['自主科研','flask-conical','科学研究 AI scientist 自动科研 autonomous science'],
  other:['其他工程应用','factory','智能制造 工业控制 engineering manufacturing'],
  general:['通用智能体','brain-circuit','general agents 智能体基础']
};
const pages={library:['论文库','library-big'],map:['研究图谱','network'],radar:['论文雷达','radar'],paths:['阅读路线','route'],shelf:['我的书架','bookmark']};
const states=['待读','在读','已读','已复现'];
const levels=['候选','普通收录','重要解读','核心精读'];
const iconBtn=(action,icon,label,size=19,attr='')=>`<button class="icon-btn" data-act="${action}" title="${esc(label)}" aria-label="${esc(label)}" ${attr}>${ic(icon,size)}</button>`;
const routes=[
 ['general','认识智能体的基本机制','从规划和行动开始，分清工具、记忆与协作分别解决什么问题。',[
 ['agent-survey','先建立概念框架','用角色、记忆、规划和行动描述一个智能体。'],['react','看懂一次交互','观察工具返回怎样改变下一步决策。'],['toolformer','学习工具选择','模型怎样判断何时需要外部工具？'],['reflexion','复用失败经验','区分一次任务里的修正与多次尝试之间的学习。'],['autogen','组织多个角色','画出消息从提出需求到交付结果的路径。'],['matter','设计公平的评测','控制调用成本，再讨论复杂性带来的收益。']]],
 ['design','从设计目标到物理验证','沿着桁架、翼型和压气机三个案例，追踪谁提出方案、谁判断方案好坏。',[
 ['mech','从简单结构出发','记录每次迭代向有限元程序提交的变量。'],['airfoil','引入设计知识','区分专家知识和求解器反馈的作用。'],['caragents','处理外形与性能的冲突','判断哪些偏好只能由设计师给出。'],['turboagent','读懂生成与优化的分工','对照 CFD 核查代理性能和目标命中率。'],['physdesign','检验真实收益','在相同时间和仿真预算下比较最终设计。']]],
 ['sim','自动建模与仿真如何验收','把自动化分为建模、求解、修复和验证四步，对照各步的证据。',[
 ['text2cad','从文字获得可编辑几何','定位几何尺寸第一次进入模型的位置。'],['cadfea','从外形检查到物理检查','区分单条约束通过和整体通过。'],['metacfd','搭建一个 CFD 算例','整理配置文件之间的依赖。'],['foam2','把流程拆成工具','从消融实验估计审查节点的贡献。'],['harness','回到简单基线','检查单智能体在相同预算下的效果。'],['caebench','换一批工况再试','代码能否复用于未见的物理场景？']]],
 ['industry','从工业数据到诊断决策','让每次清洗、预测和根因判断都能回溯到原始信号。',[
 ['timesurvey','认识时序任务','预测、诊断和决策需要怎样的输入？'],['datainter','拆解分析流程','标记哪些步骤需要重新执行。'],['tss','自动选择预测模型','检查预处理与验证边界，寻找未来信息泄漏。'],['tracebench','定位问题根源','观察哪些干预能区分相关信号和根因。'],['specialist','检验融合收益','保留最强单独组件作为对照。']]],
 ['science','让科研过程可以复核','从一篇文献出发，跟踪问题形成、实验、写作和评审。',[
 ['scireview','认识科研流程','确定智能体接手的实验环节。'],['paperqa','给证据留出处','检查每条结论能否在原文中找到。'],['researchagent','从文献提炼问题','查验评审反馈能否提升新颖性。'],['scientist','跑通一次研究流程','逆向追踪图表和实验记录。'],['scientist2','拓展实验分支','比较树搜索和顺序试验。'],['gap','审查可复现性','对照公开材料找出仍缺失的证据。']]],
 ['other','智能体如何进入生产现场','从生产资源、系统状态到受限动作，认识工程部署的验证要求。',[
 ['manreview','浏览应用版图','辨认仿真、试验与现场数据的区别。'],['auto-manuf','映射制造资源','哪些资源可以并行调度？'],['twin','在数字孪生中观察','记录传递给决策层的状态信息。'],['plc','核对控制逻辑','识别形式化规格尚未覆盖的异常条件。'],['faultcontrol','检查动作执行条件','找出硬约束的最终判定者。']]]
];
let lib=[],feed={items:[]},index=new Map(),shelf=new Map(),queue=new Map(),s={},mode=read('mode','list'),toastTimer;
const libPage=()=>s.view==='library';
const isRadar=()=>s.view==='radar';
const isShelf=()=>s.view==='shelf';
const paper=$('#paper'),panel=$('#panel');
const withId=id=>`data-id="${esc(id)}"`;
const src=p=>formalUrl(p)||'https://arxiv.org/abs/'+p.arxiv;
const ext=(url,label,cls='')=>`<a class="${cls}" href="${esc(url)}" rel="noopener noreferrer" target="_blank">${label}${ic('arrow-up-right',15)}</a>`;
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('on'),2450)}
function theme(){
 const dark=document.documentElement.dataset.theme==='dark';
 $('#theme').innerHTML=ic(dark?'sun':'moon',20);$('#theme').title=dark?'浅色模式':'深色模式';
}
$('#theme').onclick=()=>{const v=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=v;save('theme',v);theme()};
theme();
const normalize=str=>String(str).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'');
const synonyms=[['多智能体','multiagent','多代理'],['规划','planning'],['工具调用','tool use','tool calling'],['计算流体力学','CFD','流体仿真'],['有限元','FEA','FEM'],['检索增强','RAG'],['时间序列','时序','time series'],['压气机','compressor','叶轮机械'],['记忆','memory'],['综述','survey','review'],['智能体','agent'],['大语言模型','LLM'],['自主科研','自动科研','科学智能体','AI Scientist'],['深度精读','核心精读','L3'],['重要解读','L2'],['普通收录','L1']].map(a=>a.map(normalize));
function corpus(p){
 const txt=normalize([p.title,p.zh,p.summary,p.venue,p.arxiv,p.doi,p.type,p.date,p.first,rankText(p),levels[p.level||0],...p.authors,...(p.tags||[]),...(p.area==="sim"?[areas.sim[2]]:areas[p.area]),...(p.notes||[]),p.detail?.sections?.flat().join(' ')].join(' '));
 return txt+synonyms.filter(g=>g.some(t=>txt.includes(t))).flat().join('');
}
function readState(){
 const [view,query]=location.hash.slice(1).split('?'), p=new URLSearchParams(query);
 const val=(k,opts)=>opts.includes(p.get(k))?p.get(k):'';
 s={view:Object.hasOwn(pages,view)?view:'library',q:(p.get('q')||'').slice(0,180),area:val('area',Object.keys(areas)),
  tab:val('tab',['3','2','1','survey',...states,'selected']),type:val('type',['综述','方法','应用','基准','系统']),
  tag:(p.get('tag')||'').slice(0,80),year:val('year',[...new Set(lib.map(p=>p.date.slice(0,4)))]),
  pub:val('pub',pubOptions.map(x=>x[0])),rank:val('rank',rankOptions.map(x=>x[0])),
  graph:val('graph',['cite']),node:val('node',Object.keys(areas)),focus:index.get(p.get('focus'))?.level?p.get('focus'):'',
  networkTag:val('networkTag',lib.flatMap(row=>row.tags)),
  sort:val('sort',['new','old','az','main']),p:Math.max(1,Number.parseInt(p.get('p'))||1),id:p.get('id')||'',route:val('route',Object.keys(areas))};
 if(isRadar()&&!s.sort)s.sort='new';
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
function search(){
 return `<form role="search" id="searchbox"><span>${ic('search',22)}</span><input type="search" autocomplete="off" aria-label="搜索论文" maxlength="180" value="${esc(s.q)}" placeholder="搜索${isRadar()?'英文标题、作者或编号':'论文标题、作者、关键词或 DOI'}…"><button type="button" data-act="clear" aria-label="清空搜索" ${s.q?'':'hidden'}>${ic('x',17)}</button><kbd>/</kbd><button class="search-go">搜索</button></form>`
}
function hero(){
 $('#nav').innerHTML=Object.entries(pages).map(([key,[name,icon]])=>`<a href="#${key}" ${s.view===key?'aria-current="page"':''}>${ic(icon,17)}${name}${key==='radar'&&feed.items.length?'<i></i>':''}</a>`).join('');
 const time=feed.checked.slice(0,10).replaceAll('-','.');
 const areaCount=Object.keys(areas).length;
 const stats=`<div class="stats"><span>${ic('book-open',17)} <b>${lib.length}</b> 篇论文</span><span>${ic('layers',17)} <b>${areaCount}</b> 个研究方向</span><span>${ic('calendar-days',16)} ${time} 更新</span></div>`;
 const desc={map:'从研究方向找到关键技术，或沿参考文献追溯一篇论文的方法来源。',radar:`近 30 天的候选文献，按标题自动筛选。选好后可复制收录清单交给 Codex。`,shelf:'管理收藏和阅读进度。连接 GitHub 后，可以在多台设备间自动同步。',paths:'从一个问题出发，按顺序读懂关键方法、实验依据与工程边界。'};
 $('#hero').className=libPage()?'hero':'hero small '+s.view;
 $('#hero').innerHTML=`<div class="wrap hero-inner"><div class="art" aria-hidden="true"></div><div class="intro">
 ${libPage()?`<h1>智能体论文库</h1>${stats}`:`<h1>${pages[s.view][0]}</h1><p>${desc[s.view]}</p>`}
 ${!['paths','map'].includes(s.view)?search():''}
 </div>${isShelf()?`<button class="btn" data-act="share-shelf">${ic('share2',16)}复制书架链接</button>`:''}</div>`;
 const form=$('#searchbox');
 if(form){
  const field=form.querySelector('input');
  field.oninput=()=>{form.querySelector('[data-act=clear]').hidden=!field.value; change({q:field.value},true)};
  form.onsubmit=e=>{e.preventDefault();field.blur();focusResults(true)};
 }
}
const filterBtn=(k,v,label,active,extra='')=>`<button data-filter="${k}" data-value="${esc(v)}" class="${active?'chosen':''}" aria-pressed="${!!active}">${label}${extra}</button>`;
function sidebar(items){
 const areasNav=Object.entries({all:['全部方向','layout-grid'],...areas}).map(([k,[name,icon]])=>{
  const v=k==='all'?'':k;
  const ct=items.filter(p=>!v||p.area===v).length;
  return filterBtn('area',v,`${ic(icon,18)}<span>${name}</span>`,s.area===v,`<small>${ct}</small>`);
 }).join('');
 const types=['综述','方法','应用','基准','系统'].map(x=>filterBtn('type',x,x,s.type===x)).join('');
 const years=[...new Set(lib.map(p=>p.date.slice(0,4)))].sort().reverse();
 const tags=[...new Set([...['多智能体','CFD','工具调用','自主科研','有限元','时间序列','CAD','检索增强','任务规划','自进化','评测','迭代优化'],...lib.flatMap(p=>p.tags)])];
 return `<h2>研究方向</h2><div class="area-nav">${areasNav}</div>${pubControls(items)}`+(isRadar()?`<div class="footnote">${ic('refresh-cw',16)}<b>每日追踪</b><p>北京时间每日 13:23 计划检索 arXiv 和 Crossref。候选文献不会自动进入正式库。</p></div>`:`
 <hr><h2>论文类型</h2><div class="chips">${types}</div>
 <hr><h2>发表年份</h2>${select('year','发表年份',[['','全部年份'],...years.map(y=>[y,y])])}
 <hr><h2>技术标签</h2><div class="chips tags-nav">${tags.slice(0,8).map(t=>filterBtn('tag',t,t,t===s.tag)).join('')}</div>
 ${select('tag','技术标签',[['','全部标签'],...tags.map(t=>[t,t])])}`);
}
function select(name,label,items,pre='',value=s[name]){
 return `<label class="select ${name}">${pre}<select aria-label="${label}" data-select="${name}">${items.map(([v,t])=>`<option value="${esc(v)}" ${value===v?'selected':''}>${esc(t)}</option>`).join('')}</select>${ic('chevron-down',15)}</label>`
}
function match(p){
 return matchesPublication(p)&&(!s.area||s.area===p.area)&&(!s.type||s.type===p.type)&&(!s.tag||p.tags?.includes(s.tag))&&(!s.year||s.year===p.date.slice(0,4))&&(!s.tab||(s.tab==='survey'?p.type==='综述':isShelf()?shelf.get(p.id)===s.tab:isRadar()?queue.has(p.id):String(p.level)===s.tab));
}
function selected(){
 return feed.items.filter(p=>queue.has(p.id))
}
function tabs(){
 const opts=isRadar()?[['','全部候选'],['selected','已选择']]:isShelf()?[['','全部收藏'],...states.map(t=>[t,t])]:[['','全部论文'],['3','核心精读'],['2','重要解读'],['survey','综述']];
 return opts.map(([v,t])=>filterBtn('tab',v,t,s.tab===v,v==='selected'?`<small>${queue.size}</small>`:'')).join('');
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
 ${(p.tags||[]).slice(0,full?99:3).map(t=>`<button data-filter="tag" data-value="${esc(t)}">${esc(t)}</button>`).join('')}
 ${full?`<span>${esc(p.type||'候选')}</span>`:''}</div>`;
}
function card(p){
 return `<article class="entry${p.level?'':' candidate'}" ${withId(p.id)}>
 <div class="entry-head"><h3><a href="${esc(link({id:p.id}))}" data-open ${withId(p.id)}>${esc(p.title)}</a></h3>${mark(p)}</div>
 <div class="byline">${meta(p)}${ranks(p)}</div>
 ${p.summary?`<p>${esc(p.summary)}</p>`:''}
 <div class="entry-foot">${tagRow(p)}<div class="end">${isShelf() ? select('read','阅读进度',states.map(t=>[t,t]),'',shelf.get(p.id)):isRadar()&&queue.has(p.id)?'<span class="selected-text">已选择</span>':''}${ext(src(p),'原文','external')}</div></div></article>`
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
function list(){
 const base=isRadar()?feed.items:isShelf()?[...shelf.keys()].reverse().map(id=>index.get(id)).filter(Boolean):lib;
 const terms=s.q.trim().split(/\s+/).map(normalize).filter(Boolean);
 let items=base.filter(p=>match(p)&&terms.every(t=>p.keys.includes(t)));
 if(s.sort==='new')items.sort((a,b)=>b.date.localeCompare(a.date));
 else if(s.sort==='old')items.sort((a,b)=>a.date.localeCompare(b.date));
 else if(s.sort==='az')items.sort((a,b)=>a.title.localeCompare(b.title));
 else if(terms.length)items.sort((a,b)=>Number(terms.every(t=>normalize(b.title+b.zh).includes(t)))-Number(terms.every(t=>normalize(a.title+a.zh).includes(t))));
 const count=items.length, size=12, n=Math.max(1,Math.ceil(count/size));
 s.p=Math.min(s.p,n);items=items.slice((s.p-1)*size,s.p*size);
 let flags=[['area',areas[s.area]?.[0]],['pub',s.pub&&pubOptions.find(x=>x[0]===s.pub)[1]],['rank',s.rank&&rankOptions.find(x=>x[0]===s.rank)[1]],['type',s.type],['tag',s.tag],['year',s.year],['q',s.q]].filter(([,v])=>v);
 let sort=isRadar()?[['new','最新发布'],['old','最早发布']]:[['',isShelf()?'最近收藏':'推荐排序'],['new','最新发布'],['old','最早发布']];
 const d=feed.checked.replace('T',' ').slice(0,16);
 const radarInfo=isRadar()?`<div class="feed-status"><span>${ic('refresh-cw',15)}${d} 检索 · ${feed.completed}/${feed.total} 组完成${feed.completed===0?' · 暂时不可用':''}</span><button class="btn primary" data-act="copy-queue">${ic('clipboard-list',16)}收录清单 (${queue.size})</button></div>`:'';
 $('#content').innerHTML=`${radarInfo}${isShelf()?shelfBanner():''}<div class="columns"><aside class="filters">${sidebar(base)}</aside>
 <section class="results" aria-label="论文列表">
 <div class="bar"><div class="tabs">${tabs()}</div><div class="bar-right">
 ${select('sort','排序方式',[...sort,['az','标题 A–Z']],ic('arrow-down-wide-narrow',17))}
 <div class="modes">${['list','grid'].map((v,i)=>iconBtn(v,i?'layout-grid':'list',i?'网格视图':'列表视图',17,`aria-pressed="${mode===v}"`)).join('')}</div>
 </div></div>
 <div class="match ${flags.length?'active':''}"><button class="mobile-filter" data-act="filters">${ic('sliders-horizontal',15)} 筛选</button>
 <span role="status">共 <b>${count}</b> 篇</span>${flags.map(([k,v])=>filterBtn(k,'',esc(v)+ic('x',13),false)).join('')}${flags.length?'<button class="reset" data-act="reset">清空筛选</button>':''}</div>
 <div class="stack ${mode}">${items.map(card).join('')}</div>
 ${!count?`<div class="empty">${ic(!base.length?'bookmark':'file-search',34)}<h3>${!base.length&&isShelf()?'书架还是空的':'没有匹配的论文'}</h3>${!base.length&&isShelf()?'<p>点论文右上角的书签，保存想读的论文。</p><a class="btn" href="#library">浏览论文库</a>':'<p>换个关键词，或放宽筛选条件。</p><button class="btn" data-act="reset">查看全部</button>'}</div>`:pager(n,s.p)}
 </section></div>`;
}
function renderPaths(){
 const [area,title,desc,steps]=routes.find(r=>r[0]===s.route)||routes[0];
 $('#content').innerHTML=`<div class="columns path-columns"><aside class="filters route-list"><h2>选择路线</h2><div class="area-nav">${routes.map(([id])=>filterBtn('route',id,ic(areas[id][1])+'<span>'+areas[id][0]+'</span>',area===id,ic('chevron-right',14))).join('')}</div></aside>
 <section class="path-main"><div class="path-intro"><h2>${title}</h2><p>${desc}</p><small>共 ${steps.length} 篇 · 已读 ${steps.filter(([id])=>states.indexOf(shelf.get(id))>=2).length} 篇</small></div>
 ${steps.map(([id,name,q],i)=>`<div class="step"><div class="step-title"><strong>${String(i+1).padStart(2,'0')}</strong><h3>${name}</h3></div><p>${q}</p>${card(index.get(id))}</div>`).join('')}</section></div>`
}
function bib(p){
 const id=p.authors[0].split(' ').at(-1).replace(/[^\p{L}]/gu,'')+p.date.slice(0,4)+p.id.replace(/[^a-z0-9]/gi,'');
 const published=kind(p)!=='preprint';
 const conference=['conference','track'].includes(kind(p));
 const fields={title:'{'+p.title+'}',author:p.authors.join(' and '),year:p.date.slice(0,4),url:src(p)};
 if(published)fields[conference?'booktitle':'journal']=p.venue;
 if(p.doi)fields.doi=p.doi;
 if(p.arxiv)Object.assign(fields,{archivePrefix:'arXiv',eprint:p.arxiv});
 return '@'+(published?conference?'inproceedings':'article':'misc')+'{'+id+',\n'+Object.entries(fields).map(([k,v])=>'  '+k+' = {'+String(v).replace(/[&%#_]/g,m=>'\\'+m)+'}').join(',\n')+'\n}';
}
function detail(p){
 const d=p.detail;
 const reading=d?`<section class="reading"><h3>${ic('book-open-text')} 核心精读</h3><h4>${esc(d.question)}</h4>
 <div class="steps">${d.steps.map(step=>'<span>'+esc(step)+'</span>').join(ic('arrow-right',15))}</div>
 ${d.sections.map(([head,body])=>`<h4>${esc(head)}</h4><p>${esc(body)}</p>`).join('')}<div class="refs">${ic('book-open',15)}核对位置 · ${esc(d.source)}</div></section>`:
 p.notes?`<section class="reading"><h3>${ic('book-open-text')} 重要解读</h3><h4>方法与证据</h4><p>${esc(p.notes[0])}</p><h4>阅读时留意</h4><p>${esc(p.notes[1])}</p></section>`:'';
 const related=lib.filter(o=>o!==p).map(o=>[o,(o.area===p.area?2:0)+o.tags.filter(t=>p.tags?.includes(t)).length*2]).sort((a,b)=>b[1]-a[1]).slice(0,3);
 const actionText=p.level?shelf.has(p.id)?'已收藏':'收藏':queue.has(p.id)?'移出清单':'加入收录清单';
 paper.innerHTML=`<div class="dlg-top"><strong>${ic(p.level?'book-open':'radar')} ${p.level?'论文详情':'候选论文'}</strong>${iconBtn('close-paper','x','关闭详情',22)}</div>
 <div class="dlg-body" ${withId(p.id)}>
 ${tagRow(p,true)}<h2 id="dlg-title">${esc(p.title)}</h2>${p.zh?'<h3 class="zh">'+esc(p.zh)+'</h3>':''}
 <p class="authors">${esc(p.authors.join(', '))}</p><div class="citation">${esc(p.venue)} · ${esc(p.date)}${p.first?' · 预印本首发 '+esc(p.first):''}</div>
 ${rankInfo(p)}
 <div class="actions">
 ${publicationLinks(p)}
 <button class="btn" data-act="bib">${ic('quote',15)}BibTeX</button><button class="btn" data-act="link">${ic('link2',16)}复制链接</button>
 <button class="btn" data-act="${p.level?'save':'queue'}">${ic(p.level?'bookmark':queue.has(p.id)?'check':'plus',16)}${actionText}</button></div>
 ${p.level?`<div class="blurb">${esc(p.summary)}</div><div class="progress"><b>阅读状态</b>${select('read','阅读状态',[['','未收藏'],...states.map(t=>[t,t])],'',shelf.get(p.id)||'')}</div>${reading}`:`<p class="blurb">该记录由标题匹配得到，尚未正式收录。请通过原文核对内容和研究方向。</p>`}
 <div class="refs">${[p.arxiv?'arXiv '+esc(p.arxiv):'',p.doi?'DOI '+esc(p.doi):''].filter(Boolean).join(' · ')}</div>
 ${p.level?graphJump(p):''}
 <div class="related"><h3>相关论文</h3>${related.map(([o])=>`<a href="${esc(link({id:o.id}))}" data-open ${withId(o.id)}>${esc(o.title)}${ic('arrow-up-right',16)}</a>`).join('')}</div>
 </div><div role="status" class="paper-status"></div>`;
 if(!paper.open)paper.showModal();
 paper.scrollTop=0;
}
function popup(title,content,drawer=false){
 panel.className=drawer?'drawer':'';
 panel.innerHTML=`<div class="dlg-top"><strong id="panel-title">${title}</strong>${iconBtn('close-panel','x','关闭',21)}</div><div class="dlg-body">${content}</div>`;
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
 if(n){n.textContent=text;clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.textContent='',2300)}
}
async function copy(text){
 try{await navigator.clipboard.writeText(text);notify('已复制到剪贴板')}
 catch{popup('复制内容',`<textarea readonly aria-label="待复制内容">${esc(text)}</textarea>`);$('#panel textarea').select()}
}
const params=()=>new URLSearchParams(location.hash.split('?')[1]||'');
function renderContent(){
 if(s.view==='map')renderGraph();
 else if(s.view==='paths')renderPaths();
 else list();
}
function render(){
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
 if(s.id&&!p)toast('这条记录可能已移出近期候选，请在论文库搜索');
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
 save(yes?'shelf':'queue',JSON.stringify([...map]));
 if(yes)queueShelf(id);
 const scroll=paper.scrollTop;
 renderContent();
 if(paper.open){detail(index.get(id));paper.scrollTop=scroll}
 notify(map.has(id)?yes?'已保存到书架 · '+shelf.get(id):'已加入收录清单':yes?'已从书架移除':'已移出收录清单');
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
 if(panel.open)closePanel();
 if(paper.open||(s.view==='paths'&&k!=='route')){paper.close();window.scrollTo(0,0);location.hash=(isRadar()?'radar':'library')+'?'+new URLSearchParams({[k]:v});return}
 if(k==='type'&&s.tab==='survey')s.tab='';
 if(k==='tab'&&v==='survey')s.type='';
 change({[k]:k!=='route'&&k!=='p'&&s[k]===v?'':v},true);

 if(k==='p'||innerWidth<800)focusResults(true);
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button, a, [data-open]'),c=e.target.closest('.entry');
 if(e.target.closest('input, select, label, textarea'))return;
 if(!button&&(!c||window.getSelection()?.toString()))return;
 const id=(button||c).closest('[data-id]')?.dataset.id;
 const act=button?.dataset.act;
 if(button?.matches('#nav a,.brand')){
  if(!e.ctrlKey&&!e.metaKey){window.scrollTo(0,0);if(location.hash===button.hash)render()}
  return;
 }
 if(!button||button.hasAttribute('data-open')){
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  e.preventDefault();
  if(paper.open)history.replaceState(history.state,'',link({id}));
  else history.pushState({inPaper:true},'',link({id}));
  readState();detail(index.get(id));document.title=index.get(id).title+' · Agent Atlas';return;
 }
 if(button.dataset.filter)return filter(button.dataset.filter,button.dataset.value);
 if(!act)return;
 if(act==='standards')return standards();
 if(act.startsWith('sync-'))return syncAction(act);
 if(act.startsWith('graph-'))return graphAction(act,button);
 if(act==='filters')return popup('筛选论文','<div class="filters">'+$('.filters').innerHTML+'</div><button class="btn" data-act="reset">清空筛选</button>',true);
 if(act==='close-paper')return closePaper();
 if(act==='close-panel')return closePanel();
 if(act==='clear'){const f=$('#searchbox input');f.value='';f.oninput();return f.focus()}
 if(act==='reset'){closePanel();history.replaceState(null,'','#'+s.view);render();return}
 if(act==='save')return toggle(id,shelf,states[0]);
 if(act==='queue')return toggle(id,queue,'1');
 if(act==='bib')return copy(bib(index.get(id)));
 if(act==='link')return copy(location.href);
 if(act==='grid'||act==='list'){mode=act;save('mode',mode);return list()}
 if(act==='back'||act==='next')return filter('p',s.p+(act==='back'?-1:1));
 if(act==='copy-queue')return review();
 if(act==='remove-queue'){queue.delete(id);save('queue',JSON.stringify([...queue]));list();return review()}
 if(act==='send-queue')return copy('请按以下等级核实论文并收录到 Joker-Luo-Aires/agent-atlas 公开论文库，保留原文链接，无需存放 PDF。\n'+selected().map(p=>`- ${levels[queue.get(p.id)]} | ${p.title} | ${src(p)}`).join('\n'));
 if(act==='share-shelf'){
  if(!shelf.size)return toast('请先收藏一篇论文');
  return copy(location.href.split('#')[0]+'#shelf?books='+[...shelf].map(([k,v])=>k+':'+states.indexOf(v)).join(','));
 }
 if(act==='merge'){
  for(const item of (params().get('books')||'').split(',')){
   const [k,i]=item.split(':');
   if(index.get(k)?.level&&/^[0-3]$/.test(i)&&states.indexOf(shelf.get(k))<Number(i)){shelf.set(k,states[Number(i)]);queueShelf(k)}
  }
  save('shelf',JSON.stringify([...shelf]));closePanel();render();toast('书架已合并');
 }
});
document.addEventListener('change',e=>{
 const k=e.target.dataset.select,v=e.target.value;
 const id=e.target.closest('[data-id]')?.dataset.id;
 if(k?.startsWith('graph-'))return graphSelect(k,v);
 if(k==='read'){
  if(v)shelf.set(id,v);else shelf.delete(id);persist(id,shelf);return;
 }
 if(k==='depth'){queue.set(id,v);save('queue',JSON.stringify([...queue]));return}
 if(k)filter(k,v);
});
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!paper.open&&!panel.open&&!e.target.matches('input,select,textarea')&&$('#searchbox input')){
  e.preventDefault();$('#searchbox input').focus()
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
 const r=await fetch('data/'+name+'.json',{cache:'no-cache'});
 if(!r.ok)throw Error(name+' '+r.status);
 return r.json();
}
async function start(){
 [lib,venues,citations,feed]=await Promise.all([loadData('library'),loadData('venues'),loadData('citations'),loadData('radar').catch(()=>({items:[],checked:'未知',completed:0,total:9}))]);
 for(const p of [...lib,...feed.items]){p.keys=corpus(p);index.set(p.id,p)}
 shelf=restore('shelf',states);
 queue=restore('queue',['1','2','3']);
 startSync();render();
 window.addEventListener('hashchange',()=>{render();if(!s.id&&!history.state?.inPaper&&location.hash.indexOf('?')<0)window.scrollTo(0,0)});
}
start().catch(error=>{
 console.error(error);
 $('#content').innerHTML='<div class="empty"><h2>论文库载入失败</h2><p>请检查网络连接，然后刷新页面。</p><a class="btn" href="https://joker-luo-aires.github.io/agent-atlas/">打开在线版</a></div>'
});
