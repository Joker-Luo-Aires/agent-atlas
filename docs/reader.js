'use strict';
let articles={};
function libraryOverview(){
 const totals=[
  ['library-big','篇论文',lib.length,'#library'],
  ['network','个方向',new Set(lib.map(p=>p.area)).size,'#map'],
  ['book-open-text','篇综述',lib.filter(p=>p.type==='综述').length,'#library?tab=survey'],
  ['star','篇精读',lib.filter(p=>p.level===3).length,'#library?tab=3']
 ];
 return `<section class="library-overview" aria-label="全库概览">${totals.map(([icon,title,count,url])=>`<a href="${url}">${ic(icon,16)}<b>${count.toLocaleString('zh-CN')}</b><span>${title}</span></a>`).join('')}</section>`;
}
function readerMenu(p){
 const sections=[['',p.level?'论文目录':'候选论文'],['paper-heading','回到顶部'],['source-details','题录与来源']];
 if(articles[p.id])sections.push(['primer','论文导读']);
 if(articles[p.id]?.en||p.abstract)sections.push(['abstract','论文摘要']);
 if(articles[p.id]?.evidence)sections.push(['experiment','实验表格']);
 if(p.detail||p.notes)sections.push(['reading:not(.experiment)',levels[p.level]]);
 if(p.detail?.chart)sections.push(['study','实验图表']);
 if(p.level)sections.push(['progress','阅读状态与专题'],['notes','阅读笔记'],['map-jump','引用关系']);
 sections.push(['related','相关论文']);
 return select('section','跳转到论文段落',sections,ic(p.level?'book-open':'radar',17),'');
}
function jumpToSection(key){
 if(!key)return;
 const el=paper.querySelector('.'+key);
 if(!el)return;
 if(key==='paper-heading'){paper.scrollTop=0;return}
 if(key==='source-details')el.open=true;
 const mark=el.querySelector('mark');
 el.scrollIntoView({block:'start'});
 if(mark&&mark.getBoundingClientRect().bottom>paper.getBoundingClientRect().bottom-16)mark.scrollIntoView({block:'center'});
}
function readerHeader(p,expanded){
 const cn=p.zh&&read('title','zh')==='zh';
 const saved=p.level?shelf.has(p.id):queue.has(p.id);
 const label=p.level?saved?'已收藏':'收藏':saved?'移出清单':'加入收录清单';
 const by=p.authors.slice(0,3).join(', ')+(p.authors.length>3?' 等':'');
 const cover=edition(p,true);
 const aid=arxivId(p);
 const identifiers=[aid?'arXiv '+aid:'',p.doi?'DOI '+p.doi:''].filter(Boolean);
 return `<header class="paper-heading">
 <div class="paper-identity">${cover}<div>
 <div class="paper-kicker">${ranks(p)}<span>${esc(p.venue)} · ${esc(p.date.slice(0,4))}</span>${badge(p)}</div>
 <h2 id="dlg-title">${esc(cn?p.zh:p.title)}</h2>
 ${p.zh?`<p class="other-title" lang="${cn?'en':'zh-CN'}">${esc(cn?p.title:p.zh)}</p>`:''}
 </div></div>
 <details class="source-details" ${expanded?'open':''}><summary><span>${esc(by)}</span><b>题录与分级 ${ic('chevron-down',14)}</b></summary>
 <p class="authors">${esc(p.authors.join(', '))}</p>
 <div class="citation">${esc(p.venue)} · ${esc(p.date)}${esc(imprint(p))}${p.first?' · 预印本首发 '+esc(p.first):''}</div>
 ${identifiers.length?`<div class="citation">${esc(identifiers.join(' · '))}</div>`:''}
 ${rankInfo(p)}${tagRow(p,true)}
 <div class="actions">${publicationLinks(p)}</div></details>
 <div class="actions main-actions">
 ${pdfActions(p)}
 <button class="btn" data-act="${p.level?'save':'queue'}" aria-pressed="${saved}">${ic(p.level?'bookmark':saved?'check':'plus',16)}${label}</button>
 <button class="btn" data-act="bib">${ic('quote',15)}BibTeX</button>
 <button class="btn" data-act="link" aria-label="复制链接">${ic('link2',16)}<span>复制链接</span></button>
 </div></header>`;
}
function readerGuide(p){
 if(!p.level)return `<p class="blurb">雷达候选 · 自动归入「${areas[p.area][0]}」，尚未核实研究内容与发表版本。</p>`;
 const a=articles[p.id];
 if(!a)return `<p class="blurb">${esc(p.summary)}</p>`;
 const survey=p.type==='综述';
 const rows=[[survey?'梳理范围':'研究方法',a.method||p.summary],
   [survey?'主要观点':'主要发现',a.finding],
   [a.limit?'结论边界':'阅读时留意',a.limit||a.check]];
 return `<section class="primer" aria-label="论文导读">
 <div class="primer-label">${ic('book-open-text',16)}<b>快速读懂</b><small>${a.basis==='全文'?'据公开全文整理':a.en?'AI 辅助导读 · 据摘要整理':'题录导读'}</small></div>
 <h3>${esc(a.problem)}</h3>
 <dl>${rows.filter(([,body])=>body).map(([name,body])=>`<div><dt>${name}</dt><dd>${esc(body)}</dd></div>`).join('')}</dl>
 </section>`;
}
function abstractText(p,text,lang){
 const hit=matchedAbstract(p,s.q,s.scope);
 if(!hit||hit.lang!==lang)return esc(text);
 return esc(text.slice(0,hit.from))+'<mark>'+esc(hit.match)+'</mark>'+esc(text.slice(hit.to));
}
function abstractBlock(p,lang){
 const a=p.level?articles[p.id]:p.abstract&&{en:p.abstract,zh:p.translation,url:src(p),source:p.arxiv?'arXiv':'Crossref'};
 if(!a?.en)return `<section class="abstract-missing"><h3>论文摘要</h3>
 <p>${p.level&&a?'尚未取得可核对的完整摘要。上方导读依据题录整理，实验结果请以出版页为准。':p.level?'本次未载入摘要，请刷新页面或查看原文。':'候选来源暂未提供摘要。'} ${ext(src(p),'前往原文','soft-link')}</p></section>`;
 const en=lang==='en'||!a.zh;
 return `<section class="abstract" aria-label="论文摘要">
 <div class="abstract-top"><h3>论文摘要</h3>
 ${a.zh?`<div role="group" aria-label="摘要语言">${['中文译文','英文原文'].map((title,i)=>`<button data-act="abstract-lang" data-lang="${i?'en':'zh-CN'}" aria-pressed="${Boolean(i)===en}" aria-controls="abstract-text">${title}</button>`).join('')}</div>`:''}</div>
 <p class="abstract-text" id="abstract-text" lang="${en?'en':'zh-CN'}">${abstractText(p,en?a.en:a.zh,en?'en':'zh-CN')}</p>
 <div class="abstract-source"><span>${a.zh?'<span class="translation-label" '+(en?'hidden':'')+'>AI 辅助翻译 · </span>':'英文原文 · '}摘要来源</span>
 ${ext(a.url,esc(a.source),'soft-link')}</div>
 </section>${a.evidence?experiment(a.evidence,p):''}`;
}
function switchAbstract(button){
 const section=button.closest('.abstract');
 const el=section.querySelector('.abstract-text');
 const lang=button.dataset.lang;
 if(lang===el.lang)return;
 const p=index.get(s.id);
 const a=articles[s.id]||{en:p.abstract,zh:p.translation};
 const top=section.getBoundingClientRect().top;
 el.lang=lang;
 el.innerHTML=abstractText(p,lang==='en'?a.en:a.zh,lang);
 section.querySelector('.translation-label').hidden=lang==='en';
 for(const b of section.querySelectorAll('button'))b.setAttribute('aria-pressed',b===button?'true':'false');
 paper.scrollTop+=section.getBoundingClientRect().top-top;
 paper.onscroll();
}
function experiment(e,p){
 return `<section class="reading experiment"><h3>${ic('chart-no-axes-combined')} 读懂实验</h3>
 <h4>${esc(e.title)}</h4><p>${esc(e.setup)}</p>
 <table><thead><tr>${e.columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
 <tbody>${e.rows.map(([label,...values])=>`<tr><th scope="row">${esc(label)}</th>${values.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>
 <p>${esc(e.analysis)}</p><h4>用于工程数据时</h4><p>${esc(e.caution)}</p>
 <div class="refs evidence">作者报告的数据 · 核对原文 ${e.links.map(([label,url])=>pdfEvidence(p,url,label)).join('')}</div></section>`;
}
