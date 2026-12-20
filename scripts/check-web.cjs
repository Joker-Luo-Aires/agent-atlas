/* Fast offline checks of the actual browser scripts. No DOM library, requests or credentials. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', 'docs', name), 'utf8');
const data = name => JSON.parse(read('data/'+name+'.json'));
const stub = {addEventListener(){}, dataset:{}};
const context = vm.createContext({
  assert, data, URLSearchParams, console,
  document:{querySelector:()=>({...stub}),documentElement:stub,addEventListener(){}},
  localStorage:{getItem:()=>null}, location:{hash:'#library'},
  // Suspend the automatic network bootstrap and use the validated snapshots instead.
  fetch:()=>new Promise(()=>{})
});
for(const [,file] of read('index.html').matchAll(/<script src="([\w./-]+\.js)"/g)){
  vm.runInContext(read(file),context,{filename:file});
}
function check(){
  lib=data('library');
  articles=data('abstracts');
  pdfIndex=data('pdfs');
  venues=data('venues');
  citations=data('citations');
  feed=data('radar');
  for(const p of [...lib,...feed.items]){
    p.keys=corpus(p);
    index.set(p.id,p);
  }
  readState();
  const overview=libraryOverview();
  assert(overview.includes('<b>'+lib.length.toLocaleString('zh-CN')+'</b>'));
  assert(overview.includes('<b>'+new Set(lib.map(p=>p.area)).size+'</b>'));
  lib.push({...lib[0],id:'test-increment'});
  assert.notEqual(libraryOverview(),overview);
  lib.pop();
  const questions=new Set();
  for(const [area,,,steps] of routes){
    const guide=guides[area];
    assert(guide&&steps.length>0,area);
    assert.equal(guide.quiz.length,4);
    for(const [id] of guide.quiz){
      assert(!questions.has(id),id);
      questions.add(id);
    }
    const ids=[...steps.map(row=>row[0]),...guide.quiz.map(row=>row[0]),...guide.pair];
    for(const id of ids)assert(index.get(id)?.level,'Unknown paper in '+area+': '+id);
    let last=0;
    for(const [,,...keys] of milestones[area]){
      const year=index.get(keys[0]).date.slice(0,4);
      assert(Number(year)>=last,area);
      last=Number(year);
      for(const id of keys){
        assert.equal(index.get(id)?.area,area,id);
        assert.equal(index.get(id).date.slice(0,4),year,id);
      }
    }
  }
  assert.equal(routes.length,Object.keys(areas).length);
  for(const p of [...lib,...feed.items]){
    const first=pdfIndex[p.id]?.[0];
    const header=readerHeader(p);
    assert.equal(header.includes('class="cover-preview"'),!!first,p.id);
    if(!first)assert.equal(edition(p),'',p.id);
    else{
      assert(edition(p).includes('covers/'+p.id+'.webp'),p.id);
      assert(header.includes(pdfLabel(first)+' · '+first.pages+' 页'),p.id);
      if(first.mode==='external')assert(header.includes('href="'+esc(first.url)+'"'),p.id);
      if(first.kind==='published')assert(!pdfActions(p).startsWith('<button')||first.mode!=='external',p.id);
    }
    assert(header.includes('data-act="read-pdf"'),p.id);
  }
  const sr=index.get('srscientist');
  assert.equal(pdfVersions(sr)[0].kind,'published');
  assert.equal(pdfVersions(sr).find(v=>v.kind==='arxiv').url,'https://arxiv.org/pdf/2510.11661');
  assert(abstractBlock(sr).includes('data-page="6"'));
  const gym=index.get('agentgymrl');
  assert(publicationLinks(gym).includes('https://arxiv.org/abs/2509.08755'));
  assert(pdfActions(gym).includes('正式版 PDF')&&pdfActions(gym).includes('站内读 arXiv'));
  assert(!pdfEvidence(sr,'https://example.org/test#page=6','表 1').includes('data-act'));
  assert.equal(pdfVersions({id:'ax-new',arxiv:'2612.12345'})[0].url,'https://arxiv.org/pdf/2612.12345');
  for(const p of lib){
    const a=articles[p.id];
    const guide=readerGuide(p);
    assert(guide.includes(esc(a.problem))&&guide.includes(esc(a.limit||a.check)),p.id);
    const zh=abstractBlock(p);
    if(a.en){
      assert(zh.includes('lang="zh-CN"')&&zh.includes(esc(a.zh)),p.id);
      assert(abstractBlock(p,'en').includes(esc(a.en)),p.id);
    }else{
      assert(zh.includes('abstract-missing')&&!zh.includes('英文原文'),p.id);
    }
    assert(readerHeader(p).includes(ranks(p)),p.id);
    const entry=card(p);
    assert(entry.includes(ranks(p)),p.id);
    assert.equal(entry.includes('class="edition"'),!!pdfIndex[p.id],p.id);
    assert(bib(p).includes(src(p)),p.id);
    assert(ris(p).includes('TI  - '+p.title),p.id);
    if(p.detail){
      assert(studyData(p).includes('https://'),p.id);
      assert(!studyData(p).includes('undefined'),p.id);
    }
    if(p.kind==='track'||p.kind==='preprint'){
      assert(!grades(p).cas&&!grades(p).ccf,p.id);
    }
    const {incoming,outgoing}=citationRows(p.id);
    for(const [rows,left] of [[incoming,true],[outgoing,false]]){
      for(let pos=0;pos<rows.length;pos+=5){
        const html=branches(rows,left,pos/5);
        const expected=rows.slice(pos,pos+5).map(row=>index.get(row[left?0:1]));
        assert.equal((html.match(/class="ranks"/g)||[]).length,expected.length,p.id);
        for(const other of expected)assert(html.includes(ranks(other)),other.id);
      }
    }
  }
  const find=q=>searchRows(lib,q);
  assert(find('摘要:方程').some(p=>p.id==='srscientist'));
  assert(find('abstract:"scientific equation discovery"').some(p=>p.id==='srscientist'));
  assert.equal(find('https://arxiv.org/pdf/2210.03629v2.pdf')[0].id,'react');
  assert.equal(find('https://arxiv.org/pdf/2406.07496')[0].id,'textgrad');
  assert.equal(find('作者:Yao "ReAct"')[0].id,'react');
  assert.equal(find('https://doi.org/10.1016/j.cja.2026.104607')[0].id,'turboagent');
  assert(find('CFD 多智能体').some(p=>p.id==='turboagent'));
  assert(find('来源:ICML 年份:2026').every(p=>p.venue==='ICML'&&p.date.startsWith('2026')));
  assert(!find('RAG').some(p=>p.id==='copilot'));
  assert(find('rank:CCF A').every(p=>grades(p).ccf==='A'));
  assert(find('中科院 1 区').every(p=>grades(p).cas===1));
  assert(find('CAD -综述').every(p=>p.type!=='综述'));
  console.log('Web checks passed for',lib.length,'papers, both citation columns,',routes.length,'routes and',questions.size,'questions.');
}
vm.runInContext('('+check.toString()+')()',context,{filename:'check-web.cjs'});
