import {VERSION,createSession,issue,callNext,finish,called,waiting,metrics,demo,readState,csv,formatDuration} from './model.js';
const KEY='queuekit.workspace.v1';
const $=s=>document.querySelector(s);const main=$('#main'),dlg=$('#dialog');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nav=[['desk','Desk'],['display','Display'],['history','History & export'],['sessions','Sessions'],['guide','Overview']];
const newNow=()=>new Date().toISOString();
let state,storageFault='',lastToken='',toastTimer,installPrompt,focusBefore;
try{const raw=localStorage.getItem(KEY);state=readState(raw);if(raw&&!state)storageFault='Stored state could not be read. It has not been overwritten; this session is in memory only.';}catch{storageFault='Local browser storage is unavailable. Session data is in memory only.';}
if(!state)state=demo();
const active=()=>state.sessions.find(s=>s.id===state.activeId);
const route=()=>nav.some(x=>x[0]===location.hash.slice(1))?location.hash.slice(1):'desk';
function persist(){if(storageFault)return false;try{localStorage.setItem(KEY,JSON.stringify(state));return true}catch{storageFault='Storage could not be saved. Export a report before closing this page.';return false}}
function replace(s){state={...state,sessions:state.sessions.map(old=>old.id===s.id?s:old)};return persist();}
function sync(){if(storageFault)return;try{const raw=localStorage.getItem(KEY);if(raw){const latest=readState(raw);if(latest)state=latest;else storageFault='Stored state became invalid. Further edits stay in memory; existing storage was preserved.';}}catch{storageFault='Storage unavailable. Edits remain in memory.'}}
function toast(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,4000)}
function goto(id){if(route()===id){render();return;}location.hash=id;}
const time=s=>s?new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',second:'2-digit'}).format(new Date(s)):'—';
const fullTime=s=>new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(s));
function hero(k,h,p,action='',meta=''){return '<section class="hero"><div><div class="eyebrow">'+esc(k)+'</div><h1>'+esc(h)+'</h1><p>'+esc(p)+'</p>'+meta+'</div><div class="hero-right">'+action+'</div></section>';}
function stat(label,num,desc,cls=''){return '<div class="stat '+cls+'"><span class="label">'+esc(label)+'</span><strong>'+esc(num)+'</strong><small>'+esc(desc)+'</small></div>';}
function meta(s){return '<div class="meta">'+(s.demo?'<span class="demo">SYNTHETIC DEMO</span>':'<span class="demo">YOUR SESSION</span>')+'<span>Started '+esc(fullTime(s.createdAt))+'</span><span>· '+s.lanes.length+' desks</span></div>'}
function desk(s){
 const m=metrics(s);
 return hero('01 / SERVICE WORKBENCH',s.name,'Issue anonymous tokens, call the next guest and record the outcome. No attendee details required.','<a class="btn secondary" href="#display">▣ Display mode</a><a class="btn primary" href="#history">↓ Desk report</a>',meta(s))+
 '<div class="stats" aria-label="Queue statistics">'+stat('Waiting',m.waiting,'Across all desks','hot')+stat('Now called',m.called,'In progress')+stat('Served',m.served,'Completed tokens')+stat('Avg. service',formatDuration(m.avgServiceSeconds),m.serviceSamples+' served sample'+(m.serviceSamples===1?'':'s'))+'</div>'+
 (lastToken?'<section class="ticket-card" aria-live="polite"><div><div class="label">LAST ISSUED / TELL THE GUEST</div><strong class="ticket">'+esc(lastToken)+'</strong><p>Token only. No names or phone numbers.</p></div><button class="btn secondary" data-action="copy-token">Copy token</button></section>':'')+
 '<div class="section-head"><h2>Service desks</h2><p>Call in order · one active token per desk</p></div><div class="lanes">'+s.lanes.map(l=>{
  const current=called(s,l.id),queue=waiting(s,l.id),m=metrics(s,l.id);
  return '<section class="lane"><header class="lane-header"><div class="lane-name"><span class="lane-id">'+esc(l.id)+'</span><div><h3>'+esc(l.name)+'</h3><p class="caption">'+queue.length+' waiting · '+m.served+' served</p></div></div><button class="btn primary" data-action="issue" data-lane="'+l.id+'" aria-label="Issue token — '+esc(l.name)+'">＋ Issue</button></header><div class="called-card '+(current?'':'idle')+'"><div class="label">'+(current?'NOW CALLED':'READY FOR NEXT')+'</div><strong class="called-code">'+esc(current?.code||'—')+'</strong><p>'+(current?'Called '+esc(time(current.calledAt)):'No token currently active.')+'</p>'+(current?'<div class="action-pair"><button class="btn peach" data-action="finish" data-code="'+esc(current.code)+'" data-status="served" aria-label="Mark '+esc(current.code)+' served">✓ Served</button><button class="btn danger" data-action="finish" data-code="'+esc(current.code)+'" data-status="no-show" aria-label="Mark '+esc(current.code)+' no-show">No-show</button></div>':'<button class="btn primary" data-action="call" data-lane="'+l.id+'" '+(queue.length?'':'disabled')+' aria-label="Call next — '+esc(l.name)+'">Call next →</button>')+'</div><div class="wait-list"><div class="line-title"><span>Waiting list</span><span>'+queue.length+'</span></div>'+
 (queue.length?queue.slice(0,5).map((t,i)=>'<div class="queue-row"><strong>'+esc(t.code)+'</strong><span>'+(i===0?'Next in line':esc(time(t.issuedAt)))+'</span></div>').join(''):'<div class="empty">No issued tokens here. Press Issue to begin.</div>')+
 (queue.length>5?'<div class="more">+'+(queue.length-5)+' more waiting</div>':'')+
 '</div></section>';
 }).join('')+'</div><p class="notes">Use one operator tab. Tokens are sequential within each desk and are never reused during this session. Use Display mode on the same device to show called and next tokens. No predicted wait times.</p>';
}
function display(s){
 return hero('02 / PUBLIC BOARD','Now serving','Anonymous numbers only. This board reads the current session on this device. It does not sync across devices.','<a class="btn secondary" href="#desk">← Operator desk</a><button class="btn primary" data-action="fullscreen">Full screen</button>',meta(s))+
 '<section class="display-page" id="display"><div class="display-title"><div><h2>'+esc(s.name)+'</h2><p>When your token appears, proceed to the labeled service desk.</p></div><span class="demo">'+(s.demo?'SYNTHETIC DEMO':'LOCAL BOARD')+'</span></div><div class="display-lanes" aria-live="polite">'+s.lanes.map(l=>{
 const c=called(s,l.id),q=waiting(s,l.id);return '<section class="display-lane"><h3>'+esc(l.name)+' / '+l.id+'</h3><span class="label">'+(c?'NOW CALLED':'DESK AVAILABLE')+'</span><strong class="display-code '+(c?'active':'')+'">'+esc(c?.code||'—')+'</strong><div class="display-next"><span>Next in line</span><strong>'+esc(q[0]?.code||'—')+'</strong></div><p>'+q.length+' waiting</p></section>';
 }).join('')+'</div><p>Single-device display · No identifying information or estimated waits.</p></section>';
}
function history(s){
 const m=metrics(s);
 return hero('03 / OUTCOMES','Desk history & export','See the recorded lifecycle of anonymous tokens and export aggregate counts by service desk.','<button class="btn primary" data-action="csv">↓ Aggregate CSV</button>','<div class="meta"><strong>'+esc(s.name)+'</strong></div>'+meta(s))+
 '<div class="stats">'+stat('Issued',m.issued,'All issued tokens')+stat('No-show',m.noShow,'Called, then marked absent')+stat('Mean service',formatDuration(m.avgServiceSeconds),m.serviceSamples+' served sample'+(m.serviceSamples!==1?'s':''))+stat('Mean wait',formatDuration(m.avgWaitSeconds),m.waitSamples+' served sample'+(m.waitSamples!==1?'s':''))+'</div>'+
 '<div class="history-split"><section class="panel"><h2>Desk summary</h2><p>Service: call to completion. Wait: issue to call. Both use <strong>served</strong> tokens and actual device timestamps only. No-shows and open tokens are excluded from means.</p><div class="table-shell" role="region" aria-label="Desk statistics table" tabindex="0"><table><thead><tr><th>Desk</th><th>Issued</th><th>Served</th><th>Wait</th><th>Service</th></tr></thead><tbody>'+s.lanes.map(l=>{const x=metrics(s,l.id);return '<tr><td>'+esc(l.name)+'</td><td>'+x.issued+'</td><td>'+x.served+'</td><td>'+esc(formatDuration(x.avgWaitSeconds))+'</td><td>'+esc(formatDuration(x.avgServiceSeconds))+'</td></tr>'}).join('')+'</tbody></table></div></section>'+
 '<section class="panel"><h2>Recent tokens</h2><p>Most recent 50 of '+m.issued+' tokens. Export includes only aggregates, not per-token history.</p>'+(m.issued?'<div class="table-shell" role="region" aria-label="Recent tokens table" tabindex="0"><table><thead><tr><th>Token</th><th>Status</th><th>Issued</th><th>Called</th><th>Closed</th></tr></thead><tbody>'+s.tickets.slice(-50).reverse().map(t=>'<tr><td>'+esc(t.code)+'</td><td><span class="status '+t.status+'">'+t.status+'</span></td><td>'+esc(time(t.issuedAt))+'</td><td>'+esc(time(t.calledAt))+'</td><td>'+esc(time(t.closedAt))+'</td></tr>').join('')+'</tbody></table></div>':'<div class="empty">No tokens yet. Return to the desk to issue your first one.</div>')+'</section></div>';
}
function sessions(){
 return hero('04 / WORKSPACES','Your local sessions','Create a fresh queue without overwriting earlier sessions. No account or cloud synchronization.','<button class="btn primary" data-action="new">＋ New session</button>')+
 '<div class="sessions">'+state.sessions.map(s=>{const m=metrics(s);return '<section class="panel session-tile '+(s.id===state.activeId?'active':'')+'"><div><h2>'+esc(s.name)+' '+(s.demo?'<span class="demo">DEMO</span>':'')+'</h2><p>'+esc(fullTime(s.createdAt))+' · '+s.lanes.length+' desks · '+m.issued+' tokens · '+m.served+' served</p></div><button class="btn '+(s.id===state.activeId?'primary':'secondary')+'" data-action="switch" data-id="'+esc(s.id)+'">'+(s.id===state.activeId?'Continue':'Open session')+' →</button></section>';}).join('')+'</div>';
}
function guide(){return hero('05 / GUIDE','A queue, without the roster.','For small event help desks, campus societies and local communities. QueueKit is a small single-device workflow, not a commercial multi-location queue system.')+'<div class="guide-grid">'+[
['01','Start a session','Choose a general session title and 1–6 desks. No names, emails or attendee accounts.'],
['02','Issue and call','Issue sequential tokens, tell the guest their token, then call the next one in order. Complete a called token as served or no-show.'],
['03','Show the board','Open Display mode on this device. Full screen makes called tokens large and readable; exit full screen to use the operator desk again.'],
['04','Review actual times','History calculates averages from completed served tokens only, and shows sample counts. Download aggregate rows as CSV. No estimated times.'],
['05','Work offline','After one successful app-shell cache, reopen offline. Browser storage is origin/device specific. A browser may offer Install or Add to Home Screen.'],
['06','Respect limits','Use a single operator tab. Switching sessions never erases the old one. Closing the browser or clearing storage may lose unsaved/session data; export first.']
].map(([n,t,p])=>'<section class="panel"><span class="step">'+n+' / GUIDE</span><h2>'+esc(t)+'</h2><p>'+esc(p)+'</p></section>').join('')+'</div><div class="notes"><button class="btn secondary" data-action="install">Install app / help</button></div>'}
function render(){const r=route(),s=active();$('#nav').innerHTML=nav.map(([id,t])=>'<a href="#'+id+'" aria-current="'+(r===id?'page':'false')+'">'+t+'</a>').join('');main.innerHTML=(storageFault?'<div class="error" role="alert">'+esc(storageFault)+'</div>':'')+({desk,display,history,sessions,guide}[r])(s)}
function menu(open){$('#nav').classList.toggle('open',open);$('#menu').setAttribute('aria-expanded',String(open))}
function newDialog(){focusBefore=document.activeElement;dlg.innerHTML='<div class="dlg-head"><div><div class="eyebrow">NEW LOCAL WORKSPACE</div><h2 id="dialog-title">Start a queue session</h2><p>Existing sessions remain saved. Use a generic event/service title, never attendee details.</p></div><button class="btn secondary" data-action="close" aria-label="Close dialog">×</button></div><form id="new-form"><div id="form-error" class="error" role="alert" hidden></div><div class="field"><label for="sessionName">Session name</label><input id="sessionName" name="sessionName" maxlength="80" required placeholder="e.g. Workshop help desk"></div><div class="field"><label for="laneNames">Desk names (one per line)</label><textarea id="laneNames" name="laneNames" maxlength="300" required placeholder="Registration&#10;Project help">Registration&#10;Project help</textarea><small>1–6 distinct categories. Queue prefixes A–F are assigned automatically.</small></div><div class="dlg-actions"><button type="button" class="btn secondary" data-action="close">Cancel</button><button class="btn primary" type="submit">Create session</button></div></form>';dlg.showModal();}
function exportCsv(s){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([csv(s)],{type:'text/csv;charset=utf-8'}));a.href=url;a.download='queuekit-'+(s.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').slice(0,60)||'report')+'-summary.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);toast('Aggregate CSV downloaded.');}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-action]');if(!b||b.disabled)return;const a=b.dataset.action;
 try{
 if(a==='new')newDialog();
 else if(a==='close')dlg.close();
 else if(a==='copy-token'){if(!lastToken)return;try{await navigator.clipboard.writeText(lastToken);toast('Copied '+lastToken);}catch{toast('Copy is unavailable here. Token: '+lastToken);}}
 else if(a==='fullscreen'){const el=$('#display');if(el.requestFullscreen)await el.requestFullscreen();else toast('Fullscreen not supported. Use the browser display controls.');}
 else if(a==='install'){if(installPrompt){await installPrompt.prompt();installPrompt=null;}else toast('Use browser menu → Install app / Add to Home Screen if available.');}
 else{sync();const s=active();let next,token,saved;
  if(a==='issue'){[next,token]=issue(s,b.dataset.lane,newNow());lastToken=token.code;saved=replace(next);render();toast(saved?'Issued '+token.code:'Issued '+token.code+' in memory.');}
  else if(a==='call'){[next,token]=callNext(s,b.dataset.lane,newNow());saved=replace(next);render();toast(saved?'Now called: '+token.code:'Called '+token.code+' in memory.');}
  else if(a==='finish'){saved=replace(finish(s,b.dataset.code,b.dataset.status,newNow()));render();toast((saved?'Recorded ':'Recorded in memory: ')+b.dataset.code+' '+b.dataset.status);}
  else if(a==='switch'){if(state.sessions.some(x=>x.id===b.dataset.id)){state={...state,activeId:b.dataset.id};persist();lastToken='';goto('desk');}}
  else if(a==='csv')exportCsv(s);
 }
 }catch(err){render();toast(err.message);}
});
document.addEventListener('submit',ev=>{if(ev.target.id!=='new-form')return;ev.preventDefault();const fd=new FormData(ev.target),error=$('#form-error');error.hidden=true;
 try{sync();const s=createSession(fd.get('sessionName'),String(fd.get('laneNames')).split(/\n/).filter(x=>x.trim()));state={...state,sessions:[...state.sessions,s],activeId:s.id};const ok=persist();lastToken='';dlg.close();goto('desk');render();toast(ok?'New session created. Existing sessions preserved.':'New session created in memory.');}
 catch(e){error.textContent=e.message;error.hidden=false;}
});
dlg.addEventListener('close',()=>{if(focusBefore?.isConnected)focusBefore.focus()});
$('#menu').addEventListener('click',()=>menu($('#menu').getAttribute('aria-expanded')!=='true'));$('#nav').addEventListener('click',e=>{if(e.target.closest('a'))menu(false)});
window.addEventListener('hashchange',()=>{menu(false);sync();render();main.focus({preventScroll:true});window.scrollTo(0,0)});
window.addEventListener('storage',e=>{if(e.key===KEY){const prevId=active().id;sync();if(prevId!==active().id)lastToken='';if(!dlg.open)render();}});
function net(){const n=$('#connection');n.textContent=navigator.onLine?'● Device only':'● Offline';n.classList.toggle('offline',!navigator.onLine)}
window.addEventListener('online',net);window.addEventListener('offline',net);window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
render();net();$('#splash').hidden=true;
