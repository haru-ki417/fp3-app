// 計算ドリル：数値を毎回変えて三択の問題を作る。答えはここで計算する
// add(項目, 名前, 関数)。各関数は {q, c, a:0, e, gen:true} を返す（選択肢は表示のときに並べ替える）
const ri=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const sum=a=>a.reduce((s,v)=>s+v,0);
const gcd=(a,b)=>b?gcd(b,a%b):Math.abs(a);
const frac=(a,b)=>{const g=gcd(a,b);return b/g===1?String(a/g):(a/g)+"/"+(b/g);};
const cl=v=>Math.round(v*1e6)/1e6;// 小数の計算の誤差を消す
// 3けたごとのカンマ。負の数は全角のマイナス
function cm(v,d){d=d||0;const s=Math.abs(cl(v)).toFixed(d).split(".");s[0]=s[0].replace(/\B(?=(\d{3})+(?!\d))/g,",");return (cl(v)<0?"−":"")+s.join(".");}
const yen=v=>cm(Math.round(v))+"円";
// 万円の表示。1億以上は「1億2,000万円」の形にする
const man=v=>{const d=Number.isInteger(cl(v))?0:1;if(Math.abs(v)<10000)return cm(v,d)+"万円";const o=Math.floor(Math.abs(v)/10000),r=cl(Math.abs(v)-o*10000);return (v<0?"−":"")+o+"億"+(r?cm(r,d)+"万円":"円");};
function fmt(v,d){if(d===undefined)d=2;let s=(Math.round(v*Math.pow(10,d))/Math.pow(10,d)).toFixed(d);if(/^-0\.?0*$/.test(s))s=s.slice(1);return s.replace("-","−");}
const pct=d=>v=>fmt(v,d)+"%";
const tbl=(head,rows)=>`<table class="qt">${head?`<tr>${head.map(x=>`<th>${x}</th>`).join("")}</tr>`:""}${rows.map(r=>`<tr>${r.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</table>`;
// 数値の選択肢を3つ作る（ans: 正解、wr: よくある誤答、F: 表示の形）
function mk(q,ans,wr,e,F){
  const c=[F(ans)];
  for(const w of wr){if(!isFinite(w)||w<0&&ans>=0)continue;const s=F(w);if(!c.includes(s))c.push(s);if(c.length===3)break;}
  // 足りなければ正解を少しずらした値で埋める（正解が小さい値や0のときも埋まるようにする）
  const base=Math.abs(ans)||1;let t=0;
  while(c.length<3&&t<300){t++;const k=(Math.random()<.5?-1:1)*(0.06+Math.random()*0.3),v=ans+base*k;if(v<0&&ans>=0)continue;
    const p=Math.pow(10,Math.floor(Math.log10(Math.abs(v)||1))-1);const s=F(Math.round(v/p)*p);if(!c.includes(s))c.push(s);}
  return {q,c,a:0,e,gen:true};
}
// 文字列の選択肢
function mkS(q,ans,wr,e){const c=[ans];for(const w of wr){if(!c.includes(w))c.push(w);if(c.length===3)break;}return {q,c,a:0,e,gen:true};}

const GENS=[];
const add=(t,k,fn)=>GENS.push({t,k,fn});

// ===================== ライフプランニングと資金計画 =====================
// 6つの係数：表を見せて、どの係数を使うかを問う
const COEF=[["終価係数",(r,n)=>Math.pow(1+r,n)],["現価係数",(r,n)=>1/Math.pow(1+r,n)],["年金終価係数",(r,n)=>(Math.pow(1+r,n)-1)/r],
 ["減債基金係数",(r,n)=>r/(Math.pow(1+r,n)-1)],["資本回収係数",(r,n)=>r/(1-Math.pow(1+r,-n))],["年金現価係数",(r,n)=>(1-Math.pow(1+r,-n))/r]];
function coefTable(r,n){const v=COEF.map(([nm,f])=>[nm,Math.round(f(r,n)*1000)/1000]);return {v,html:tbl([`年利${fmt(r*100,0)}%・${n}年`,"係数"],v.map(([a,b])=>[a,b.toFixed(3)]))};}
function coefQ(kind){
  const r=pick([0.01,0.02,0.03]),n=pick([5,10,15,20]),T=coefTable(r,n),C=Object.fromEntries(T.v);
  const S={
   fv:()=>{const P=ri(4,30)*50;return [`${man(P)}を年利${fmt(r*100,0)}%で${n}年間複利運用した場合の元利合計額はいくらか。`,P,"終価係数","元本 × 終価係数 = 将来の元利合計。",["年金終価係数","現価係数","資本回収係数"]];},
   pv:()=>{const P=ri(4,40)*50;return [`${n}年後に${man(P)}を準備したい。年利${fmt(r*100,0)}%で複利運用する場合、現在いくら用意すればよいか。`,P,"現価係数","将来の目標額 × 現価係数 = 今必要な元本。",["年金現価係数","減債基金係数","終価係数"]];},
   afv:()=>{const P=ri(5,30)*2;return [`毎年末に${man(P)}ずつ積み立て、年利${fmt(r*100,0)}%で複利運用した場合の${n}年後の元利合計額はいくらか。`,P,"年金終価係数","毎年の積立額 × 年金終価係数 = 将来の元利合計。",["終価係数","年金現価係数","減債基金係数"]];},
   sink:()=>{const P=ri(4,30)*50;return [`${n}年後に${man(P)}を準備するために、年利${fmt(r*100,0)}%で複利運用しながら毎年末に積み立てる額はいくらか。`,P,"減債基金係数","目標額 × 減債基金係数 = 毎年の積立額。",["資本回収係数","現価係数","年金終価係数"]];},
   cap:()=>{const P=ri(4,40)*50;return [`${man(P)}を年利${fmt(r*100,0)}%で複利運用しながら、${n}年間にわたって毎年末に均等に取り崩す場合、毎年受け取れる額はいくらか。`,P,"資本回収係数","元本 × 資本回収係数 = 毎年の受取額（ローンの毎年の返済額も同じ）。",["減債基金係数","年金現価係数","現価係数"]];},
   apv:()=>{const P=ri(5,30)*10;return [`年利${fmt(r*100,0)}%で複利運用しながら、${n}年間にわたって毎年末に${man(P)}ずつ受け取るために、現在必要な元本はいくらか。`,P,"年金現価係数","毎年の受取額 × 年金現価係数 = 今必要な元本。",["年金終価係数","資本回収係数","現価係数"]];}
  }[kind]();
  const [q,P,use,how,wrong]=S,val=nm=>P*10000*C[nm];
  return mk(`${q}下の係数を使い、円未満を四捨五入する。${T.html}`,val(use),wrong.map(val),`${how} ${man(P)} × ${C[use].toFixed(3)} = ${yen(val(use))}。`,yen);
}
["fv","pv","afv","sink","cap","apv"].forEach(k=>add("l_cf","cf_"+k,()=>coefQ(k)));
add("l_cf","cf_grow",()=>{const X=ri(20,45)*10,r=pick([1,2,3]),n=ri(3,10),f=v=>Math.round(v);const ans=X*Math.pow(1+r/100,n);
 return mk(`キャッシュフロー表で、現在${man(X)}の基本生活費が毎年${r}%ずつ上昇するとき、${n}年後の基本生活費はいくらか（万円未満を四捨五入）。`,f(ans),[f(X*(1+r/100*n)),f(X*Math.pow(1+r/100,n-1)),f(X*Math.pow(1+r/100,n+1))],
 `n年後の額 = 現在の額 ×（1 + 変動率）ⁿ = ${X} × ${fmt(1+r/100,2)}^${n} ≈ ${f(ans)}万円。単利で増やす（${X}×(1+${r/100}×${n})）のは誤り。`,man);});
add("l_cf","cf_disp",()=>{const G=ri(40,90)*10,it=ri(8,40),rt=ri(15,45),si=Math.round(G*0.15),li=ri(12,36);const ans=G-it-rt-si;
 return mk(`会社員Aさんの昨年の年収（額面）は${man(G)}、所得税${man(it)}、住民税${man(rt)}、社会保険料${man(si)}、生命保険料${man(li)}だった。可処分所得はいくらか。`,ans,[ans-li,G-it-rt,G-si],
 `可処分所得 = 年収 −（所得税 + 住民税 + 社会保険料）= ${G} − ${it} − ${rt} − ${si} = ${ans}万円。生命保険料は差し引かない。`,man);});
add("l_cf","cf_bs",()=>{const dep=ri(20,80)*10,stk=ri(10,60)*10,stk0=stk+pick([-1,1])*ri(5,9)*10,home=ri(150,400)*10,sur=ri(5,40)*10,face=pick([1000,2000,3000]),loan=Math.round(home*ri(30,90)/1000)*10,car=ri(0,20)*10;
 const ans=dep+stk+home+sur-loan-car;
 return mk(`次の資料から、Bさん家族のバランスシートの純資産はいくらか。${tbl(["項目","金額"],[["預貯金",man(dep)],["上場株式（時価）",man(stk)],["上場株式（取得価額）",man(stk0)],["自宅（時価）",man(home)],["生命保険（解約返戻金）",man(sur)],["生命保険（死亡保険金額）",man(face)],["住宅ローン残高",man(loan)],["自動車ローン残高",man(car)]])}`,
 ans,[ans-stk+stk0,ans-sur+face,dep+stk+home+sur-loan],`個人のバランスシートは時価で、生命保険は解約返戻金で計上する。資産 ${dep}+${stk}+${home}+${sur} − 負債 ${loan}+${car} = ${ans}万円。`,man);});
// 公的年金
add("l_pen","pen_basic",()=>{const m=ri(300,450),s=ri(12,36),full=847300,ans=Math.round(full*m/480);
 return mk(`Cさん（1970年生まれ）の国民年金の保険料納付済期間は${m}月、ほかに学生納付特例期間が${s}月ある（追納していない）。65歳から受け取る老齢基礎年金の年金額はいくらか（2026年度の満額 847,300円、円未満を四捨五入）。`,ans,[Math.round(full*(m+s)/480),Math.round(full*(m+s/2)/480),Math.round(full*m/40/12)],
 `学生納付特例期間は追納しないと年金額に反映されない。847,300円 × ${m}/480 ≈ ${yen(ans)}。`,yen);});
add("l_pen","pen_defer",()=>{const X=ri(60,84)*10000+pick([0,5000]),up=Math.random()<.5,k=up?ri(1,60):ri(12,120);const rate=up?-0.004:0.007,ans=Math.round(X*(1+rate*k));
 const age=up?`${65-Math.ceil(k/12)}歳${(12-k%12)%12}か月`:`${65+Math.floor(k/12)}歳${k%12}か月`;
 return mk(`本来65歳から受け取る老齢基礎年金の額が${yen(X)}の人（1962年4月2日以後生まれ）が、${up?"繰上げ":"繰下げ"}支給を請求して${age}から受け取る。年金額（年額）はいくらか（円未満を四捨五入）。`,ans,
  up?[Math.round(X*(1-0.005*k)),Math.round(X*(1-0.007*k))]:[Math.round(X*(1+0.004*k)),Math.round(X*(1+0.005*k))],
  `${up?"繰上げ":"繰下げ"}は${k}か月。1か月あたり${up?"0.4%減":"0.7%増"}なので ${up?"−":"+"}${fmt(Math.abs(rate)*k*100,1)}%。${yen(X)} ×（1 ${up?"−":"+"} ${fmt(Math.abs(rate)*k,3)}）≈ ${yen(ans)}。`,yen);});
add("l_pen","pen_zairo",()=>{let a,b;do{a=ri(10,25);b=ri(40,70);}while(a+b<67);const stop=(a+b-65)/2*10000,payA=Math.random()<.5;
 const q=`65歳以上で厚生年金保険に加入して働くDさんの、老齢厚生年金の基本月額は${a}万円、総報酬月額相当額は${b}万円である。2026年度の在職老齢年金の仕組みにより、`;
 if(payA){const ans=a*10000-stop;return mk(q+"支給される老齢厚生年金（月額）はいくらか。",ans,[a*10000-Math.max(0,(a+b-51)/2*10000),a*10000-(a+b-65)*10000,a*10000],
  `支給停止額 =（${a} + ${b} − 65）÷ 2 = ${fmt(stop/10000,1)}万円。支給額 = ${a}万円 − ${fmt(stop/10000,1)}万円 = ${yen(ans)}。老齢基礎年金は止まらない。`,yen);}
 return mk(q+"支給停止される老齢厚生年金の額（月額）はいくらか。",stop,[Math.max(0,(a+b-51)/2*10000),(a+b-65)*10000,(a+b-50)/2*10000],
  `2026年度の支給停止調整額は65万円（2025年度は51万円）。（${a} + ${b} − 65）÷ 2 = ${yen(stop)}。`,yen);});
// 社会保険
add("l_ins","ins_sick",()=>{const S=pick([27,36,45,54])*10000,d=ri(7,30),daily=S/45,ans=daily*(d-3);
 return mk(`会社員Eさん（全国健康保険協会管掌健康保険の被保険者）が病気で連続して${d}日間仕事を休み、給与は支払われなかった。支給開始日以前12か月の標準報酬月額の平均が${yen(S)}のとき、傷病手当金の額の合計はいくらか（1か月は30日として計算する）。`,ans,[daily*d,daily*(d-4),S/30*(d-3)],
 `1日あたり = ${yen(S)} ÷ 30 × 2/3 = ${yen(daily)}。最初の3日は待期なので支給は${d-3}日分。${yen(daily)} × ${d-3} = ${yen(ans)}。`,yen);});

// ===================== リスク管理 =====================
add("r_life","rk_death",()=>{const a=pick([100,200,300,500]),b=pick([1000,1500,2000,2500,3000]),c=pick([200,300,500]),d=pick([500,1000]),e=pick([300,500,1000]);
 const sc=ri(0,2),sum0=a+b+c;const S=[["交通事故で即死した",a+b+c+d+e,[sum0,a+b+d+e]],["心筋梗塞で急死した（特定疾病保険金は受け取っていない）",sum0,[sum0+d,a+b]],["がんと診断されて特定疾病保険金を受け取り、その後がんで死亡した",a+b,[sum0,a+b+d]]][sc];
 return mk(`Fさんが加入している定期保険特約付終身保険の内容は次のとおり。Fさんが${S[0]}場合、支払われる死亡保険金の合計はいくらか。${tbl(["保障","金額"],[["終身保険",man(a)],["定期保険特約",man(b)],["特定疾病保障定期保険特約",man(c)],["災害割増特約",man(d)],["傷害特約",man(e)]])}`,
 S[1],S[2],`災害割増特約・傷害特約は不慮の事故による死亡だけ。特定疾病保障特約は、特定疾病保険金を受け取っていなければ原因を問わず死亡時に支払われ、受け取った後は消滅する。答え ${man(S[1])}。`,man);});
add("r_third","rk_hosp",()=>{const X=pick([5000,10000,8000]),n=ri(5,40),k=pick([10,20,40]);const ans=X*n+X*k;
 return mk(`医療保険（入院給付金日額${yen(X)}、手術給付金は入院給付金日額の${k}倍、入院1日目から支給）に加入しているGさんが、病気で${n}日間入院し、入院中に手術を1回受けた。支払われる給付金の合計はいくらか。`,ans,[X*n,X*(n-4)+X*k,X*n*k/10],
 `入院給付金 ${yen(X)} × ${n}日 = ${yen(X*n)}、手術給付金 ${yen(X)} × ${k} = ${yen(X*k)}。合計 ${yen(ans)}。入院給付金・手術給付金は非課税。`,yen);});
add("r_tax","rk_mature",()=>{let M,P;do{M=ri(20,60)*10;P=M-ri(6,25)*10;}while(M-P<=50);const ans=(M-P-50)/2;
 return mk(`契約者・被保険者・満期保険金受取人がHさん本人である養老保険の満期保険金${man(M)}を受け取った（払込保険料の総額は${man(P)}）。Hさんにほかの一時所得はない。総所得金額に算入される金額はいくらか。`,ans,[M-P-50,(M-P)/2,M-P],
 `一時所得 = ${M} − ${P} − 50（特別控除）= ${M-P-50}万円。総所得金額にはその2分の1の${man(ans)}を算入する。`,man);});
add("r_nonlife","rk_quake",()=>{const X=pick([1500,2000,2500,3000,4000,6000,8000,10000,12000]),ans=Math.min(X*0.5,5000);
 return mk(`建物の火災保険（保険金額${man(X)}）に地震保険を付帯する場合、建物の地震保険の保険金額の上限はいくらか。`,ans,X*0.5>5000?[X*0.5,X*0.3]:[X*0.3,X],
 `地震保険は火災保険の保険金額の30〜50%で、建物は5,000万円が上限。${man(X)} × 50% = ${man(X*0.5)}${X*0.5>5000?" は5,000万円を超えるので5,000万円":""}。`,man);});
add("r_tax","rk_taxtype",()=>{const P=["夫","妻","子"];let k,h,u;do{k=pick(P);h=pick(P);u=pick(P);}while(h===u);
 const ans=k===h?"相続税":k===u?"所得税（一時所得）・住民税":"贈与税";
 return mkS(`次の生命保険契約で、被保険者の死亡により受取人が受け取る死亡保険金にかかる税金はどれか。${tbl(["契約者（保険料負担者）","被保険者","死亡保険金受取人"],[[k,h,u]])}`,ans,["相続税","所得税（一時所得）・住民税","贈与税"].filter(x=>x!==ans),
 "契約者 = 被保険者 → 相続税、契約者 = 受取人 → 所得税（一時所得）・住民税、3者がすべて違う → 贈与税。");});
add("r_tax","rk_taxtype2",()=>{const P=["夫","妻"];const k=pick(P),u=pick(P);const ans=k===u?"所得税（一時所得）・住民税":"贈与税";
 return mkS(`契約者（保険料負担者）が${k}、被保険者が夫、満期保険金受取人が${u}の養老保険で、満期保険金を受け取ったときにかかる税金はどれか。`,ans,["所得税（一時所得）・住民税","贈与税","相続税"].filter(x=>x!==ans),
 "満期保険金は、契約者 = 受取人なら一時所得、契約者と受取人が違えば贈与税。相続税は死亡保険金で契約者 = 被保険者のとき。");});

// ===================== 金融資産運用 =====================
const yld=v=>fmt(v,3)+"%";
add("f_dep","fn_bond_final",()=>{let c,P,n,ans;do{c=ri(5,30)/10;P=ri(9500,10500)/100;n=ri(2,8);ans=(c+(100-P)/n)/P*100;}while(ans<0.3||P===100);
 return mk(`表面利率${fmt(c,1)}%、残存期間${n}年の固定利付債券を、額面100円あたり${fmt(P,2)}円で購入し、償還まで保有した場合の最終利回り（年率・単利）はいくらか（小数点以下第3位を四捨五入）。`,
 Math.round(ans*100)/100,[Math.round((c+(100-P)/n)*100)/100,Math.round(c/P*10000)/100,Math.round((c-(100-P)/n)/P*10000)/100],
 `最終利回り =（${fmt(c,1)} +（100 − ${fmt(P,2)}）÷ ${n}）÷ ${fmt(P,2)} × 100 ≈ ${fmt(ans,2)}%。`,pct(2));});
add("f_dep","fn_bond_hold",()=>{let c,P1,P2,n,ans;do{c=ri(5,30)/10;P1=ri(9600,10400)/100;n=ri(2,5);P2=ri(9600,10500)/100;ans=(c+(P2-P1)/n)/P1*100;}while(Math.abs(P2-P1)<0.3||ans<0.3);
 return mk(`表面利率${fmt(c,1)}%の固定利付債券を額面100円あたり${fmt(P1,2)}円で購入し、${n}年後に${fmt(P2,2)}円で売却した。所有期間利回り（年率・単利）はいくらか（小数点以下第3位を四捨五入）。`,
 Math.round(ans*100)/100,[Math.round((c+(P2-P1)/n)/P2*10000)/100,Math.round((c+(P2-P1))/P1*10000)/100,Math.round((c+(100-P1)/n)/P1*10000)/100],
 `所有期間利回り =（${fmt(c,1)} +（${fmt(P2,2)} − ${fmt(P1,2)}）÷ ${n}）÷ ${fmt(P1,2)} × 100 ≈ ${fmt(ans,2)}%。分母は購入価格。`,pct(2));});
add("f_dep","fn_bond_issue",()=>{let c,P,n,ans;do{c=ri(3,25)/10;P=ri(9800,10200)/100;n=pick([3,5,7,10]);ans=(c+(100-P)/n)/P*100;}while(ans<0.3||P===100);
 return mk(`表面利率${fmt(c,1)}%、期間${n}年の固定利付債券が額面100円あたり${fmt(P,2)}円で発行された。発行時に購入して償還まで保有した場合の応募者利回り（年率・単利）はいくらか（小数点以下第3位を四捨五入）。`,
 Math.round(ans*100)/100,[Math.round((c+(100-P)/n)*100)/100,Math.round(c/P*10000)/100,Math.round((c+(100-P))/P*10000)/100],
 `応募者利回り =（${fmt(c,1)} +（100 − ${fmt(P,2)}）÷ ${n}）÷ ${fmt(P,2)} × 100 ≈ ${fmt(ans,2)}%。`,pct(2));});
add("f_dep","fn_comp",()=>{const P=ri(10,100)*10,r=pick([0.5,1,1.5,2,3]),n=ri(2,5),half=Math.random()<.5,f=v=>Math.floor(v);
 const ans=P*10000*(half?Math.pow(1+r/200,2*n):Math.pow(1+r/100,n));
 return mk(`${man(P)}を年利${fmt(r,1)}%の${half?"半年":"1年"}複利で${n}年間運用した場合の元利合計額はいくらか（税金は考えず、円未満を切り捨て）。`,f(ans),
  [f(P*10000*(1+r/100*n)),f(P*10000*(half?Math.pow(1+r/100,n):Math.pow(1+r/200,2*n))),f(P*10000*Math.pow(1+r/100,n+1))],
  `${half?`半年複利は年利の半分（${fmt(r/2,2)}%）を年2回。${man(P)} ×（1 + ${fmt(r/200,4)}）^${2*n}`:`${man(P)} ×（1 + ${fmt(r/100,3)}）^${n}`} ≈ ${yen(f(ans))}。`,yen);});
add("f_dep","fn_72",()=>{const r=pick([2,3,4,6,8,9,12]),ans=72/r;
 return mk(`年利${r}%（1年複利）で運用した資金が2倍になるまでのおおよその年数を「72の法則」で求めるといくらか。`,ans,[100/r,36/r,72*r/10],`72 ÷ ${r} = ${fmt(ans,0)}年。`,v=>fmt(v,Number.isInteger(cl(v))?0:1)+"年");});
add("f_stock","fn_perpbr",()=>{const N=pick([1000,2000,5000,10000]),eps=ri(50,300),bps=ri(500,3000),pr=Math.round(eps*ri(80,300)/100)*10,div=ri(10,80);
 const ni=eps*N/10000,eq=bps*N/10000,which=pick(["PER","PBR"]),per=pr/eps,pbr=pr/bps;
 const ans=which==="PER"?per:pbr,F=v=>fmt(v,2)+"倍";
 return mk(`X社の株価は${yen(pr)}、発行済株式数は${cm(N)}万株、当期純利益は${num(ni)}億円、純資産（自己資本）は${num(eq)}億円である。X社の${which}はいくらか（小数点以下第3位を四捨五入）。`,
  ans,[which==="PER"?pbr:per,which==="PER"?eps/pr:bps/pr,which==="PER"?pr/(eps*10):pr*10/bps],
  `1株あたり純利益 = ${num(ni)}億円 ÷ ${cm(N)}万株 = ${eps}円、1株あたり純資産 = ${cm(bps)}円。${which==="PER"?`PER = ${cm(pr)} ÷ ${eps}`:`PBR = ${cm(pr)} ÷ ${cm(bps)}`} ≈ ${F(ans)}。`,F);});
add("f_stock","fn_roe",()=>{const N=pick([1000,2000,5000]),eps=ri(50,300),bps=ri(600,3000),pr=Math.round(eps*ri(8,30)/10)*10,div=Math.max(5,Math.round(eps*ri(15,60)/100));
 const ni=eps*N/10000,eq=bps*N/10000,which=pick(["ROE","配当利回り","配当性向"]);
 const v={ROE:ni/eq*100,"配当利回り":div/pr*100,"配当性向":div/eps*100},ans=v[which];
 return mk(`Y社の株価は${yen(pr)}、発行済株式数は${cm(N)}万株、当期純利益は${num(ni)}億円、自己資本は${num(eq)}億円、1株あたり年間配当金は${yen(div)}である。Y社の${which}はいくらか（小数点以下第3位を四捨五入）。`,
  ans,Object.keys(v).filter(k=>k!==which).map(k=>v[k]).concat([eq/ni]),
  {ROE:`ROE = 当期純利益 ÷ 自己資本 × 100 = ${num(ni)} ÷ ${num(eq)} × 100 ≈ ${fmt(ans,2)}%。`,"配当利回り":`配当利回り = 1株配当 ÷ 株価 × 100 = ${div} ÷ ${pr} × 100 ≈ ${fmt(ans,2)}%。`,"配当性向":`配当性向 = 1株配当 ÷ 1株あたり純利益 × 100 = ${div} ÷ ${eps} × 100 ≈ ${fmt(ans,2)}%（配当金総額 ÷ 当期純利益 と同じ）。`}[which],pct(2));});
add("f_fund","fn_fx",()=>{const Y=ri(10,100)*10,ttm0=ri(13000,16000)/100,ttm1=ttm0+ri(-1500,1500)/100,r=pick([1,2,3,4,5]);
 const tts=ttm0+1,ttb=ttm1-1,usd=Y*10000/tts,ans=Math.floor(usd*(1+r/100)*ttb);
 return mk(`${man(Y)}を、預入時の為替レートで米ドルに換えて、1年満期・年利${r}%の米ドル建て定期預金に預け入れ、満期時に円に換えた。円での受取額はいくらか（税金・手数料は考えず、円未満を切り捨て）。${tbl(["","TTS","TTM","TTB"],[["預入時",fmt(tts,2),fmt(ttm0,2),fmt(ttm0-1,2)],["満期時",fmt(ttm1+1,2),fmt(ttm1,2),fmt(ttb,2)]])}`,
  ans,[Math.floor(Y*10000/ttm0*(1+r/100)*ttm1),Math.floor(usd*(1+r/100)*(ttm1+1)),Math.floor(usd*ttb)],
  `預入時は TTS：${cm(Y*10000)} ÷ ${fmt(tts,2)} ≈ ${cm(usd,2)}ドル。元利合計 × ${fmt(1+r/100,2)}、満期時は TTB で円に：× ${fmt(ttb,2)} ≈ ${yen(ans)}。`,yen);});
add("f_fund","fn_dist",()=>{const X=ri(95,120)*100,D=ri(3,15)*100;let Y;do{Y=X+ri(-10,12)*100;}while(!(Y>X&&Y-D<X));
 const ord=Y-X,ret=D-ord,which=Math.random()<.5;
 return mk(`追加型株式投資信託を基準価額${cm(X)}円（個別元本）で購入した。その後、決算日に基準価額が${cm(Y)}円となり、1万口あたり${cm(D)}円の収益分配金が支払われた。${which?"このうち元本払戻金（特別分配金）":"このうち普通分配金"}はいくらか（1万口あたり）。`,
  which?ret:ord,which?[ord,D,0]:[ret,D,0],
  `分配後の基準価額は ${cm(Y)} − ${cm(D)} = ${cm(Y-D)}円で、個別元本 ${cm(X)}円を ${cm(X-(Y-D))}円下回る。下回った分が元本払戻金（非課税）${cm(ret)}円、残り${cm(ord)}円が普通分配金（課税）。分配後の個別元本は${cm(Y-D)}円になる。`,yen);});
add("f_port","fn_portret",()=>{let w,r,ans;do{w=pick([[50,30,20],[40,40,20],[60,20,20],[30,50,20],[40,30,30]]);r=[ri(2,14)*0.5,ri(0,6)*0.5,ri(-2,8)*0.5];ans=sum(w.map((x,i)=>x*r[i]))/100;}while(ans<1);
 return mk(`次の3資産で構成するポートフォリオの期待収益率はいくらか。${tbl(["資産","期待収益率","組入比率"],[["国内株式",fmt(r[0],1)+"%",w[0]+"%"],["国内債券",fmt(r[1],1)+"%",w[1]+"%"],["外国債券",fmt(r[2],1)+"%",w[2]+"%"]])}`,
  ans,[sum(r)/3,sum(r),r[0]*w[0]/100],`各資産の期待収益率 × 組入比率 の合計：${r.map((v,i)=>`${fmt(v,1)}×${w[i]/100}`).join(" + ")} = ${fmt(ans,2)}%。`,pct(2));});
add("f_law","fn_dic",()=>{const a=ri(10,80)*10,b=ri(20,120)*10,c=ri(0,50)*10,d=ri(10,60)*10;const ans=c+Math.min(1000,a+b);
 return mk(`H銀行に次の預金がある。H銀行が破綻した場合、預金保険制度によって保護される預金の元本の上限はいくらか。${tbl(["預金","元本"],[["普通預金（利息付き）",man(a)],["定期預金",man(b)],["当座預金（決済用預金）",man(c)],["外貨預金",man(d)]])}`,
  ans,[Math.min(1000,a+b+c),c+Math.min(1000,a+b+d),a+b+c],
  `決済用預金（当座預金）は全額 ${man(c)}。普通預金と定期預金は合わせて1,000万円まで：${man(Math.min(1000,a+b))}。外貨預金は対象外。合計 ${man(ans)}。`,man);});

// ===================== タックスプランニング =====================
const TAXT=[[195,5,0],[330,10,9.75],[695,20,42.75],[900,23,63.6],[1800,33,153.6],[4000,40,279.6],[Infinity,45,479.6]];// 万円
const incomeTax=v=>{const r=TAXT.find(x=>v<=x[0]);return v*r[1]/100-r[2];};
const taxTable=()=>tbl(["課税総所得金額","税率","控除額"],[["195万円以下","5%","0円"],["195万円超 330万円以下","10%","97,500円"],["330万円超 695万円以下","20%","427,500円"],["695万円超 900万円以下","23%","636,000円"],["900万円超 1,800万円以下","33%","1,536,000円"],["1,800万円超 4,000万円以下","40%","2,796,000円"],["4,000万円超","45%","4,796,000円"]]);
add("t_base","tx_tax",()=>{const v=ri(15,170)*10+pick([0,5]),i=TAXT.findIndex(x=>v<=x[0]),r=TAXT[i];const ans=incomeTax(v)*10000;
 const lo=TAXT[Math.max(0,i-1)],hi=TAXT[Math.min(6,i+1)];
 return mk(`課税総所得金額が${man(v)}の場合の所得税額（復興特別所得税は考えない）はいくらか。下の速算表を使う。${taxTable()}`,ans,[v*r[1]*100,(v*hi[1]/100-hi[2])*10000,(v*lo[1]/100-lo[2])*10000],
 `${man(v)} × ${r[1]}% − ${yen(r[2]*10000)} = ${yen(ans)}。超過累進税率なので、全体に税率をかけて控除額を引く。`,yen);});
add("t_inc","tx_retire",()=>{const y=ri(5,40),m=ri(1,11),Y=y+1,ded=Y<=20?Math.max(80,40*Y):800+70*(Y-20);let R;do{R=ri(5,60)*100;}while(R<=ded+100);
 const ans=(R-ded)/2,dedW=y<=20?Math.max(80,40*y):800+70*(y-20);
 return mk(`勤続${y}年${m}か月で退職したIさん（役員ではない）が退職一時金${man(R)}を受け取った。退職所得の金額はいくらか。`,ans,[(R-dedW)/2,R-ded,(R-40*Y)/2],
 `勤続年数は1年未満の端数を切り上げて${Y}年。退職所得控除額 = ${Y<=20?`40万円 × ${Y}年`:`800万円 + 70万円 ×（${Y} − 20）`} = ${man(ded)}。退職所得 =（${R} − ${ded}）× 1/2 = ${man(ans)}。`,man);});
add("t_inc","tx_ichiji",()=>{let a,b,cost;do{a=ri(10,60)*10;cost=ri(0,30)*10;b=ri(0,20)*5;}while(a+b-cost<=60);const total=a+b-cost-50,ans=total/2;
 return mk(`Jさんがこの年に得た一時所得の内容は、生命保険の解約返戻金${man(a)}（払込保険料の総額${man(cost)}）と懸賞の賞金${man(b)}である。総所得金額に算入される一時所得の金額はいくらか。`,ans,[total,(a+b-cost)/2,(a+b-50)/2],
 `一時所得 =（${a} + ${b}）− ${cost} − 50（特別控除）= ${man(total)}。総所得金額にはその2分の1の${man(ans)}を算入する。`,man);});
add("t_inc","tx_kyuyo",()=>{const X=ri(37,84)*10,lo=X<=660,ded=lo?X*0.2+44:X*0.1+110,ans=X-ded;
 return mk(`給与収入が${man(X)}の会社員Kさんの給与所得の金額はいくらか。給与所得控除額は下の表で求める。${tbl(["給与等の収入金額","給与所得控除額"],[["360万円超 660万円以下","収入金額 × 20% + 44万円"],["660万円超 850万円以下","収入金額 × 10% + 110万円"],["850万円超","195万円（上限）"]])}`,
  ans,[X-(lo?X*0.1+110:X*0.2+44),X-X*(lo?0.2:0.1),X-ded-48],`給与所得控除額 = ${X} × ${lo?"20% + 44":"10% + 110"} = ${man(ded)}。給与所得 = ${X} − ${fmt(ded,1).replace(/\.0$/,"")} = ${man(ans)}。`,man);});
add("t_offset","tx_offset",()=>{const G=ri(40,90)*10,L=ri(5,30)*10,I=ri(1,Math.floor(L/10)-1)*10,z=ri(1,10)*5;const ans=G-(L-I);
 return mk(`Lさんのこの年の所得は、給与所得${man(G)}、不動産所得の損失${man(L)}（うち土地の取得に要した借入金の利子${man(I)}）、副業の雑所得の損失${man(z)}である。総所得金額はいくらか。`,ans,[G-L,G-(L-I)-z,G-L-z],
 `不動産所得の損失のうち土地の借入金利子${man(I)}は損益通算できない。雑所得の損失も通算できない。${G} −（${L} − ${I}）= ${man(ans)}。`,man);});
add("t_ded","tx_medical",()=>{let M,H;do{M=ri(15,80);H=ri(0,30);}while(M-H<=12);const ans=M-H-10;
 return mk(`総所得金額等が500万円のMさんが、この年に本人と家族の医療費${man(M)}を支払い、保険金で${man(H)}が補てんされた。医療費控除の額はいくらか。`,ans,[M-10,M-H,M-H-25],
 `医療費控除 = 支払った医療費 − 補てん額 − 10万円 = ${M} − ${H} − 10 = ${man(ans)}（総所得金額等が200万円以上なので10万円）。`,man);});
add("t_inc","tx_biz",()=>{const S=ri(80,300)*10,E=Math.round(S*ri(30,70)/100/10)*10,ans=S-E-65;
 return mk(`青色申告者のNさん（e-Tax で申告し、青色申告特別控除の最高額の要件を満たす）の事業の総収入金額は${man(S)}、必要経費は${man(E)}である。事業所得の金額はいくらか。`,ans,[S-E,S-E-10,S-65],
 `事業所得 = 総収入金額 − 必要経費 − 青色申告特別控除（65万円）= ${S} − ${E} − 65 = ${man(ans)}。`,man);});
add("t_inc","tx_depr",()=>{const A=ri(10,60)*10,L=pick([[4,0.25],[5,0.2],[6,0.167],[8,0.125],[10,0.1]]),m0=ri(1,12),mon=13-m0,ans=Math.round(A*10000*L[1]*mon/12);
 return mk(`個人事業主のOさんが、この年の${m0}月に取得価額${man(A)}の器具（法定耐用年数${L[0]}年、定額法の償却率${L[1].toFixed(3)}）を取得し、すぐに事業に使い始めた。この年の減価償却費はいくらか（円未満を四捨五入）。`,ans,[Math.round(A*10000*L[1]),Math.round(A*10000*L[1]*(12-m0)/12),Math.round(A*10000*L[1]*mon/24)],
 `取得価額 × 償却率 × 使った月数/12。${m0}月から12月までの${mon}か月：${cm(A*10000)} × ${L[1].toFixed(3)} × ${mon}/12 ≈ ${yen(ans)}。`,yen);});

// ===================== 不動産 =====================
const num=v=>cm(v,Number.isInteger(cl(v))?0:Number.isInteger(cl(v*10))?1:2);
const area=v=>num(v)+"㎡";
add("e_law","re_bcr",()=>{const S=ri(10,50)*10,b=pick([50,60,80]),corner=Math.random()<.5,fire=Math.random()<.6;const plus=(corner?10:0)+(fire?10:0),eff=b===80&&fire?100:b+plus,ans=S*eff/100;
 return mk(`敷地面積${area(S)}、指定建ぺい率${b}%の土地に建物を建てる。この土地は${fire?"防火地域内にあり、耐火建築物を建てる":"防火地域・準防火地域外にある"}。また${corner?"特定行政庁が指定する角地である":"角地ではない"}。建築面積の最高限度はいくらか。`,ans,[S*b/100,S*Math.min(100,b+20)/100,S*Math.min(100,b+10)/100,S],
 `${b===80&&fire?"建ぺい率80%の地域の防火地域内の耐火建築物等は建ぺい率の制限なし（100%）":`建ぺい率 = ${b}%${fire?" + 10%（防火地域内の耐火建築物等）":""}${corner?" + 10%（角地）":""} = ${eff}%`}。${area(S)} × ${eff}% = ${area(ans)}。`,area);});
add("e_law","re_far",()=>{const S=ri(10,40)*10,res=Math.random()<.6,w=ri(4,11),v=pick(res?[200,300,400]:[400,500,600]),m=res?40:60;const lim=Math.min(v,w*m),ans=S*lim/100;
 return mk(`敷地面積${area(S)}の土地（${res?"第一種住居地域":"商業地域"}、指定容積率${v}%、前面道路の幅員${w}m）に建てる建物の延べ面積の最高限度はいくらか。前面道路の幅員による容積率の制限の乗数は${res?"10分の4":"10分の6"}とする。`,
  ans,[S*v/100,S*w*(res?60:40)/100,S*Math.max(v,w*m)/100,S*w*m/100],
  `前面道路が12m未満なので、${w}m × ${m}% = ${w*m}% と指定容積率${v}%の小さい方 ${lim}% を使う。${area(S)} × ${lim}% = ${area(ans)}。`,area);});
add("e_law","re_mix",()=>{const S1=ri(6,30)*10,S2=ri(6,30)*10,b1=pick([60,80]),b2=pick([40,50,60]);if(b1===b2)return GENS.find(g=>g.k==="re_mix").fn();const ans=(S1*b1+S2*b2)/100;
 return mk(`次の土地に建物を建てる場合、建築面積の最高限度はいくらか（ほかの緩和は考えない）。${tbl(["区域","面積","建ぺい率"],[["近隣商業地域",area(S1),b1+"%"],["第一種低層住居専用地域",area(S2),b2+"%"]])}`,ans,[(S1+S2)*(S1>S2?b1:b2)/100,(S1+S2)*(b1+b2)/200,(S1+S2)*Math.min(b1,b2)/100],
 `建ぺい率の異なる地域にまたがるときは面積で加重平均：${S1}×${b1}% + ${S2}×${b2}% = ${area(S1*b1/100)} + ${area(S2*b2/100)} = ${area(ans)}。`,area);});
add("e_law","re_setback",()=>{const w=pick([2.4,2.6,3,3.2,3.6]),F=ri(10,20),D=ri(12,25),sb=(4-w)/2,ans=F*(D-sb);
 return mk(`間口${F}m・奥行${D}mの長方形の敷地が、幅員${fmt(w,1)}mの建築基準法第42条第2項の道路（道路の反対側は宅地）に間口側で接している。建ぺい率・容積率の計算に使える敷地面積はいくらか。`,ans,[F*D,F*(D-(4-w)),F*(D-sb/2)],
 `道路の中心線から2m下がった線が道路境界線とみなされる。後退する幅 =（4 − ${fmt(w,1)}）÷ 2 = ${fmt(sb,1)}m。${F} ×（${D} − ${fmt(sb,1)}）= ${area(ans)}。`,area);});
add("e_tax","re_joto",()=>{const X=ri(40,120)*100,E=ri(10,40)*10,ans=X-X*0.05-E-3000;
 return mk(`Pさんは、自分が住んでいた家屋とその敷地を${man(X)}で譲渡した。取得費は不明で、譲渡費用は${man(E)}である。居住用財産の3,000万円特別控除の適用を受けた場合、課税長期譲渡所得金額はいくらか。`,ans,[X-E-3000,X-X*0.05-3000,X-X*0.05-E],
 `取得費が不明なので概算取得費（譲渡価額の5%）= ${man(X*0.05)}。${X} − ${X*0.05} − ${E} − 3,000 = ${man(ans)}。`,man);});
add("e_tax","re_kotei",()=>{const V=ri(6,40)*100,A=ri(100,200),ans=Math.round(V*10000/6*0.014);
 return mk(`住宅用地（${A}㎡、住宅は1戸）の固定資産税評価額が${man(V)}である。この土地の固定資産税額はいくらか（税率1.4%、負担調整措置は考えず、円未満を四捨五入）。`,ans,[Math.round(V*10000/3*0.014),Math.round(V*10000*0.014),Math.round(V*10000/6*0.003)],
 `200㎡以下の小規模住宅用地なので課税標準は6分の1。${man(V)} × 1/6 × 1.4% ≈ ${yen(ans)}。`,yen);});
add("e_use","re_yield",()=>{const I=ri(20,80)*100,R=Math.round(I*ri(5,10)/100/10)*10,C=Math.round(R*ri(15,35)/100),noi=Math.random()<.5,ans=(noi?R-C:R)/I*100;
 return mk(`投資総額${man(I)}の賃貸マンションの年間賃料収入は${man(R)}、年間の諸経費は${man(C)}である。この物件の${noi?"NOI 利回り（実質利回り）":"表面利回り"}はいくらか（小数点以下第3位を四捨五入）。`,ans,[(noi?R:R-C)/I*100,(R-C)/(I+C)*100,(noi?R-C:R)/(I-R)*100],
 noi?`NOI 利回り =（年間収入 − 諸経費）÷ 投資総額 × 100 =（${R} − ${C}）÷ ${I} × 100 ≈ ${fmt(ans,2)}%。`:`表面利回り = 年間収入 ÷ 投資総額 × 100 = ${R} ÷ ${I} × 100 ≈ ${fmt(ans,2)}%。諸経費は引かない。`,pct(2));});
add("e_tax","re_longshort",()=>{const d=ri(4,8),y1=ri(2018+d>2026?2026:2018+d,2026),y0=y1-d,m0=ri(1,12),m1=ri(1,12),L=d>=6,t=d*12-m0;
 const ans=L?"長期譲渡所得（税率 20.315%）":"短期譲渡所得（税率 39.63%）";
 return mkS(`${y0}年${m0}月に取得した土地を${y1}年${m1}月に譲渡した。この譲渡所得の区分と税率（所得税・復興特別所得税・住民税の合計）として正しいものはどれか。`,ans,
  ["長期譲渡所得（税率 20.315%）","短期譲渡所得（税率 39.63%）","長期譲渡所得（税率 39.63%）"].filter(x=>x!==ans),
  `譲渡した日ではなく、譲渡した年の1月1日（${y1}年1月1日）時点の所有期間で判定する。${y0}年${m0}月から${y1}年1月1日までは約${Math.floor(t/12)}年${t%12}か月で、${L?"5年を超えるので長期（20.315%）":"5年以下なので短期（39.63%）"}。`);});

// ===================== 相続・事業承継 =====================
add("s_law","sz_share",()=>{const n=ri(2,4),sc=ri(0,5);let q,ans,wr,e;
 if(sc===0){q=`被相続人の相続人が配偶者と子${n}人である場合、子1人の法定相続分はいくらか。`;ans=frac(1,2*n);wr=[frac(1,n+1),frac(1,n),frac(1,4*n)];e=`子全体で1/2、${n}人で均等に分けて各${ans}。`;}
 else if(sc===1){q="被相続人の相続人が、配偶者、長男、すでに死亡している二男の子2人（孫）である場合、孫1人の法定相続分はいくらか。";ans="1/8";wr=["1/4","1/6","1/2"];e="子の相続分1/2を長男と二男で1/4ずつ。二男の1/4を孫2人が代襲して各1/8。";}
 else if(sc===2){q="被相続人に子はなく、相続人が配偶者と被相続人の父・母である場合、父の法定相続分はいくらか。";ans="1/6";wr=["1/3","1/4","1/8"];e="配偶者2/3、直系尊属1/3。父と母で均等に分けて各1/6。";}
 else if(sc===3){q=`被相続人に子・直系尊属はなく、相続人が配偶者と被相続人の兄弟姉妹${n}人（いずれも父母が同じ）である場合、兄弟姉妹1人の法定相続分はいくらか。`;ans=frac(1,4*n);wr=[frac(1,2*n),frac(1,3*n),frac(1,n+1)];e=`配偶者3/4、兄弟姉妹1/4。${n}人で均等に分けて各${ans}。`;}
 else if(sc===4){q=`被相続人の相続人が配偶者と子${n}人で、このうち子1人が相続を放棄した。放棄していない子1人の法定相続分はいくらか。`;ans=frac(1,2*(n-1));wr=[frac(1,2*n),frac(1,n),frac(1,n+1)].filter(x=>x!==ans);e=`相続放棄した子は初めから相続人でなかったものとされる（その子は代襲しない）。子の1/2を残りの${n-1}人で分けて各${ans}。`;}
 else{q=`被相続人に配偶者はなく、相続人が子${n}人である場合、子1人の法定相続分はいくらか。`;ans=frac(1,n);wr=[frac(1,2*n),frac(1,n+1),"1/2"].filter(x=>x!==ans);e=`子だけが相続人なので、${n}人で均等に分けて各${ans}。`;}
 return mkS(q,ans,wr,e);});
add("s_tax","sz_basic",()=>{const k=ri(1,4),renounce=Math.random()<.5,adopt=pick([0,0,1,2,3]),hasSp=Math.random()<.7;
 const natural=k,countAd=Math.min(adopt,natural>0?1:2),n=(hasSp?1:0)+natural+countAd,ans=3000+600*n;
 const desc=`${hasSp?"配偶者、":""}実子${k}人${renounce&&k>0?"（うち1人は相続を放棄）":""}${adopt?`、普通養子${adopt}人`:""}`;
 return mk(`被相続人の相続人は${desc}である。相続税の遺産に係る基礎控除額はいくらか。`,ans,[3000+600*(n-(renounce?1:0)),3000+600*((hasSp?1:0)+natural+adopt),5000+1000*n],
 `法定相続人の数は${n}人${renounce||adopt?"（"+[renounce?"相続を放棄した人も数える":"",adopt?"実子がいるので養子は1人まで数える":""].filter(Boolean).join("。")+"）":""}。3,000万円 + 600万円 × ${n} = ${man(ans)}。`,man);});
add("s_tax","sz_ins",()=>{const n=ri(2,5),X=ri(10,60)*100,lim=500*n;if(X<=lim)return GENS.find(g=>g.k==="sz_ins").fn();const ans=X-lim;
 return mk(`被相続人の死亡により、相続人である配偶者が死亡保険金${man(X)}を受け取った（契約者・被保険者は被相続人）。法定相続人は${n}人で、ほかに死亡保険金を受け取った人はいない。相続税の課税価格に算入される死亡保険金の額はいくらか。`,ans,[X-500,X-500*(n-1),X],
 `非課税限度額 = 500万円 × 法定相続人の数 ${n}人 = ${man(lim)}。${X} − ${lim} = ${man(ans)}。`,man);});
const GT_S=[[200,10,0],[400,15,10],[600,20,30],[1000,30,90],[1500,40,190],[3000,45,265],[4500,50,415],[Infinity,55,640]];
const GT_G=[[200,10,0],[300,15,10],[400,20,25],[600,30,65],[1000,40,125],[1500,45,175],[3000,50,250],[Infinity,55,400]];
const gtax=(T,v)=>{if(v<=0)return 0;const r=T.find(x=>v<=x[0]);return v*r[1]/100-r[2];};
const gTable=T=>tbl(["基礎控除後の課税価格","税率","控除額"],T.map((r,i)=>[`${i?man(T[i-1][0])+"超 ":""}${r[0]===Infinity?"":man(r[0])+"以下"}`,r[1]+"%",r[2]?man(r[2]):"—"]));
add("s_gift","sz_gift",()=>{const G=ri(25,150)*10+pick([0,0,5]),sp=Math.random()<.6,T=sp?GT_S:GT_G,O=sp?GT_G:GT_S,base=G-110,ans=gtax(T,base)*10000;
 return mk(`${sp?"Qさん（25歳）が父から":"Qさん（25歳）が叔父から"}現金${man(G)}の贈与を受けた（この年にほかの贈与はない）。暦年課税による贈与税額はいくらか。${sp?"18歳以上の者が直系尊属から受けた贈与なので特例税率を使う":"直系尊属以外からの贈与なので一般税率を使う"}。${gTable(T)}`,
  ans,[gtax(O,base)*10000,gtax(T,G)*10000,base*T.find(x=>base<=x[0])[1]*100],
  `基礎控除後 ${G} − 110 = ${man(base)}。${man(base)} × ${T.find(x=>base<=x[0])[1]}% − ${man(T.find(x=>base<=x[0])[2])} = ${yen(ans)}。`,yen);});
add("s_gift","sz_seisan",()=>{const G=ri(30,60)*100,ans=(G-110-2500)*0.2*10000;
 return mk(`Rさん（30歳）は父（65歳）から現金${man(G)}の贈与を受け、初めて相続時精算課税を選択した（この年にほかの贈与はない）。贈与税額はいくらか。`,ans,[(G-2500)*0.2*10000,(G-110)*0.2*10000,(G-110-2000)*0.2*10000],
 `相続時精算課税：年110万円の基礎控除と累計2,500万円の特別控除を引いた残りに20%。（${G} − 110 − 2,500）× 20% = ${yen(ans)}。`,yen);});
add("s_val","sz_land",()=>{const P=ri(15,60)*10,adj=pick([1,0.99,0.97,0.95]),A=ri(10,40)*10,L=pick([["C",70],["D",60],["E",50]]),type=pick(["自用地","貸宅地","貸家建付地"]);
 const self=P*1000*adj*A,v={"自用地":self,"貸宅地":self*(1-L[1]/100),"貸家建付地":self*(1-L[1]/100*0.3)},ans=v[type];
 return mk(`路線価${P}${L[0]}（1㎡あたり千円単位）、奥行価格補正率${adj.toFixed(2)}、地積${A}㎡の宅地を${type==="自用地"?"自宅の敷地として使っている":type==="貸宅地"?"借地権を設定して他人に貸している（借地上の建物は借地人のもの）":"自分のアパート（全室賃貸中）の敷地として使っている"}。この宅地の相続税評価額はいくらか（借家権割合30%、賃貸割合100%）。`,
  ans,Object.keys(v).filter(k=>k!==type).map(k=>v[k]).concat([self*L[1]/100]),
  `自用地評価額 = ${P},000円 × ${adj.toFixed(2)} × ${A}㎡ = ${yen(self)}。${type==="自用地"?"自用地なのでこのまま。":type==="貸宅地"?`貸宅地 = 自用地 ×（1 − 借地権割合 ${L[1]}%）= ${yen(ans)}。`:`貸家建付地 = 自用地 ×（1 − ${L[1]}% × 30% × 100%）= ${yen(ans)}。`}`,yen);});
add("s_val","sz_small",()=>{const A=ri(25,50)*10,V=ri(30,120)*100,red=V*Math.min(A,330)/A*0.8,ans=V-red;
 return mk(`被相続人の自宅の敷地（${A}㎡、自用地評価額${man(V)}）を配偶者が相続し、特定居住用宅地等として小規模宅地等の特例の適用を受けた。特例適用後の評価額はいくらか。`,Math.round(ans),[Math.round(V*0.2),Math.round(V-V*Math.min(A,330)/A*0.5),Math.round(V-V*Math.min(A,400)/A*0.8)],
 `特定居住用宅地等は330㎡まで80%減。${A<=330?`${A}㎡すべてが対象で、減額 = ${man(V)} × 80%`:`減額 = ${man(V)} × 330/${A} × 80%`} = ${man(Math.round(red))}。${man(V)} − ${man(Math.round(red))} = ${man(Math.round(ans))}。`,man);});
add("s_law","sz_iryu",()=>{const sc=ri(0,2),n=ri(1,3);let q,ans,wr,e;
 if(sc===0){q=`被相続人の相続人が配偶者と子${n}人である場合、子1人の遺留分の割合はいくらか。`;ans=frac(1,4*n);wr=[frac(1,2*n),frac(1,6*n),frac(1,n)].filter(x=>x!==ans);e=`全体の遺留分1/2 × 子1人の法定相続分${frac(1,2*n)} = ${ans}。`;}
 else if(sc===1){q="被相続人に配偶者・子はなく、相続人が父と母である場合、父の遺留分の割合はいくらか。";ans="1/6";wr=["1/4","1/3","1/2"];e="直系尊属だけが相続人なので全体の遺留分は1/3。父の法定相続分1/2をかけて1/6。";}
 else{q="被相続人の相続人が配偶者と兄の2人である場合、兄の遺留分の割合はいくらか。";ans="なし";wr=["1/8","1/4"];e="兄弟姉妹には遺留分がない。配偶者の遺留分は 1/2 × 3/4 = 3/8。";}
 return mkS(q,ans,wr,e);});

// ===================== 追加の計算パターン =====================
add("l_pen","pen_fuka",()=>{const m=ri(60,480);const ans=200*m;
 return mk(`国民年金の第1号被保険者として付加保険料（月400円）を${m}月納付した人が、65歳から受け取る付加年金の額（年額）はいくらか。`,ans,[400*m,300*m,200*m/12],`付加年金 = 200円 × 付加保険料納付月数 = 200 × ${m} = ${yen(ans)}。2年受け取れば納めた額（${yen(400*m)}）を回収できる。`,yen);});
add("l_ins","ins_birth",()=>{const S=pick([27,36,45,54])*10000,late=ri(0,7),days=42+late+56,daily=S/45,ans=daily*days;
 return mk(`会社員Sさん（全国健康保険協会管掌健康保険の被保険者）が出産のため休業した。出産日は${late?"出産予定日より"+late+"日遅れた":"出産予定日どおりだった"}。休業期間中に給与は支払われず、支給開始日以前12か月の標準報酬月額の平均は${yen(S)}である。出産手当金の合計はいくらか（1か月は30日として計算する）。`,ans,[daily*98,S/30*days,daily*(days-3)].filter(v=>v!==ans||late),
 `1日あたり = ${yen(S)} ÷ 30 × 2/3 = ${yen(daily)}。支給期間は産前42日（予定日より遅れた日数も産前に含む）+ 産後56日 = ${days}日。${yen(daily)} × ${days} = ${yen(ans)}。`,yen);});
add("l_corp","corp_ideco",()=>{const X=pick([5000,10000,12000,15000,20000,23000]),r=pick([5,10,20]),ded=X*12,ans=ded*(r+10)/100;
 return mk(`会社員Tさん（企業年金なし）は iDeCo に毎月${yen(X)}を拠出している。所得税の税率を${r}%、住民税の税率を10%とすると、この掛金によって1年間に軽減される所得税・住民税の合計額はいくらか（復興特別所得税は考えない）。`,ans,[ded*r/100,ded,X*(r+10)/100],
 `掛金は全額が小規模企業共済等掛金控除。年間 ${yen(X)} × 12 = ${yen(ded)}。軽減額 = ${yen(ded)} ×（${r}% + 10%）= ${yen(ans)}。`,yen);});
add("r_tax","rk_premded",()=>{const P=ri(10,150)*1000,kind=pick(["介護医療保険料控除","個人年金保険料控除"]);
 const ans=P<=20000?P:P<=40000?P/2+10000:P<=80000?P/4+20000:40000;
 return mk(`2012年以後に契約した保険の年間払込保険料が${yen(P)}のとき、所得税の${kind}の額はいくらか。${tbl(["年間の払込保険料","控除額"],[["20,000円以下","全額"],["20,000円超 40,000円以下","保険料 × 1/2 + 10,000円"],["40,000円超 80,000円以下","保険料 × 1/4 + 20,000円"],["80,000円超","40,000円"]])}`,ans,[Math.min(P,40000),P/2+10000,Math.min(P/4+20000,50000)],
 `${P<=20000?"20,000円以下なので全額":P<=40000?`${yen(P)} × 1/2 + 10,000円`:P<=80000?`${yen(P)} × 1/4 + 20,000円`:"80,000円を超えるので上限"} = ${yen(ans)}。`,yen);});
add("f_dep","fn_direct",()=>{const c=ri(5,30)/10;let P;do{P=ri(9500,10500)/100;}while(P===100);const ans=c/P*100;
 return mk(`表面利率${fmt(c,1)}%の固定利付債券を額面100円あたり${fmt(P,2)}円で購入した。この債券の直接利回りはいくらか（小数点以下第3位を四捨五入）。`,Math.round(ans*100)/100,[c,(c+(100-P)/5)/P*100,c*P/100],
 `直接利回り = 表面利率 ÷ 購入価格 × 100 = ${fmt(c,1)} ÷ ${fmt(P,2)} × 100 ≈ ${fmt(ans,2)}%。償還差損益は考えない。`,pct(2));});
add("f_dep","fn_simple",()=>{const P=ri(10,100)*10,r=pick([0.1,0.2,0.3,0.4,0.5,1]),n=pick([1,2,3,5]),gross=P*10000*r/100*n,ans=Math.floor(P*10000+gross*(1-0.20315));
 return mk(`${man(P)}を年利${fmt(r,1)}%（単利）の定期預金に${n}年間預け入れた。満期時の税引後の元利合計額はいくらか（利子には20.315%が源泉徴収される。円未満を切り捨て）。`,ans,[Math.floor(P*10000+gross),Math.floor(P*10000+gross*0.8),Math.floor(P*10000*Math.pow(1+r/100,n)-0)],
 `利子（税引前）= ${man(P)} × ${fmt(r,1)}% × ${n}年 = ${yen(gross)}。税引後 = ${yen(gross)} × （1 − 0.20315）。元利合計 ≈ ${yen(ans)}。`,yen);});
add("f_port","fn_sharpe",()=>{const R=ri(30,120)/10,rf=pick([0.1,0.5,1]),sd=ri(30,200)/10,ans=(R-rf)/sd;
 return mk(`ポートフォリオの収益率が${fmt(R,1)}%、標準偏差が${fmt(sd,1)}%、無リスク資産の利子率が${fmt(rf,1)}%のとき、シャープレシオはいくらか（小数点以下第3位を四捨五入）。`,Math.round(ans*100)/100,[R/sd,(R-rf)*sd/100,sd/(R-rf)],
 `シャープレシオ =（収益率 − 無リスク資産の利子率）÷ 標準偏差 =（${fmt(R,1)} − ${fmt(rf,1)}）÷ ${fmt(sd,1)} ≈ ${fmt(ans,2)}。大きいほど効率よく運用できている。`,v=>fmt(v,2));});
add("t_credit","tx_jutaku",()=>{const lim=pick([2000,3000,3500,4500]),B=ri(15,50)*100,ans=Math.min(B,lim)*10000*0.007;
 return mk(`Uさんの住宅ローンの年末残高は${man(B)}で、この住宅の借入限度額は${man(lim)}である。住宅借入金等特別控除の控除額はいくらか（控除率0.7%、所得税額は十分にあるものとする）。`,ans,[B*10000*0.007,Math.min(B,lim)*10000*0.01,lim*10000*0.007].filter(v=>v!==ans),
 `年末残高と借入限度額の少ない方 ${man(Math.min(B,lim))} × 0.7% = ${yen(ans)}。`,yen);});
add("t_ded","tx_furusato",()=>{const X=ri(1,20)*5000+pick([0,0,3000]),ans=X-2000;
 return mk(`Vさん（給与所得者）は、ふるさと納税で${yen(X)}を寄附し、確定申告をした。所得税の寄附金控除の額はいくらか（所得の40%の上限には達していない）。`,ans,[X,X-5000,X-10000],`寄附金控除 = 特定寄附金 − 2,000円 = ${yen(X)} − 2,000円 = ${yen(ans)}。`,yen);});
add("t_inc","tx_sougou",()=>{const G=ri(40,80)*10,F=ri(5,40)*5;let I,E;do{I=ri(10,60)*10;E=ri(0,30)*10;}while(I-E<=50);const ichi=(I-E-50)/2,ans=G+F+ichi;
 return mk(`Wさんのこの年の所得等は、給与所得${man(G)}、不動産所得${man(F)}、生命保険の満期保険金${man(I)}（払込保険料${man(E)}、一時所得に該当）である。総所得金額はいくらか。`,ans,[G+F+(I-E-50),G+F+(I-E)/2,G+(I-E-50)/2],
 `一時所得 = ${I} − ${E} − 50 = ${I-E-50}万円。総所得金額 = ${G} + ${F} + ${I-E-50} × 1/2 = ${man(ans)}。`,man);});
add("t_credit","tx_haito",()=>{const D=ri(5,60)*10,ans=D*10000*0.1;
 return mk(`課税総所得金額が600万円のXさんが、上場株式の配当金${man(D)}について総合課税を選択して確定申告した。所得税の配当控除の額はいくらか。`,ans,[D*10000*0.05,D*10000*0.028,D*10000*0.2],
 `課税総所得金額が1,000万円以下なので、配当所得 × 10% = ${man(D)} × 10% = ${yen(ans)}。`,yen);});
add("e_deal","re_fee",()=>{const P=ri(5,80)*100,ans=Math.round((P*10000*0.03+60000)*1.1);
 return mk(`宅地建物取引業者が${man(P)}の土地の売買を媒介した場合に、売主から受け取ることができる報酬の上限額（消費税10%込み）はいくらか。`,ans,[Math.round(P*10000*0.03*1.1),Math.round((P*10000*0.03+60000)*2*1.1),P*10000*0.03+60000],
 `（${man(P)} × 3% + 6万円）× 1.1 = ${yen(ans)}。買主からも同じ上限で受け取れる。`,yen);});
add("e_tax","re_keigen",()=>{const X=ri(10,120)*100,ans=Math.round((Math.min(X,6000)*0.1421+Math.max(0,X-6000)*0.20315)*10000);
 return mk(`所有期間10年超の居住用財産を譲渡し、3,000万円特別控除後の課税長期譲渡所得金額が${man(X)}となった。軽減税率の特例を適用した場合の税額（所得税・復興特別所得税・住民税の合計）はいくらか。`,ans,[Math.round(X*0.20315*10000),Math.round(X*0.1421*10000),Math.round(X*0.3963*10000)].filter(v=>v!==ans),
 `6,000万円以下の部分は14.21%${X>6000?`、超える部分は20.315%`:""}。${X>6000?`6,000万円 × 14.21% +（${cm(X)} − 6,000）万円 × 20.315%`:`${man(X)} × 14.21%`} = ${yen(ans)}。`,yen);});
add("e_tax","re_toshi",()=>{const V=ri(6,40)*100,ans=Math.round(V*10000/3*0.003);
 return mk(`住宅用地（150㎡、住宅は1戸）の固定資産税評価額が${man(V)}である。この土地の都市計画税額はいくらか（税率0.3%、負担調整措置は考えず、円未満を四捨五入）。`,ans,[Math.round(V*10000/6*0.003),Math.round(V*10000*0.003),Math.round(V*10000/3*0.014)],
 `都市計画税の小規模住宅用地の特例は3分の1（固定資産税は6分の1）。${man(V)} × 1/3 × 0.3% ≈ ${yen(ans)}。`,yen);});
const GT_I=[[1000,10,0],[3000,15,50],[5000,20,200],[10000,30,700],[20000,40,1700],[30000,45,2700],[60000,50,4200],[Infinity,55,7200]];
add("s_tax","sz_total",()=>{const n=ri(1,3),T=ri(6,40)*100*2*n/2*2;// 配偶者と子n人。課税遺産総額（万円）
 const sp=T/2,ch=T/2/n,ans=(gtax(GT_I,sp)+n*gtax(GT_I,ch))*10000;
 return mk(`相続人は配偶者と子${n}人で、課税遺産総額（基礎控除後）は${man(T)}である。相続税の総額はいくらか。${gTable(GT_I).replace("基礎控除後の課税価格","法定相続分に応ずる取得金額")}`,ans,[gtax(GT_I,T)*10000,gtax(GT_I,sp)*2*10000,(gtax(GT_I,sp)+gtax(GT_I,ch))*10000].filter(v=>v!==ans),
 `法定相続分で分けたと仮定する。配偶者 ${man(sp)} → ${man(gtax(GT_I,sp))}、子1人 ${man(ch)} → ${man(gtax(GT_I,ch))}${n>1?` × ${n}人`:""}。合計 ${yen(ans)}。`,yen);});
add("s_val","sz_kashiya",()=>{const V=ri(5,60)*100,rr=pick([100,100,90,80,75]),ans=V*(1-0.3*rr/100);
 return mk(`Yさんが所有する賃貸アパートの建物（固定資産税評価額${man(V)}）の相続税評価額はいくらか（借家権割合30%、賃貸割合${rr}%）。`,Math.round(ans*10)/10,[V,V*0.7,V*(1-0.3)*rr/100].filter(v=>Math.abs(v-ans)>1e-9),
 `貸家 = 固定資産税評価額 ×（1 − 借家権割合 × 賃貸割合）= ${man(V)} ×（1 − 0.3 × ${rr/100}）= ${man(Math.round(ans*10)/10)}。`,man);});
add("s_val","sz_shakuchi",()=>{const P=ri(15,60)*10,A=ri(10,40)*10,L=pick([["C",70],["D",60],["E",50]]),self=P*1000*A,ans=self*L[1]/100;
 return mk(`路線価${P}${L[0]}（1㎡あたり千円単位、奥行価格補正率1.00）の土地${A}㎡を借りて自宅を建てている。この借地権の相続税評価額はいくらか。`,ans,[self*(1-L[1]/100),self,self*L[1]/100*0.3],
 `自用地評価額 = ${P},000円 × ${A}㎡ = ${yen(self)}。借地権 = 自用地 × 借地権割合${L[1]}% = ${yen(ans)}。`,yen);});

// 出題：fid（分野）または tid（項目）で絞る。pool を渡すとその中から選ぶ
function genOne(o){o=o||{};let L=GENS;if(o.tid)L=GENS.filter(g=>g.t===o.tid);else if(o.fid)L=GENS.filter(g=>TOPIC[g.t].f===o.fid);if(o.pool)L=o.pool;
 const g=pick(L),q=g.fn();q.t=g.t;q.f=TOPIC[g.t].f;q.k=g.k;q.id="g";return q;}
