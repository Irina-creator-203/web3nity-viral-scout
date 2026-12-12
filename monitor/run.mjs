import {execFileSync} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {chromium} from 'playwright';
import {profile,rank} from './common.mjs';
import {cards} from './cards.mjs';

const repo=process.env.GITHUB_REPOSITORY;
const pages=JSON.parse(execFileSync('gh',['api','--paginate','--slurp','repos/'+repo+'/issues?state=open&per_page=100'],{encoding:'utf8',maxBuffer:24*1024*1024}));
const profiles=new Set();
for(const issue of pages.flat().reverse()){
  if(issue.pull_request || issue.title!=='Viral Scout · подписка') continue;
  for(const raw of (issue.body||'').trim().split(/\s+/).slice(0,100)){
    if(profiles.size>=100) break;
    try{profiles.add(profile(raw))}catch{/* Ignore unrelated issue content. */}
  }
}
async function load(path,fallback){
  try{return JSON.parse(await readFile(path,'utf8'))}catch(error){if(error.code==='ENOENT') return fallback;throw error}
}
await mkdir('data',{recursive:true});
const state=await load('data/history.json',{});
const report=await load('data/report.json',{hits:[]});
const at=new Date().toISOString();
const statuses=[];
const archive=new Map(report.hits.map(hit=>[hit.profile+' '+hit.url,hit]));
const browser=profiles.size?await chromium.launch():null;
try{
  for(const address of profiles){
    const page=await browser.newPage({locale:'en-US'});
    try{
      const response=await page.goto(address,{timeout:25000,waitUntil:'domcontentloaded'});
      if(!response?.ok()) throw Error('HTTP '+(response?.status()||'—'));
      if(profile(page.url())!==address) throw Error('Страница профиля недоступна');
      const found=new Map();
      for(let scroll=0;scroll<6;scroll++){
        await page.waitForTimeout(1000);
        for(const video of await page.evaluate(cards)) found.set(video.url,video);
        if(found.size>=60) break;
        await page.mouse.wheel(0,1100);
      }
      if(!found.size) throw Error('Публичные счётчики не прочитаны');
      const previous=state[address]||{};
      const {observations,hits}=rank([...found.values()],previous,at);
      const newCount=[...found.keys()].filter(id=>!previous[id]).length;
      state[address]=Object.fromEntries(Object.entries(observations).filter(([,v])=>Date.parse(at)-Date.parse(v.lastSeen)<=30*86400000));
      for(const hit of hits){
        const id=address+' '+hit.url;
        archive.set(id,{...hit,profile:address,firstHit:archive.get(id)?.firstHit||at});
      }
      statuses.push({profile:address,count:found.size,newCount:Object.keys(previous).length?newCount:null,hits:hits.length,status:found.size<6?'Мало видимых роликов':'Проверено'});
    }catch(error){statuses.push({profile:address,status:String(error.message).split('\n')[0].slice(0,180)})}
    finally{await page.close()}
  }
}finally{await browser?.close()}
const hits=[...archive.values()].sort((a,b)=>b.views-a.views);
const cols=['profile','title','url','views','base','ratio','peers','firstSeen','firstHit','lastSeen'];
function escapeCell(value){
  let text=String(value??'');
  if(/^[\s]*[=+@-]/.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
await writeFile('data/history.json',JSON.stringify(state));
await writeFile('data/report.json',JSON.stringify({lastScan:profiles.size?at:null,statuses,hits},null,2));
await writeFile('data/results.csv','\uFEFF'+[cols,...hits.map(h=>cols.map(c=>h[c]))].map(row=>row.map(escapeCell).join(',')).join('\r\n')+'\r\n');
console.log('Профилей:',profiles.size,'Результатов в архиве:',hits.length);
