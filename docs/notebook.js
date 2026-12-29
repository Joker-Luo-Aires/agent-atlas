'use strict';

// A portable copy of saved notes only. Never enumerate browser storage or include shelf data.
const notebookActions=(()=>{
 const dialog=document.querySelector('#panel');
 const format='agent-atlas-notes',version=1,maxLength=16000;
 const key=id=>'atlas-note-'+id;
 const isOccupied=id=>noteDrafts.has(id)||!!localStorage.getItem(key(id));
 function message(text){
  const status=dialog.querySelector('[data-notebook-status]');
  if(!status||!dialog.open)return notify(text);
  status.hidden=false;
  status.textContent=text;
 }
 function backup(){
  const drafts=lib.filter(p=>noteDrafts.has(p.id));
  if(drafts.length)return message(`本页有 ${drafts.length} 篇草稿尚未保存。请先处理草稿再备份。导出 Markdown 可保留草稿和本机版本。`);
  try{
   const notes=[];
   for(const {id} of lib){
    const text=localStorage.getItem(key(id));
    if(!text?.trim())continue;
    if(text.length>maxLength)return message('有笔记超过 16000 字，请先导出 Markdown 保留全文。');
    notes.push({id,text});
   }
   if(!notes.length)return message('还没有已保存的笔记。');
   const exportedAt=new Date().toISOString();
   saveFile('Agent-Atlas-notes-'+exportedAt.slice(0,10)+'.json',JSON.stringify({format,version,exportedAt,notes},null,2),'application/json');
   message(`已生成 ${notes.length} 篇笔记的备份。文件含笔记原文，请妥善保管。`);
  }catch{message('无法生成备份，请检查浏览器的本地存储与下载权限。')}
 }
 async function restore(button,rows){
  button.disabled=true;
  button.textContent='正在恢复…';
  dialog.querySelector('[data-notebook=cancel]').disabled=true;
  let added=0,failed=0,busy=0;
  for(const {id,text} of rows){
   try{
    // Use the editor's lock and recheck inside it. A preview cannot reserve empty notes.
    await navigator.locks.request(key(id),{ifAvailable:true},lock=>{
     if(!lock){busy++;return}
     if(isOccupied(id))return;
     localStorage.setItem(key(id),text);
     added++;
    });
   }catch{failed++}
  }
  const skipped=rows.length-added-failed-busy;
  let result=`已恢复 ${added} 篇笔记。`;
  if(skipped)result+=`${skipped} 篇已有新内容，已跳过。`;
  if(busy)result+=`${busy} 篇正在编辑，请稍后重新导入。`;
  if(failed)result+=`${failed} 篇写入失败，请检查本地存储空间与权限后重新导入。`;
  refreshNotebook();
  if(dialog.open&&button.isConnected){notePanel();message(result)}
  else notify(result);
 }
 function preview(data){
  if(data?.format!==format||data.version!==version||!Array.isArray(data.notes))
   return message('文件格式或版本不匹配，请选择 Agent Atlas 导出的笔记 JSON 备份。');
  const ids=new Set(lib.map(p=>p.id)),unique=new Map();
  for(const row of data.notes){
   if(!ids.has(row?.id)||typeof row.text!=='string'||row.text.length>maxLength||!row.text.trim())continue;
   // An ambiguous ID cannot pick a winning version on the user's behalf.
   unique.set(row.id,unique.has(row.id)?null:row.text);
  }
  const valid=[...unique].filter(([,text])=>text!==null);
  const invalid=data.notes.length-valid.length;
  let rows;
  try{rows=valid.filter(([id])=>!isOccupied(id)).map(([id,text])=>({id,text}))}
  catch{return message('无法核对本机笔记，请允许浏览器使用本地存储后重试。')}
  const canWrite=rows.length&&typeof navigator.locks?.request==='function';
  const keep=valid.length-rows.length;
  popup('恢复笔记',`<p>可恢复 <b>${rows.length} 篇笔记</b>。${keep?`保留 ${keep} 篇已有笔记或草稿。`:''}</p>
   ${invalid?`<p>跳过 ${invalid} 条记录。仅接受库内论文的唯一 ID 和不超过 16000 字的非空笔记。</p>`:''}
   <p>只补充空白笔记，不覆盖已有内容，不改动书架。</p>
   ${rows.length&&!canWrite?'<p>当前浏览器无法协调多个标签页的写入，请用新版浏览器在 HTTPS 站点恢复。</p>':''}
   <div class="actions">${canWrite?`<button class="btn primary" data-notebook="confirm">确认恢复 ${rows.length} 篇</button>`:''}
   <button class="btn" data-notebook="cancel">${canWrite?'取消':'返回我的笔记'}</button></div>`);
  if(canWrite)dialog.querySelector('[data-notebook=confirm]').onclick=e=>restore(e.currentTarget,rows);
  dialog.querySelector('[data-notebook=cancel]').focus();
 }
 dialog.addEventListener('click',e=>{
  const action=e.target.closest('[data-notebook]')?.dataset.notebook;
  if(action==='backup')backup();
  if(action==='choose')dialog.querySelector('[data-notebook-file]').click();
  if(action==='cancel')notePanel();
 });
 dialog.addEventListener('change',async e=>{
  const input=e.target;
  if(!input.matches('[data-notebook-file]'))return;
  const file=input.files[0];
  input.value='';
  if(!file)return;
  if(file.size>32*1024*1024)return message('文件超过 32 MB，请选择笔记 JSON 备份。');
  try{
   const bytes=await file.arrayBuffer();
   if(input.isConnected&&dialog.open)preview(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)));
  }catch{if(input.isConnected&&dialog.open)message('无法读取文件，请使用完整的 UTF-8 JSON 备份。')}
 });
 return ()=>`<div class="actions">
  <button class="btn" data-notebook="backup">${ic('download',15)}备份 JSON</button>
  <button class="btn" data-notebook="choose">${ic('upload',15)}恢复备份</button>
  <input type="file" accept=".json,application/json" data-notebook-file aria-label="选择笔记备份" hidden>
 </div><p role="status" data-notebook-status hidden></p>`;
})();
