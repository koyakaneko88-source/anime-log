const test=require('node:test'),A=require('node:assert/strict'),L=require('./logic.js');
const T='2026-12-27';
const w=o=>L.normalize({title:'A',...o},T).item;
test('日付',()=>{
  A.equal(L.parseDate('2026/1/5'),'2026-01-05');A.equal(L.parseDate('2026年1月5日'),'2026-01-05');
  A.equal(L.parseDate(''),'');A.equal(L.parseDate('2026-02-30'),null);A.equal(L.parseDate('abc'),null);
  A.equal(L.days('2026-01-01','2026-01-01'),1);A.equal(L.days('2026-02-27','2026-03-01'),3)});
test('検証',()=>{
  const e=o=>L.normalize({title:'A',...o},T).errors.length;
  A.equal(e({}),0);A.equal(e({title:' '}),1);
  A.equal(e({start:'2026-03-02',end:'2026-03-01',status:'完走'}),1);
  A.equal(e({watched:13,total:12}),1);A.equal(e({watched:'x'}),1);A.equal(e({rating:6}),1);A.equal(e({start:'2027-01-01'}),1);A.equal(e({status:'謎'}),1)});
test('状態の補完',()=>{
  A.equal(w({end:'2026-03-01'}).status,'完走');A.equal(w({}).status,'視聴中');
  A.equal(w({status:'完走',total:12}).watched,12);A.equal(w({status:'視聴中',end:'2026-03-01'}).end,'')});
test('年の所属と話数の按分',()=>{
  const a=w({start:'2025-12-22',end:'2026-01-10',watched:20,total:20,status:'完走'}); // 20日, 10+10
  A.deepEqual(L.years([a],T),[2026,2025]);
  A.equal(L.epsIn(a,'2026-01-01','2026-12-31',T),10);A.equal(L.epsIn(a,'2025-01-01','2025-12-31',T),10);
  const s=L.summary([a],2026,T);A.equal(s.count,1);A.equal(s.done,1);A.equal(s.eps,10);
  const o=L.summary([a],2025,T);A.deepEqual([o.count,o.done,o.watching,o.rate],[1,0,1,null])});
test('集計',()=>{
  const x=[w({start:'2026-01-01',end:'2026-01-12',watched:12,total:12,status:'完走',rating:5,genres:'SF;日常'}),
    w({start:'2026-02-01',end:'2026-02-03',watched:3,total:12,status:'中断',rating:2,genres:'SF'}),
    w({start:'2026-12-27',watched:1,total:12}),w({title:'日付なし',status:'完走',watched:12})];
  const s=L.summary(x,2026,T);
  A.equal(s.count,3);A.equal(s.done,1);A.equal(s.dropped,1);A.equal(s.watching,1);A.equal(s.rate,.5);A.equal(s.eps,16);A.equal(s.median,12);A.equal(s.rating,3.5);
  A.ok(Math.abs(s.perDay-16/361)<1e-9);
  const all=L.summary(x,null,T);A.equal(all.count,4);A.equal(all.eps,28);A.equal(all.perDay,null);
  const b=L.buckets(x,2026,T);A.equal(b.length,12);A.deepEqual([b[0].started,b[0].done,b[0].eps],[1,1,12]);A.deepEqual([b[1].started,b[1].done],[1,0]);
  const g=L.genres(L.inYear(x,2026,T));A.equal(g[0].name,'SF');A.equal(g[0].count,2);A.equal(g[0].rate,.5);
  A.equal(L.pace(x[0],T),1);A.equal(L.pace(x[3],T),null);
  A.equal(L.summary([],2026,T).rate,null)});
test('検索と並び替え',()=>{
  const x=[w({title:'ＡＢＣ物語',start:'2026-01-01',rating:3}),w({title:'星',memo:'abc',start:'2026-02-01'}),w({title:'月',start:'2026-03-01',rating:5})];
  A.deepEqual(L.query(x,{q:'abc',sort:'start'},T).map(i=>i.title),['星','ＡＢＣ物語']);
  A.deepEqual(L.query(x,{sort:'rating'},T).map(i=>i.title),['月','ＡＢＣ物語','星'])});
test('CSV往復',()=>{
  const x=[w({title:'改行,と"引用"',memo:'一行目\n二行目',genres:'SF/ファンタジー;日常',start:'2026-01-01',end:'2026-01-09',status:'中断',watched:3,total:12,rating:4})];
  const r=L.fromCSV(L.toCSV(x),T);A.equal(r.errors.length,0);
  const {id,...a}=x[0],{id:_,...b}=r.items[0];A.deepEqual(b,a)});
test('CSV取り込み',()=>{
  const r=L.fromCSV('タイトル\t開始日\n星\t2026/1/5\n\t2026/1/5\n月\t13月\n',T);
  A.equal(r.items.length,1);A.deepEqual(r.errors.map(e=>e.row),[3,4]);
  A.ok(L.fromCSV('a,b\n1,2',T).fatal);
  const old=[w({title:'星',start:'2026-01-05',memo:'旧'}),w({title:'花'})];
  const m=L.merge(old,[w({title:'星',start:'2026-01-05',memo:'新'}),w({title:'星',start:'2026-06-01'})]);
  A.equal(m.items.length,3);A.equal(m.added,1);A.equal(m.updated,1);A.equal(m.items[0].memo,'新');A.equal(m.items[0].id,old[0].id)});
