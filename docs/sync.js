'use strict';
// The owner explicitly enables writes. Credentials live in memory for this page only.
const shelfSync=(()=>{
 const owner='Joker-Luo-Aires',account=233383916;
 const repo=owner+'/agent-atlas';
 const branch='bookshelf';
 const api='https://api.github.com';
 const file='/repos/'+repo+'/contents/shelf.json';
 const publicLink='https://github.com/'+repo+'/blob/'+branch+'/shelf.json';
 const createLink='https://github.com/settings/personal-access-tokens/new?name=Agent%20Atlas&target_name='+owner+'&contents=write';
 const storageKey='shelf-changes-v1';
 let credential='',busy=false,dirty=false,generation=0,last='',error='',timer;
 let following=false,lastPull=0;
 let local={};
 const valid=(id,v)=>/^[a-z0-9-]+$/.test(id)&&v&&(v.state===null||states.includes(v.state))&&typeof v.updated==='string'&&Number.isFinite(Date.parse(v.updated));
 function readChanges(){
  try{
   const entries=Object.entries(JSON.parse(read(storageKey,'{}')));
   return Object.fromEntries(entries.filter(([id,v])=>valid(id,v)&&index.get(id)?.level))
  }catch{return {}}
 }
 function storeLocal(){
  save(storageKey,JSON.stringify(local));
  save('shelf',JSON.stringify([...shelf]));
 }
 function update(id){
  const stamp=Math.max(Date.now(),(Date.parse(local[id]?.updated)||0)+1);
  local[id]={state:shelf.get(id)||null,updated:new Date(stamp).toISOString()};
  save(storageKey,JSON.stringify(local));
  if(!credential&&!busy)return;
  dirty=true;
  if(!credential)return;
  showState();
  clearTimeout(timer);
  timer=setTimeout(()=>run(),850);
 }
 function banner(){
  const active=!!credential;
  const msg=error|| (busy?'正在核对云端记录…':dirty&&active?'更改等待同步':active?'已连接 · 更改自动同步':following?'自动读取中 · 本机修改不会上传':'当前使用本机书架');
  const status=last?' · '+last:'';
  return `<section class="sync-bar">
  <div>${ic(active?'refresh-cw':'globe',20)}<div><strong role="status" class="${error?'sync-error':''}">${esc(msg+status)}</strong>
  <p>${active?'刷新或关闭此页后需重新授权。':'写入仅对仓库所有者开放。'}${ext(publicLink,'公开记录')}</p>
  ${active?'':`<label class="follow-shelf"><input type="checkbox" data-follow ${following?'checked':''} ${busy?'disabled':''}>在这台设备上自动读取公开书架</label>`}</div></div>
  <div>${active?`<button class="btn" data-act="sync-stop">断开</button><button class="btn primary" data-act="sync-now" ${busy?'disabled':''}>立即同步</button>`:
  `<button class="btn" data-act="sync-pull" ${busy?'disabled':''}>合并公开书架</button><button class="btn primary" data-act="sync-connect" ${busy?'disabled':''}>${ic('refresh-cw',15)}连接 GitHub</button>`}</div></section>`
 }
 function showState(){
  const el=$('.sync-bar');
  if(el)el.outerHTML=banner()
 }
 function connect(){
  if(!(location.hostname==='joker-luo-aires.github.io'&&location.protocol==='https:'&&location.pathname.startsWith('/agent-atlas/'))&&!['127.0.0.1','localhost'].includes(location.hostname)){
   return popup('连接 GitHub','<p>为保护令牌，请在 Agent Atlas 的正式站点连接。</p>'+ext('https://joker-luo-aires.github.io/agent-atlas/#shelf','前往书架','btn'))
  }
  popup('连接 GitHub · 自动同步',`<div class="standards sync-form">
  <p>仅限 ${owner}。将合并本机和云端书架，之后自动同步收藏、阅读状态和移除操作。同一篇论文按最近修改时间合并。</p>
  <p class="notice"><b>书架完全公开。</b>论文编号、进度和更新时间会写入本仓库的 ${branch} 分支，移除后仍会保留 Git 历史。</p>
  <ol><li>${ext(createLink,'在 GitHub 创建细粒度令牌')}，选择短有效期。</li>
  <li>在 <b>Only select repositories</b> 只选 <b>agent-atlas</b>。将 <b>Contents</b> 设为 <b>Read and write</b>，保留默认的 Metadata，无需其他权限。</li>
  <li>点击 Generate token，将令牌粘贴到下方。令牌有仓库内容写权限，请妥善保管。</li></ol>
  <label>GitHub 细粒度令牌<input id="sync-key" type="password" spellcheck="false" autocomplete="off" autocapitalize="none" placeholder="github_pat_…"></label>
  <p>令牌只在当前页面内存中使用，仅发往 GitHub API。刷新、关页或断开后需重新输入。切勿发到聊天或提交到仓库。</p>
  <button class="btn primary" data-act="sync-start">连接并同步公开书架</button>
  <div role="status" class="paper-status"></div></div>`)
 }
 async function request(path,token,payload){
  const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
  if(token)headers.Authorization='Bearer '+token;
  const opts={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers,signal:AbortSignal.timeout(18000)};
  if(payload){
   headers['Content-Type']='application/json';
   opts.method='PUT';opts.body=JSON.stringify(payload)
  }
  const res=await fetch(api+path,opts);
  if(!res.ok)throw Object.assign(new Error('GitHub API'),{status:res.status});
  return res.json();
 }
 const decode=body=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body),c=>c.charCodeAt(0))));
 const encode=body=>{
  const bytes=new TextEncoder().encode(JSON.stringify(body,null,2)+'\n');
  return btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''))
 };
 function parse(fileData){
  try{
   const data=decode(fileData.content);
   if(!fileData.sha||data.version!==1||!data.books||Array.isArray(data.books)||typeof data.books!=='object')throw Error();
   for(const [id,entry] of Object.entries(data.books))if(!valid(id,entry))throw Error();
   return data.books
  }catch{throw {status:'format'}}
 }
 function merge(remote){
  const books={...remote};
  let changed=false;
  for(const [id,entry] of Object.entries(local)){
   const existing=remote[id];
   if(!existing&&entry.state===null)continue;
   // Legacy bookmarks have no reliable timestamp. Keep the more advanced state,
   // but never revive an explicit removal from another computer.
   const legacy=entry.updated==='1970-01-01T00:00:00.000Z';
   if(existing&&(legacy?(!existing.state||states.indexOf(existing.state)>=states.indexOf(entry.state)):Date.parse(existing.updated)>=Date.parse(entry.updated)))continue;
   books[id]=legacy?{state:entry.state,updated:new Date().toISOString()}:entry;
   changed=true;
  }
  return {books,changed}
 }
 function apply(books){
  const prev=JSON.stringify([...shelf]);
  for(const [id,v] of Object.entries(books)){
   if(!index.get(id)?.level)continue;
   if(local[id]&&Date.parse(v.updated)<Date.parse(local[id].updated))continue;
   local[id]={state:v.state,updated:v.updated};
   if(v.state)shelf.set(id,v.state);else shelf.delete(id)
  }
  if(JSON.stringify(local)!==read(storageKey,'{}'))storeLocal();
  if(prev===JSON.stringify([...shelf]))return;
  renderContent();
  if(paper.open&&index.get(s.id)?.level){
   const scroll=paper.scrollTop;
   detail(index.get(s.id));paper.scrollTop=scroll
  }
 }
 const messages={
  401:'令牌无效或已过期，请重新连接',
  403:'请检查 API 限额和此仓库的 Contents 读写权限',
  404:'无法读取书架，请核对仓库权限和分支',
  409:'其他设备也在更新，请稍后重试',
  422:'写入冲突或权限不足，请核对后重试',
  429:'GitHub 请求过多，请稍后重试',
  owner:'请使用仓库所有者的细粒度令牌',
  format:'云端文件格式异常，已停止写入'
 };
 async function run(candidate='',silent=false){
  if(busy)return;
  const token=candidate||credential;
  const session=generation;
  const cancelled=()=>generation!==session;
  busy=true;error='';showState();
  try{
   if(candidate){
    const user=await request('/user',candidate);
    if(user.id!==account)throw {status:'owner'};
    if(cancelled())return
   }
   for(let attempt=0;attempt<3;attempt++){
    const snapshot=await request(file+'?ref='+branch,token);
    if(cancelled())return;
    const {books,changed}=merge(parse(snapshot));
    if(token)dirty=false;
    if(token&&changed){
     try{
      await request(file,token,{branch,message:'Sync reading shelf',sha:snapshot.sha,content:encode({version:1,books})});
     }catch(err){
      if([409,422].includes(err.status)&&attempt<2&&!cancelled())continue;
      throw err
     }
    }
    if(cancelled())return;
    if(candidate)credential=candidate;
    apply(books);
    last=(token?'同步于 ':'合并于 ')+new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
    lastPull=Date.now();
    if(!silent&&(candidate||!token))toast(token?'已连接 GitHub，自动同步已开启':'已合并到本机，未写入公开书架');
    break
   }
  }catch(err){
   if(cancelled())return;
   if(err.status===401)credential='';
   last='';
   error=messages[err.status]||'同步失败，已保留本机记录，请检查网络后重试';
   if(!silent||isShelf())toast(error);
  }finally{
   busy=false;showState();
   if(credential&&dirty&&!error&&!cancelled())setTimeout(()=>{if(credential&&!cancelled()&&dirty)run()},500)
  }
 }
 function act(action){
  if(action==='sync-connect')return connect();
  if(action==='sync-start'){
   if(busy)return notify('正在读取书架，请稍后再连接');
   const input=$('#sync-key'),token=input.value.trim();
   if(!/^github_pat_[\w]+$/.test(token))return notify('请输入有效的 GitHub 细粒度令牌');
   input.value='';closePanel();return run(token)
  }
  if(action==='sync-stop'){
   generation++;credential='';clearTimeout(timer);last='';error='';dirty=false;
   showState();toast('已断开连接，本机书架已保留');return
  }
  if(action==='sync-now'||action==='sync-pull')return run();
 }
 function start(){
  following=read('shelf-follow')==='yes';
  local=readChanges();
  for(const [id,state] of shelf)if(!local[id])local[id]={state,updated:new Date(0).toISOString()};
  panel.addEventListener('close',()=>{if($('#sync-key'))$('#sync-key').value=''});
  document.addEventListener('change',e=>{
   if(!e.target.matches('[data-follow]'))return;
   following=e.target.checked;
   save('shelf-follow',following?'yes':'no');
   if(following)run();
   else showState()
  });
  const refresh=()=>{
   if(document.hidden||busy)return;
   if(credential){if(!dirty||error)run()}
   else if(following&&Date.now()-lastPull>=120000)run('',true)
  };
  if(following)refresh();
  window.addEventListener('focus',refresh);
  window.addEventListener('online',refresh);
  window.addEventListener('storage',event=>{
   if(event.key==='atlas-'+storageKey)apply(readChanges())
  });
  setInterval(refresh,120000)
 }
 return {start,act,update,banner}
})();
const {start:startSync,act:syncAction,update:queueShelf,banner:shelfBanner}=shelfSync;
