/* A student's page opened on a teacher's computer must never take the app's place when the internet drops.
   Its own small server, so the internet can really go away. forms-server.mjs checks the header on the real one. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict'; import { chromium } from 'playwright';
const T = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.jpg':'image/jpeg' };
let down = false;
const srv = http.createServer((q, r) => {
  if(down) return q.socket.destroy();
  if(q.url.startsWith('/api/')){ r.writeHead(404, { 'content-type':'application/json' }); return r.end('{"err":"shut"}'); }
  const u = q.url.split('?')[0], f = path.join('.deploy', u === '/' ? 'index.html' : u === '/answer' ? 'answer.html' : u); if(!fs.existsSync(f)){ r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type':T[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f));
}).listen(0); await new Promise(r => srv.on('listening', r));
const base = 'http://localhost:' + srv.address().port, browser = await chromium.launch(), p = await browser.newPage(); p.setDefaultTimeout(20000);
try{
  await p.goto(base); await p.evaluate(() => navigator.serviceWorker.ready.then(() => 1)); await p.goto(base); await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.goto(base + '/answer#nothing'); await p.waitForSelector('.an-card'); assert.match(await p.innerText('main'), /This form is closed/); await p.waitForTimeout(400);
  down = true; srv.closeAllConnections(); await p.goto(base); await p.waitForSelector('#dock', { state:'attached' }); assert.equal(await p.locator('.an-card, .an-wait').count(), 0);
  console.log('  ✓ With no internet the teacher still gets the app after a student page was open');
}finally{ await browser.close(); srv.close(); }
