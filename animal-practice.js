/* Fictional animal notes for supervised practice. This module renders pixels
   only. The counter detects contours and reads the numerals from those pixels. */
(() => {
  'use strict';
  const img=new Image();
  img.src=window.AnimalNoteSheet || './demo/animal-portraits.webp';
  const loaded=img.decode().then(()=>true,()=>false);
  const cards=[[10000,'#e4f0d5','#386248','ピッピ','PIPPI'],[5000,'#ffe5cb','#934222','ミニチュアダックス','DACHSHUND'],[1000,'#dbeefa','#25577c','文鳥','JAVA SPARROW']];
  const el=(tag,p,cls='')=>{const v=document.createElement(tag);if(p)p.appendChild(v);v.className=cls;return v;};
  const t=(a,b)=>document.documentElement.lang==='en'?b:a;
  const panel=el('div',document.getElementById('cash-counter'),'ap-panel');panel.id='animal-notes';
  const head=el('div',panel,'ap-heading');
  const title=el('h3',head);
  const badge=el('small',head);
  const row=el('div',panel,'ap-portraits');
  const hint=el('p',panel,'help');
  const actions=el('div',panel,'actions');
  const zoom=el('dialog',document.body,'ap-zoom');zoom.style.cssText='width:min(94vw,990px);border:none;border-radius:16px;background:#fffdf6;color:#18372e;padding:14px';
  const zoomTitle=el('h3',zoom);zoomTitle.id='ap-zoom-title';zoom.setAttribute('aria-labelledby',zoomTitle.id);
  const view=el('div',zoom);const close=el('button',zoom,'btn btn-secondary');
  close.type='button';close.onclick=()=>zoom.close();
  // The recording is for viewing only. Scanning always uses the independent
  // sample pixels or the local camera, never the captions or chapter values.
  const film=el('dialog',document.body,'ap-film');
  film.style.cssText='width:min(94vw,520px);max-height:94dvh;margin:auto;border:none;border-radius:18px;background:#fffdf7;color:#163b34;padding:14px;overflow:auto;overscroll-behavior:contain';
  const top=el('div',film,'ap-heading');
  const filmTitle=el('h3',top);filmTitle.id='ap-film-title';
  film.setAttribute('aria-labelledby',filmTitle.id);
  const leave=el('button',top,'btn btn-secondary');
  leave.type='button';leave.onclick=()=>film.close();
  const player=el('video',film);player.controls=true;player.muted=true;player.playsInline=true;
  player.style.cssText='display:block;max-width:100%;height:min(58dvh,710px);max-height:58vh;aspect-ratio:12 / 25;object-fit:contain;border-radius:9px;margin:10px auto;background:#132c2b';
  const subtitle=el('p',film);subtitle.style.cssText='font-size:15px;line-height:1.5;margin:8px 0;font-weight:600';
  const chapters=el('div',film);chapters.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px';
  const moments=[
    [0,'釣り皿','Change tray','お釣りは2,070円。10円玉を1枚外して不足を確認します。','The tray should contain ¥2,070. Remove one ¥10 coin to see a shortfall.'],
    [16,'精算機','Dispenser','お札が出切ってから、文鳥の1,000円札を確認します。','Wait for the note to clear the slot. Check the ¥1,000 sparrow note.'],
    [29,'3種類','Three notes','1万円、5千円、千円を1枚ずつ。計16,000円です。','One ¥10,000, one ¥5,000 and one ¥1,000 note add up to ¥16,000.'],
    [39,'5枚','Five notes','千円札を3枚に増やすと計18,000円。レシートと照合します。','Three ¥1,000 notes, one ¥5,000 and one ¥10,000 make ¥18,000. Check the receipt.']
  ];
  let loading,waiting=false,desired=0;
  function chapter(){
    if(waiting)return;
    const n=moments.filter(m=>m[0]<=player.currentTime).length-1;
    const m=moments[Math.max(n,0)];
    subtitle.textContent=t(m[3],m[4]);
    Array.from(chapters.children).forEach((b,i)=>{
      b.style.backgroundColor=n===i?'#19463c':'#f1f3ef';b.style.color=n===i?'white':'#183c32';
      b.setAttribute('aria-pressed',String(n===i));
    });
  }
  function playAt(time){
    desired=time;
    if(!player.readyState)return;
    if(Math.abs(player.currentTime-time)>.15)player.currentTime=time;
    chapter();
    player.play().catch(()=>{ /* Inline controls remain available. */ });
  }
  player.addEventListener('timeupdate',chapter);
  player.addEventListener('loadedmetadata',()=>{waiting=false;if(film.open)playAt(desired);});
  player.addEventListener('error',()=>{waiting=false;subtitle.textContent=t('動画を読み込めません。画面を閉じて、もう一度お試しください。','Video unavailable. Close the player and try again.');});
  film.addEventListener('close',()=>player.pause());
  async function showFilm(){
    filmTitle.textContent=t('お釣りの検算  ·  51秒','Counting change  ·  51s');
    leave.textContent=t('閉じる','Close');
    chapters.replaceChildren();
    for(const [sec,ja,en] of moments){
      const b=el('button',chapters);b.type='button';b.style.cssText='border:0;border-radius:8px;padding:9px 4px;min-height:44px;cursor:pointer;font:600 14px system-ui';
      b.textContent='0:'+String(sec).padStart(2,'0')+'  '+t(ja,en);b.onclick=()=>playAt(sec);
    }
    if(!film.open)film.showModal();
    desired=0;
    if(player.readyState>0&&!player.error){playAt(0);return;}
    waiting=true;subtitle.textContent=t('再生を準備しています…','Loading recording…');
    try{
      if(!window.CheckoutCashFilm && !document.querySelector('#pov-checkout[data-video]')){
        if(!loading)loading=new Promise((ok,bad)=>{
          const script=el('script',document.head);script.onload=ok;script.onerror=bad;
          script.src='./cash-demo-media.js?v=04c';
        });
        await loading;
        if(!window.CheckoutCashFilm)throw Error('missing demo');
      }
      player.src=window.CheckoutCashFilm?'data:video/mp4;base64,'+window.CheckoutCashFilm:'./demo/cash-demo.mp4';
      player.load();
    }catch(_){
      loading=null;waiting=false;subtitle.textContent=t('動画を読み込めません。接続を確認して開き直してください。','Check the connection and reopen this player.');
    }
  }
  let first=true;
  function card(i) {
    const [value,,,jp]=cards[i],can=el('canvas');can.width=960;can.height=450;
    const g=can.getContext('2d');
    const w=img.naturalWidth,h=img.naturalHeight;
    g.fillStyle='#fff1d8';g.fillRect(0,0,960,450);
    g.drawImage(img,0,i*h/3,w,h/3,8,4,944,442);
    // Values are printed into the blank cartouches. OCR receives one bitmap.
    g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle='#0e1721';
    g.font='bold 75px sans-serif';
    g.fillText(String(value),167,124,199);
    g.fillText(String(value),808,392,185);
    can.setAttribute('role','img');can.setAttribute('aria-label',jp+' ¥'+value.toLocaleString('en-US')+' · SAMPLE');
    return can;
  }
  function launch(many){
    window.dispatchEvent(new CustomEvent('checkout:practice-notes',{detail:many?'bundle':'animals'}));
  }
  async function build(){
    if(!await loaded){panel.hidden=true;return;}
    title.textContent=t('どうぶつ銀行券でお釣りを検算','Animal Bank · Count the change');
    badge.textContent=t('練習用・円','PRACTICE · JPY');
    hint.textContent=t('金種を混ぜた見本を読み取ります。札の数字と枚数を確かめて、レシートと照合してください。','Read a mixed batch. Check each value and quantity before comparing with the receipt.');
    row.replaceChildren();actions.replaceChildren();
    cards.forEach(([value,,,jp,english],i)=>{
      const item=el('div',row);
      const note=el('button',item);
      note.type='button';note.style.cssText='display:block;padding:0;background:none;border:0;width:100%';
      note.setAttribute('aria-label',t(jp+'のお札を拡大','Enlarge '+english+' note'));
      note.append(card(i));note.onclick=()=>{
        zoomTitle.textContent=t('どうぶつ銀行券　'+jp,'Animal Bank · '+english)+'  ¥'+value.toLocaleString('en-US');
        view.replaceChildren(card(i));view.firstChild.style.cssText='width:100%;display:block;margin:12px auto';
        close.textContent=t('閉じる','Close');zoom.showModal();
      };
      el('span',item).textContent=t(jp,['Pippi','Mini dachshund','Java sparrow'][i])+' · ¥'+value.toLocaleString('en-US');
    });
    const filmBtn=el('button',actions,'btn btn-secondary');filmBtn.id='cash-demo';filmBtn.type='button';
    filmBtn.textContent=t('▶ 操作動画を見る（51秒）','▶ Watch demo (51s)');filmBtn.onclick=showFilm;
    if(first&&['#animal-notes','#cash-demo'].includes(location.hash))requestAnimationFrame(()=>{
      panel.scrollIntoView({block:'start'});
      if(location.hash==='#cash-demo')showFilm();
    });
    first=false;
    for(const many of [false,true]){
      const b=el('button',actions,many?'btn btn-secondary':'btn btn-dark');
      b.type='button';b.id=many?'ap-five':'ap-three';
      b.textContent=many?t('5枚で試す','Try five notes'):t('3種類を読み取る','Scan three notes');
      b.onclick=()=>launch(many);
    }
  }
  function practice(many) {
    const cards=(many?[0,1,2,2,2]:[0,1,2]).map(card);
    const sheet=el('canvas');sheet.width=1100;sheet.height=many?1510:1550;
    const ctx=sheet.getContext('2d');
    function paint(second){
      ctx.fillStyle='#19312f';ctx.fillRect(0,0,sheet.width,sheet.height);
      const count=cards.length;
      cards.forEach((bill,i)=>{
        const p=Math.min(1,Math.max(0,(second-.24*i)/.66)),t=p*p*(3-2*p);
        const w=many?560:920,h=w*450/960;
        const x=many?(i%2?500:40):90;
        const y=many?48+i*287:46+i*497;
        const cy=-h-28+(h+y+28)*t;
        ctx.save();ctx.shadowColor='#030e0a99';ctx.shadowBlur=13;ctx.shadowOffsetY=9;
        ctx.drawImage(bill,x,cy,w,h);ctx.restore();
      });
      return sheet;
    }
    return {paint};
  }
  function play(target,many,done) {
    const seq=practice(many);
    const start=performance.now(),speed=matchMedia('(prefers-reduced-motion: reduce)').matches?0:1;
    target.hidden=false;
    const sheet=seq.paint(0);target.replaceChildren(sheet);
    const step=now=>{
      if(!target.isConnected||!target.contains(sheet))return;
      const second=speed?(now-start)/1000:3;
      seq.paint(second);
      if(second<2)requestAnimationFrame(step);
      else{target.hidden=true;target.replaceChildren();done(sheet);}
    };requestAnimationFrame(step);
  }
  window.CheckoutNotePractice=Object.freeze({play,practice,loaded,card});
  new MutationObserver(build).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('hashchange',()=>{if(location.hash==='#cash-demo')showFilm();});
  build();
})();
