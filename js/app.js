// 画面・出題・採点・成績の保存（成績は端末の localStorage だけに置く）

// ---------- 保存 ----------
const KEY="fp3_v1";
let S={};
try{const r=localStorage.getItem(KEY);if(r)S=JSON.parse(r)||{};}catch(e){}
// st: 知識問題ごと [正解, 解答]／dr: 分野ごとの計算／gp: 計算パターンごと／tp: 項目ごと
// mk: チェックした問題（知識は "k番号"、計算は問題そのものを保存）／gl: 計算パターンごとの直近の正誤（1/0）／srs: 知識問題の復習 [段階, 次に出す日]／log: 直近の解答 [分野, 正誤]／mock: 模試の記録／cur: 途中の模試
function initS(){["st","dr","gp","tp","srs","gl","mk"].forEach(k=>S[k]=S[k]||{});["log","mock"].forEach(k=>S[k]=S[k]||[]);}
initS();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){}}
const today=()=>{const d=new Date();return Math.floor((d.getTime()-d.getTimezoneOffset()*60000)/864e5);};
// 記録をブラウザーに消されにくくする（対応しているブラウザーだけ。断られても今までどおり動く）
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}

Q.forEach((q,i)=>q.id=i);
const $=id=>document.getElementById(id);
const pc=(a,b)=>b?Math.round(a/b*100)+"%":"—";

// 復習の間隔（日）：正解するたびに段階が上がり、間違えると今日に戻る
const IV=[0,1,3,7,14,30];
function record(q,ok){
  const inc=(o,k)=>{const v=o[k]||[0,0];v[1]++;if(ok)v[0]++;o[k]=v;};
  inc(S.tp,q.t);
  if(q.gen){inc(S.dr,q.f);inc(S.gp,q.k);S.gl[q.k]=ok?1:0;}
  else{
    const first=!S.st[q.id];inc(S.st,q.id);
    const s=S.srs[q.id]||[0,0];s[0]=ok?Math.min(first?2:s[0]+1,5):0;s[1]=today()+IV[s[0]];S.srs[q.id]=s;
  }
  S.log.push([q.f,ok?1:0]);if(S.log.length>800)S.log.splice(0,S.log.length-800);
}
const dueList=()=>Q.filter(q=>S.srs[q.id]&&S.srs[q.id][1]<=today());
// 未回答・間違えた問題（直近の解答が不正解）を、全体・分野・項目で絞って数える
function lists(o){
  o=o||{};const inK=q=>o.tid?q.t===o.tid:o.fid?q.f===o.fid:true,inG=g=>o.tid?g.t===o.tid:o.fid?TOPIC[g.t].f===o.fid:true;
  const K=Q.filter(inK),G=GENS.filter(inG);
  const gWrong=g=>S.gl[g.k]!==undefined?S.gl[g.k]===0:!!(S.gp[g.k]&&S.gp[g.k][0]<S.gp[g.k][1]);
  return {unK:K.filter(q=>!S.st[q.id]),unG:G.filter(g=>!S.gp[g.k]),wrK:K.filter(q=>S.srs[q.id]&&S.srs[q.id][0]===0),wrG:G.filter(gWrong)};
}
const cntUn=L=>L.unK.length+L.unG.length,cntWr=L=>L.wrK.length+L.wrG.length;

