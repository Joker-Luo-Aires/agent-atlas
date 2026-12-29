// Test the production export functions against the catalog without touching the network.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..','docs',file),'utf8');
const stub={addEventListener(){},dataset:{}};
const ctx=vm.createContext({
  assert,console,URLSearchParams,data:name=>JSON.parse(read('data/'+name+'.json')),
  document:{querySelector:()=>({...stub}),documentElement:stub,addEventListener(){}},
  localStorage:{getItem:key=>key.startsWith('atlas-note-')?'PRIVATE_NOTE':null},
  location:{hash:'#library'},fetch:()=>new Promise(()=>{})
});
for(const [,file] of read('index.html').matchAll(/<script src="([\w./-]+\.js)"/g)){
  vm.runInContext(read(file),ctx,{filename:file});
}
function verify(){
  lib=data('library');
  feed=data('radar');
  articles=data('abstracts');
  pdfIndex=data('pdfs');
  const papers=[...lib,...feed.items],keys=new Set();
  let file;
  saveFile=(name,body)=>{file={name,body}};
  for(const p of papers){
    index.set(p.id,p);
    const b=bib(p),r=ris(p),m=toMarkdown(p,false),aid=arxivId(p);
    const key=b.match(/^@\w+\{([a-z0-9]+),/i)?.[1];
    assert(key&&!keys.has(key),p.id);
    keys.add(key);
    for(const text of [b,r,m]){
      assert(text.includes(src(p)),p.id);
      if(p.doi)assert(text.includes(p.doi),p.id);
      if(aid)assert(text.includes(aid),p.id);
      assert.doesNotMatch(text,/PRIVATE_NOTE|https?:\/\/[^\s]*\/undefined|\[undefined\]/);
    }
    assert.equal((r.match(/^AU  - /gm)||[]).length,p.authors.length,p.id);
    if(p.articleNumber){
      assert(r.includes('C7  - '+p.articleNumber),p.id);
      if(!p.pages)assert.doesNotMatch(r,/^SP  - /m);
      assert(b.includes('eid = {'+p.articleNumber+'}'),p.id);
    }
    if(['track','conference'].includes(kind(p))){
      assert.match(r,/^TY  - CPAPER\r\n/);
      assert.match(b,/^@inproceedings/);
    }
    if(p.level){
      const a=articles[p.id];
      for(const value of [a.problem,a.finding,a.limit||a.check,a.url])if(value)assert(m.includes(value),p.id);
      for(const [,url] of a.evidence?.links||[])assert(m.includes(url),p.id);
      if(p.detail)assert(m.includes(evidenceUrl(p)),p.id);
    }else assert.match(m,/雷达候选/);
  }
  const example=index.get('agentgymrl');
  assert(bib(example).includes('eprint = {2509.08755}'));
  assert(bib(index.get('minimax-code')).includes('author = {{MiniMax Code} and '));
  const odd={...example,title:'A & B #1_ $5 10% {test}\nER  - ',pages:'9–12'};
  assert(bib(odd).includes('A \\& B \\#1\\_ \\$5 10\\% \\{test\\}'));
  assert(ris(odd).includes('SP  - 9\r\nEP  - 12\r\n'));
  assert.equal(ris(odd).match(/^ER  - /gm).length,1);
  exportRows(papers,'bib');
  assert.equal(file.body,papers.map(bib).join('\n\n')+'\n');
  exportRows(papers,'ris');
  assert(!file.body.replaceAll('\r\n','').includes('\n'));
  assert.equal(file.body.match(/^ER  - /gm).length,papers.length);
  exportRows(papers,'md');
  assert.equal(file.body.match(/^## /gm).length,papers.length);
  assert(!file.body.includes('PRIVATE_NOTE'));
  exportRows([example],'notes');
  assert(file.body.includes('PRIVATE_NOTE'));
  for(const [area,g] of Object.entries(guides)){
    exportComparison(area);
    assert.equal(file.name,'Agent-Atlas-compare.md');
    for(const id of g.pair)assert(file.body.includes(src(index.get(id))),id);
    assert(!file.body.includes('PRIVATE_NOTE'));
  }
  console.log('Export checks passed for',lib.length,'catalog papers and',feed.items.length,'radar candidates.');
}
vm.runInContext('('+verify.toString()+')()',ctx);
