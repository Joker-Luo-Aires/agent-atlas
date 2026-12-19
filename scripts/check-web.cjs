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
  editionIds: Array.from(read('assets/editions.svg').matchAll(/<symbol\s+id="([^"]+)"/g),m=>m[1]),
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
  venues=data('venues');
  citations=data('citations');
  feed=data('radar');
  for(const p of [...lib,...feed.items]){
    p.keys=corpus(p);
    index.set(p.id,p);
  }
  readState();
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
  assert.deepEqual([...editionIds].sort(),Object.keys(areas).sort(),'Expected one illustration per research direction');
  for(const p of feed.items)assert.equal(edition(p),'','Candidates do not have a publication type');
  for(const p of lib){
    const entry=card(p);
    assert(entry.includes(ranks(p)),p.id);
    assert(entry.includes('href="assets/editions.svg#'+p.area+'"'),p.id);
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
  assert.equal(find('https://arxiv.org/pdf/2210.03629v2.pdf')[0].id,'react');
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
