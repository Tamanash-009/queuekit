import {cp,mkdir,access} from 'node:fs/promises';
await mkdir('dist',{recursive:true});
for(const file of ['index.html','styles.css','app.js','model.js','manifest.webmanifest','sw.js','assets']){await access(file);await cp(file,'dist/'+file,{recursive:true});}
console.log('Production static build generated in dist/.');
