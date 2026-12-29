/* Fast offline checks of the actual browser scripts. No DOM library, requests or credentials. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash}=require('node:crypto');
const {gunzipSync}=require('node:zlib');

const read = name => fs.readFileSync(path.join(__dirname, '..', 'docs', name), 'utf8');
const data = name => JSON.parse(read('data/'+name+'.json'));
function checkLanguagePack(){
  const root=path.join(__dirname,'..','docs/assets/bergamot-0.6/en-zh-v1');
  const hash=buffer=>createHash('sha256').update(buffer).digest('hex');
  const files=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  assert.deepEqual(files.map(f=>f.key),['engine','model','lex','src','trg']);
  let bytes=0;
  for(const group of files){
    const parts=group.files.map(part=>{
      assert.match(part.name,/^[a-z]+(-\d\d)?\.bin$/);
      const content=fs.readFileSync(path.join(root,part.name));
      assert.equal(content.length,part.size);
      assert.equal(hash(content),part.hash,part.name);
      bytes+=content.length;
      return content;
    });
    const raw=gunzipSync(Buffer.concat(parts));
    assert.equal(hash(raw),group.sha256,group.key);
    if(group.key==='engine')assert(WebAssembly.validate(raw));
  }
  console.log('Verified',bytes,'bytes of offline translation assets.');
}
checkLanguagePack();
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
  const viewport={width:600,height:800,transform:[1,0,0,-1,0,800]};
  const run=(x,y,width,str)=>({str,width,height:10,transform:[10,0,0,10,x,800-y]});
  const items=[run(80,60,440,'A full-width title')];
  for(let i=0;i<4;i++){
    // Interleave the two columns in reverse PDF stream order.
    items.push(run(310,100+12*i,225,'Right column line '+i),run(58,100+12*i,224,'Left column line '+i));
  }
  items.push(run(55,148,224,'A control signal on the left.'),run(412,148,122,'E = mc2'));
  const blocks=pdfParagraphs.parse({items},viewport,1);
  const text=blocks.map(b=>b.text).join(' ');
  assert(text.indexOf('Left column line 3')<text.indexOf('Right column line 0'));
  assert(text.includes('A control signal on the left.'));
  assert(blocks.every(b=>!b.text.includes('Left')||!b.text.includes('Right')));
  assert(blocks.some(b=>b.figure&&b.text==='E = mc2'));
  assert.equal(pdfParagraphs.parse({items:[]},viewport,1).length,0);
  const wrap=pdfParagraphs.parse({items:[run(30,120,475,'This is a simula-'),run(30,132,475,'tion of multi-'),run(30,144,475,'agent systems.')]},viewport,1);
  assert.equal(wrap[0].text,'This is a simulation of multi-agent systems.');
  const paragraph=(...lines)=>pdfParagraphs.parse({items:lines.map((s,i)=>run(60,120+i*12,480,s))},viewport,3);
  const prose=paragraph('Surrogate models coupled with high-dimensional optimization',
    'algorithms, such as genetic algorithms (GA) and particle swarm optimization (PSO),',
    'improve the search capability in complex design spaces [3-6].');
  assert.equal(prose.length,1);
  assert.equal(prose[0].kind,'body');
  assert(prose[0].text.includes('optimization algorithms, such as'));
  const section=paragraph('2.1 Generative models for aerodynamic shape design',
    'Generative models are used to generate airfoils','[26].','Joachim et al.',
    'combined a VAE with gated recurrent units (GRUs).');
  assert.equal(section.length,3);
  assert.equal(section[0].kind,'heading');
  assert.equal(section[1].text,'Generative models are used to generate airfoils [26].');
  assert.equal(section[2].text,'Joachim et al. combined a VAE with gated recurrent units (GRUs).');
  assert.equal(section[2].rects.length,2);
  for(const line of ['Algorithm 1: Selection.','Table II. Validation.','Figure 1. Results.','Fig. S2: Flow.']){
    const [caption,body]=paragraph(line,'The following paragraph summarizes the results.');
    assert.equal(caption.kind,'caption');
    assert.equal(body.kind,'body');
  }
  for(const line of ['Algorithms for design','Figuring out the result','Table shows an example']){
    assert.equal(paragraph(line)[0].kind,'body');
  }
  const pageBreak=(a,b)=>{
    const prev=pdfParagraphs.parse({items:[run(60,125,480,'Overview.'),run(60,690,480,a)]},viewport,3);
    const next=pdfParagraphs.parse({items:[run(60,95,480,b),run(60,240,480,'More results.')]},viewport,4);
    const joined=pdfParagraphs.continuation(prev,next);
    if(joined)assert.equal(joined.join(' '),a+' '+b,'Keep each source word exactly once');
    assert.equal(prev.at(-1).text,a);
    assert.equal(next[0].text,b);
    return joined;
  };
  assert.equal(pageBreak('The process moves from experience to a data-driven','approach. Later work builds on this.')[0],
    'The process moves from experience to a data-driven approach.');
  assert.equal(pageBreak('Results are promising. The agents','perform the validation.')[1],'The agents perform the validation.');
  assert.equal(pageBreak('A complete sentence.','another topic. New material.'),undefined);
  assert.equal(pageBreak('An unfinished paragraph','Figure 2. A separate illustration.'),undefined);
  assert.equal(pageBreak('A single fragment','without a clear boundary'),undefined);
  assert.equal(localTranslation.heading('ABSTRACT'),'摘要');
  assert.equal(localTranslation.heading('3.1 Related Work'),'3.1 相关工作');
  assert.equal(localTranslation.heading('An abstract model'),'');
  assert.equal(localTranslation.heading('2.1 Generative models for aerodynamic shape design'),'2.1 用于气动外形设计的生成模型');
  assert.equal(localTranslation.heading('2.2 LLMs and agentic AI in engineering design'),'2.2 工程设计中的大语言模型与智能体 AI');
  assert.equal(localTranslation.heading('2.2 Some methods in engineering design'),'');
  const terms=localTranslation.protect('Wang et al. used Airfoil-GAN with gated recurrent units (GRUs) for airfoil design.');
  assert.equal(terms.restore(terms.input),'Wang 等人 used Airfoil-GAN with 门控循环单元（GRUs） for 翼型 design.');
  assert.equal(terms.restore(terms.input.replace('XQ1','')),undefined);
  assert.equal(terms.restore(terms.input+' XQ1'),undefined);
  assert.equal(terms.restore(terms.input+' XQ99'),undefined);
  assert.equal(localTranslation.protect('This is a legal LLM degree.'),undefined);
  assert.equal(localTranslation.protect('An existing XQ1 and an LLM.'),undefined);
  const names=localTranslation.protect('DiffAirfoil, Airfoil-DDPM and MechRAG');
  assert.equal(names.restore(names.input),'DiffAirfoil, Airfoil-DDPM and MechRAG');
  const cite=localTranslation.chunks('Report pressure [27] and temperature field prediction [29].');
  assert.equal(cite[0].source,'Report pressure [27] and temperature field prediction');
  assert.equal(cite[1].raw,'[29]。');
  assert(!localTranslation.numbersDiffer('0.91 and 1.61% [30]','1.61 ％ 和 0.91 [30]'));
  assert(localTranslation.numbersDiffer('0.91 and 1.61%','0.91 和 1.16%'));
  assert(localTranslation.numbersDiffer('−0.91','0.91'));
  assert(localTranslation.numbersDiffer('8% and 8%','8%'));
  assert(!localTranslation.numbersDiffer('A VAE and an LLM.','变分自编码器与大语言模型。'));
  assert.equal(localTranslation.terminology('An agent','一个代理人'),'一个智能体');
  assert.equal(localTranslation.terminology('Surrogate models and genetic algorithms','代孕模型和基因算法'),'代理模型和遗传算法');
  assert.equal(localTranslation.terminology('A turbomachinery blade','涡轮机械刀片'),'叶轮机械叶片');
  assert.equal(localTranslation.terminology('A razor blade','剃须刀片'),'剃须刀片');
  assert.equal(localTranslation.terminology('Isentropic efficiency and total pressure ratio','占温效率和总压力比'),'等熵效率和总压比');
  assert.equal(localTranslation.terminology('TurboAgent','TurboAgen特'),'TurboAgent');
  assert.equal(localTranslation.chunks('TestAgent: A new study.')[0].raw,'TestAgent：');
  assert.equal(localTranslation.terminology('Forward design and throughflow design','前瞻性设计和穿流设计'),'正向设计和通流设计');
  assert.equal(localTranslation.terminology('Particle swarm optimization (PSO)','（如粒子群优化）（PSO）'),'（如粒子群优化（PSO））');
  assert.equal(localTranslation.chunks('Observed gains [3-6]. More work.')[1].raw,'[3-6]。');
  const chunks=localTranslation.chunks('A long sentence. '.repeat(85)+'See [12, 17] and E = mc2.');
  assert(chunks.filter(c=>c.source).every(c=>c.source.length<=360));
  assert(chunks.some(c=>c.raw==='[12, 17]'));
  assert(chunks.some(c=>c.raw?.includes('E = mc2')));
  assert.equal(localTranslation.portable(),false);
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
  assert.deepEqual(searchRows(lib,'Li','author'),lib.filter(p=>p.authors.some(name=>/\bLi\b/i.test(name))));
  assert(!searchRows(lib,'RAG','abstract').some(p=>p.id==='copilot'));
  assert.equal(find('https://doi.org/10.48550/arXiv.2210.03629')[0].id,'react');
  assert(bib(gym).includes('eprint = {2509.08755}'));
  assert(hasResource(sr,'dual')&&hasResource(sr,'pdf')&&hasResource(sr,'evidence'));
  assert(comparisonData(sr).some(([,v])=>v===articles.srscientist.finding));
  for(const p of lib){
    if(p.articleNumber)assert(ris(p).includes('C7  - '+p.articleNumber));
    assert(!comparisonData(p).flat().join(' ').includes('undefined'));
  }
  console.log('Web checks passed for',lib.length,'papers, both citation columns,',routes.length,'routes and',questions.size,'questions.');
}
vm.runInContext('('+check.toString()+')()',context,{filename:'check-web.cjs'});
