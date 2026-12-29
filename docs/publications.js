'use strict';
const categories={journal:'期刊',conference:'会议',track:'专题 / 论文集',preprint:'预印本'};
const pubOptions=[['','全部来源'],['published','正式发表'],...Object.entries(categories)];
const rankOptions=[['','全部分区与等级'],['elite','中科院一区或 CCF A'],['top','中科院 Top 期刊'],['sci','SCIE 收录期刊'],...[1,2,3,4].map(n=>['cas'+n,'中科院 '+n+' 区']),...['A','B','C'].map(c=>['ccf'+c,'CCF '+c])];
let venues={},citations={};
const grades=p=>{
 const row=Object.hasOwn(venues,p.venue)?venues[p.venue]:{};
 if(['track','preprint'].includes(kind(p)))return {};
 if(!p.level&&(!row.issn||kind(p)!=='journal'))return {};
 return row
};
const kind=p=>p.kind||(p.arxiv?'preprint':p.doi?'journal':'');
const catalogSource='https://github.com/hitfyd/ShowJCR/tree/4687a8f608f20aaf004299992f5d347dba009361/'+encodeURIComponent('中科院分区表及JCR原始数据文件');
function rankMatch(p,v){
 const r=grades(p);
 switch(v){
  case '':return true;
  case 'elite':return r.ccf==='A'||r.cas===1;
  case 'top':return r.top;
  case 'sci':return r.index?.includes('SCIE');
  default:return (r.cas&&v==='cas'+r.cas)||(r.ccf&&v==='ccf'+r.ccf)
 }
}
function pubControls(items){
 const counts=options=>{
  const key=options===pubOptions?'pub':'rank';
  const base=items.filter(p=>match(p,key));
  return options.map(([k,label])=>[k,k?label+' · '+base.filter(p=>key==='pub'?(k==='published'?kind(p)!=='preprint':kind(p)===k):rankMatch(p,k)).length:label]);
 };
 return '<hr><h2>发表与分区</h2>'+select('pub','发表类型',counts(pubOptions))+select('rank','期刊分区和 CCF 等级',counts(rankOptions))+
 '<button class="legend-link" data-act="standards">'+ic('info',14)+'中科院 2025 · CCF 2026</button>'
}
function rankText(p){
 const r=grades(p);
 return [categories[kind(p)],r.name,r.index,r.field,r.issn,r.top?'Top期刊':'',r.cas?'中科院'+r.cas+'区 '+'一二三四'[r.cas-1]+'区':'',r.ccf?'CCF '+r.ccf:''].join(' ');
}
function ranks(p){
 const r=grades(p);
 const out=[];
 if(r.cas)out.push(`<span class="quartile q${r.cas}" title="2025 中科院大类 · ${esc(r.field)} · ${esc(r.index)}${r.top?' · Top':''}">中科院 ${r.cas} 区${r.index==='ESCI'?' · ESCI':''}</span>`);
 if(r.ccf)out.push(`<span class="grade c${r.ccf}" title="CCF 2026 · ${esc(r.category)}">CCF ${r.ccf}</span>`);
 if(!out.length)out.push(`<span class="neutral">${categories[kind(p)]||'待核实'}</span>`);
 return '<div class="ranks">'+out.join('')+'</div>';
}
function formalUrl(p){
 if(kind(p)==='preprint')return '';
 if(p.edition&&!p.edition.includes('kdd2026.kdd.org/papers'))return p.edition;
 return p.doi?'https://doi.org/'+p.doi:p.edition
}
// Keep credited group names together when a citation manager parses author names.
const groupAuthor=name=>name==='MiniMax Code'||name==='Valen Team';
function bibText(value){
 const special={'\\':'\\textbackslash{}','~':'\\textasciitilde{}','^':'\\textasciicircum{}'};
 return String(value).replace(/[\r\n]+/g,' ').replace(/[\\~^{}&%#$_]/g,c=>special[c]||'\\'+c);
}
function publicationLinks(p){
 const doi=p.doi&&'https://doi.org/'+p.doi;
 const aid=arxivId(p);
 const ax=aid&&'https://arxiv.org/abs/'+aid;
 const formal=formalUrl(p);
 let links=formal?ext(formal,kind(p)!=='journal'&&p.edition&&!formal.startsWith('https://doi.org')?'会议原文':'出版原文','btn primary'):'';
 if(formal&&doi&&formal!==doi)links+=ext(doi,'DOI','btn');
 if(!formal&&doi)links+=ext(doi,'存档 DOI','btn');
 if(ax)links+=ext(ax,'arXiv 原文',formal?'btn':'btn primary');
 return links
}
function rankInfo(p){
 const r=grades(p);
 const parts=[];
 if(r.cas){
  parts.push(`<span>${ext(r.source,'中科院 2025 · 大类')} ${esc(r.field)} ${r.cas} 区${r.top?' · Top':''} · ${esc(r.index)} · ISSN ${esc(r.issn)}</span>`);
 }
 if(r.ccf)parts.push(`<span>${ext('https://www.ccf.org.cn/Academic_Evaluation/By_category/','CCF 2026')} ${r.ccf} 类 · ${esc(r.category)} · ${esc(r.name)}</span>`);
 if(kind(p)==='preprint')parts.push('<span>当前仅核实到预印本或开放稿，未按投稿去向标级。</span>');
 if(kind(p)==='track')parts.push('<span>专题轨道、附属论文集或未核实主会资格的记录，未套用主会等级。</span>');
 if(!parts.length)parts.push('<span>该来源暂未匹配到可核验的分区或等级。</span>');
 return '<div class="pub-info">'+parts.join('')+'<button data-act="standards">查看标注依据 '+ic('info',14)+'</button></div>'
}
function standards(){
 popup('发表与分区说明',`<div class="standards"><h3>中科院期刊分区表 · 2025 年 3 月</h3>
 <p>按期刊名和 ISSN 核对升级版大类分区。Top 单独标记，ESCI 期刊也可能有分区，筛选 SCIE 时会将其排除。可从已标注期刊的详情页查看 2025 年记录。</p>
 <h3>CCF 推荐目录 · 2026 年版</h3><p>按 ShowJCR 收录的 CCF 2026 目录快照匹配期刊和会议，正式认定请以 CCF 公布的目录为准。Findings、Workshop、专题轨道及未核实主会资格的论文集不沿用主会等级。</p>
 <p>同一项研究可同时提供正式记录与预印本。分区和等级描述发表渠道，不代表单篇成果的质量或复现情况。检索范围内仍可能存在未合并的后续版本。</p>
 <div class="actions">${ext('https://www.ccf.org.cn/Academic_Evaluation/By_category/','CCF 官网','btn')}${ext(catalogSource,'版本数据来源','btn')}</div></div>`)
}
