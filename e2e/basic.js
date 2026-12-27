const {chromium}=require('playwright'),A=require('assert'),fs=require('fs');const S=require('os').tmpdir()+'/',PAGE=require('url').pathToFileURL(require('path').join(__dirname,'../index.html')).href;
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:1100,height:900},acceptDownloads:true}),p=await c.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(PAGE);await p.waitForTimeout(500);
await p.screenshot({path:S+'d.png',fullPage:true});
const m=await b.newPage({viewport:{width:375,height:800},colorScheme:'dark'});await m.goto(PAGE);await m.waitForTimeout(400);
await m.screenshot({path:S+'m.png',fullPage:true});
A.equal(await m.evaluate(()=>document.documentElement.scrollWidth),375);
await m.click('#add');await m.screenshot({path:S+'mf.png'});
// 登録
await p.click('#add');await p.click('#save');A.match(await p.textContent('#form-err'),/タイトル/);
await p.fill('#i-title','<img src=x onerror=alert(1)>');await p.fill('#i-watched','11');await p.fill('#i-total','12');await p.locator('#i-genres label').first().click();await p.click('#save');
A.equal(await p.locator('.item').count(),1);A.ok(await p.isHidden('#sample'));
await p.click('[data-step]');A.match(await p.textContent('.item'),/完走/);
await p.click('#toast button');A.match(await p.textContent('.item'),/視聴中/);
// CSV
await p.click('#import summary');await p.fill('#paste','タイトル,開始日,終了日,全話数\n星,2025/1/5,2025/2/5,12\n月,x,,\n');A.match(await p.textContent('#preview'),/追加 1作品.*3行目/s);
await p.click('#do-import');await p.reload();
await p.click('[data-y=""]');A.equal(await p.locator('.item').count(),2);await p.screenshot({path:S+'all.png',fullPage:true});
await p.fill('#q','星');A.equal(await p.locator('.item').count(),1);
const [d]=await Promise.all([p.waitForEvent('download'),p.click('#export')]);A.match(fs.readFileSync(await d.path(),'utf8'),/星,完走,2025-01-05,2025-02-05,12,12/);
await p.click('.item [data-edit]');await p.click('#del');await p.click('#toast button');A.equal(await p.locator('.item').count(),1);
await p.evaluate(()=>localStorage.setItem('anime-log-v1','{bad'));await p.reload();A.ok(await p.isVisible('#warn'));A.equal(await p.evaluate(()=>localStorage.getItem('anime-log-v1-broken')),'{bad');
A.deepEqual(errs,[]);console.log('E2E OK');await b.close()})().catch(e=>{console.error(e);process.exit(1)})
