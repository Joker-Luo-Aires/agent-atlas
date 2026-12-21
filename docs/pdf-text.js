'use strict';
// The catalog and the stand-alone English text page use the same extraction rules.
const paperText=(()=>{
 const base='assets/pdfjs-6.5.438/';
 async function engine(){
  const api=await import('./'+base+'pdf.min.js');
  api.GlobalWorkerOptions.workerSrc=new URL(base+'pdf.worker.min.js',document.baseURI).href;
  return api;
 }
 function open(api,input){
  return api.getDocument({...input,withCredentials:false,useSystemFonts:true,enableXfa:false,isEvalSupported:false,
    wasmUrl:new URL(base+'wasm/',document.baseURI).href});
 }
 function extract(content){
  let str='';
  for(const item of content.items){
   if(!item.str&&!item.hasEOL)continue;
   str+=item.str||'';
   if(item.hasEOL)str+='\n';
  }
  return str.replace(/([a-z])-\n(?=[a-z])/g,'$1').replace(/[ \t]+/g,' ').trim();
 }
 function fill(article,content,query='',blocks){
  if(blocks?.length){
   for(const block of blocks)append(block.text);
   return;
  }
  let paragraph='';
  for(const line of extract(content).split(/\n+/)){
   if(!line.trim())continue;
   paragraph+=(paragraph?' ':'')+line.trim();
   if(paragraph.length>520||/[.!?]$/.test(paragraph)||line.length<32){
    append(paragraph);paragraph='';
   }
  }
  if(paragraph)append(paragraph);
  function append(str){
   const el=document.createElement('p');
   article.append(el);
   if(!query){el.textContent=str;return}
   const lower=str.toLowerCase();
   let pos=0,i;
   while((i=lower.indexOf(query,pos))!==-1){
    const mark=document.createElement('mark');
    el.append(str.slice(pos,i),mark);
    mark.textContent=str.slice(i,i+query.length);
    pos=i+query.length;
   }
   el.append(str.slice(pos));
  }
 }
 // Only look up catalog IDs. The URL never specifies a PDF location.
 async function fullText(){
  const out=document.querySelector('main'),status=document.querySelector('[role=status]');
  let task;
  try{
   const params=new URLSearchParams(location.search);
   const id=params.get('id'),kind=params.get('version');
   const index=await (await fetch('data/pdfs.json',{cache:'no-cache'})).json();
   const v=Object.hasOwn(index,id)&&index[id].find(row=>row.mode==='js'&&row.kind===kind);
   if(!v)throw new Error('Unknown edition');
   const source=document.querySelector('#source');
   source.href=v.url;
   source.textContent=v.kind==='published'?'Published PDF':'arXiv PDF';
   source.hidden=false;
   document.querySelector('#detail').href='./#'+(id.startsWith('ax-')?'radar':'library')+'?id='+encodeURIComponent(id);
   task=open(await engine(),{url:v.url});
   const doc=await task.promise;
   let skipped=0;
   const title=(await doc.getMetadata().catch(()=>null))?.info?.Title;
   if(title&&title.length<320)document.title=document.querySelector('h1').textContent=title;
   for(let i=1;i<=doc.numPages;i++){
    status.textContent=`Reading page ${i} of ${doc.numPages}…`;
    const section=document.createElement('section');
    section.id='page-'+i;
    const label=document.createElement('a');
    label.href=v.url+'#page='+i;
    label.target='_blank';label.rel='noopener noreferrer';
    label.textContent='Page '+i+' ↗';
    section.append(label);
    try{
     const page=await doc.getPage(i);
     fill(section,await page.getTextContent());
     page.cleanup();
    }catch{ /* Keep a working link to the original for an unreadable page. */ }
    if(!section.querySelector('p')){
     skipped++;
     section.append(' No text could be extracted. See the PDF.');
    }
    out.append(section);
    if(location.hash==='#'+section.id)section.scrollIntoView();
   }
   status.textContent=`${doc.numPages} pages · ${skipped?skipped+' without readable text · ':''}Use your browser’s page translation to read in another language.`;
  }catch{
   status.textContent='Unable to load this edition. Please open the original PDF or go back to the paper.';
  }finally{if(task)task.destroy().catch(()=>{})}
 }
 return {engine,open,extract,fill,fullText};
})();
if(document.documentElement.dataset.page==='english-text')paperText.fullText();