// ---------- チェック（復習したい問題に印を付ける） ----------
// 計算問題は数値ごと保存するので、同じ問題をもう一度解ける
const markKey=q=>q.gen?q.uid:"k"+q.id;
const isMarked=q=>!!(markKey(q)&&S.mk[markKey(q)]);
function toggleMark(q){
  if(isMarked(q))delete S.mk[markKey(q)];
  else if(q.gen){q.uid=q.uid||"g"+Date.now().toString(36)+Math.random().toString(36).slice(2,7);S.mk[q.uid]={q:q.q,c:q.c,a:q.a,e:q.e,f:q.f,t:q.t,k:q.k,gen:true,uid:q.uid,d:Date.now()};}
  else S.mk["k"+q.id]=Date.now();
  save();return isMarked(q);
}
function markedList(o){
  o=o||{};const inS=q=>o.tid?q.t===o.tid:o.fid?q.f===o.fid:true;
  return Object.entries(S.mk).map(([k,v])=>k[0]==="k"?Q[+k.slice(1)]:Object.assign({},v)).filter(q=>q&&TOPIC[q.t]&&inS(q));
}
const markBtn=(on,js)=>`<button class="mark ${on?"on":""}" onclick="${js}">${on?"★ チェック済み":"☆ チェック"}</button>`;
function markCur(b){const on=toggleMark(set[idx]);b.outerHTML=markBtn(on,"markCur(this)");}
function filterBtns(o,cls){
  const L=lists(o),a=JSON.stringify(o).replace(/"/g,"'"),u=cntUn(L),w=cntWr(L),m=markedList(o).length;
  return `<button class="${cls}" onclick="start(Object.assign(${a},{mode:'un'}))" ${u?"":"disabled"}>未回答<b>${u}</b></button>
  <button class="${cls}" onclick="start(Object.assign(${a},{mode:'wrong'}))" ${w?"":"disabled"}>間違い<b>${w}</b></button>
  <button class="${cls}" onclick="start(Object.assign(${a},{mode:'mark'}))" ${m?"":"disabled"}>★チェック<b>${m}</b></button>`;
}
const kindOf=q=>q.gen?"計算":q.ox?"○×":"三択";

// 推定得点（学科・60点満点）：分野ごとの直近の正答率を、模試の配分（FIELDS の m）で重み付け
const NEED=8,PASS=36,FULL=60;
function estimate(){
  let need=0,tot=0;
  for(const f of FIELDS){const L=S.log.filter(x=>x[0]===f.id).slice(-40);if(L.length<NEED){need+=NEED-L.length;continue;}tot+=f.m*sum(L.map(x=>x[1]))/L.length;}
  return need?{need}:{score:Math.round(tot)};
}
function coverage(){const a=Q.filter(q=>S.st[q.id]).length+GENS.filter(g=>S.gp[g.k]).length;return {a,n:Q.length+GENS.length};}
function topicInfo(t){
  const kq=Q.filter(q=>q.t===t.id),kg=GENS.filter(g=>g.t===t.id),seen=kq.filter(q=>S.st[q.id]).length+kg.filter(g=>S.gp[g.k]).length,all=kq.length+kg.length,st=S.tp[t.id]||[0,0];
  const acc=st[1]?st[0]/st[1]:0;
  const status=!st[1]?["未着手","s0"]:acc<0.7?["要復習","s1"]:seen<all?["途中","s2"]:["仕上がり","s3"];
  return {kq:kq.length,kg:kg.length,seen,all,st,acc,status};
}

// ---------- 学習（ホーム） ----------
function home(){
  const e=estimate(),cv=coverage(),due=dueList().length;
  let h=`<div class="card"><div class="score-row"><div><div class="small">推定得点（学科）</div>
   ${e.score!==undefined?`<div class="big-num ${e.score>=PASS?"ok":"ng"}">${e.score}<small>/${FULL}</small></div>`:`<div class="big-num muted">—</div><div class="small">あと ${e.need} 問ほど解くと表示</div>`}</div>
   <div><div class="small">合格ライン</div><div class="big-num">${PASS}<small>/${FULL}</small></div></div>
   <div><div class="small">網羅率</div><div class="big-num">${Math.round(cv.a/cv.n*100)}<small>%</small></div></div></div>
   <div class="bar"><i style="width:${cv.a/cv.n*100}%"></i></div>
   <p class="small" style="margin:0 0 10px">知識 ${Q.length}問（○× ${Q.filter(q=>q.ox).length}・三択 ${Q.filter(q=>!q.ox).length}）・計算 ${GENS.length}パターンのうち ${cv.a} を解いた</p>
   <button class="big" onclick="start({mode:'review'})" ${due?"":"disabled"}>今日の復習（${due}問）</button>
   <button class="big sec" onclick="go('mockhome')">模擬試験（学科60問・実技20問）</button></div>
  <div class="card"><p class="small" style="margin:0 0 8px">練習する</p>
   <button class="big" onclick="start({mode:'mix',n:10})">ミックス10問</button>
   <div class="row"><button class="big sec" onclick="start({mode:'ox',n:10})">○×10問</button><button class="big sec" onclick="start({mode:'tri',n:10})">三択10問</button><button class="big sec" onclick="start({mode:'g',n:10})">計算10問</button></div>
   <button class="big sec" onclick="start({mode:'weak',n:10})">苦手な計算10問</button>
   <div class="row">${filterBtns({},"big sec cnt")}</div>
   <p class="small" style="margin:2px 0 0">「間違い」は直近の解答が不正解だった問題で、正解すると外れます（計算は数値を変えて出題）。「★チェック」は問題画面で ☆ を押した問題で、計算も同じ数値のまま出ます。</p></div>
  <p class="small" style="margin:12px 2px 8px">分野別（％は正答率）</p>`;
  FIELDS.forEach(f=>{
    let a=0,b=0;Q.filter(q=>q.f===f.id).forEach(q=>{const s=S.st[q.id];if(s){a+=s[0];b+=s[1];}});
    const d=S.dr[f.id]||[0,0],nk=Q.filter(q=>q.f===f.id).length,ng=GENS.filter(g=>TOPIC[g.t].f===f.id).length;
    h+=`<div class="fbox"><div class="fname">${f.name}<small>${f.sub}</small></div><div class="row">
    <button class="fbtn" onclick="start({mode:'k',fid:'${f.id}'})">知識 ${nk}問<b>${pc(a,b)}</b></button>
    <button class="fbtn" onclick="start({mode:'g',fid:'${f.id}',n:10})">計算 ${ng}種<b>${pc(d[0],d[1])}</b></button></div>
    <div class="row chips">${filterBtns({fid:f.id},"chip")}</div></div>`;
  });
  h+=`<p class="small" style="margin:10px 2px">数値は2026年4月1日時点の法令（2026年6月〜2027年5月の試験）に合わせています。</p>
  <button class="link" onclick="go('backup')">記録の引き継ぎ・控え</button><br><button class="link" onclick="resetAll()">成績をリセット</button><span id="rs" class="small"></span>`;
  $("home").innerHTML=h;
}
// ---------- 記録の引き継ぎ（機種変更・別のブラウザーへ／念のための控え） ----------
const toCode=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o))));
const fromCode=t=>JSON.parse(decodeURIComponent(escape(atob(String(t).replace(/\s+/g,"")))));
function backup(){
  $("backup").innerHTML=`<button class="link" onclick="go('home')">← 学習へ</button>
  <div class="card"><p style="margin:0 0 6px"><b>記録の引き継ぎ・控え</b></p>
   <p class="small" style="margin:0 0 8px">成績はこの端末のブラウザーの中にだけ保存されています。「コードを作る」で出た文字列をコピーし、新しい端末のこの画面に貼り付けて「読み込む」を押すと、記録を移せます。メモアプリなどに貼っておけば、念のための控えにもなります。</p>
   <button class="big sec" id="bk">コードを作る</button>
   <textarea id="bkt" rows="4" placeholder="ここにコードが出ます／新しい端末ではここに貼り付け" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
   <div class="row"><button class="big sec" id="cp">コピー</button><button class="big sec" id="rd">読み込む</button></div>
   <p class="small" id="bkm" style="margin:4px 0 0"></p></div>`;
  const msg=t=>$("bkm").textContent=t,rd=$("rd"),disarm=()=>{delete rd.dataset.arm;rd.textContent="読み込む";};
  $("bkt").oninput=disarm;
  $("bk").onclick=()=>{$("bkt").value=toCode(S);disarm();msg("コードを作りました。全部コピーして、新しい端末や控えに貼り付けてください。");};
  $("cp").onclick=()=>{const t=$("bkt");if(!t.value){msg("先に「コードを作る」を押してください。");return;}t.select();const done=()=>msg("コピーしました。");try{navigator.clipboard.writeText(t.value).then(done,()=>{document.execCommand("copy");done();});}catch(e){document.execCommand("copy");done();}};
  rd.onclick=()=>{
    let o;try{o=fromCode($("bkt").value);if(!o||typeof o!=="object"||!o.st||typeof o.st!=="object")throw 0;}
    catch(e){disarm();msg("コードを読み込めませんでした。途中で切れずに全部コピーできているか確かめてください。");return;}
    if(!rd.dataset.arm){rd.dataset.arm=1;rd.textContent="もう一度押すと読み込みます";
      msg(`このコードの記録（解いた知識問題 ${Object.keys(o.st).length}問・模擬試験 ${(o.mock||[]).length}回）で、この端末の今の記録（${Object.keys(S.st).length}問・${S.mock.length}回）を置き換えます。`);return;}
    S=o;initS();save();disarm();msg("読み込みました。");
  };
}
let confirmReset=false;
function resetAll(){
  if(!confirmReset){confirmReset=true;$("rs").textContent=" もう一度押すとすべての記録を消します";return;}
  S={};initS();save();confirmReset=false;home();
}