test('Shift_JISのファイル',()=>{
  A.equal(L.decode(new Uint8Array([0x83,0x5e,0x83,0x43])),'タイ');A.equal(L.decode(new TextEncoder().encode('\ufeffタイ')),'タイ')});
test('1話進める',()=>{
  const a=L.step(w({watched:11,total:12,start:'2026-12-01'}),T);A.equal(a.status,'完走');A.equal(a.end,T);A.equal(a.watched,12);
  const b=L.step(w({watched:0}),T);A.equal(b.status,'視聴中');A.equal(b.start,T)});

// Annict
const rec=(day,ep,o={})=>({createdAt:day+'T03:00:00Z',episode:{annictId:ep,number:ep},work:{annictId:7,title:'星の旅',episodesCount:12,seasonYear:2025,seasonName:'WINTER',viewerStatusState:'WATCHING',...o}});
const S=(items,recs,skip)=>L.sync(items,L.fromRecords(recs),T,skip);
test('Annict: 新しい作品',()=>{
  const r=S([],[rec('2026-03-02',2),rec('2026-03-01',1),rec('2026-05-01',1)]);const i=r.items[0];
  A.deepEqual([r.added,r.updated,i.title,i.status,i.start,i.watched,i.total,i.annictId],[1,0,'星の旅','視聴中','2026-03-01',2,12,7]);
  A.deepEqual(i.log,['2026-03-01','2026-03-02']);
  const again=S(r.items,[rec('2026-03-02',2),rec('2026-03-01',1),rec('2026-05-01',1)]);A.deepEqual([again.added,again.updated],[0,0]);A.deepEqual(again.items,r.items)});
test('Annict: 手入力の内容を残して話数だけ進める',()=>{
  const old=[w({title:'星の　旅',start:'2026-01-10',watched:3,total:12,rating:4,memo:'m',genres:'SF'})];
  const i=S(old,[rec('2026-03-01',4),rec('2026-03-02',5)]).items[0];
  A.deepEqual([i.id,i.start,i.watched,i.rating,i.memo,i.title],[old[0].id,'2026-01-10',5,4,'m','星の　旅'])});
test('Annict: 完走と中断',()=>{
  const all=Array.from({length:12},(_,n)=>rec('2026-03-'+String(n+1).padStart(2,'0'),n+1));
  let i=S([],all).items[0];A.deepEqual([i.status,i.end],['完走','2026-03-12']);
  const airing=a=>a.map(r=>({...r,work:{...r.work,seasonYear:2026,seasonName:'AUTUMN'}}));
  const five=airing(all.slice(0,5)).map(r=>({...r,work:{...r.work,episodesCount:5}}));
  let r=S([],five);A.equal(r.items[0].status,'視聴中');
  r=S(r.items,airing(all.slice(0,6)).map(r=>({...r,work:{...r.work,episodesCount:6}})));A.deepEqual([r.items[0].watched,r.items[0].total],[6,6]);
  A.equal(S([],[rec('2026-03-01',1,{viewerStatusState:'STOP_WATCHING'})]).items[0].status,'中断');
  A.equal(S([],[rec('2026-03-01',1,{viewerStatusState:'WATCHED'})]).items[0].status,'完走');
  // 手で完走にした作品は、最終話の記録が後から来ても完走のまま
  const done=[w({title:'星の旅',status:'完走',start:'2026-03-01',end:'2026-03-12',total:12,watched:12})];
  A.equal(S(done,airing(all)).items[0].status,'完走');
  // 中断した作品の続きを見たら視聴中に戻る
  const drop=[w({title:'星の旅',status:'中断',start:'2026-01-01',end:'2026-01-02',watched:2,total:12})];
  i=S(drop,[rec('2026-03-01',3)]).items[0];A.deepEqual([i.status,i.end,i.watched],['視聴中','',3])});
test('Annict: 削除した作品は戻さない',()=>A.equal(S([],[rec('2026-03-01',1)],[7]).items.length,0));
test('Annict: 視聴日があれば話数を実数で数える',()=>{
  const i=S([],[rec('2026-01-31',1),rec('2026-03-01',2),rec('2026-03-02',3)]).items[0];
  const b=L.buckets([i],2026,T).map(x=>x.eps);A.deepEqual(b.slice(0,4),[1,0,2,0]);
  const j={...i,start:'2026-01-01',watched:5};A.equal(L.epsIn(j,'2026-01-01','2026-12-31',T),5);A.equal(L.epsIn(j,'2026-01-01','2026-01-31',T),3)});
test('Annict: CSVに連携情報も残る',()=>{
  const x=S([],[rec('2026-03-01',1),rec('2026-03-02',2)]).items,r=L.fromCSV(L.toCSV(x),T);A.deepEqual(r.errors,[]);
  A.deepEqual([r.items[0].annictId,r.items[0].log],[7,x[0].log]);
  const m=L.merge([{...x[0],start:'2026-02-01'}],[{...r.items[0],log:[]}]);A.equal(m.items.length,1);A.equal(m.items[0].log.length,2)});
