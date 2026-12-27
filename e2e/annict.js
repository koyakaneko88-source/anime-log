const {chromium}=require('playwright'),A=require('assert');const S=require('os').tmpdir()+'/',PAGE=require('url').pathToFileURL(require('path').join(__dirname,'../index.html')).href;
const rec=(d,ep,id,title,o={})=>({createdAt:d+'T12:00:00Z',episode:{annictId:id*100+ep,number:ep},work:{annictId:id,title,episodesCount:12,seasonYear:2025,seasonName:'SPRING',viewerStatusState:'WATCHING',...o}});
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1280,height:900}}),p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
let mode='ok',extra=[],reqs=[];
await c.route('https://api.annict.com/**',r=>{const q=r.request(),h={'access-control-allow-origin':'*','access-control-allow-headers':'authorization,content-type'};
 if(q.method()==='OPTIONS')return r.fulfill({status:200,headers:h});reqs.push(q.headers().authorization);
 if(mode==='401')return r.fulfill({status:401,headers:h,body:'{}'});if(mode==='down')return r.abort();
 const all=[...Array.from({length:12},(_,n)=>rec('2026-11-'+String(n+1).padStart(2,'0'),n+1,1,'<b>星</b>の旅')),rec('2026-12-20',1,2,'月の宿'),...extra];
 const at=+(JSON.parse(q.postData()).variables.after||0),nodes=all.slice(at,at+8);
 r.fulfill({status:200,headers:h,json:{data:{viewer:{records:{nodes,pageInfo:{hasNextPage:at+8<all.length,endCursor:String(at+8)}}}}}})});
await p.goto(PAGE);
A.ok(await p.isHidden('#sync'));A.ok(await p.isVisible('#token-form'));
await p.locator('#annict').screenshot({path:S+'an.png'});
mode='401';await p.fill('#i-token','bad');await p.click('#connect');await p.waitForFunction(()=>document.querySelector('#sync-err').textContent.includes('トークン'));A.ok(await p.isHidden('#sync'));
mode='ok';await p.fill('#i-token','tok');await p.click('#connect');await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('追加'));
A.equal(await p.locator('.item').count(),2);A.match(await p.textContent('#list'),/<b>星<\/b>の旅/);A.match(await p.textContent('#toast'),/2作品を追加/);A.equal(reqs.at(-1),'Bearer tok');
A.ok(!(await p.evaluate(()=>localStorage.getItem('anime-log-v1'))).includes('tok'));
extra=[rec('2026-12-22',1,3,'自動の作品')];await p.reload();await p.waitForFunction(()=>document.querySelectorAll('.item').length===3);
let n=reqs.length;await p.evaluate(()=>dispatchEvent(new Event('focus')));await p.waitForTimeout(200);A.equal(reqs.length,n);
mode='down';await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.reload();await p.waitForFunction(()=>document.querySelector('#sync-err').textContent);await p.waitForTimeout(300);A.equal(await p.evaluate(()=>scrollY),0);A.ok(await p.isHidden('#toast'));
mode='401';await p.reload();await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('トークン'));
mode='ok';await p.reload();await p.waitForFunction(()=>!document.querySelector('#sync').disabled);
await p.locator('.item [data-edit]').first().click();
await p.evaluate(()=>{const o=Date.now;Date.now=()=>o()+4e5;dispatchEvent(new Event('focus'))});n=reqs.length;await p.waitForTimeout(200);A.equal(reqs.length,n);
await p.click('#del');extra=[];await p.reload();await p.waitForFunction(()=>!document.querySelector('#sync').disabled);A.equal(await p.locator('.item').count(),2);await p.evaluate(()=>{const k='anime-log-v1',d=JSON.parse(localStorage[k]);d.skip=[];localStorage[k]=JSON.stringify(d)});await p.reload();await p.waitForFunction(()=>!document.querySelector('#sync').disabled);await p.click('#sync');await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('新しい記録はありません'));
// 編集しても連携が切れない
await p.locator('.item [data-edit]').first().click();await p.fill('#i-memo','メモ');await p.fill('#i-title','月の宿 改');await p.click('#save');
extra=[rec('2026-12-21',2,2,'月の宿')];await p.click('#sync');await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('1作品を更新'));
A.match(await p.textContent('.item'),/月の宿 改.*2\/12話.*メモ/s);
// 削除 → 復活しない → 戻せる
await p.locator('.item [data-edit]').first().click();await p.click('#del');await p.click('#sync');await p.waitForFunction(()=>document.querySelector('#toast').textContent.includes('新しい'));A.equal(await p.locator('.item').count(),1);
await p.click('#unskip');await p.waitForFunction(()=>document.querySelectorAll('.item').length===2);
mode='down';await p.click('#sync2');await p.waitForFunction(()=>document.querySelector('#sync-err').textContent.includes('つながりません'));A.equal(await p.locator('.item').count(),2);
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.screenshot({path:S+'top.png'});
await p.click('#unlink');A.ok(await p.isVisible('#token-form'));
await p.setViewportSize({width:375,height:800});A.equal(await p.evaluate(()=>document.documentElement.scrollWidth),375);
// Claude上の版
const q=await c.newPage();await q.addInitScript(()=>{window.claude={use:async()=>null}});await q.goto(PAGE);A.ok(await q.isVisible('#annict-off'));A.ok(await q.isHidden('#token-form'));
A.deepEqual(errs,[]);console.log('E2E2 OK');await b.close()})().catch(e=>{console.error(e);process.exit(1)})
