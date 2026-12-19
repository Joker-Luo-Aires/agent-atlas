'use strict';
// The subject map uses editorial tags. Only the citation view uses reference records.
const mapUrl=opts=>'#map?'+new URLSearchParams(opts);
const citeUrl=id=>mapUrl({graph:'cite',focus:id});
const citationRows=id=>({
 incoming:Object.entries(citations).flatMap(([from,edges])=>edges.filter(([to])=>id===to).map(e=>[from,...e])),
 outgoing:(citations[id]||[]).map(e=>[id,...e])
});
function graphJump(p){
 const {incoming,outgoing}=citationRows(p.id);
 const caption=incoming.length+outgoing.length?`库内被引 ${incoming.length} · 引用 ${outgoing.length}`:'暂无库内引用记录';
 return `<div class="map-jump">
 <a href="${mapUrl({node:p.area})}" data-act="graph-jump">${ic('network',16)} 探索研究方向</a>
 <a href="${esc(citeUrl(p.id))}" data-act="graph-jump">${ic('workflow',16)} 论文引用 <span>${caption}</span>${ic('chevron-right',15)}</a></div>`
}
function renderGraph(){
 const edges=Object.values(citations).flat();
 const covered=new Set([...Object.keys(citations),...edges.map(e=>e[0])]);
 const cite=s.graph==='cite';
 const totalTags=new Set(lib.flatMap(p=>p.tags)).size;
 $('#content').innerHTML=`<div class="graph-head"><div class="graph-tabs">
 <a href="${s.node||s.networkTag?esc(link({graph:'',id:'',p:1})):'#map'}" ${cite?'':'aria-current="page"'}>${ic('network')}领域关联</a>
 <a href="${esc(link({graph:'cite',id:'',p:1}))}" ${cite?'aria-current="page"':''}>${ic('workflow')}论文引用</a></div>
 <span>${cite?`库内已匹配 <b>${edges.length}</b> 条引用 · 涉及 ${covered.size} 篇`:`<b>${lib.length}</b> 篇论文 · ${Object.keys(areas).length} 个方向 · ${totalTags} 个标签`}</span></div>
 ${cite?citationGraph():subjectMap()}`;
 if(cite)setupFinder();
 else setupHighlight();
}
const graphReset=()=>`<button class="soft-link" data-act="graph-clear">${ic('rotate-ccw',14)}重置</button>`;
const areaTone={design:'#3676ee',sim:'#089bb2',industry:'#168263',other:'#c27a2b',science:'#955aca',general:'#5964cd'};
function subjectMap(){
 const topics=Object.keys(areaTone);
 const items=lib.filter(p=>rankMatch(p,s.rank));
 const relevant=items.filter(p=>!s.node||p.area===s.node);
 const total=(list,tag)=>list.filter(p=>p.tags.includes(tag)).length;
 const allTags=[...new Set(lib.flatMap(p=>p.tags))];
 const counts=new Map(allTags.map(t=>[t,total(relevant,t)]));
 const byUse=allTags.slice().sort((a,b)=>counts.get(b)-counts.get(a));
 const overview=['生成式设计','CFD','CAD','时间序列','智能制造','多智能体','实验设计','工具调用','评测'];
 // Keep popular shared topics in the middle of the diagram to reduce crossings.
 const tags=[...new Set([s.networkTag,...(s.node?[]:overview),...byUse].filter(t=>t&&(counts.get(t)||t===s.networkTag)))].slice(0,9);
 const matrix=topics.map(a=>tags.map(t=>total(items.filter(p=>p.area===a),t)));
 const lines=[];
 const nodes=topics.map((a,i)=>{
  const [name,icon]=areas[a];
  const n=items.filter(p=>p.area===a&&(!s.networkTag||p.tags.includes(s.networkTag))).length;
  const y=100*(i+.5)/topics.length;
  matrix[i].forEach((weight,j)=>{
   if(!weight)return;
   const end=100*(j+.5)/tags.length;
   const active=(!s.node||s.node===a)&&(!s.networkTag||s.networkTag===tags[j]);
   lines.push(`<path d="M0 ${y} C44 ${y} 56 ${end} 100 ${end}" stroke="${areaTone[a]}" stroke-width="${(1+Math.sqrt(weight)*1.35).toFixed(1)}" vector-effect="non-scaling-stroke" class="${active?'live':'dim'}" data-row="${i}" data-col="${j}"><title>${name} × ${esc(tags[j])} · ${weight} 篇</title></path>`)
  });
  return `<div><button class="area-node" style="--tone:${areaTone[a]}" data-row="${i}" data-act="graph-area" data-value="${a}" aria-pressed="${s.node===a}" ${!n&&s.node!==a?'disabled':''}>${ic(icon,19)}<span>${name}</span><b>${n}</b></button></div>`
 }).join('');
 const tagList=tags.map((t,j)=>`<div><button data-act="graph-tag" data-col="${j}" data-value="${esc(t)}" aria-pressed="${s.networkTag===t}"><span>${esc(t)}</span><b>${counts.get(t)}</b></button></div>`).join('');
 const matches=relevant.filter(p=>!s.networkTag||p.tags.includes(s.networkTag));
 const title=[areas[s.node]?.[0],s.networkTag].filter(Boolean).join(' · ')||'代表论文';
 const query=new URLSearchParams();
 if(s.node)query.set('area',s.node);
 if(s.networkTag)query.set('tag',s.networkTag);
 if(s.rank)query.set('rank',s.rank);
 const route=routes.find(r=>r[0]===s.node);
 const size=5,pages=Math.ceil(matches.length/size);
 const page=Math.min(s.p,pages)||1;
 return `<div class="atlas-layout">
 <section class="atlas-box">
 <div class="graph-tools">
 ${select('graph-tag','选择技术标签',[['','全部技术标签'],...byUse.map(t=>[t,t+' · '+counts.get(t)])],'',s.networkTag)}
 ${select('graph-rank','图谱分区与等级',rankOptions,'',s.rank)}${graphReset()}</div>
 <div class="network">
 <div class="node-head"><b>研究方向</b><span>共同收录</span><b>${s.node?'相关技术':'代表技术'}</b></div>
 <div class="node-grid">
 <div class="area-nodes">${nodes}</div>
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="线条越粗，该方向含有此标签的论文越多">${lines.join('')}</svg>
 <div class="tech-nodes">${tagList}</div></div></div>
 <p class="graph-note">${ic('info',15)}<span>选择方向或标签查看论文，可同时选中两侧。线越粗，共同收录的论文越多。一篇论文可有多个标签。</span></p>
 </section>
 <section class="atlas-box graph-results" aria-label="关联论文">
 <div class="graph-title"><h2>${esc(title)}</h2><span role="status">${matches.length} 篇</span></div>
 ${route?`<a class="route-call" href="#paths?route=${s.node}">${ic('route',16)}${route[1]}${ic('chevron-right',15)}</a>`:''}
 <div class="map-entries">${matches.slice(size*(page-1),size*page).map(p=>`<div><a data-open ${withId(p.id)} href="${esc(link({id:p.id}))}" title="${esc(p.title)}">${esc(p.zh)}</a>
 <div class="map-source"><span>${esc(p.venue)} · ${p.date.slice(0,4)}</span>${ranks(p)}</div></div>`).join('')||'<p>当前组合没有收录论文，请更换标签或分区。</p>'}</div>
 <div class="graph-bottom"><a class="soft-link" href="#library?${esc(query.toString())}">在论文库查看 ${ic('arrow-right',15)}</a>
 ${pages>1?`<div class="graph-flip">${iconBtn('graph-prev','chevron-left','上一组',16,page===1?'disabled':'')}${page} / ${pages}${iconBtn('graph-next','chevron-right','下一组',16,page===pages?'disabled':'')}</div>`:''}</div>
 </section></div>`
}
function setupHighlight(){
 const grid=$('.node-grid');
 const lines=[...grid.querySelectorAll('path[data-row]')];
 for(const node of grid.querySelectorAll('button')){
  const key=node.dataset.row===undefined?'col':'row';
  const highlight=active=>{
   grid.classList.toggle('highlight',active);
   for(const line of lines)line.classList.toggle('lit',active&&line.dataset[key]===node.dataset[key]);
  };
  node.onpointerenter=node.onfocus=()=>highlight(true);
  node.onpointerleave=node.onblur=()=>highlight(false);
 }
}
function citationGraph(){
 const p=index.get(s.focus||'mech')||lib[0];
 const {incoming,outgoing}=citationRows(p.id);
 const shortcuts=['mech','turboagent','foam2','scientist','react'].filter(k=>index.has(k));
 return `<section class="atlas-box citations">
 <div class="graph-tools"><div class="finder">${ic('search',17)}<input type="search" placeholder="按中英文题名、作者或 DOI 定位论文" aria-label="定位中心论文" autocomplete="off"><div class="suggest" hidden></div></div>
 <div class="examples">${shortcuts.map((k,i)=>`<a href="${esc(citeUrl(k))}" ${k===p.id?'aria-current="true"':''}>${['机械设计','TurboAgent','Foam-Agent','AI Scientist','ReAct'][i]}</a>`).join('')}</div></div>
 <div class="citation-layout">
 ${branches(incoming,true)}
 <div class="hub-wrap"><div class="hub">
 <span>${ic('crosshair',15)}中心论文</span>
 <h2><a data-open ${withId(p.id)} href="${esc(link({id:p.id}))}">${esc(p.zh)}</a></h2>
 <p>${esc(p.title)}</p>
 <small>${esc(p.venue)} · ${p.date.slice(0,4)}</small>${ranks(p)}
 <button class="btn primary" data-open ${withId(p.id)}>论文详情 ${ic('arrow-up-right',15)}</button>
 </div></div>
 ${branches(outgoing,false)}
 </div>
 <p class="graph-note">${ic('info',15)}<span>箭头从引用论文指向被引论文。点标题切换中心，点「依据」核对参考文献。仅展示由 Crossref 或 arXiv 参考文献匹配出的库内关系，可能有遗漏或误匹配。空白表示暂无匹配。</span></p>
 </section>`
}
function branches(rows,incoming,page=0){
 const size=5,total=Math.ceil(rows.length/size);
 const part=rows.slice(page*size,page*size+size);
 const side=incoming?'in':'out';
 const title=incoming?'引用它的论文':'它引用的论文';
 const paths=part.map((_,i)=>{
  const y=100*(i+.5)/part.length;
  const d=incoming?`M0 ${y} C50 ${y} 50 50 94 50`:`M0 50 C50 50 50 ${y} 94 ${y}`;
  return `<path d="${d}" vector-effect="non-scaling-stroke" /><path class="tip" d="M87 ${(incoming?50:y)-1.15} L100 ${incoming?50:y} L87 ${(incoming?50:y)+1.15} Z"/>`
 }).join('');
 const pager=total>1?`<div class="graph-flip">
 ${iconBtn('graph-turn','chevron-left',title+'上一组',16,`data-page="${page-1}" ${!page?'disabled':''}`)}
 ${page+1} / ${total}
 ${iconBtn('graph-turn','chevron-right',title+'下一组',16,`data-page="${page+1}" ${page===total-1?'disabled':''}`)}</div>`:'';
 return `<section class="branch ${side}"><div class="branch-head"><h3>${title} <b>${rows.length}</b></h3>${pager}</div>
 <div class="branch-body"><div class="branch-nodes">
 ${part.map(([from,to,source,method,ref])=>{
  const citing=index.get(from),p=index.get(incoming?from:to);
  const evidence=source==='crossref'?'https://api.crossref.org/works/'+encodeURIComponent(citing.doi):'https://arxiv.org/html/'+citing.arxiv+'#'+encodeURIComponent(ref);
  return `<div class="branch-row"><div class="citation-node">
   <a class="refocus" href="${esc(citeUrl(p.id))}" title="${esc(p.title)}">${esc(p.zh)}</a>
   <div class="citation-meta"><span title="${esc(p.venue)}">${esc(p.venue)}</span> · <time>${p.date.slice(0,4)}</time></div>
   <div class="citation-foot">${ranks(p)}<div class="citation-actions">
   <button data-open ${withId(p.id)}>详情</button>
   <button data-act="graph-evidence" data-url="${esc(evidence)}" data-key="${esc(ref)}" data-source="${source}" data-method="${method}" data-from="${from}" data-to="${to}">依据</button></div></div></div></div>`
 }).join('')||'<p>暂无库内匹配</p>'}</div>
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${paths}</svg></div></section>`
}
function setupFinder(){
 const field=$('.finder input'),box=$('.suggest');
 const show=()=>{
  const terms=field.value.trim().split(/\s+/).map(normalize).filter(Boolean);
  const rows=lib.filter(p=>terms.every(t=>p.keys.includes(t)));
  const q=normalize(field.value);
  const score=p=>Number(normalize(p.title).startsWith(q)||p.id===q)*2+Number(normalize(p.zh).includes(q));
  if(q)rows.sort((a,b)=>score(b)-score(a));
  box.innerHTML=rows.map(p=>`<a href="${esc(citeUrl(p.id))}"><b>${esc(p.zh)}</b><span>${esc(p.title)} · ${p.date.slice(0,4)}</span></a>`).join('')||'<p>没有找到匹配的论文</p>';
  box.hidden=false
 };
 field.oninput=field.onfocus=show;
 field.onkeydown=e=>{
  if(e.key==='Enter'&&!box.hidden)box.querySelector('a')?.click();
  if(e.key==='Escape')box.hidden=true;
 };
 field.parentElement.onfocusout=e=>{if(!e.currentTarget.contains(e.relatedTarget))box.hidden=true};
 box.onclick=()=>box.hidden=true
}
function graphSelect(key,v){
 if(key==='graph-rank')change({rank:v,networkTag:'',node:''});
 else change({networkTag:v})
}
function graphAction(act,button){
 const {value,page,from,to,source,method,key,url}=button.dataset;
 switch(act){
  case 'graph-jump':
   paper.close();window.scrollTo(0,0);break;
  case 'graph-area':change({node:s.node===value?'':value});break;
  case 'graph-tag':change({networkTag:s.networkTag===value?'':value});break;
  case 'graph-clear':change({node:'',networkTag:'',rank:''});break;
  case 'graph-next':case 'graph-prev':change({p:s.p+(act==='graph-next'?1:-1)},true);break;
  case 'graph-turn':{
   const el=button.closest('.branch'),left=el.classList.contains('in');
   const both=citationRows(s.focus||'mech');
   el.outerHTML=branches(left?both.incoming:both.outgoing,left,Number(page));break;
  }
  case 'graph-evidence':{
   const label=source==='crossref'?'Crossref':'arXiv';
   const cited=index.get(to);
   const match={doi:'DOI · '+cited.doi,arxiv:'arXiv · '+cited.arxiv,title:'规范化英文标题'}[method];
   popup('引用依据',`<div class="standards"><h3>引用论文</h3><p>${esc(index.get(from).title)}</p>
    <h3>被引论文</h3><p>${esc(cited.title)}</p><h3>匹配方式</h3><p>${esc(match)}</p>
    <p>${source==='crossref'?'在 Crossref 数据中搜索参考文献键':'arXiv 参考文献锚点'} <code>${esc(key)}</code></p>
    ${ext(url,'打开 '+label+' 记录','btn primary')}</div>`);break;
  }
 }
}
