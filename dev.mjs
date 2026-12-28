import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const base=resolve(dirname(fileURLToPath(import.meta.url)), process.env.SERVE_ROOT || '.');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
createServer(async(req,res)=>{
 try{const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname);const file=resolve(base,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(base+'/')||(await stat(file)).isDirectory())throw Error();
 res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(await readFile(file));}
 catch{res.writeHead(404);res.end('Not found');}
}).listen(Number(process.env.PORT||4179),'127.0.0.1',()=>console.log('QueueKit: http://127.0.0.1:'+String(process.env.PORT||4179)));
