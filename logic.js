// 集計・CSV・検証のロジック。画面には触らない。日付はすべて端末の時刻での 'YYYY-MM-DD'。
const Logic=(()=>{
  const STATUS=['視聴中','完走','中断'];
  const COLS=[['title','タイトル'],['status','状態'],['start','開始日'],['end','終了日'],['watched','見た話数'],['total','全話数'],['genres','ジャンル'],['rating','評価'],['memo','メモ'],['annictId','Annict番号'],['log','視聴日']];
  const ALIAS={'作品名':'title','話数':'total','視聴話数':'watched','ステータス':'status'};
  const pad=n=>String(n).padStart(2,'0');
  const num=d=>Date.UTC(+d.slice(0,4),d.slice(5,7)-1,+d.slice(8,10))/864e5;
  const days=(a,b)=>num(b)-num(a)+1;
  const today=()=>{const d=new Date;return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const fold=s=>String(s).normalize('NFKC').toLowerCase();

  // 空なら ''、読めなければ null
  function parseDate(s){
    s=String(s??'').normalize('NFKC').trim();if(!s)return '';
    const m=s.match(/^(\d{4})[-\/.年](\d{1,2})[-\/.月](\d{1,2})日?$/);if(!m)return null;
    const d=new Date(Date.UTC(+m[1],m[2]-1,+m[3]));
    return d.getUTCMonth()===m[2]-1&&d.getUTCDate()===+m[3]?`${m[1]}-${pad(m[2])}-${pad(m[3])}`:null;
  }
  function normalize(o,now){
    const errors=[],text=v=>String(v??'').trim();
    const int=(v,name,min,max)=>{
      const s=text(v).normalize('NFKC');if(!s)return null;
      if(!/^\d+$/.test(s)||+s<min||+s>max){errors.push(`${name}は${min}〜${max}の整数で入れてください`);return null}
      return +s};
    const date=(v,name)=>{
      const d=parseDate(v);
      if(d===null){errors.push(`${name}を読み取れません（例: 2026-04-01）`);return ''}
      if(d>now){errors.push(`${name}が未来の日付です`);return ''}
      return d};
    const title=text(o.title);if(!title)errors.push('タイトルを入れてください');
    const start=date(o.start,'開始日');let end=date(o.end,'終了日');
    let status=text(o.status);
    if(!status)status=end?'完走':'視聴中';
    else if(!STATUS.includes(status))errors.push('状態は「視聴中」「完走」「中断」のどれかにしてください');
    if(status==='視聴中')end='';
    if(start&&end&&end<start)errors.push('終了日が開始日より前になっています');
    const total=int(o.total,'全話数',1,9999);let watched=int(o.watched,'見た話数',0,9999);
    if(watched===null)watched=status==='完走'&&total?total:0;
    if(total&&watched>total)errors.push('見た話数が全話数より多くなっています');
    const genres=[...new Set((Array.isArray(o.genres)?o.genres:text(o.genres).split(/[;；、|]/)).map(text).filter(Boolean))];
    return {errors,item:{id:o.id||uid(),title,status,start,end,watched,total,genres,rating:int(o.rating,'評価',1,5),memo:text(o.memo),
      annictId:int(o.annictId,'Annict番号',1,1e9),log:(Array.isArray(o.log)?o.log:text(o.log).split(';')).map(parseDate).filter(Boolean).sort()}};
  }

  // 見ていた期間 [最初の日, 最後の日]。日付がひとつも無ければ null
  function span(i,now){
    const a=i.start||i.end;if(!a)return null;
    const b=i.end||(i.status==='視聴中'?now:a);
    return [a,b<a?a:b];
  }
  const range=y=>[`${y}-01-01`,`${y}-12-31`];
  function inYear(items,y,now){
    if(!y)return items;const [a,b]=range(y);
    return items.filter(i=>{const s=span(i,now);return s&&s[0]<=b&&s[1]>=a});
  }
  // その年の時点での状態。翌年以降に終わった作品は、その年ではまだ視聴中
  const asOf=(items,y)=>y?items.map(i=>i.end&&+i.end.slice(0,4)>y?{...i,status:'視聴中'}:i):items;
  function years(items,now){
    const set=new Set;
    for(const i of items){const s=span(i,now);if(s)for(let y=+s[0].slice(0,4);y<=+s[1].slice(0,4);y++)set.add(y)}
    return [...set].sort((a,b)=>b-a);
  }
  // 期間内に見た話数。Annictの視聴日があればその実数、無い分は視聴期間の日数で均等割りする
  function epsIn(i,a,b,now){
    let s=span(i,now);if(!s)return 0;
    const log=(i.log||[]).slice(0,i.watched);
    if(log.length)s=[s[0]<log[0]?s[0]:log[0],log[0]]; // 視聴日の無い分は、最初の記録より前に見たとみなす
    const seen=log.filter(d=>d>=a&&d<=b).length;
    const lo=s[0]>a?s[0]:a,hi=s[1]<b?s[1]:b;
    return seen+(lo>hi?0:(i.watched-log.length)*days(lo,hi)/days(...s));
  }
  const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
  const median=a=>{if(!a.length)return null;a=[...a].sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
  const rateOf=l=>{const d=l.filter(i=>i.status==='完走').length,x=l.filter(i=>i.status==='中断').length;return d+x?d/(d+x):null};
  const ratingOf=l=>mean(l.filter(i=>i.rating).map(i=>i.rating));
  const pace=(i,now)=>i.start&&i.watched&&(i.end||i.status==='視聴中')?i.watched/days(...span(i,now)):null;
  function summary(items,y,now){
    const l=asOf(inYear(items,y,now),y),n=s=>l.filter(i=>i.status===s).length;
    const eps=y?l.reduce((t,i)=>t+epsIn(i,...range(y),now),0):l.reduce((t,i)=>t+i.watched,0);
    let perDay=null;
    if(y){const [a,b]=range(y),e=b<now?b:now;if(e>=a)perDay=eps/days(a,e)}
    return {count:l.length,done:n('完走'),watching:n('視聴中'),dropped:n('中断'),rate:rateOf(l),eps,perDay,
      median:median(l.filter(i=>i.status==='完走'&&i.start&&i.end).map(i=>days(i.start,i.end))),rating:ratingOf(l)};
  }
  // 年を選んでいれば月ごと、「すべて」なら年ごと
  function buckets(items,y,now){
    const keys=y?Array.from({length:12},(_,m)=>({label:`${m+1}月`,p:`${y}-${pad(m+1)}`,a:`${y}-${pad(m+1)}-01`,b:`${y}-${pad(m+1)}-${pad(new Date(Date.UTC(y,m+1,0)).getUTCDate())}`}))
      :years(items,now).reverse().map(v=>({label:`${v}年`,p:String(v),a:range(v)[0],b:range(v)[1]}));
    return keys.map(k=>({label:k.label,
      started:items.filter(i=>i.start.startsWith(k.p)).length,
      done:items.filter(i=>i.status==='完走'&&i.end.startsWith(k.p)).length,
      eps:items.reduce((t,i)=>t+epsIn(i,k.a,k.b,now),0)}));
  }
  function genres(items){
    const m=new Map;for(const i of items)for(const g of i.genres)m.set(g,[...(m.get(g)||[]),i]);
    return [...m].map(([name,l])=>({name,count:l.length,rate:rateOf(l),rating:ratingOf(l)})).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name,'ja'));
  }
  // 値が無い作品は、どの並びでも最後
  function query(items,{q='',status='',genre='',sort='start'},now){
    q=fold(q).trim();
    const key={start:i=>i.start&&num(i.start),end:i=>i.end&&num(i.end),rating:i=>i.rating,pace:i=>pace(i,now),
      length:i=>i.start&&(i.end||i.status==='視聴中')?days(...span(i,now)):null}[sort];
    return items.filter(i=>(!status||i.status===status)&&(!genre||i.genres.includes(genre))&&(!q||fold([i.title,i.memo,...i.genres].join('\n')).includes(q)))
      .sort((a,b)=>(key?(key(b)||-1)-(key(a)||-1):0)||a.title.localeCompare(b.title,'ja'));
  }
  function step(i,now){
    const n={...i,watched:i.watched+1,start:i.start||now};
    return n.total&&n.watched>=n.total?{...n,status:'完走',end:now}:n;
  }

  const cell=v=>/[",\r\n\t]/.test(v)?`"${v.replace(/"/g,'""')}"`:v;
  const toCSV=items=>'\ufeff'+[COLS.map(c=>c[1]),...items.map(i=>COLS.map(([k])=>k==='genres'||k==='log'?(i[k]||[]).join(';'):String(i[k]??'')))].map(r=>r.map(cell).join(',')).join('\r\n')+'\r\n';
  function rows(s){
    s=s.replace(/^\ufeff/,'');
    const sep=s.split(/\r?\n/,1)[0].includes('\t')?'\t':',';
    const out=[];let r=[],c='',quoted=false,line=1,from=1;
    const endRow=()=>{r.push(c);out.push({cells:r,line:from});r=[];c='';from=line};
    for(let i=0;i<s.length;i++){
      const ch=s[i];if(ch==='\n')line++;
      if(quoted){if(ch!=='"')c+=ch;else if(s[i+1]==='"'){c+='"';i++}else quoted=false}
      else if(ch==='"'&&!c)quoted=true;
      else if(ch===sep){r.push(c);c=''}
      else if(ch==='\n')endRow();
      else if(ch!=='\r')c+=ch;
    }
    if(c||r.length)endRow();
    return out.filter(x=>x.cells.some(v=>v.trim()));
  }
  function fromCSV(s,now){
    const [head,...body]=rows(s);
    const keys=(head?.cells||[]).map(h=>{h=h.trim();return COLS.find(c=>c[1]===h)?.[0]||ALIAS[h]});
    if(!keys.includes('title'))return {items:[],errors:[],fatal:'1行目に「タイトル」という列名が見つかりません。ひな形の1行目をそのまま使ってください。'};
    const items=[],errors=[];
    for(const {cells,line} of body){
      const o={};keys.forEach((k,n)=>{if(k)o[k]=cells[n]});
      const r=normalize(o,now);
      r.errors.length?errors.push({row:line,message:r.errors.join('、')}):items.push(r.item);
    }
    return {items,errors};
  }
  // Annict番号か、タイトルと開始日が同じ作品は上書き、それ以外は追加
  function merge(old,add){
    const items=[...old],k=i=>fold(i.title)+'\n'+i.start,at=new Map(old.map((i,n)=>[k(i),n]));let added=0,updated=0;
    for(const i of add){
      const linked=i.annictId?items.findIndex(o=>o.annictId===i.annictId):-1,n=linked<0?at.get(k(i)):linked;
      if(n!==undefined){const o=items[n];items[n]={...i,id:o.id,annictId:i.annictId||o.annictId||null,log:i.log.length?i.log:o.log||[]};updated++}
      else{at.set(k(i),items.length);items.push(i);added++}
    }
    return {items,added,updated};
  }
  // ---- Annict ----
  const QUERY=`query($after:String){viewer{records(first:50,after:$after,orderBy:{field:CREATED_AT,direction:ASC}){
    nodes{createdAt episode{annictId number} work{annictId title episodesCount seasonYear seasonName viewerStatusState}}
    pageInfo{hasNextPage endCursor}}}}`;
  const local=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
  // 1話ごとの記録を作品ごとにまとめる。同じ話を見直した記録は、最初の1回だけ数える
  function fromRecords(records){
    const works=new Map;
    for(const {createdAt,episode:e,work:w} of records){
      if(!works.has(w.annictId)){
        const month={WINTER:'01',SPRING:'04',SUMMER:'07',AUTUMN:'10'}[w.seasonName]||'12';
        works.set(w.annictId,{annictId:w.annictId,title:w.title,total:w.episodesCount||null,state:w.viewerStatusState,season:w.seasonYear?`${w.seasonYear}-${month}-01`:'',eps:new Map});
      }
      const eps=works.get(w.annictId).eps,d=local(createdAt),was=eps.get(e.annictId);
      eps.set(e.annictId,{date:was&&was.date<d?was.date:d,number:e.number});
    }
    return [...works.values()].map(({eps,...w})=>({...w,log:[...eps.values()].map(e=>e.date).sort(),
      top:Math.max(0,...[...eps.values()].map(e=>e.number||0).filter(n=>w.total&&n<=w.total))}));
  }
  // 評価・メモ・ジャンル・タイトルには触らない。skipは、このサイトで削除した作品のAnnict番号
  function sync(old,works,now,skip=[]){
    const items=[...old],name=s=>fold(s).replace(/\s/g,'');let added=0,updated=0;
    for(const w of works){
      if(skip.includes(w.annictId))continue;
      let n=items.findIndex(i=>i.annictId===w.annictId);
      if(n<0)n=items.findLastIndex(i=>!i.annictId&&name(i.title)===name(w.title));
      const o=items[n],i=o?{...o}:normalize({title:w.title},now).item,fresh=w.log.length>(o?.log?.length||0);
      const first=w.log[0],last=w.log.at(-1);
      i.annictId=w.annictId;i.log=w.log;
      if(fresh){i.watched=Math.max(i.watched,w.log.length,w.top);if(!i.start||first<i.start)i.start=first}
      i.total=Math.max(i.total||0,w.total||0)||null;if(i.total&&i.watched>i.total)i.total=i.watched;
      // 放送中は登録済みの話数が増えていくので、全話見ても放送開始から半年は自動で完走にしない
      const full=i.total&&i.watched>=i.total,aired=!w.season||days(w.season,now)>183;
      const kept=o?.status==='完走'&&(!i.total||full);
      if(fresh||i.status==='視聴中'){
        i.status=w.state==='WATCHED'||kept||full&&aired?'完走':w.state==='STOP_WATCHING'?'中断':'視聴中';
        i.end=i.status==='視聴中'?'':o?.end&&o.end>last?o.end:last;
      }
      if(!o){items.push(i);added++}
      else if(JSON.stringify(o)!==JSON.stringify(i)){items[n]=i;updated++}
    }
    return {items,added,updated};
  }

  // ExcelのCSVはShift_JISのことがある
  function decode(bytes){
    try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return new TextDecoder('shift_jis').decode(bytes)}
  }
  return {STATUS,COLS,num,days,today,uid,parseDate,normalize,span,inYear,asOf,years,epsIn,pace,summary,buckets,genres,query,step,toCSV,fromCSV,merge,decode,QUERY,fromRecords,sync};
})();
if(typeof module!=='undefined')module.exports=Logic;
