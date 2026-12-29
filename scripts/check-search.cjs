// Exercise the same index, parser, relevance and snippets used in the browser.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..','docs',file),'utf8');
const stub={addEventListener(){},dataset:{}};
const context=vm.createContext({
  assert,console,URL,URLSearchParams,data:name=>JSON.parse(read('data/'+name+'.json')),
  document:{querySelector:()=>({...stub}),documentElement:stub,addEventListener(){}},
  localStorage:{getItem:()=>null},location:{hash:'#library'},fetch:()=>new Promise(()=>{})
});
for(const [,file] of read('index.html').matchAll(/<script src="([\w./-]+\.js)"/g)){
  vm.runInContext(read(file),context,{filename:file});
}

function checkSearch(){
  lib=data('library');
  feed=data('radar');
  venues=data('venues');
  articles=data('abstracts');
  pdfIndex=data('pdfs');
  const all=[...lib,...feed.items];
  for(const p of all){p.keys=corpus(p);index.set(p.id,p)}
  readState();
  const find=(q,scope='')=>searchRows(lib,q,scope);
  const first=(q,id)=>assert.equal(find(q)[0]?.id,id,q);
  first('作者： Yao "ReAct"','react');
  first('arXiv 2210.03629','react');
  first('arXiv:2210.03629v2','react');
  first('https://arxiv.org/html/2210.03629v2#S3','react');
  first('https://doi.org/10.48550/arXiv.2210.03629','react');
  first('DOI 10.1016/j.cja.2026.104607','turboagent');
  first('https://doi.org/10.1016%2Fj.cja.2026.104607?from=search','turboagent');
  first('https://arxiv.org/pdf/2406.07496v1.pdf#page=3','textgrad');
  assert.equal(find('https://doi.org/10.1016/j.cja.2026.1046').length,0);
  assert.equal(find('https://arxiv.org/abs/2210.0362').length,0);
  assert(find('doi:10.1016').some(p=>p.id==='turboagent'));
  assert.equal(find('doi:2210.03629').length,0);
  assert.equal(find('arxiv:10.1016/j.cja.2026.104607').length,0);
  assert.deepEqual(find('作者:Kuttler'),find('author:Küttler'));
  assert(find('作者:Kuttler').some(p=>p.id==='rag'));
  assert.deepEqual(find('Li','author'),lib.filter(p=>p.authors.some(a=>/\bLi\b/i.test(a))));
  assert.deepEqual(find('作者:Yao'),lib.filter(p=>p.authors.some(a=>/\bYao\b/i.test(a))));
  for(const name of ['Yue Li','Shunyu Yao','Heinrich Küttler']){
    assert.deepEqual(find('作者:'+name),find(name,'author'),name);
  }
  first('作者:Shunyu Yao ReAct','react');
  first('作者:Shunyu Yao 2023','react');
  first('author:Shunyu Yao author:Jeffrey Zhao title:ReAct','react');
  first('作者:Shunyu Yao "ReAct"','react');
  assert.deepEqual(find('作者:Yao code'),find('作者:Yao "code"'));
  assert.deepEqual(find('作者:MiniMax Code'),find('MiniMax Code','author'));
  assert(!find('作者:Shunyu Yao -作者:Jeffrey Zhao').some(p=>p.id==='react'));
  assert.equal(find('ReAct 作者:Yao','title')[0].id,'react');
  assert.deepEqual(find('ICML 年份:2026','venue'),find('来源:ICML 年份:2026'));
  assert(find('rank:SCIE').every(p=>grades(p).index==='SCIE'));
  assert(find('CAD -综述').some(p=>p.id==='cadtests'));
  assert(find(articles.turboagent.problem).some(p=>p.id==='turboagent'));
  assert.deepEqual(find('OpenFOAM'),find('"OpenFOAM"'));
  const foam=find('OpenFOAM 多智能体');
  assert(foam.some(p=>p.id==='chatcfd'));
  assert(foam.every(p=>Object.values(p.keys).some(v=>typeof v==='string'&&v.includes('openfoam'))));
  assert.equal(matchedAbstract(index.get('chatcfd'),'OpenFOAM 多智能体').match,'OpenFOAM');
  assert(!find('摘要:RAG').some(p=>p.id==='copilot'));
  const sr=index.get('srscientist');
  const snippet=matchedAbstract(sr,'abstract:"scientific equation discovery"');
  assert.equal(snippet.lang,'en');
  assert.equal(snippet.match.toLowerCase(),'scientific equation discovery');
  assert.equal(matchedAbstract(sr,'scientific equation discovery'),null);
  assert.equal(matchedAbstract(sr,'方程','abstract').lang,'zh-CN');
  for(const p of find('RAG','abstract')){
    assert.equal(matchedAbstract(p,'摘要:RAG').match.toUpperCase(),'RAG');
  }

  const candidate={id:'sample',title:'Planning',authors:['Yue Zhang','Ana Li'],area:'design',
    date:'2025',abstract:'Leveraging a new test. A RAG-enabled workflow for heat transfer.'};
  const paper={...candidate,id:'sample-library',level:1,translation:'研究热传导与散热。'};
  const sameName={...candidate,id:'sample-author',authors:['Yue Li']};
  const metadata={...paper,id:'metadata',title:'Model',summary:'Planning for heat transfer',abstract:''};
  const specific={...paper,id:'specific',abstract:'Solving the problem in OpenFOAM.'};
  const acronyms={...paper,id:'acronyms',abstract:'CADBench, ChatCFD, LLMs and CoT.'};
  const general={...paper,id:'general',title:'CFD',authors:['Ling Yue'],abstract:'Organizing answers while leveraging rapid learning.'};
  for(const p of [candidate,paper,sameName,metadata,specific,acronyms,general])p.keys=corpus(p);
  const pair=[paper,candidate];
  const people=[...pair,sameName];
  assert.deepEqual(searchRows(people,'Yue Li','author'),[sameName]);
  assert.deepEqual(searchRows(people,'作者:Yue Li'),[sameName]);
  assert.deepEqual(searchRows(people,'author:"Yue Li"'),[sameName]);
  assert.deepEqual(searchRows(people,'作者:Yue Li Planning'),[sameName]);
  assert.deepEqual(searchRows(people,'Planning -作者:Yue Li'),pair);
  assert.equal(searchRows(pair,'作者:Yue 作者:Li').length,2);
  assert.deepEqual(searchRows(pair,'"heat transfer"'),pair);
  assert.deepEqual(searchRows(pair,'"heat transfer"','abstract'),pair);
  assert.deepEqual(searchRows(pair,'热传导'),[paper]);
  assert.deepEqual(searchRows(pair,'Planning -热传导'),[candidate]);
  assert.deepEqual(searchRows([...pair,metadata],'Planning "heat transfer"'),[metadata,...pair]);
  assert.equal(matchedAbstract(metadata,'Planning "heat transfer"'),null);
  assert.equal(matchedAbstract(paper,'热传导').lang,'zh-CN');
  const hit=matchedAbstract(paper,'Planning "heat transfer"');
  assert.equal(hit.lang,'en');
  assert.equal(paper.abstract.slice(hit.from,hit.to),'heat transfer');
  assert.deepEqual(searchRows([specific,general],'OpenFOAM'),[specific]);
  assert.deepEqual(searchRows([specific,general],'CFD'),[general,specific]);
  assert.deepEqual(searchRows([specific,general],'"CFD"'),[general]);
  assert.equal(matchedAbstract(specific,'CFD').match,'OpenFOAM');
  for(const word of ['GAN','SWE','RAG','API','Li']){
    assert(!searchRows([general],word).length,word);
    assert.equal(matchedAbstract(general,word),null);
  }
  for(const word of ['CAD','CFD','LLM','CoT']){
    assert.deepEqual(searchRows([acronyms],word),[acronyms]);
    assert.equal(matchedAbstract(acronyms,word).match,word);
  }
  assert.equal(matchedAbstract(candidate,'RAG').match,'RAG');
  assert.equal(matchedAbstract(candidate,'Planning -摘要:air'),null);
  assert.equal(watched(candidate,['"heat transfer"','作者:Liu']).length,1);
  assert.equal(searchRows([candidate],'L3').length,0);
  s.q='heat transfer';s.scope='title';
  assert.deepEqual(results(pair),[]);
  assert.deepEqual(searchRows(pair,s.q),pair); // Quick find ignores the library dropdown.
  s.q='';s.scope='';
  const dates=['2025','2025-06','2025-01-02','2024','2025-06-03','2025-06-01'].map(date=>({...paper,date}));
  s.sort='old';
  assert.deepEqual(results(dates).map(p=>p.date),['2024','2025-01-02','2025-06-01','2025-06-03','2025-06','2025']);
  s.sort='new';
  assert.deepEqual(results(dates).map(p=>p.date),['2025-06-03','2025-06-01','2025-06','2025-01-02','2025','2024']);

  let n=0;
  for(const p of all){
    // Duplicate titles and shared proceedings pages may legitimately retrieve multiple papers.
    assert(searchRows([p],p.title,'title').includes(p),p.title);
    for(const author of p.authors){
      assert(searchRows([p],author,'author').includes(p),author);
      assert(searchRows([p],'作者:'+author).includes(p),author);
    }
    const links=[p.doi,p.edition,articles[p.id]?.url,...pdfVersions(p).map(v=>v.url)].filter(Boolean);
    for(const url of links){
      assert(searchRows(all,url).includes(p),p.id+' '+url);
      n++;
    }
  }
  console.log('Search checks passed for',lib.length,'library papers,',feed.items.length,'candidates and',n,'identifiers and links.');
}
vm.runInContext('('+checkSearch.toString()+')()',context,{filename:'check-search.cjs'});
