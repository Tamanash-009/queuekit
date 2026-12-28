export const VERSION=1,MAX_TICKETS=10000;
const trim=(value,n=100)=>typeof value==='string'?value.trim().slice(0,n):'';
const date=s=>typeof s==='string'&&Number.isFinite(Date.parse(s));
const now=()=>new Date().toISOString();
const assertTime=(s,prior='')=>{if(!date(s)||prior&&Date.parse(s)<Date.parse(prior))throw new Error('Clock moved backwards or timestamp is invalid. Check the device clock.');};
const getLane=(s,id)=>{const l=s.lanes.find(l=>l.id===id);if(!l)throw new Error('Service desk does not exist.');return l};
export function createSession(name,lanes,at=now(),id=crypto.randomUUID()){
 name=trim(name,80);if(!name)throw Error('Enter a session name.');
 if(!Array.isArray(lanes)||lanes.length<1||lanes.length>6)throw Error('Provide 1–6 desk categories.');
 assertTime(at);
 const names=lanes.map(l=>trim(l,40));
 if(names.some(l=>!l)||new Set(names.map(l=>l.toLowerCase())).size!==names.length)throw Error('Desk names must be nonempty and different.');
 return {id,name,demo:false,createdAt:at,updatedAt:at,lanes:names.map((name,i)=>({id:String.fromCharCode(65+i),name,next:1})),tickets:[]};
}
export function issue(s,laneId,at=now()){
 assertTime(at,s.updatedAt);const lane=getLane(s,laneId);
 if(s.tickets.length>=MAX_TICKETS)throw Error('This session reached the 10,000-token limit. Start a new session.');
 if(lane.next>99999)throw Error('Desk reached its token sequence limit.');
 const t={code:lane.id+'-'+String(lane.next).padStart(3,'0'),laneId,status:'waiting',issuedAt:at,calledAt:'',closedAt:''};
 return [{...s,tickets:[...s.tickets,t],lanes:s.lanes.map(l=>l.id===laneId?{...l,next:l.next+1}:l),updatedAt:at},t];
}
export const called=(s,laneId)=>s.tickets.find(t=>t.laneId===laneId&&t.status==='called')||null;
export const waiting=(s,laneId)=>s.tickets.filter(t=>t.laneId===laneId&&t.status==='waiting');
export function callNext(s,laneId,at=now()){
 assertTime(at,s.updatedAt);getLane(s,laneId);
 if(called(s,laneId))throw Error('Finish the currently called token for this desk before calling another.');
 const t=waiting(s,laneId)[0];if(!t)throw Error('No tokens waiting at this desk.');
 assertTime(at,t.issuedAt);
 const next={...t,status:'called',calledAt:at};
 return [{...s,tickets:s.tickets.map(x=>x.code===t.code?next:x),updatedAt:at},next];
}
export function finish(s,code,status,at=now()){
 if(!['served','no-show'].includes(status))throw Error('Invalid terminal status.');
 assertTime(at,s.updatedAt);const t=s.tickets.find(t=>t.code===code);
 if(!t||t.status!=='called')throw Error('Only the currently called token can be completed.');
 assertTime(at,t.calledAt);
 return {...s,tickets:s.tickets.map(x=>x.code===code?{...x,status,closedAt:at}:x),updatedAt:at};
}
function statsFor(tickets){
 const served=tickets.filter(t=>t.status==='served'),complete=served.filter(t=>date(t.calledAt)&&date(t.closedAt)&&Date.parse(t.closedAt)>=Date.parse(t.calledAt));
 const wait=served.filter(t=>date(t.calledAt)&&date(t.issuedAt)&&Date.parse(t.calledAt)>=Date.parse(t.issuedAt));
 return {issued:tickets.length,waiting:tickets.filter(t=>t.status==='waiting').length,called:tickets.filter(t=>t.status==='called').length,served:served.length,noShow:tickets.filter(t=>t.status==='no-show').length,
 avgServiceSeconds:complete.length?Math.round(complete.reduce((sum,t)=>sum+(Date.parse(t.closedAt)-Date.parse(t.calledAt))/1000,0)/complete.length):null,
 serviceSamples:complete.length,avgWaitSeconds:wait.length?Math.round(wait.reduce((sum,t)=>sum+(Date.parse(t.calledAt)-Date.parse(t.issuedAt))/1000,0)/wait.length):null,waitSamples:wait.length};
}
export const metrics=(s,id)=>statsFor(id?s.tickets.filter(t=>t.laneId===id):s.tickets);
function cell(v){let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
export function csv(s){
 const header=['Session','Demo','Desk','Issued','Waiting','Called','Served','No-show','Mean service seconds (served)','Service samples','Mean waiting seconds (served)','Wait samples'];
 return [header,...s.lanes.map(l=>{const m=metrics(s,l.id);return [s.name,s.demo?'YES':'NO',l.name,m.issued,m.waiting,m.called,m.served,m.noShow,m.avgServiceSeconds,m.serviceSamples,m.avgWaitSeconds,m.waitSamples]}),(()=>{const m=metrics(s);return [s.name,s.demo?'YES':'NO','TOTAL',m.issued,m.waiting,m.called,m.served,m.noShow,m.avgServiceSeconds,m.serviceSamples,m.avgWaitSeconds,m.waitSamples]})()].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
}
export function demo(){
 const at=n=>new Date(Date.UTC(2026,11,19,4,30+n)).toISOString();
 let s=createSession('Student Tech Help Desk',['Registration','Project support','Certificates'],at(0),'demo-helpdesk');
 for(const [a,l] of [[1,'A'],[2,'B'],[3,'A'],[4,'C'],[5,'A'],[6,'B'],[7,'C'],[8,'A'],[9,'A'],[10,'B']]) [s]=issue(s,l,at(a));
 let t;[s,t]=callNext(s,'A',at(12));s=finish(s,t.code,'served',at(15));
 [s,t]=callNext(s,'B',at(16));s=finish(s,t.code,'served',at(20));
 [s,t]=callNext(s,'A',at(21));s=finish(s,t.code,'no-show',at(23));
 [s]=callNext(s,'A',at(25));[s]=callNext(s,'C',at(26));
 s.demo=true;return {version:VERSION,sessions:[s],activeId:s.id};
}
export function readState(raw){
 try{
  const state=JSON.parse(raw);if(state?.version!==VERSION||!Array.isArray(state.sessions)||!state.sessions.length)return null;
  let sessionIds=new Set();
  for(const s of state.sessions){
   if(!s||typeof s.id!=='string'||sessionIds.has(s.id)||!trim(s.name,80)||!date(s.createdAt)||!date(s.updatedAt)||Date.parse(s.updatedAt)<Date.parse(s.createdAt)||!Array.isArray(s.lanes)||s.lanes.length<1||s.lanes.length>6||!Array.isArray(s.tickets)||s.tickets.length>MAX_TICKETS)return null;
   sessionIds.add(s.id);let laneIds=new Set(),laneNames=new Set(),ids=new Set(),active=new Set();
   for(const l of s.lanes){if(!/^[A-F]$/.test(l.id)||laneIds.has(l.id)||!trim(l.name,40)||laneNames.has(l.name.toLowerCase())||!Number.isInteger(l.next)||l.next<1||l.next>100000)return null;laneIds.add(l.id);laneNames.add(l.name.toLowerCase())}
   const sequences=new Map(s.lanes.map(l=>[l.id,0]));
   for(const t of s.tickets){
    if(!t||!laneIds.has(t.laneId)||typeof t.code!=='string'||!new RegExp('^'+t.laneId+'-[0-9]{3,5}$').test(t.code)||ids.has(t.code)||!['waiting','called','served','no-show'].includes(t.status)||!date(t.issuedAt)||Date.parse(t.issuedAt)<Date.parse(s.createdAt)||Date.parse(t.issuedAt)>Date.parse(s.updatedAt))return null;
    ids.add(t.code);const number=Number(t.code.slice(2));if(number!==sequences.get(t.laneId)+1)return null;sequences.set(t.laneId,number);
    if(t.status==='waiting'){if(t.calledAt||t.closedAt)return null;continue;}
    if(!date(t.calledAt)||Date.parse(t.calledAt)<Date.parse(t.issuedAt)||Date.parse(t.calledAt)>Date.parse(s.updatedAt))return null;
    if(t.status==='called'){if(active.has(t.laneId)||t.closedAt)return null;active.add(t.laneId);}
    else if(!date(t.closedAt)||Date.parse(t.closedAt)<Date.parse(t.calledAt)||Date.parse(t.closedAt)>Date.parse(s.updatedAt))return null;
   }
   if(s.lanes.some(l=>l.next!==sequences.get(l.id)+1))return null;
  }
  return state.sessions.some(s=>s.id===state.activeId)?state:null;
 }catch{return null;}
}
export function formatDuration(seconds){ if(seconds===null)return '—';const m=Math.floor(seconds/60),s=seconds%60;return m?m+'m '+String(s).padStart(2,'0')+'s':s+'s';}