// ---------- 範囲チェック ----------
function topics(){
  const cv=coverage();
  let h=`<div class="card"><p style="margin:0 0 6px"><b>出題範囲チェック</b></p>
  <p class="small" style="margin:0 0 8px">3級の出題範囲（6分野）を項目に分け、問題がどれだけあり、どこまで解けているかを表示します。項目をタップすると要点と練習。</p>
  <div class="meta"><span>網羅率 ${cv.a} / ${cv.n}</span><span>${Math.round(cv.a/cv.n*100)}%</span></div><div class="bar"><i style="width:${cv.a/cv.n*100}%"></i></div>
  <p class="small" style="margin:0"><span class="badge s0">未着手</span> <span class="badge s1">要復習</span>（正答率70%未満） <span class="badge s2">途中</span> <span class="badge s3">仕上がり</span></p></div>`;
  FIELDS.forEach(f=>{
    h+=`<p class="small" style="margin:14px 2px 6px"><b>${f.name}</b></p>`;
    TOPICS.filter(t=>t.f===f.id).forEach(t=>{const i=topicInfo(t);
      h+=`<button class="trow" onclick="openTopic('${t.id}')"><span class="tname">${t.name}<small>知識${i.kq}・計算${i.kg}　${i.seen}/${i.all}　正答率 ${pc(i.st[0],i.st[1])}</small></span><span class="badge ${i.status[1]}">${i.status[0]}</span></button>`;});
  });
  $("topics").innerHTML=h;
}
function openTopic(id){
  const t=TOPIC[id],i=topicInfo(t),f=FIELDS.find(x=>x.id===t.f);
  $("topic").innerHTML=`<button class="link" onclick="go('topics')">← 範囲チェックへ</button>
  <div class="card"><p class="small" style="margin:0">${f.name}</p><h2 style="margin:2px 0 4px;font-size:18px">${t.name}</h2>
  <p class="small" style="margin:0 0 8px">${t.terms}</p>
  <div class="meta"><span>解いた ${i.seen} / ${i.all}　正答率 ${pc(i.st[0],i.st[1])}</span><span class="badge ${i.status[1]}">${i.status[0]}</span></div>
  <button class="big" onclick="start({mode:'mix',tid:'${id}',n:10})">この項目を10問</button>
  <div class="row">${i.kq?`<button class="big sec" onclick="start({mode:'k',tid:'${id}'})">知識 ${i.kq}問</button>`:""}${i.kg?`<button class="big sec" onclick="start({mode:'g',tid:'${id}',n:10})">計算 ${i.kg}種</button>`:""}</div>
  <div class="row chips">${filterBtns({tid:id},"chip")}</div></div>
  <div class="card f"><h3>要点</h3>${t.n.map(x=>`<p>・${x}</p>`).join("")}</div>`;
  go("topic");
}

