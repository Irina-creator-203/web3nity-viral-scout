import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const server=createServer(async(req,res)=>{
  const js=req.url==='/monitor/common.mjs';
  if(!js && req.url!=='/'){res.writeHead(404).end();return}
  res.setHeader('content-type',js?'text/javascript':'text/html');
  res.end(await readFile(js?'monitor/common.mjs':'index.html'));
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch();
try{
  const page=await browser.newPage();
  await page.route('https://raw.githubusercontent.com/**',r=>r.fulfill({json:{lastScan:null,hits:[],statuses:[]}}));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.getByText('Ожидаем первую проверку добавленных профилей.').waitFor();
  await page.fill('#profiles','https://www.youtube.com/@MrBeast/shorts\nhttps://www.tiktok.com/@mrbeast');
  await page.route('https://github.com/**',r=>r.fulfill({body:'preview'}));
  await page.getByRole('button',{name:'Добавить в мониторинг'}).click();
  await page.waitForURL('https://github.com/**');
  const target=new URL(page.url());
  assert.equal(target.searchParams.get('body'),'https://www.youtube.com/@MrBeast/shorts\nhttps://www.tiktok.com/@mrbeast');
  console.log('Registration preview verified; no issue created.');
}finally{await browser.close();server.close()}
