/* Receipt checks run locally. All arithmetic uses minor units. */
((root, factory) => {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CheckoutReview = api;
})(globalThis, () => {
  'use strict';
  const examples = {
    walmart: { currency:'USD', label:['Walmart 米国','Walmart US'], text:
`            WALMART
      US • TRAINING COPY
 ST# 0000 OP# 00 TE# 04 TR# 0123
 12/18/26                 10:42
--------------------------------
 MILK 1GAL  000000000001  3.28 F
 HAND SOAP  000000000002  4.00 T
          SUBTOTAL         7.28
 TAX 1       8.2500 %      0.33
          TOTAL            7.61
 CASH TEND                10.00
 CHANGE DUE                2.39
 # ITEMS SOLD 2
 TC# 0000 0000 0000 0000
--------------------------------
         SAMPLE ONLY`},
    grocery: {currency:'USD', label:['米国スーパー','US grocery'], text:
`          FRESH VALLEY
       GROCERY • SAMPLE
 12/18/26        REG 03   12:15
--------------------------------
 APPLES                     4.49
 SC KROGER SAVINGS          0.50-
 GREEK YOGURT               3.00
 DIGITAL COUPON            -1.00
 DISH LIQUID                5.00
 SUBTOTAL                  10.99
 SALES TAX                  0.40
 **** BALANCE              11.39
 VISA **** 0000            11.39
 CHANGE                     0.00
--------------------------------
 KROGER SAVINGS             0.50
 YOU SAVED                  1.50
     THANK YOU FOR SHOPPING`},
    abc: {currency:'USD', label:['ABC Stores 想定','ABC Stores · HI'], text:
`          ABC STORES
        HONOLULU, HI
       ILLUSTRATIVE COPY
 12/18/26         REG 02   17:04
--------------------------------
 ISLAND WATER              $2.49
 HI-5 DEPOSIT              $0.05
 MACADAMIA BITES           $4.99
 REUSABLE BAG              $0.15
 SUB TOTAL                 $7.68
 GET                       $0.36
 TOTAL                     $8.04
 GIFT CARD                 $5.00
 CASH                      $5.00
 CHANGE DUE                $1.96
--------------------------------
     PLEASE KEEP YOUR RECEIPT`},
    market: {currency:'JPY', label:['スーパー','Japan · grocery'], text:
`             青葉マート
       駅前店    食品と暮らし
             領収証（見本）
 2026/12/18 17:42  No.0003-0128
--------------------------------
 プレート x 2             660円
 ヨーグルト x 2           320円
 小計                     980円
 値引                     -50円
 税込合計                 930円
 お預り                 1,000円
 お釣り                    70円
--------------------------------
 10%対象 税込             660円
 内消費税 10%              60円
 8%対象 税込              270円
 内消費税 8%               20円
 お買上点数                4 点
 今回ポイント               8 P
 累計ポイント           1,284 P`},
    dept: {currency:'JPY', label:['百貨店','Japan · department'], text:
`            あおい百貨店
         本館 5階  食器売場
              領収証（見本）
 2026/12/18 13:20  No.0501-0185
--------------------------------
 取皿 18cm x 2          2,200円
 木製スプーン             550円
 小計                   2,750円
 会員割引                -110円
 税込合計               2,640円
 内消費税 10%             240円
 ポイント利用             140円
 商品券                 1,000円
 クレジット             1,500円
--------------------------------
 今回ポイント              20 P
 累計ポイント             822 P`},
  };
  function minor(value, currency) {
    const s=String(value).normalize('NFKC').trim();
    const m=(currency==='USD' ? /^\$?\s*((?:\d{1,3}(?:,\d{3})+|\d+))\.(\d{2})$/ : /^[¥]?\s*(\d{1,3}(?:,\d{3})+|\d+)円?$/).exec(s);
    if (!m) return null;
    const cents=Number(m[1].replace(/,/g,''))*(currency==='USD'?100:1)+Number(m[2]||0);
    return Number.isSafeInteger(cents)&&cents<=999999999 ? cents : null;
  }
  const amount=(v,c)=>v==null?'—':(v<0?'−':'')+(c==='USD'?'$'+Math.floor(Math.abs(v)/100).toLocaleString('en-US')+'.'+String(Math.abs(v)%100).padStart(2,'0'):'¥'+Math.abs(v).toLocaleString('en-US'));
  const looksUS=text=>/\$|\bUSD\b|\b\d+\.\d{2}\s*(?:[-FTNXABODE]|\s)*$/im.test(text.normalize('NFKC'));
  function check(raw,c,actual={}) {
    if(!['USD','JPY'].includes(c)) throw new RangeError('Currency');
    const us=c==='USD', lines=[], problems=[], totals={}, indices={}, original=String(raw);
    const first=key=>indices[key]?.[0]||0;
    const warn=(code,n,expected=null,seen=null)=>problems.push({code,n,expected,seen});
    function entry(n,kind,label,value,unique=false){
      if(unique && indices[kind]) warn('duplicate',n);
      (indices[kind]??=[]).push(n);
      lines.push({n,kind,label,value});
      totals[kind]=(totals[kind]||0)+value;
    }
    if(original.length>12000)warn('limit',0);
    const input=original.slice(0,12000).normalize('NFKC').replace(/[−–—]/g,'-').split(/\r?\n/);
    input.forEach((value,i)=>{
      const n=i+1, s=value.trim().replace(/[ \t]+/g,' ');
      if(!s||/^[\s._=*~#-]+$/.test(s))return;
      if(/[€£₹₩]|\b(CAD|GBP|AUD|NZD|EUR|SGD|HKD|MXN)\b|(?:CA|AU|NZ|HK|C|A)\$/i.test(s)||(us?/[¥円]|\bJPY\b/i.test(s):looksUS(s)))return warn('currency',n);
      if(/^(?:REFUND|RETURN\b|VOID\b|CASH\s*BACK|ROUNDING|CASH ROUND|TIP\b|CANCEL|返品|取消|返金|端数調整)/i.test(s))return warn('special',n);
      if(/^(?:ST#|TC#|STORE\s*#|TEL\b|PHONE\b|AUTH(?:ORIZED|ORIZATION)?\b|APPROVAL|AID[: ]|#?\s*ITEMS SOLD|TOTAL (?:NUM(?:BER)? OF )?ITEMS|POINTS\b|CHANGE IN POINTS|GIFT CARD BALANCE|YOUR SAVINGS|YOU SAVED|TOTAL SAVINGS|SAVINGS SUMMARY|THANK YOU|PLEASE KEEP|お買上点数|今回ポイント|累計ポイント|ポイント残高|値引合計|割引合計|(?:8|10)%対象|内消費税|内税|うち消費税|登録番号|レジ番号|領収証|\d{1,4}[-/]\d\d?[-/]\d{1,4}\b)/i.test(s))return;
      if(totals.total!=null && /^(?:KROGER SAVINGS|SAVINGS\b|COUPON SAVINGS|MANUFACTURER COUPONS|STORE COUPONS|MFR COUPONS)/i.test(s))return;
      const suffix=us?/([+-]?\s*\$?\s*-?\s*(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2})\s*(-)?(?:\s*[FTNXABODE]{1,2})?$/i:/([+-]?\s*¥?\s*(?:\d{1,3}(?:,\d{3})+|\d+)\s*円?)\s*(-)?$/;
      const m=suffix.exec(s);
      if(!m) {
        if(/(?:\d[.,]\S|[$¥円]|(?:SUB\s*)?TOTAL\b|TAX\b|CHANGE\b|CASH\b|VISA\b|COUPON\b|BALANCE\b|小計|合計|値引|お釣|預り)/i.test(s)||(!totals.total&&lines.length&&!/^(?:DEBIT|CREDIT|APPROVED|CARD TYPE|EXPIRES)/i.test(s)))warn('read',n);
        return;
      }
      const label=s.slice(0,m.index).trim().replace(/^[*# ]+|[\s:*]+$/g,'');
      const k=label.toUpperCase().replace(/\s/g,'');
      const v=minor(m[1].replace(/[+ -]/g,''),c),neg=m[1].includes('-')||!!m[2];
      if(v===null||!label||/[.,][0-9]{0,2}$/.test(label)&&/[\d.,]$/.test(s.charAt(m.index-1)))return warn('read',n);
      if(/^(?:SC.*SAVINGS|KROGERSAVINGS|(?:MFR|MFG|STORE|DIGITAL|E-?|MANUFACTURER)?(?:COUPON|CPN)|.*DISCOUNT|MEMBERSAVINGS|PROMO|.*値引|.*割引|クーポン)/.test(k))return entry(n,'discount',label,v);
      if(neg)return warn('special',n);
      if(/^(?:SUBTOTAL|MERCHANDISESUBTOTAL|小計|商品小計)$/.test(k))return entry(n,'subtotal',label,v,true);
      if(/^(?:TOTAL|GRANDTOTAL|AMOUNTDUE|BALANCEDUE|TOTALDUE|BALANCE|合計|税込合計|支払合計|お買上合計)$/.test(k))return entry(n,'total',label,v,true);
      if(/^(?:(?:HI|HAWAII)?(?:SALES)?TAX|GET|HI-?GET|GENERALEXCISETAX|外税|消費税)(?:\d+)?(?:\d*(?:\.\d+)?%?)?$/.test(k)) {
        if(!us&&k.startsWith('消費税'))return warn('read',n);
        if(lines.some(x=>x.kind==='tax'&&x.label.toUpperCase()===label.toUpperCase()))warn('duplicate',n);
        return entry(n,'tax',label,v);
      }
      if(/^(?:CASH(?:TEND(?:ER(?:ED)?)?|PAID|RECEIVED)?|TENDERED|現金|現金預り|お?預(?:か)?り)$/.test(k))return entry(n,'cash',label,v,true);
      if(/^(?:CASH)?CHANGE(?:DUE|GIVEN)?$|^お?(?:釣り|つり|釣銭)$/.test(k))return entry(n,'change',label,v,true);
      if(/^(?:GIFT(?:CARD|CERTIFICATE)|GIFTCARDTEND|VOUCHER|商品券|金券|ポイント利用|ギフト券|ギフトカード)$/.test(k))return entry(n,'gift',label,v);
      if(/^(?:VISA|MASTERCARD|MASTER|MC(?=[*0-9]|$)|AMEX|DISCOVER|DEBIT|CREDIT|CARD|EBT|WMPAY|WALMARTPAY|クレジット|電子マネー|QR決済)/.test(k))return entry(n,'card',label,v);
      if(/^(?:QTY|PRICE|AMOUNT|UNITPRICE)[:#]?$/i.test(k))return warn('quantity',n);
      if(totals.total!=null || /(?:TOTAL|TAX|TENDER|CHANGE|BALANCE|SAVINGS|合計|預り|内税|税額)/.test(k))return warn('read',n);
      if(/(?:^|\s)\d+\s*(?:@|X)\s*\$?\d+[.]\d{2}$/i.test(s)&&!/\d+\.\d{2}.*\d+\.\d{2}/.test(s))return warn('quantity',n);
      if(/^(?:HI-?5|CRV|BOTTLEDEP|DEPOSIT|BAGFEE|REUSABLEBAG|レジ袋)/.test(k))return entry(n,'fee',label,v);
      entry(n,'items',label,v);
    });
    const {items,fee=0,discount=0,tax=0,subtotal,total,cash=0,card=0,gift=0,change}=totals;
    const gross=(items??0)+fee, net=gross-discount, calc=net+tax, paid=cash+card+gift;
    if(items==null)warn('items',0);
    if(subtotal!=null&&subtotal!==net&&subtotal!==gross)warn('subtotal',first('subtotal'),first('subtotal')<first('discount')?gross:net,subtotal);
    if(total==null)warn('total',0);
    else if(calc!==total)warn('sum',first('total'),calc,total);
    if(!first('cash')&&!first('card')&&!first('gift'))warn('tender',0);
    else if(total!=null) {
      if(paid<total||paid-total>cash)warn('paid',first('cash')||first('card')||first('gift'),total,paid-(change||0));
      else if(change==null&&cash>0)warn('needChange',0);
      else if((change??0)!==paid-total)warn('change',first('change'),paid-total,change);
    }
    for(const k of ['cash','change','gift','card','discount']){
      if(actual[k]==null||actual[k]==='')continue;
      const a=minor(actual[k],c);
      if(a===null)warn('format',first(k));
      else if(a!==(totals[k]||0))warn('actual'+k,first(k),a,totals[k]||0);
    }
    return {currency:c,lines,problems,totals,gross,net,calc,paid,expectedChange:total==null?null:paid-total,ok:!problems.length};
  }
  return {examples, check, minor, amount, looksUS};
});

if(typeof window!=='undefined' && typeof document!=='undefined') (() => {
  'use strict';
  const {examples,amount,check,looksUS}=window.CheckoutReview;
  const $=id=>document.getElementById(id);
  const params=new URLSearchParams(location.search), lang=params.get('lang');
  if(['ja','en'].includes(lang)&&$('language').value!==lang) {
    $('language').value=lang;
    $('language').dispatchEvent(new Event('change',{bubbles:true}));
  }
  const en=()=>document.documentElement.lang==='en';
  const t=(a,b)=>en()?b:a;
  const q=(ja,us)=>[ja,us];
  const h=(tag,parent,cls,txt)=>{
    const el=document.createElement(tag);if(cls)el.className=cls;
    if(txt!=null)el.textContent=txt;if(parent)parent.append(el);return el;
  };
  const btn=(parent,label,run,cl='btn btn-secondary',id='')=>{
    const b=h('button',parent,cl,label);b.type='button';if(id)b.id=id;b.onclick=run;return b;
  };
  const details=(p,label,cl='')=>{const d=h('details',p,cl);h('summary',d,'',label);return d;};
  const jump=el=>requestAnimationFrame(()=>el?.scrollIntoView({block:'start'}));
  const host=h('section',null,'rd');host.id='receipt-lab';
  host.setAttribute('aria-labelledby','rd-title');$('cash-counter').before(host);
  const entry=h('div',null,'rd-switch');$('image-input').closest('label').before(entry);
  const deep=params.get('case');
  const usa=params.get('market')==='us'||(!params.has('market')&&en());
  const sampleState=id=>({id,c:examples[id].currency,source:examples[id].text,raw:examples[id].text,
    draft:examples[id].text,actual:{},history:[],edit:false});
  let s=sampleState(Object.hasOwn(examples,deep)?deep:usa?'walmart':'market');
  let wasEnglish=en(),job=null,originalPhoto='';
  const keys={cash:q('渡した現金','Cash handed over'),change:q('受取ったお釣り','Change received'),gift:q('使った金券・ポイント','Gift cards / points used'),card:q('カードの決済額','Card charged'),discount:q('予定の値引き','Expected savings')};
  const langText=p=>p[en()?1:0];
  const prompts={
    limit:q('長い明細は分割せず、不要な広告部分を省いて再入力してください。','Remove the footer ads and re-enter the full transaction.'),
    currency:q('通貨が異なります。円と米ドルを分け、通貨を確認してください。','Check the currency. Use one USD or JPY receipt at a time.'),
    read:q('原本で商品名、数字、小数点と税の扱いを確認してください。','Check the printed label, amount, decimal point and tax treatment.'),
    duplicate:q('同じ集計欄が複数あります。写真の重複や税の内訳を確認してください。','Check for duplicated totals or repeated tax lines.'),
    special:q('返品・取消・現金引出しなどの特殊取引は店舗で確認してください。','Verify refunds, voids, rounding and cash back with the store.'),
    quantity:q('数量と単価だけの行です。商品名と行合計を確認してください。','Check the quantity and enter the extended line amount.'),
    items:q('商品行を読み直してください。','Rescan or enter item lines.'),
    subtotal:q('小計と商品代に差があります。数量・値引き・読取漏れを確認してください。','Check quantities, missing lines and discounts against the subtotal.'),
    total:q('印字合計を確認してください。','Find the printed TOTAL.'),
    sum:q('商品代、値引き、外税と印字合計を照合してください。','Compare items, discounts and added tax with the printed total.'),
    tender:q('支払方法と金額を入力してください。','Find the tender and amount paid.'),
    paid:q('金券・現金・カードの併用額を確認してください。','Check all cash, card and voucher payments.'),
    needChange:q('お釣りの印字を確認してください。0円も入力します。','Enter the printed change, including zero.'),
    change:q('お釣りの印字と手元の現金を数え直してください。','Check the printed change, then recount the cash you received.'),
    format:q('実際の金額を確認してください。米ドルは小数点以下2桁、円は整数で入力します。','Use two decimal places for USD, whole numbers for JPY.'),
  };
  function money(n){return amount(n,s.c);}
  function reset(state) {
    job?.abort();job=null;
    if(originalPhoto)URL.revokeObjectURL(originalPhoto);originalPhoto='';
    s=state;render();
  }
  function own(raw='',currency=s.c) {
    reset({id:null,c:currency,source:raw,raw,draft:raw,actual:{},history:[],edit:!raw});
  }
  function review(){return check(s.raw,s.c,s.actual);}
  function edit(line=0) {
    s.edit=true;s.line=line;s.draft=s.raw;s.checked=false;render();
    const a=$('rd-text');
    a.focus({preventScroll:true});const lines=a.value.split('\n');
    if(line>0) {
      const start=lines.slice(0,line-1).reduce((p,l)=>p+l.length+1,0);
      a.setSelectionRange(start,start+(lines[line-1]?.length||0));a.scrollTop=Math.max(0,(line-4)*24);
    }
    jump(a);
  }
  function commit(newRaw,simulation=false) {
    if(!s.source&&!s.id)s.source=newRaw;
    if(newRaw!==s.raw&&s.raw) {
      const a=s.raw.split('\n'),b=newRaw.split('\n'),diff=[];
      for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i])diff.push(i+1);
      const before=review(),after=check(newRaw,s.c,s.actual);
      s.history.unshift({raw:s.raw,diff,before,after,simulation});
      s.history.length=Math.min(s.history.length,12);
    }
    s.raw=s.draft=newRaw;s.checked=false;s.edit=false;s.feedback='';s.line=0;render();jump($('rd-calculations'));
  }
  function simulate(){
    const target=review().lines.find(l=>l.kind==='change'&&l.value>0) || review().lines.find(l=>l.kind==='total');
    if(!target)return;
    const lines=s.raw.split('\n');
    lines[target.n-1]=lines[target.n-1].replace(/[\d,]+(?:\.\d+)?(?=円?\s*$)/,money(target.value+10).slice(1));
    commit(lines.join('\n'),true);
  }
  async function photo(file) {
    if(!file)return;
    if(file.size>20*1024*1024){s.feedback=t('20MB以下の写真を選んでください。','Choose a photo up to 20 MB.');render();return;}
    own('',s.c);originalPhoto=URL.createObjectURL(file);const active=new AbortController();job=active;render();
    try{
      const text=await window.MobileOCR.readImage(file,{signal:active.signal,usReceipt:s.c==='USD',language:en()?'en':'ja'});
      if(job!==active)return;
      if(!text.trim())throw Error();
      s.raw=s.source=s.draft=text;s.edit=false;
    }catch{
      if(job!==active)return;s.feedback=t('読めませんでした。真上から撮り直すか、文字を入力してください。','Retake from directly above or enter the text manually.');
    }finally{if(job===active){job=null;render();jump($('rd-calculations'));}}
  }
  const db=c=>'shopping-record.review.v4.'+c;
  function ledger(){
    try{
      const data=JSON.parse(localStorage.getItem(db(s.c))||'[]');
      if(!Array.isArray(data))throw Error();
      return data.filter(x=>x&&x.c===s.c&&Number.isInteger(x.v)&&x.v>=0&&typeof x.key==='string'&&typeof x.date==='string');
    }catch{return null;}
  }
  function key(raw,c) {
    let n=2166136261;
    for(const ch of (c+raw.normalize('NFKC').toUpperCase().replace(/\s/g,'')))n=Math.imul(n^ch.charCodeAt(0),16777619);
    return (n>>>0).toString(16);
  }
  function save(){
    const data=ledger(),r=review();
    if(!s.checked||s.edit||!r.ok||s.id||job)return;
    try {
      if(!data)throw Error();
      const a=key(s.source,s.c),b=key(s.raw,s.c);
      if(data.some(x=>[a,b].includes(x.key)||[a,b].includes(x.origin)))s.feedback=t('同じ明細の記録があります。重複して加算しません。','Already saved. This receipt was not added again.');
      else{
        data.unshift({key:b,origin:a,v:r.totals.total,c:s.c,date:new Date().toLocaleDateString('sv-SE')});
        localStorage.setItem(db(s.c),JSON.stringify(data));
        s.feedback=t('検算履歴に保存しました。','Saved to checked totals.');
      }
      s.checked=false;
    }catch{s.feedback=t('このブラウザには保存できませんでした。','Storage unavailable. Nothing was saved.');}
    render();jump($('rd-feedback'));
  }
  function csv() {
    const r=review();if(!r.ok||s.edit||!s.checked)return;
    const quote=v=>'"'+String(v).replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';
    const rows=[['line','type','label','currency','amount'],...r.lines.map(l=>[l.n,l.kind,['items','fee','discount'].includes(l.kind)?l.label:l.kind,s.c,(l.value/(s.c==='USD'?100:1)).toFixed(s.c==='USD'?2:0)])];
    const url=URL.createObjectURL(new Blob(['\ufeff',rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=h('a',host);a.href=url;a.download='receipt-'+s.c+(s.id?'-sample':'')+'.csv';a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }
  function explain(p) {
    const v=p.code.startsWith('actual')?langText(keys[p.code.slice(6)])+t('を原本と照合してください。',' differs from the receipt.'):langText(prompts[p.code]);
    return (p.n?(en()?'Line '+p.n+' · ':p.n+'行目　'):'')+v+(p.expected==null?'':t(' 確認額 ',' Check ')+money(p.expected)+t(' ／ 読取 ',' · read ')+money(p.seen)+t(' ／ 差 ',' · gap ')+money(Math.abs(p.seen-p.expected)));
  }
  function render(){
    const r=review(),v=r.totals,us=s.c==='USD';
    entry.replaceChildren();
    btn(entry,t('米ドルのレシートを開く','Open US receipt checker'),()=>{
      const val=$('receipt-input').value;
      $('import-dialog').close();own(looksUS(val)?val:'','USD');jump(host);
    },'btn btn-secondary','rd-import-us');
    h('small',entry,'help',t('下の入力欄は日本円用です。','The editor below is for JPY.'));
    host.replaceChildren();
    const hd=h('div',host,'rd-head'),left=h('div',hd);
    h('p',left,'rd-kicker',t('レシート検算　／　','Receipt check　/　')+s.c);
    h('h2',left,'',t('明細を読み直して検算','Check a receipt')).id='rd-title';
    const tools=h('div',hd,'rd-tools');
    const sel=h('select',tools);sel.setAttribute('aria-label',t('金額の通貨','Currency'));sel.id='rd-money';
    for(const c of ['JPY','USD'])sel.add(new Option(c==='JPY'?'¥ JPY':'$ USD',c,false,c===s.c));
    sel.disabled=!!job;sel.onchange=()=>{if(s.id) reset(sampleState(sel.value==='USD'?'walmart':'market'));else {s.c=sel.value;s.checked=false;s.actual={};s.history=[];s.feedback='';render();}};
    for(const cap of [true,false]){
      const f=h('input',tools);f.type='file';f.accept='image/*';if(cap)f.setAttribute('capture','environment');f.hidden=true;f.id=cap?'rd-take':'rd-file';
      f.onchange=()=>photo(f.files[0]);
      btn(tools,cap?t('撮影','Camera'):t('写真','Photo'),()=>f.click(),cap?'btn btn-dark':'btn btn-secondary').disabled=!!job;
    }
    btn(tools,t('貼り付け','Paste text'),()=>{own();edit();},'btn btn-secondary','rd-paste').disabled=!!job;
    const tabs=h('div',host,'rd-tabs');
    for(const k of en()?['walmart','grocery','abc','market','dept']:['market','dept','walmart','grocery','abc']){
      const b=btn(tabs,langText(examples[k].label),()=>{reset(sampleState(k));},'rd-pill','rd-'+k);b.setAttribute('aria-pressed',String(s.id===k));b.disabled=!!job;
    }
    const grid=h('div',host,'rd-grid');
    const paper=h('div',grid,'rd-source');
    h('div',paper,'rd-label',s.id?t('見本の原本　／　架空の明細','Original sample · fictional'):originalPhoto?t('取り込んだ写真','Original photo'):t('最初に入力した明細','Original text'));
    if(originalPhoto){
      const img=h('img',paper,'rd-photo');img.src=originalPhoto;img.alt=t('確認用のレシート原本','Receipt for visual comparison');
    }else if(s.source){
      const pre=h('pre',paper,'rd-paper');pre.id='rd-original';const flagged=r.problems.map(x=>x.n);
      s.source.split('\n').forEach((l,i)=>h('span',pre,flagged.includes(i+1)?'marked':/^\s*(TOTAL|税込合計|[* ]*BALANCE)/i.test(l)?'rd-strong':'',l));
    }
    if(s.id)h('p',paper,'help',s.id==='abc'?t('ハワイのコンビニを想定した見本です。ABC Storesの実際の印字形式は未確認です。','Illustrative Hawaii convenience receipt. ABC Stores’ print layout is unverified.'):t('公開資料を参考にした練習用の明細です。','A practice layout inspired by published examples.'));
    if(s.id&&r.ok&&!s.edit)btn(h('div',paper,'rd-buttons rd-actions'),t('読み間違いを試す','Try a misread'),simulate,'btn btn-secondary','rd-mistake');
    if(!s.id&&s.source&&originalPhoto)h('pre',details(paper,t('元の読み取りを見る','View original reading'),'rd-history'),'',s.source);
    const reviewBox=h('div',grid,'rd-review');reviewBox.id='rd-calculations';reviewBox.style.scrollMarginTop='80px';
    if(job) {
      h('p',reviewBox,'',t('端末内で文字を読み取っています…','Reading the image on this device…')).setAttribute('role','status');
      btn(reviewBox,t('中止','Cancel'),()=>{job.abort();job=null;render();});return;
    }
    if(s.edit){
      const l=h('label',reviewBox,'rd-label',t('読取内容を原本に合わせて編集','Correct the reading against the original'));l.htmlFor='rd-text';
      const input=h('textarea',reviewBox);input.id='rd-text';input.value=s.draft;input.spellcheck=false;input.autocomplete='off';
      input.oninput=()=>{s.draft=input.value;};
      input.placeholder=us?'MILK 3.00\nSUBTOTAL 3.00\nTAX 0.20\nTOTAL 3.20\nCASH 5.00\nCHANGE 1.80':'牛乳 200円\n小計 200円\n合計 200円\n現金 500円\nお釣り 300円';
      h('p',reviewBox,'help',t('商品は1行に1点、行末にその商品の合計を入れます。カード番号や会員番号は省いてください。','Use one item per line with the extended price at the end. Omit card and member numbers.'));
      const actions=h('div',reviewBox,'rd-buttons');
      btn(actions,t('再検算する','Recheck'),()=>commit(input.value),'btn btn-primary','rd-recheck');
      if(s.raw)btn(actions,t('編集をやめる','Cancel edit'),()=>{s.edit=false;s.draft=s.raw;render();});
    }
    else{
      const tally=h('div',reviewBox,'rd-tally');
      for (const [label,num,id]of [[t('印字合計','Printed total'),v.total,'rd-total'],[t('アプリの再計算','Recalculated'),v.items==null?null:r.calc,'rd-computed']]) {
        const block=h('div',tally);h('small',block,'',label);h('strong',block,'',money(num)).id=id;
      }
      const row=(a,b,parent=reviewBox)=>{const line=h('div',parent,'rd-metric');h('span',line,'',a);h('b',line,'',b);};
      const items=details(reviewBox,t('商品・値引きの内訳','Item and discount lines'));
      for (const l of r.lines.filter(l=>['items','discount','fee','tax'].includes(l.kind)))row(l.n+' · '+l.label,money((l.kind==='discount'?-1:1)*l.value),items);
      row(t('商品代','Items'),money(v.items));
      if(v.fee)row(t('袋代・容器預り金','Bags and deposits'),money(v.fee));
      row(t('値引き','Discounts'),money(-(v.discount||0)));
      row(t('外税（印字額）','Tax added as printed'),money(v.tax??0));
      if(v.gift!=null)row(t('金券・ポイント','Gift cards and points'),money(v.gift));
      if(v.card!=null)row(t('カード等','Card / other'),money(v.card));
      if(v.cash!=null)row(t('預り現金','Cash tendered'),money(v.cash));
      if(v.cash!=null||v.change!=null)row(t('お釣り　印字 ／ 計算','Change · printed / expected'),money(v.change)+' / '+money(r.expectedChange));
      const box=h('div',reviewBox,'rd-guide'+(r.ok?'':' hold'));box.id='rd-state';box.dataset.ok=String(r.ok);box.setAttribute('role','status');
      h('h3',box,'',r.ok?t('入力した金額は一致','Entered amounts balance'):t('要確認　'+r.problems.length+'件','Review needed · '+r.problems.length));
      if(!r.ok){
        const ol=h('ol',box);
        for(const p of r.problems.slice(0,5))h('li',ol,'',explain(p));
        if(r.problems.length>5)h('p',box,'',t('先頭5件を表示しています。','Showing the first 5 issues.'));
        const hand=r.problems[0].code.startsWith('actual');
        btn(box,hand?t('手元の金額を見直す','Recount payment'):t('該当行を見直す','Review the line'),()=>{if(hand){$('rd-verify').open=true;jump($('rd-verify'));}else edit(r.problems[0].n);},'btn btn-dark','rd-repair');
        if(!s.id) btn(box,t('再撮影','Retake photo'),()=>$('rd-take').click(),'btn btn-secondary');
        const help=details(box,t('差が残るときに店員に見せる','Still different? Show the cashier'));
        h('p',help,'',t('この会計の明細を一緒に確認していただけますか。','Could you help me check this receipt?'));
        for(const p of r.problems.slice(0,3))h('p',help,'',explain(p));
        h('small',help,'',t('読取・入力ミスの可能性もあります。','This may be a reading or entry error.'));
      }else h('p',box,'',t('次は原本で商品数、値引きの条件、実際の支払いとお釣りを確認してください。','Next, compare quantities, offer terms, the actual payment and change against the original.'));
      const compare=details(reviewBox,t('手元の現金・金券・値引きと照合','Compare actual payment, change and savings'));
      compare.id='rd-verify';compare.open=!!s.showActual;
      const fields=h('div',compare,'rd-actual');
      for(const [k,label] of Object.entries(keys)){
        const input=h('input',h('label',fields,'',langText(label)));
        input.inputMode=us?'decimal':'numeric';input.placeholder=us?'0.00':'0';input.value=s.actual[k]??'';input.id='rd-act-'+k;
        input.oninput=()=>{s.actual[k]=input.value;s.checked=false;$('rd-save').disabled=true;$('rd-export').disabled=true;$('rd-check').disabled=true;
          $('rd-state').textContent=t('入力が変わりました。再検算してください。','New amounts entered. Recheck to continue.');$('rd-state').dataset.ok='false';$('rd-state').classList.add('hold');};
      }
      btn(compare,t('実際の金額で再検算','Check actual amounts'),()=>{s.feedback='';s.showActual=true;s.checked=false;render();jump($('rd-state'));},'btn btn-secondary','rd-count');
      const acts=h('div',reviewBox,'rd-buttons');
      btn(acts,t('明細を編集','Edit lines'),()=>edit(),'btn btn-secondary','rd-edit');
      if(s.history.length)btn(acts,t('1つ前に戻す','Undo edit'),()=>{
        const prev=s.history.shift();s.raw=s.draft=prev.raw;s.checked=false;s.feedback='';render();jump($('rd-state'));
      },'btn btn-secondary','rd-undo');
      if(s.id&&!r.ok&&s.history[0]?.simulation)btn(acts,t('見本の印字を転記して再検算','Use original print and recheck'),()=>commit(s.source),'btn btn-secondary','rd-restore');
      const ck=h('label',reviewBox,'rd-confirm'),cb=h('input',ck);cb.type='checkbox';cb.id='rd-check';cb.checked=!!s.checked&&r.ok;cb.disabled=!r.ok;
      h('span',ck,'',t('商品・数量・支払いを原本と確認しました','I checked items, quantities and payment against the original.'));
      const confirm=h('div',reviewBox,'rd-buttons');
      const saveButton=btn(confirm,s.id?t('練習を完了','Finish practice'):t('合計を端末に記録','Save checked total'),()=>{
        if(s.id){s.feedback=t('練習完了。家計や在庫には入りません。','Practice complete. Your spending and stock are unchanged.');render();jump($('rd-feedback'));}else save();
      },'btn btn-primary','rd-save');saveButton.disabled=!cb.checked;
      const ex=btn(confirm,'CSV',csv,'btn btn-secondary','rd-export');ex.disabled=!cb.checked;
      cb.onchange=()=>{s.checked=cb.checked;saveButton.disabled=ex.disabled=!cb.checked||!r.ok;};
      if(!s.id)h('p',reviewBox,'help',t('この検算履歴には通貨別の合計・記録日・重複判定用の識別値だけを保存します。家計・在庫には合算しません。','Only the total, currency, save date and duplicate checks stay on this device. The yen budget and inventory are separate.'));
    }
    if(s.history.length) {
      const history=details(reviewBox,t('訂正履歴　','Revision history · ')+s.history.length,'rd-history');
      history.open=true;
      for(const x of s.history.slice(0,4)) {
        const gap=a=>a.problems.filter(p=>p.expected!=null).map(p=>money(Math.abs(p.seen-p.expected))).join(', ')||(a.ok?money(0):t('要確認','Pending'));
        h('p',history,'',(x.simulation?t('練習用の誤読　','Simulated error · '):'')+t('行 ','Line ')+x.diff.slice(0,6).join(', ')+t('　差 ',' · gap ')+gap(x.before)+' → '+gap(x.after));
      }
      h('small',history,'',t('変更前の内容は画面内に最大12回分保持します。','Up to 12 revisions are kept in this session.'));
    }
    const f=h('p',reviewBox,'help rd-note',s.feedback||'');f.id='rd-feedback';f.setAttribute('role','status');
    const data=ledger();
    if(data?.length){
      const log=details(host,t('この端末の検算履歴','Checked totals on this device')+' · '+s.c+' · '+data.length+' / '+money(data.reduce((p,x)=>p+x.v,0)),'rd-ledger');
      data.forEach(d=>{const row=h('div',log,'rd-metric');h('span',row,'',d.date+'　'+money(d.v));
        btn(row,t('取り消す','Undo save'),()=>{
          try{const list=ledger();if(!list)throw Error();localStorage.setItem(db(s.c),JSON.stringify(list.filter(x=>x.key!==d.key)));s.feedback=t('この記録を取り消しました。','Checked total removed.');render();}
          catch{f.textContent=t('取り消せませんでした。','Could not remove this record.');}
        });
      });
    }
  }
  $('parse-button').addEventListener('click',event=>{
    const raw=$('receipt-input').value;
    if(looksUS(raw)){event.preventDefault();event.stopImmediatePropagation();$('import-dialog').close();own(raw,'USD');jump(host);}
  },true);
  new MutationObserver(()=>{
    if(wasEnglish===en())return;
    wasEnglish=en();
    if(s.id&&!s.edit&&!s.history.length&&!Object.keys(s.actual).length)s=sampleState(en()?'walmart':'market');
    render();
  }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  render();
  if(location.hash==='#receipt-lab')jump(host);
})();
