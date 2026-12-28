import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdtemp,readFile,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {spawn} from 'node:child_process';
import {setTimeout as wait} from 'node:timers/promises';
const modules=process.env.QUEUEKIT_BROWSER_MODULES;if(!modules)throw Error('Set QUEUEKIT_BROWSER_MODULES to optional browser test packages.');
const {default:chromium}=await import(pathToFileURL(join(modules,'@sparticuz/chromium/build/index.js')).href);
const {default:puppeteer}=await import(pathToFileURL(join(modules,'puppeteer-core/lib/puppeteer/puppeteer-core.js')).href);
const port=4189,url='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['dev.mjs'],{env:{...process.env,PORT:String(port),SERVE_ROOT:'dist'},stdio:'ignore'});
let browser;
const set=async(p,s,v)=>p.$eval(s,(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));},v);
const nav=async(p,r)=>{await p.evaluate(r=>location.hash=r,r);await p.waitForFunction(r=>document.querySelector('nav a[aria-current=page]')?.getAttribute('href')==='#'+r,{},r);};
try{
 for(let i=0;i<30;i++){try{if((await fetch(url)).ok)break}catch{}await wait(150)}
 browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:[...chromium.args,'--no-sandbox'],headless:true});
 const p=await browser.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.setViewport({width:1366,height:1050,deviceScaleFactor:1});await p.goto(url,{waitUntil:'networkidle0'});
 assert.equal(await p.$eval('h1',e=>e.textContent),'Student Tech Help Desk');
 assert.equal(await p.$eval('#splash',e=>e.hidden),true);
 await p.screenshot({path:'docs/preview-desktop.png',fullPage:true});
 await nav(p,'display');await p.screenshot({path:'docs/preview-display.png',fullPage:true});
 assert.match(await p.$eval('#display',e=>e.textContent),/A-003/);assert.match(await p.$eval('#display',e=>e.textContent),/C-001/);
 await nav(p,'desk');await p.click('[data-action=new]');await p.waitForSelector('dialog[open]');
 await set(p,'#sessionName','Synthetic Support Day');await set(p,'#laneNames','Desk one\nDesk one');
 await p.click('#new-form button[type=submit]');assert.match(await p.$eval('#form-error:not([hidden])',e=>e.textContent),/different/);
 await set(p,'#laneNames','Desk one\nDesk two');await p.click('#new-form button[type=submit]');await p.waitForFunction(()=>!document.querySelector('dialog').open);
 assert.equal(await p.$eval('h1',e=>e.textContent),'Synthetic Support Day');
 assert.equal(await p.$$eval('.lane',e=>e.length),2);assert.ok(await p.$eval('[data-action=call][data-lane=A]',e=>e.disabled));
 await p.click('[data-action=issue][data-lane=A]');assert.equal(await p.$eval('.ticket',e=>e.textContent),'A-001');
 await p.click('[data-action=issue][data-lane=A]');assert.equal(await p.$eval('.ticket',e=>e.textContent),'A-002');
 await p.click('[data-action=issue][data-lane=B]');assert.equal(await p.$eval('.ticket',e=>e.textContent),'B-001');
 await p.click('[data-action=call][data-lane=A]');assert.equal(await p.$eval('.lane .called-code',e=>e.textContent),'A-001');assert.equal(await p.$$('[data-action=call][data-lane=A]').then(x=>x.length),0);
 await p.click('[data-action=call][data-lane=B]');await nav(p,'display');
 const board=await p.$eval('#display',e=>e.textContent);assert.match(board,/A-001/);assert.match(board,/A-002/);assert.match(board,/B-001/);
 await nav(p,'desk');await p.click('[data-action=finish][data-code=A-001][data-status=served]');await p.click('[data-action=call][data-lane=A]');assert.equal(await p.$eval('.lane .called-code',e=>e.textContent),'A-002');
 await p.click('[data-action=finish][data-code=A-002][data-status=no-show]');await p.click('[data-action=finish][data-code=B-001][data-status=served]');
 await nav(p,'history');assert.match(await p.$eval('main',e=>e.textContent),/2 served samples/);assert.match(await p.$eval('main',e=>e.textContent),/no-show/);
 await p.screenshot({path:'docs/preview-history.png',fullPage:true});
 const folder=await mkdtemp(join(tmpdir(),'queuekit-download-'));const cdp=await p.createCDPSession();await cdp.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:folder});await p.click('[data-action=csv]');
 for(let i=0;i<30;i++){if((await readdir(folder)).some(x=>x.endsWith('.csv')))break;await wait(150)}
 const file=(await readdir(folder)).find(x=>x.endsWith('.csv'));assert.ok(file);
 const data=await readFile(join(folder,file),'utf8');assert.match(data,/"TOTAL","3","0","0","2","1"/);assert.doesNotMatch(data,/A-001|A-002|B-001/);assert.equal(data.trim().split('\r\n').length,4);
 await p.reload({waitUntil:'networkidle0'});assert.match(await p.$eval('main',e=>e.textContent),/Synthetic Support Day/);
 await nav(p,'sessions');assert.equal(await p.$$eval('.session-tile',x=>x.length),2);
 await p.click('[data-action=switch][data-id=demo-helpdesk]');await p.waitForFunction(()=>document.querySelector('h1')?.textContent==='Student Tech Help Desk');
 for(const width of [320,360,390,768]){await p.setViewport({width,height:844,deviceScaleFactor:1});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow '+width);}
 await p.setViewport({width:390,height:844,deviceScaleFactor:1});await p.screenshot({path:'docs/preview-mobile.png',fullPage:true});
 await p.click('#menu');assert.equal(await p.$eval('#menu',e=>e.getAttribute('aria-expanded')),'true');await p.click('nav a[href="#guide"]');assert.equal(await p.$eval('#menu',e=>e.getAttribute('aria-expanded')),'false');
 await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await p.setOfflineMode(true);await p.reload({waitUntil:'networkidle0'});assert.equal(await p.$eval('h1',e=>e.textContent),'A queue, without the roster.');
 await nav(p,'sessions');assert.equal(await p.$$eval('.session-tile',e=>e.length),2);
 await p.setOfflineMode(false);assert.deepEqual(errors,[]);
 console.log('PASS production browser: demo, validation, 2 desk FIFO, served/no-show, disabled invalid UI, display, actual aggregated CSV, session persistence, 320/360/390/768 responsive/mobile menu, offline reopen, zero errors.');
}finally{if(browser)await browser.close();server.kill();}