// ---------- 練習の出題 ----------
let set=[],idx=0,correct=0,missed=[],hits=[],last=null,backTo="home";
function pickK(L,n){// まだ解いていない問題・正答率の低い問題を先に出す
  const w=q=>{const s=S.st[q.id];return (s?s[0]/s[1]:-1)+Math.random()*0.35;};
  L=L.map(q=>[w(q),q]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);return n?L.slice(0,n):shuffle(L);
}
function weakPool(){// 正答率の低いパターンほど出やすくする
  const L=[];GENS.forEach(g=>{const s=S.gp[g.k],w=s?Math.round((1-s[0]/s[1])*6)+1:3;for(let i=0;i<w;i++)L.push(g);});return L;
}
function shuffle(a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function start(o){
  last=o;backTo=o.tid?"topic":"home";
  const byScope=q=>o.tid?q.t===o.tid:o.fid?q.f===o.fid:true;
  const n=o.n;
  if(o.mode==="review")set=shuffle(dueList()).slice(0,30);
  else if(o.mode==="mark")set=shuffle(markedList(o)).slice(0,30);
  else if(o.mode==="un"||o.mode==="wrong"){// 1回 20問まで。続きは結果画面から
    const L=lists(o),K=o.mode==="un"?L.unK:L.wrK,G=o.mode==="un"?L.unG:L.wrG;
    set=shuffle(K.map(q=>({q})).concat(G.map(g=>({g})))).slice(0,20).map(x=>x.q||genOne({pool:[x.g]}));}
  else if(o.mode==="k")set=pickK(Q.filter(byScope),n);
  else if(o.mode==="ox")set=pickK(Q.filter(q=>q.ox&&byScope(q)),n||10);
  else if(o.mode==="tri"){// 三択：知識の三択と計算を半分ずつ
    const k=pickK(Q.filter(q=>!q.ox&&byScope(q)),Math.ceil((n||10)/2));set=shuffle(k.concat(Array.from({length:(n||10)-k.length},()=>genOne({fid:o.fid,tid:o.tid}))));}
  else if(o.mode==="g")set=Array.from({length:n||10},()=>genOne({fid:o.fid,tid:o.tid}));
  else if(o.mode==="weak"){const P=weakPool();set=Array.from({length:n||10},()=>genOne({pool:P}));}
  else{const hasG=GENS.some(g=>o.tid?g.t===o.tid:o.fid?TOPIC[g.t].f===o.fid:true);
    const k=pickK(Q.filter(byScope),hasG?Math.ceil((n||10)*0.6):(n||10));
    const g=hasG?Array.from({length:(n||10)-k.length},()=>genOne({fid:o.fid,tid:o.tid})):[];set=shuffle(k.concat(g));}
  if(!set.length){go(backTo);return;}
  idx=0;correct=0;missed=[];hits=[];go("quiz");render();
}
// ○×は「適切・不適切」の順のまま横に並べる。三択は毎回並べ替える
const orderOf=q=>q.ox?[0,1]:shuffle(q.c.map((_,i)=>i));
function choicesHtml(q,order,cls){const b=order.map(i=>`<button class="choice ${cls?cls(i):""}" data-i="${i}">${q.c[i]}</button>`).join("");return q.ox?`<div class="oxrow">${b}</div>`:b;}
function render(){
  const q=set[idx],f=FIELDS.find(x=>x.id===q.f),t=TOPIC[q.t];
  let h=`<div class="meta"><span>${f.name}・${t.name}</span><span>${idx+1} / ${set.length}</span></div><div class="bar"><i style="width:${idx/set.length*100}%"></i></div>
  <div class="card"><div class="mrow">${markBtn(isMarked(q),"markCur(this)")}</div><div class="qtext"><span class="kind">${kindOf(q)}</span>${q.q}</div>`;
  h+=choicesHtml(q,orderOf(q));
  h+=`<div id="fb"></div></div><button class="link" onclick="go(backTo)">← やめる</button>`;
  $("quiz").innerHTML=h;
  document.querySelectorAll("#quiz .choice").forEach(b=>b.onclick=()=>answer(+b.dataset.i));
  window.scrollTo(0,0);
}
function answer(i){
  const q=set[idx],ok=i===q.a;
  document.querySelectorAll("#quiz .choice").forEach(b=>{b.disabled=true;const k=+b.dataset.i;if(k===q.a)b.classList.add("ok");else if(k===i)b.classList.add("ng");});
  record(q,ok);if(ok){correct++;hits.push(q);}else missed.push(q);save();
  const due=!q.gen&&S.srs[q.id]?S.srs[q.id][1]-today():null;
  $("fb").innerHTML=`<div class="exp ${ok?"ok":"ng"}"><b class="v">${ok?"正解":"不正解"}${q.ox?`（${q.a?"不適切":"適切"}）`:""}</b>${q.e}
  ${due!==null?`<div class="small" style="margin-top:6px">${due<=0?"今日の復習にもう一度出ます":`次の復習：${due}日後`}</div>`:""}</div>
  <button class="big" id="nx">${idx+1<set.length?"次の問題":"結果を見る"}</button>`;
  $("nx").onclick=()=>{idx++;idx<set.length?render():result();};
  $("fb").scrollIntoView({behavior:"smooth",block:"nearest"});
}
function result(){
  const e=estimate();
  let h=`<div class="card"><p class="small" style="text-align:center;margin:0">結果</p><div class="score">${correct} / ${set.length}</div>
  <p style="text-align:center;margin:0 0 12px" class="small">正答率 ${Math.round(correct/set.length*100)}%${e.score!==undefined?`　推定得点 ${e.score}/${FULL}`:""}</p>`;
  if(last&&last.mode==="mark"){const r=markedList(last).length;if(r)h+=`<button class="big" id="more">もう一度チェックした問題を解く（${r}問）</button>`;}
  else if(last&&(last.mode==="un"||last.mode==="wrong")){const L=lists(last),r=last.mode==="un"?cntUn(L):cntWr(L);
    h+=r?`<button class="big" id="more">続けて解く（${last.mode==="un"?"未回答":"間違い"} 残り ${r}問）</button>`:`<p class="small" style="text-align:center;margin:0 0 10px">${last.mode==="un"?"未回答の問題はもうありません":"間違えた問題はもうありません"}</p>`;}
  else if(last&&last.mode!=="k"&&last.mode!=="review")h+=`<button class="big" id="more">続けて10問</button>`;
  const hm=hits.filter(isMarked);
  if(last&&last.mode==="mark"&&hm.length)h+=`<button class="big sec" id="um">正解した ${hm.length} 問のチェックを外す</button>`;
  if(missed.length)h+=`<button class="big sec" id="rm">間違えた ${missed.length} 問をもう一度</button>`;
  h+=`<button class="big sec" onclick="go(backTo)">戻る</button></div>`;
  $("quiz").innerHTML=h;
  if($("more"))$("more").onclick=()=>start(Object.assign({},last,["un","wrong","mark"].includes(last.mode)?{}:{n:10}));
  if(missed.length)$("rm").onclick=()=>{set=shuffle(missed);idx=0;correct=0;missed=[];hits=[];render();};
  if($("um"))$("um").onclick=function(){hm.forEach(q=>{if(isMarked(q))toggleMark(q);});this.outerHTML=`<p class="small" style="text-align:center;margin:0 0 10px">チェックを外しました（残り ${markedList(last).length}問）</p>`;};
  window.scrollTo(0,0);
}

// ---------- 模擬試験 ----------
// 学科：○×30問（問1〜30）＋三択30問（問31〜60）・90分・60点満点で36点以上
// 実技：日本FP協会「資産設計提案業務」と同じ 三答択一20問・60分・100点満点（1問5点）で60点以上
const MOCKS={
 gk:{name:"学科",n:60,min:90,full:60,pass:36,per:1,desc:"本番と同じ 60問・90分。問1〜30が○×（各分野5問）、問31〜60が三択（各分野5問、計算を含む）。60点満点で36点以上が合格ラインです。"},
 jg:{name:"実技（資産設計提案業務）",n:20,min:60,full:100,pass:60,per:5,desc:"日本FP協会の実技と同じ 三答択一20問・60分。計算・資料の読み取りが中心です。1問5点の100点満点で60点以上が合格ラインです。"}
};
const JG_ALLOC={lp:4,rk:3,fn:3,tx:4,re:3,sz:3};
let timer=null,mockSubmitArm=false;
const mockMs=M=>MOCKS[M.type].min*60*1000;
function mockHome(){
  const c=S.cur,H=S.mock.slice().reverse();
  let h="";
  if(c)h+=`<div class="card"><p style="margin:0 0 6px"><b>途中の模擬試験（${MOCKS[c.type].name}）</b></p>
   <button class="big" onclick="mockResume()">続きから（残り ${fmtTime(c.start+mockMs(c)-Date.now())}）</button><button class="big sec" id="mnew">破棄する</button></div>`;
  for(const [k,m] of Object.entries(MOCKS))h+=`<div class="card"><p style="margin:0 0 6px"><b>${m.name}の模擬試験</b></p>
   <p class="small" style="margin:0 0 10px">${m.desc}解答中は正誤を表示しません。電卓は右下のボタンから使えます。</p>
   <button class="big ${k==="gk"?"":"sec"}" onclick="mockStart('${k}')" ${c?"disabled":""}>${m.name}（${m.n}問・${m.min}分）を始める</button></div>`;
  if(H.length){
    h+=`<div class="card"><p class="small" style="margin:0 0 6px">これまでの成績（線は合格ライン）</p><div class="trend">${S.mock.slice(-12).map(m=>{const p=m.s/m.full*100;return `<i class="${m.s>=m.pass?"ok":"ng"}" style="height:${Math.max(4,p)}%" title="${m.s}"></i>`;}).join("")}<span class="line60"></span></div>
    ${tblHtml(["日付","種類","得点","時間",""],H.slice(0,15).map(m=>[new Date(m.d).toLocaleDateString("ja-JP",{month:"numeric",day:"numeric"}),m.type==="gk"?"学科":"実技",`<b>${m.s}</b>/${m.full}`,fmtTime(m.sec*1000),m.s>=m.pass?`<span class="badge s3">合格圏</span>`:`<span class="badge s1">あと${m.pass-m.s}</span>`]))}</div>`;
  }
  $("mockhome").innerHTML=h;
  if($("mnew"))$("mnew").onclick=function(){if(this.dataset.arm){S.cur=null;save();mockHome();}else{this.dataset.arm=1;this.textContent="もう一度押すと破棄します";}};
}
function tblHtml(head,rows){return `<table class="qt"><tr>${head.map(x=>`<th>${x}</th>`).join("")}</tr>${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</table>`;}
function fmtTime(ms){ms=Math.max(0,ms);const s=Math.round(ms/1000);return `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;}
// 分野の計算パターンから n 問（同じパターンが続かないように）
function gensFor(fid,n){const P=shuffle(GENS.filter(g=>TOPIC[g.t].f===fid));return Array.from({length:n},(_,i)=>genOne({pool:[P[i%P.length]]}));}
function mockStart(type){
  let out=[];
  if(type==="gk"){
    const ox=[],tri=[];
    FIELDS.forEach(f=>{
      const h=f.m/2;
      shuffle(Q.filter(q=>q.f===f.id&&q.ox)).slice(0,h).forEach(q=>ox.push({kid:q.id}));
      const ng=2,K=shuffle(Q.filter(q=>q.f===f.id&&!q.ox)).slice(0,h-ng);
      tri.push(...shuffle(K.map(q=>({kid:q.id})).concat(gensFor(f.id,ng))));
    });
    out=ox.concat(tri);
  }else{
    FIELDS.forEach(f=>{const n=JG_ALLOC[f.id],ng=Math.round(n*0.7),K=shuffle(Q.filter(q=>q.f===f.id&&!q.ox)).slice(0,n-ng);
      out.push(...shuffle(gensFor(f.id,ng).concat(K.map(q=>({kid:q.id})))));});
  }
  out.forEach(x=>x.order=orderOf(mq(x)));
  S.cur={type,qs:out,ans:out.map(()=>null),flag:out.map(()=>false),start:Date.now(),idx:0};save();
  mockResume();
}
const mq=x=>x.kid!==undefined?Q[x.kid]:x;
function mockResume(){if(!S.cur)return go("mockhome");if(Date.now()-S.cur.start>=mockMs(S.cur))return mockFinish();go("mock");mockRender();
  clearInterval(timer);timer=setInterval(()=>{if(!S.cur){clearInterval(timer);return;}const r=S.cur.start+mockMs(S.cur)-Date.now();const el=$("mtime");if(el){el.textContent=fmtTime(r);el.classList.toggle("warn",r<10*60*1000);}if(r<=0)mockFinish();},1000);}
function mockRender(pal){
  const M=S.cur,x=M.qs[M.idx],q=mq(x),f=FIELDS.find(v=>v.id===q.f),done=M.ans.filter(a=>a!==null).length;mockSubmitArm=false;
  let h=`<div class="mhead"><span>${MOCKS[M.type].name} ${M.idx+1}/${M.qs.length}　<span class="small">解答 ${done}</span></span><span id="mtime" class="mtime">${fmtTime(M.start+mockMs(M)-Date.now())}</span></div>
  <div class="bar"><i style="width:${done/M.qs.length*100}%"></i></div>`;
  if(pal){h+=`<div class="card"><p class="small" style="margin:0 0 8px">問題の一覧（★は見直し）</p><div class="pal">${M.qs.map((_,i)=>`<button class="${M.ans[i]!==null?"done":""} ${i===M.idx?"cur":""}" onclick="mockGo(${i})">${i+1}${M.flag[i]?"★":""}</button>`).join("")}</div>
    <button class="big" id="msub">提出する（未解答 ${M.qs.length-done}問）</button><button class="big sec" onclick="mockRender()">問題に戻る</button></div>`;
    $("mock").innerHTML=h;$("msub").onclick=function(){if(mockSubmitArm)mockFinish();else{mockSubmitArm=true;this.textContent="もう一度押すと提出します";}};return;}
  h+=`<div class="card"><p class="small" style="margin:0 0 4px">${f.name}</p><div class="qtext"><span class="kind">${q.ox?"○×":"三択"}</span>${q.q}</div>`;
  h+=choicesHtml(q,x.order,i=>M.ans[M.idx]===i?"sel":"");
  h+=`</div><div class="row"><button class="big sec" onclick="mockGo(${M.idx-1})" ${M.idx?"":"disabled"}>← 前</button>
  <button class="big sec" onclick="mockFlag()">${M.flag[M.idx]?"★ 見直し中":"☆ 見直し"}</button>
  <button class="big sec" onclick="mockGo(${M.idx+1})" ${M.idx+1<M.qs.length?"":"disabled"}>次 →</button></div>
  <button class="big" onclick="mockRender(true)">問題の一覧・提出</button>
  <button class="link" onclick="clearInterval(timer);go('mockhome')">← 中断（時間は進みます）</button>`;
  $("mock").innerHTML=h;
  document.querySelectorAll("#mock .choice").forEach(b=>b.onclick=()=>mockPick(+b.dataset.i));
  window.scrollTo(0,0);
}
function mockPick(i){const M=S.cur;M.ans[M.idx]=M.ans[M.idx]===i?null:i;save();mockRender();}
function mockGo(i){const M=S.cur;if(i<0||i>=M.qs.length)return;M.idx=i;save();mockRender();}
function mockFlag(){const M=S.cur;M.flag[M.idx]=!M.flag[M.idx];save();mockRender();}
function mockFinish(){
  clearInterval(timer);const M=S.cur;if(!M)return;const T=MOCKS[M.type];
  const sec=Math.min(mockMs(M),Date.now()-M.start)/1000,byF={};let c=0;
  M.qs.forEach((x,i)=>{const q=mq(x),ok=M.ans[i]===q.a;if(ok)c++;record(q,ok);const v=byF[q.f]||[0,0];v[1]++;if(ok)v[0]++;byF[q.f]=v;});
  const s=c*T.per;
  S.mock.push({d:Date.now(),type:M.type,s,full:T.full,pass:T.pass,c,sec:Math.round(sec),f:byF});if(S.mock.length>50)S.mock.shift();
  const R=M;S.cur=null;save();
  let h=`<div class="card"><p class="small" style="text-align:center;margin:0">${T.name}の模擬試験の結果</p><div class="score ${s>=T.pass?"okc":"ngc"}">${s}<small>/${T.full}点</small></div>
  <p style="text-align:center;margin:0 0 6px">${s>=T.pass?`<span class="badge s3">合格ライン到達</span>`:`<span class="badge s1">合格ラインまであと ${T.pass-s}点</span>`}</p>
  <p class="small" style="text-align:center;margin:0 0 10px">${c} / ${R.qs.length} 問正解　時間 ${fmtTime(sec*1000)}</p>
  ${tblHtml(["分野","正解",""],FIELDS.map(f=>{const v=byF[f.id]||[0,0];return [f.name,`${v[0]} / ${v[1]}`,`<span class="minibar"><i style="width:${v[1]?v[0]/v[1]*100:0}%"></i></span>`];}))}
  <button class="big" style="margin-top:10px" onclick="go('mockhome')">模試のページへ</button></div>
  <p class="small" style="margin:12px 2px 6px">見直し（タップで解説）</p>`;
  REV=R.qs.map(mq);
  R.qs.forEach((x,i)=>{const q=mq(x),a=R.ans[i],ok=a===q.a;
    h+=`<details class="rev ${ok?"ok":"ng"}"><summary>${ok?"○":"×"} ${i+1}. ${FIELDS.find(f=>f.id===q.f).name}・${TOPIC[q.t].name}</summary><div class="mrow">${markBtn(isMarked(q),`markRev(${i},this)`)}</div><div class="qtext">${q.q}</div>
    <p class="small">あなたの答え：${a===null?"未解答":q.c[a]}<br>正解：<b>${q.c[q.a]}</b></p><div class="exp ${ok?"ok":"ng"}">${q.e}</div></details>`;});
  $("mock").innerHTML=h;go("mock");window.scrollTo(0,0);
}
let REV=[];
function markRev(i,b){const on=toggleMark(REV[i]);b.outerHTML=markBtn(on,`markRev(${i},this)`);}

// ---------- まとめ（数字・速算表・係数） ----------
let ftab="num";
function formula(){
  const T=[["num","数字"],["tax","所得税"],["gift","贈与・相続"],["coef","係数"]];
  let h=`<div class="subtabs">${T.map(([k,n])=>`<button class="${k===ftab?"on":""}" onclick="ftab='${k}';formula()">${n}</button>`).join("")}</div>`;
  h+=SUMMARY[ftab]();
  $("formula").innerHTML=h;
}
const SUMMARY={
 num:()=>`<p class="small" style="margin:0 2px 8px">2026年4月1日時点の法令（2026年6月〜2027年5月の試験）にもとづく、よく出る数字です。</p>
<div class="card f"><h3>ライフプランニング</h3><ul>
<li>国民年金保険料 月17,920円／老齢基礎年金の満額 847,300円（2026年度）</li>
<li>受給資格期間 10年／繰上げ 1か月0.4%減／繰下げ 1か月0.7%増（75歳まで）</li>
<li>付加保険料 月400円 → 付加年金 200円×月数</li>
<li>在職老齢年金の支給停止調整額 65万円（2026年度）</li>
<li>傷病手当金 4日目から 2/3・通算1年6か月／出産育児一時金 50万円</li>
<li>任意継続 20日以内に申出・最長2年・保険料は全額自己負担</li>
<li>被扶養者 年収130万円未満（60歳以上・障害者は180万円未満）</li>
<li>フラット35 融資額 最高1億2,000万円（購入価格の100%以内）</li></ul></div>
<div class="card f"><h3>リスク管理</h3><ul>
<li>クーリングオフ 8日以内／保険契約者保護機構 生保は責任準備金等の90%</li>
<li>生命保険料控除（新契約）所得税 各4万円・合計12万円、住民税 各2.8万円・合計7万円</li>
<li>地震保険 火災保険の30〜50%・建物5,000万円・家財1,000万円まで／地震保険料控除 所得税5万円・住民税2.5万円</li>
<li>自賠責 死亡3,000万円・傷害120万円・後遺障害75万〜4,000万円</li></ul></div>
<div class="card f"><h3>金融資産運用</h3><ul>
<li>預金保険 元本1,000万円＋利息（決済用預金は全額）／投資者保護基金 1,000万円</li>
<li>NISA つみたて120万円・成長240万円／生涯1,800万円（成長は1,200万円まで）</li>
<li>上場株式・預貯金の利子 20.315%／投資適格債 BBB以上</li>
<li>受渡し 約定日から3営業日目</li></ul></div>
<div class="card f"><h3>タックスプランニング</h3><ul>
<li>所得税の税率 5〜45%／住民税の所得割 10%／復興特別所得税 2.1%</li>
<li>退職所得控除 20年以下40万円×年数（最低80万円）、20年超 800万円＋70万円×（年数−20）</li>
<li>一時所得の特別控除 50万円、2分の1を総所得に算入</li>
<li>配偶者・扶養親族の所得要件 合計所得62万円以下（2026年度試験）</li>
<li>扶養控除 一般38万円・特定（19〜22歳）63万円・老人48万円・同居老親58万円</li>
<li>医療費控除 10万円（総所得200万円未満は5%）超・上限200万円</li>
<li>住宅ローン控除 年末残高×0.7%・合計所得2,000万円以下</li>
<li>青色申告特別控除 65万円・55万円・10万円／承認申請 3月15日まで</li>
<li>確定申告 2月16日〜3月15日／準確定申告 4か月以内</li></ul></div>
<div class="card f"><h3>不動産</h3><ul>
<li>公示価格 1月1日（国交省）／基準地 7月1日（都道府県）／路線価 公示の80%／固定資産税評価額 公示の70%・3年ごと</li>
<li>手付の上限（業者が売主）20%／専任媒介 2週に1回報告・3か月</li>
<li>普通借地 30年以上／一般定期借地 50年以上／事業用定期借地 10年以上50年未満（公正証書）</li>
<li>接道 幅員4m以上に2m以上／容積率の乗数 住居系4/10・その他6/10</li>
<li>固定資産税 1.4%・小規模住宅用地1/6／都市計画税 0.3%・1/3</li>
<li>譲渡所得 長期20.315%・短期39.63%（1月1日に5年超）／概算取得費5%／居住用3,000万円控除</li></ul></div>
<div class="card f"><h3>相続・事業承継</h3><ul>
<li>贈与税の基礎控除 110万円／配偶者控除 2,000万円（婚姻20年以上）／申告 2月1日〜3月15日</li>
<li>相続時精算課税 60歳以上→18歳以上・年110万円＋累計2,500万円・超過20%</li>
<li>相続税の基礎控除 3,000万円＋600万円×法定相続人／保険金・退職金の非課税 500万円×法定相続人</li>
<li>配偶者の税額軽減 1億6,000万円か法定相続分まで／申告 10か月以内／放棄 3か月以内</li>
<li>小規模宅地 特定居住用330㎡・80%／特定事業用400㎡・80%／貸付事業用200㎡・50%</li>
<li>借家権割合 30%／貸家建付地 自用地×（1−借地権割合×30%×賃貸割合）</li></ul></div>`,
 tax:()=>`<div class="card f"><h3>所得税の速算表</h3>${tblHtml(["課税総所得金額","税率","控除額"],[["195万円以下","5%","0円"],["195万円超〜330万円以下","10%","97,500円"],["330万円超〜695万円以下","20%","427,500円"],["695万円超〜900万円以下","23%","636,000円"],["900万円超〜1,800万円以下","33%","1,536,000円"],["1,800万円超〜4,000万円以下","40%","2,796,000円"],["4,000万円超","45%","4,796,000円"]])}
<p class="small">税額 = 課税総所得金額 × 税率 − 控除額</p></div>
<div class="card f"><h3>10種類の所得</h3>${tblHtml(["所得","計算"],[["利子","収入金額（源泉分離 20.315%）"],["配当","収入金額 − 株式等を取得するための負債の利子"],["不動産","総収入金額 − 必要経費（− 青色申告特別控除）"],["事業","総収入金額 − 必要経費（− 青色申告特別控除）"],["給与","収入金額 − 給与所得控除額"],["退職","（収入金額 − 退職所得控除額）× 1/2"],["山林","総収入金額 − 必要経費 − 特別控除50万円"],["譲渡","総収入金額 −（取得費 + 譲渡費用）− 特別控除"],["一時","総収入金額 − 支出金額 − 特別控除50万円（1/2を算入）"],["雑","公的年金等 − 公的年金等控除額 ＋ その他の収入 − 必要経費"]])}</div>
<div class="card f"><h3>損益通算</h3><p>通算できる損失：<b>不動産・事業・山林・譲渡</b>（ふ・じ・さん・じょう）</p>
<p>できないもの：不動産所得の土地取得の借入金利子／別荘・ゴルフ会員権の譲渡損失／一時所得・雑所得の損失／NISA 口座の損失</p></div>
<div class="card f"><h3>給与所得控除額（一部）</h3>${tblHtml(["給与等の収入金額","控除額"],[["360万円超〜660万円以下","収入 × 20% + 44万円"],["660万円超〜850万円以下","収入 × 10% + 110万円"],["850万円超","195万円"]])}
<p class="small">低い収入の部分（最低保障額など）は2025・2026年に続けて改正されたので、本番の資料の数字を使ってください。</p></div>`,
 gift:()=>`<div class="card f"><h3>贈与税の速算表（特例税率）</h3><p class="small">18歳以上の子・孫が直系尊属から受けた贈与</p>${tblHtml(["基礎控除後の課税価格","税率","控除額"],[["200万円以下","10%","—"],["400万円以下","15%","10万円"],["600万円以下","20%","30万円"],["1,000万円以下","30%","90万円"],["1,500万円以下","40%","190万円"],["3,000万円以下","45%","265万円"],["4,500万円以下","50%","415万円"],["4,500万円超","55%","640万円"]])}</div>
<div class="card f"><h3>贈与税の速算表（一般税率）</h3>${tblHtml(["基礎控除後の課税価格","税率","控除額"],[["200万円以下","10%","—"],["300万円以下","15%","10万円"],["400万円以下","20%","25万円"],["600万円以下","30%","65万円"],["1,000万円以下","40%","125万円"],["1,500万円以下","45%","175万円"],["3,000万円以下","50%","250万円"],["3,000万円超","55%","400万円"]])}</div>
<div class="card f"><h3>相続税の速算表</h3>${tblHtml(["法定相続分に応ずる取得金額","税率","控除額"],[["1,000万円以下","10%","—"],["3,000万円以下","15%","50万円"],["5,000万円以下","20%","200万円"],["1億円以下","30%","700万円"],["2億円以下","40%","1,700万円"],["3億円以下","45%","2,700万円"],["6億円以下","50%","4,200万円"],["6億円超","55%","7,200万円"]])}</div>
<div class="card f"><h3>法定相続分と遺留分</h3>${tblHtml(["相続人","配偶者","ほかの相続人"],[["配偶者と子","1/2","1/2（人数で等分）"],["配偶者と直系尊属","2/3","1/3"],["配偶者と兄弟姉妹","3/4","1/4（半血は全血の1/2）"]])}
<p>遺留分：全体で1/2（直系尊属だけなら1/3）× 法定相続分。兄弟姉妹にはない。</p></div>`,
 coef:()=>`<div class="card f"><h3>6つの係数の使い分け</h3>${tblHtml(["係数","求めるもの"],[["終価係数","今の元本 → 将来の元利合計"],["現価係数","将来の目標額 → 今いくら必要か"],["年金終価係数","毎年の積立額 → 将来の元利合計"],["減債基金係数","将来の目標額 → 毎年の積立額"],["資本回収係数","今の元本 → 毎年の取崩額・ローンの返済額"],["年金現価係数","毎年の受取額 → 今必要な元本"]])}
<p>逆数の関係：終価⇔現価、年金終価⇔減債基金、資本回収⇔年金現価</p></div>
<div class="card f"><h3>係数表の例（年利2%）</h3>${tblHtml(["期間","終価","現価","年金終価","減債基金","資本回収","年金現価"],[5,10,15,20].map(n=>[n+"年",...COEF.map(([_,f])=>f(0.02,n).toFixed(3))]))}</div>
<div class="card f"><h3>利回りの計算</h3><p>債券の利回り（%）=（表面利率 +（償還価格または売却価格 − 買値）÷ 年数）÷ 買値 × 100</p>
<p>72の法則：2倍になる年数 ≒ 72 ÷ 利率（%）</p>
<p>キャッシュフロー表：n年後の額 = 今の額 ×（1 + 変動率）ⁿ</p></div>`
};

// ---------- 電卓 ----------
let calcE="",calcAns=0;
function calcOpen(){$("calc").classList.remove("hide");calcShow();}
function calcClose(){$("calc").classList.add("hide");}
function calcShow(r){$("cexp").textContent=calcE||"0";$("cres").textContent=r!==undefined?r:"";}
function calcKey(k){
  if(k==="C"){calcE="";return calcShow();}
  if(k==="←"){calcE=calcE.replace(/(Ans|.)$/,"");return calcShow();}
  if(k==="="){try{const v=calcEval(calcE);calcAns=v;calcShow("= "+(Math.abs(v)<1e-12?0:(+v.toPrecision(12)).toLocaleString("ja-JP",{maximumFractionDigits:8})));}catch(e){calcShow("式を確認してください");}return;}
  calcE+=k;calcShow();
}
// + − × ÷ ^ % ( ) と小数・Ans を読む小さな構文解析（eval は使わない）。% は直前の数を100で割る
function calcEval(s){
  let i=0;const eat=c=>{if(s.startsWith(c,i)){i+=c.length;return true;}return false;};
  function expr(){let v=term();for(;;){if(eat("+"))v+=term();else if(eat("−")||eat("-"))v-=term();else return v;}}
  function term(){let v=unary();for(;;){if(eat("×"))v*=unary();else if(eat("÷"))v/=unary();else return v;}}
  function unary(){if(eat("−")||eat("-"))return -unary();return power();}
  function power(){let b=post();if(eat("^"))return Math.pow(b,unary());return b;}
  function post(){let v=prim();while(eat("%"))v/=100;return v;}
  function prim(){
    if(eat("(")){const v=expr();eat(")");return v;}
    if(eat("Ans"))return calcAns;
    const m=/^\d*\.?\d+/.exec(s.slice(i));if(!m)throw 0;i+=m[0].length;return parseFloat(m[0]);
  }
  const v=expr();if(i<s.length)throw 0;return v;
}

// ---------- 画面切り替え ----------
const VIEWS=["home","topics","topic","mockhome","mock","formula","quiz","backup"];
const TABOF={home:"home",quiz:"home",topics:"topics",topic:"topics",mockhome:"mockhome",mock:"mockhome",formula:"formula",backup:"home"};
function go(v){
  VIEWS.forEach(x=>$(x).classList.toggle("hide",x!==v));
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("on",t.dataset.v===TABOF[v]));
  if(v==="home")home();else if(v==="topics")topics();else if(v==="mockhome")mockHome();else if(v==="formula")formula();else if(v==="backup")backup();
  if(v!=="mock")clearInterval(timer);
  window.scrollTo(0,0);
}
document.querySelectorAll(".tab").forEach(t=>t.onclick=()=>go(t.dataset.v));
document.querySelectorAll("#calc [data-k]").forEach(b=>b.onclick=()=>calcKey(b.dataset.k));
save();
go("home");
// オフライン対応（ホーム画面アプリ用）
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")){
  window.addEventListener("load",()=>{navigator.serviceWorker.register("sw.js").catch(()=>{});});
}
