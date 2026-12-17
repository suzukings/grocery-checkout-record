(() => {
  'use strict';

  const dialog = document.getElementById('cash-dialog');
  const body = document.getElementById('cash-body');
  const opener = document.getElementById('count-change');
  if (!dialog || !body || !opener) return;

  const { I18n } = window;
  const t = (ja, en) => I18n.t(ja, en);
  const notes = [10000, 5000, 2000, 1000];
  const coins = [500, 100, 50, 10, 5, 1];
  const { CashVision } = window;
  let session;
  let ui;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function button(text, action, primary = false) {
    const element = node('button', `btn ${primary ? 'btn-primary' : 'btn-secondary'}`, text);
    element.type = 'button';
    element.addEventListener('click', action);
    return element;
  }

  function money(amount) {
    const formatted = new Intl.NumberFormat(I18n.locale).format(amount);
    return t(`${formatted}円`, `¥${formatted}`);
  }

  function calculation(includeHeld = true) {
    const counts = {};
    const add = (d,n) => { counts[d]=(counts[d]||0)+n; };
    if (includeHeld) for (const batch of session.held) {
      for (const [key,count] of Object.entries(batch.counts)) add(key,count);
    }
    for (const [denomination, input] of ui.countInputs) {
      const count = input.valueAsNumber;
      if (Number.isInteger(count) && count > 0 && input.validity.valid) add(denomination,count);
    }
    for (const mark of session.marks) {
      if (mark.value !== null && !mark.ignored) add(mark.value,1);
    }
    return {change: window.Checkout.countChange(counts), counts};
  }

  function tally(marks) {
    const {notes, coins, unknown} = CashVision.count(marks);
    return t(`紙幣 ${notes}枚　硬貨 ${coins}枚`,`${notes} banknote${notes===1?'':'s'} · ${coins} coin${coins===1?'':'s'}`)
      + (unknown ? t(`　未分類 ${unknown}件`,` · ${unknown} unclassified`) : '');
  }

  function update() {
    const {change,counts} = calculation();
    const unresolved = session.marks.filter(mark => mark.value === null && !mark.ignored).length;
    const invalid = ui.countInputs.some(([, input]) => !input.validity.valid) || change === null;
    const zeroConflict = ui.zero.checked && change > 0;
    const valid = !session.capture && !invalid && !zeroConflict && !unresolved && (change || ui.zero.checked);
    const ready = valid && ui.verify.checked;
    ui.total.textContent = invalid || (!change && !ui.zero.checked) ? '—' : money(change);
    ui.totalLabel.textContent = unresolved ? t('選択済みの小計','Selected subtotal') : t('数えたお釣り','Change counted');
    ui.breakdown.textContent = Object.entries(counts).reverse().map(([key,n])=>money(Number(key))+' × '+n).join('　');
    ui.amounts.hidden = !!session.capture;
    ui.held.hidden = !session.held.length;
    ui.heldText.textContent = t('確定済み ','Already counted ') + session.held.map(b=>money(b.change)).join(' + ');
    ui.progress.textContent = unresolved ? t(`未確認が${unresolved}件。金種を選ぶか、現金以外は除外してください。`, `${unresolved} candidates to review. Choose denominations or exclude non-cash objects.`) : '';
    ui.error.textContent = invalid
      ? t('枚数は0〜999の整数で入力してください。', 'Enter quantities as whole numbers from 0 to 999.')
      : zeroConflict ? t('現金を数えた場合は「お釣りなし」のチェックを外してください。', 'If you counted cash, clear “I received no change”.') : '';
    ui.apply.disabled = !ready;
    ui.verify.disabled = !valid;
    ui.next.disabled = !ready || !calculation(false).change;
    ui.next.hidden = Boolean(session.example);
    ui.comparison.textContent = '';
    ui.tally.hidden = !session.photo;
    ui.badge.hidden = !session.photo || !valid || !change;
    ui.badge.textContent = t('合計候補 ','Estimated ') + (change ? money(change) : '');
    ui.markerStatus.textContent = unresolved ? t(`あと${unresolved}件の金種を確認`,`Review ${unresolved} more`) : t('金種と合計を確認','Review cash and total');
    ui.markerStatus.hidden = !session.photo || !session.marks.length;
    if (session.photo) ui.tally.textContent = tally(session.marks);
    ui.actions.hidden = !!(session.example || session.photo || session.capture);
    ui.replay.hidden = !session.example || !!session.capture;
    ui.remove.hidden = !session.photo || !!session.example;
    ui.loader.hidden = !session.capture;
    ui.live.hidden = !session.capture || session.isPhoto;
    ui.photoStatus.hidden = !ui.photoStatus.textContent;
  }

  function countsChanged() {
    ui.verify.checked = false;
    update();
  }

  function denominationSelect(mark, index) {
    const select = node('select');
    select.id = `cash-marker-field-${index + 1}`;
    select.append(node('option', '', t('目視で金種を選ぶ', 'Choose denomination by sight')));
    select.firstElementChild.value = '';
    for (const [values, label] of [[notes, t('紙幣', 'Notes')], [coins, t('硬貨', 'Coins')]]) {
      const group = node('optgroup');
      group.label = label;
      for (const denomination of values) {
        const option = node('option', '', money(denomination));
        option.value = String(denomination);
        group.append(option);
      }
      select.append(group);
    }
    select.value = mark.value === null ? '' : String(mark.value);
    select.disabled = mark.ignored;
    select.addEventListener('change', () => {
      mark.edited = true;
      mark.value = select.value === '' ? null : Number(select.value);
      const marker = ui.markers.children[index];
      if (marker) marker.dataset.state = mark.value === null ? 'pending' : 'counted';
      countsChanged();
    });
    return select;
  }

  function candidateLabel(mark, index) {
    if (mark.kind === 'coin') return t(`候補 ${index + 1} · 硬貨の形`, `Candidate ${index + 1} · Coin shape`);
    if (mark.kind === 'note') return t(`候補 ${index + 1} · 紙幣の形`, `Candidate ${index + 1} · Note shape`);
    return t(`候補 ${index + 1}`, `Candidate ${index + 1}`);
  }

  function focusCandidate(index) {
    const target = ui.rows.children[index]?.querySelector('select:not(:disabled), button');
    target?.focus();
  }

  function showMarks() {
    ui.rows.replaceChildren();
    ui.markers.replaceChildren();
    ui.outlines.replaceChildren();
    for (const [index, mark] of session.marks.entries()) {
      const label = candidateLabel(mark, index);
      const row = node('li', 'cash-mark-row');
      const select = denominationSelect(mark, index);
      const selectLabel = node('label', 'field');
      selectLabel.append(node('span', '', label), select);
      if (mark.suggested) selectLabel.append(node('small','cash-suggested',
        (mark.kind==='coin' ? t('色・穴の候補 ','Color / hole suggestion ') : t('数字の読取候補 ','OCR suggestion ')) + money(mark.suggested)));
      const exclude = button(mark.ignored ? t('戻す', 'Restore') : t('除外', 'Exclude'), () => {
        mark.ignored = !mark.ignored;
        showMarks();
        ui.rows.children[index]?.querySelector('button')?.focus();
        countsChanged();
      });
      exclude.setAttribute('aria-label', mark.ignored ? t(`${label}を戻す`, `Restore ${label}`) : t(`${label}を除外`, `Exclude ${label}`));
      row.append(selectLabel, exclude);
      ui.rows.append(row);

      const marker = button(String(index + 1), () => focusCandidate(index));
      marker.className = 'cash-pin';
      if (mark.kind === 'note') marker.classList.add('cash-note-pin');
      // Keep the denomination, including the hole of a coin, unobstructed.
      const labelY=mark.h>0 && mark.y>.08 ? mark.y-.028 : mark.y+mark.h/2;
      marker.style.top = `${Math.max(.046,Math.min(.95,labelY))*100}%`;
      marker.style.left = `${Math.max(.07,Math.min(.93,mark.x+mark.w/2))*100}%`;
      if (mark.w && mark.h) {
        const box=node('i','cash-marker-outline '+mark.kind);
        Object.assign(box.style,{left:mark.x*100+'%',top:mark.y*100+'%',width:mark.w*100+'%',height:mark.h*100+'%'});
        box.hidden=mark.ignored;
        ui.outlines.append(box);
      }
      marker.setAttribute('aria-label', label);
      marker.dataset.state = mark.ignored ? 'excluded' : mark.value === null ? 'pending' : 'counted';
      ui.markers.append(marker);
    }
    ui.rows.hidden = session.marks.length === 0;
  }

  function addMark(event) {
    if (event.target !== ui.photo || !session.photo) return;
    const rect = ui.photo.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const nearest = session.marks.findIndex(mark => (
      (!mark.ignored && x>=mark.x && x<=mark.x+mark.w && y>=mark.y && y<=mark.y+mark.h) ||
      Math.hypot(x - mark.x - mark.w / 2, y - mark.y - mark.h / 2) < 0.025
    ));
    if (nearest !== -1) {
      focusCandidate(nearest);
      return;
    }
    session.marks.push({ x, y, w: 0, h: 0, kind: 'unknown', value: null, ignored: false });
    showMarks();
    countsChanged();
    focusCandidate(session.marks.length - 1);
  }

  function photoNote(text) {
    ui.photoStatus.textContent = text;
    ui.photoStatus.hidden = !text;
  }

  function removePhoto() {
    session.reader?.abort();
    session.reader=null;
    session.photo=null;
    session.marks=[];
    ui.photo.width=ui.photo.height=1;
    ui.scene.hidden=true;
    showMarks();
    photoNote('');
    countsChanged();
  }

  async function readNotes(state,canvas) {
    const marks = state.marks.filter(m=>m.kind==='note');
    if (!marks.length || !window.MobileOCR) return;
    if (marks.length>10) {
      photoNote(t('紙幣の候補が11枚以上あります。10枚以下ずつ広げて撮り直し、確認済みの分は片付けてから次を数えてください。','More than 10 possible notes. Spread up to 10 at a time, confirm each batch and put it aside before counting more.'));
      return;
    }
    const ocr=window.MobileOCR.createNoteReader?.();
    const reader = new AbortController();
    state.reader=reader;
    photoNote(t('紙幣の数字を確認中です。金種は手動でも選べます。','Reading note numerals. You can also choose the denominations.'));
    try {
      for (const mark of marks) {
        if (mark.ignored || mark.edited) continue;
        const read=ocr ? ocr.read : window.MobileOCR.readImage;
        const text = await read(CashVision.noteCorners(canvas,mark), {
          language:I18n.locale, signal:reader.signal,
        });
        if (state!==session || reader.signal.aborted) return;
        const candidate=CashVision.noteValue(text);
        if (candidate && !mark.edited && !mark.ignored && mark.value===null) {
          mark.suggested=mark.value=candidate;
          const index=state.marks.indexOf(mark);
          const row=ui.rows.children[index];
          row.querySelector('select').value=String(candidate);
          row.querySelector('label').append(node('small','cash-suggested',t('数字の読取候補 ','OCR suggestion ')+money(candidate)));
          ui.markers.children[index].dataset.state='counted';
          countsChanged();
        }
      }
      photoNote(t('隠れた札は数えられません。札を広げ、金種と枚数を確認してください。抜けた分は画像をタップして追加できます。','Hidden notes cannot be counted. Separate notes and check each value. Tap to add missed cash.'));
    } catch {
      if (state===session && !reader.signal.aborted) photoNote(t('紙幣の数字を読めませんでした。目視で金種を選んでください。','Could not read note values. Select each denomination by sight.'));
    } finally {
      await ocr?.close();
    }
  }

  function displayFrame(canvas) {
    session.photo=canvas;
    session.marks=CashVision.detect(canvas)
      .sort((a,b)=>Math.abs(a.y-b.y)<.025 ? a.x-b.x : a.y-b.y)
      .map(mark=>{
        const suggested = mark.kind==='coin' ? CashVision.coinHint(canvas,mark) : null;
        return {...mark,value:suggested,suggested,ignored:false};
      });
    ui.photo.width=canvas.width;
    ui.photo.height=canvas.height;
    ui.photo.getContext('2d').drawImage(canvas,0,0);
    ui.scene.hidden=false;
    showMarks();
    photoNote(session.marks.length
      ? t('金種を確認してください。印のない現金は画像をタップして追加できます。','Check denominations. Tap any unmarked cash to add it.')
      : t('候補を検出できません。画像をタップして追加するか、枚数を入力してください。','No candidates found. Tap the image to mark cash or type quantities.'));
    countsChanged();
    readNotes(session,canvas);
  }

  function startCapture(options={}) {
    if (session.capture) return;
    if (session.photo) removePhoto();
    const state = session;
    state.isPhoto = !!options.file?.type.startsWith('image/');
    ui.preview.hidden=state.isPhoto;
    ui.pause.hidden=!(options.example || options.file);
    ui.pause.textContent=t('一時停止','Pause');
    ui.visible.textContent=t('映像を確認中…','Checking frame…');
    photoNote(t('読み込み中…','Loading…'));
    state.capture=window.CashCapture.capture({
      preview:ui.preview,overlay:ui.overlay,captureButton:ui.freeze,pauseButton:ui.pause,
      onStatus:photoNote, onCount:marks=>{
        const text = marks.length ? tally(marks) : t('検出待ち','Looking for cash');
        if (ui.visible.textContent!==text) ui.visible.textContent=text;
      },
      onFrame:displayFrame,
      onStop:()=>{
        if (session!==state) return;
        state.capture=null;
        photoNote('');
        update();
      },
    });
    countsChanged();
    state.capture.start(options);
  }

  function fileField(text, type, camera=false) {
    const label=node('label','cash-file',text);
    const input=node('input');
    input.type='file';
    input.accept=type;
    if (camera) input.setAttribute('capture','environment');
    input.addEventListener('change',()=>{
      const file=input.files?.[0];
      input.value='';
      if (file) startCapture({file});
    });
    label.append(input);
    return label;
  }

  function holdBatch() {
    if (ui.next.disabled || session.example) return;
    const batch=calculation(false);
    if (!batch.change) return;
    session.held.push(batch);
    for (const [,input] of ui.countInputs) input.value='';
    removePhoto();
    photoNote(t('確認した分を合計に含めました。受け取った分を片付け、次の分だけを撮影してください。','Added the reviewed batch. Clear it away before capturing the next batch.'));
    dialog.scrollTop=0;
  }

  function applyCount() {
    if (ui.apply.disabled) return;
    const detail=calculation();
    const {printed,example,saved}=session;
    if (!example && !saved) {
      if (session.id!==window.CheckoutCashContext()?.id) {
        ui.error.textContent=t('会計が変わりました。もう一度開いてください。','Checkout changed. Reopen this counter.');
        return;
      }
      dialog.close();
      window.dispatchEvent(new CustomEvent('checkout:change-counted',{detail}));
      return;
    }
    const diff=detail.change-printed;
    const match=diff===0;
    ui.comparison.className='cash-comparison '+(match?'cash-match':'cash-diff');
    ui.comparison.textContent=!Number.isSafeInteger(printed)
      ? t('レシートに釣銭額がありません。','Printed change unavailable.')
      : match ? t(`お釣りは ${money(printed)} で一致しました。`,`Change matches at ${money(printed)}.`)
        : t(`レシートとの差　${money(Math.abs(diff))}${diff<0?'不足':'超過'}`,`Difference from receipt · ${money(Math.abs(diff))} ${diff<0?'short':'extra'}`);
    ui.comparison.scrollIntoView({block:'nearest'});
  }

  function countFields(label, values) {
    const group = node('fieldset', 'cash-quantities');
    group.append(node('legend', '', label));
    for (const denomination of values) {
      const field = node('label', 'field');
      field.append(node('span', '', money(denomination)));
      const input = node('input');
      input.type = 'number';
      input.inputMode = 'numeric';
      input.min = '0';
      input.max = '999';
      input.step = '1';
      input.placeholder = '0';
      input.addEventListener('input', countsChanged);
      field.append(input);
      group.append(field);
      ui.countInputs.push([denomination, input]);
    }
    return group;
  }

  function checkbox(text) {
    const label = node('label', 'cash-confirm');
    const input = node('input');
    input.type = 'checkbox';
    label.append(input, node('span', '', text));
    return { label, input };
  }

  function render() {
    const {example,printed,sample,saved}=session;
    const intro=node('p','cash-intro-line');
    if (example) {
      const total = example==='animals'?4000:example==='bundle'?2000:example==='tray' ? 930 : 1000;
      const paid = example==='animals'||example==='bundle'?20000:example==='tray' ? 3000 : 2000;
      intro.textContent=t(`見本の会計　合計 ${money(total)} ／ 預り ${money(paid)} ／ お釣り ${money(printed)}`,
        `Practice receipt · Total ${money(total)} · Paid ${money(paid)} · Change ${money(printed)}`);
    } else {
      const type = sample ? t('サンプル会計','Sample receipt') : t('取り込んだレシート','Imported receipt');
      intro.textContent = type + '　' + t('印字のお釣り ','Printed change ') + (Number.isSafeInteger(printed) ? money(printed) : t('未確認','Unknown'))
        + (saved ? t('（記録済み・確認のみ）',' (saved, review only)') : '');
    }
    const actions=node('div','cash-photo-actions');
    const start=button(t('ライブカメラを開始','Start live camera'),()=>startCapture(),true);
    start.id='cash-live';
    const guide=node('p','help',t('札がすべて出たら取り出し、重ならないよう10枚ずつ広げてください。一万円・五千円・二千円・千円が混ざっていても、金種別に確認できます。','Wait until dispensing stops, then spread up to 10 notes at a time. Review mixed ¥10,000, ¥5,000, ¥2,000 and ¥1,000 notes separately.'));
    actions.append(guide,start,fileField(t('写真を撮る','Take a photo'),'image/*',true),fileField(t('写真を選ぶ','Choose photo'),'image/*'),fileField(t('動画を選ぶ','Choose video'),'video/*'));

    const held=node('div','cash-held');
    const heldText=node('span');
    held.append(heldText,button(t('直前の分を外す','Remove last batch'),()=>{
      session.held.pop(); countsChanged();
    }));
    const photoStatus=node('p','help');
    photoStatus.setAttribute('role','status');
    const loader=node('div','cash-preview-block');
    const preview=node('div','cash-viewport');
    const overlay=node('div','cash-overlay');
    const visible=node('strong','cash-visible');
    visible.setAttribute('role','status');
    preview.append(overlay,visible);
    const live=node('div','cash-video-controls');
    const freeze=button(t('この画面で数える','Count this frame'),()=>session.capture?.freeze(),true);
    freeze.id='cash-freeze';
    const pause=button(t('一時停止','Pause'),()=>session.capture?.toggle());
    const stop=button(t('停止','Stop'),()=>session.capture?.stop());
    stop.id='cash-stop';
    live.append(freeze,pause,stop);
    loader.append(preview,live);

    const scene=node('div','cash-photo-scene');
    scene.hidden=true;
    const photo=node('canvas','cash-photo');
    photo.setAttribute('role','img');
    photo.setAttribute('aria-label',t('お釣りの確認画像','Image of your change'));
    scene.addEventListener('click',addMark);
    const markers=node('div','cash-markers');
    const outlines=node('div','cash-outlines');
    const badge=node('strong','cash-result-badge');
    scene.append(photo,outlines,markers,badge);
    const markerStatus=button('',()=> {
      const target=session.marks.findIndex(m=>!m.ignored && !m.value);
      if (target>=0) focusCandidate(target);
      else ui.verify.parentElement.scrollIntoView({block:'center'});
    });
    markerStatus.className='cash-jump';
    const tallyLine=node('div','cash-tally');
    const rows=node('ol','cash-mark-list');
    rows.hidden=true;
    const remove=button(t('撮り直す','Retake'),removePhoto);
    const replay=button(example==='animals'||example==='bundle'?t('もう一度数える','Count again'):t('動画をもう一度','Replay video'),()=>{
      for (const [,input] of ui.countInputs) input.value='';
      ui.zero.checked=false;
      playPractice(example);
      dialog.scrollTop=0;
    });
    const retake=node('div','cash-retake');
    retake.append(tallyLine,remove,replay);

    const amounts=node('section','cash-amounts');
    const manual=node('details','cash-manual');
    manual.append(node('summary','',t('金種と枚数を手入力','Enter quantities manually')),
      node('p','help',t('画像で数えていない分だけを入力してください。','Only enter cash you have not already marked.')));
    const zero=checkbox(t('お釣りは受け取っていません（0円）','I received no change (¥0)'));
    zero.input.addEventListener('change',countsChanged);
    const verify=checkbox(t('お釣りの金種と枚数を目視で確認しました','I visually checked the denominations and quantities'));
    verify.input.addEventListener('change',update);
    const summary=node('div','cash-total');
    const total=node('strong');
    const totalLabel=node('span');
    summary.setAttribute('aria-live','polite');
    summary.append(totalLabel,total);
    const breakdown=node('div','cash-breakdown');
    const progress=node('p','help');
    progress.setAttribute('aria-live','polite');
    const error=node('p','cash-validation');
    error.setAttribute('role','alert');
    const apply=button(example ? t('見本のお釣りと照合','Check practice receipt') : t('この金額をレシートと照合','Compare this amount with the receipt'),applyCount,true);
    apply.id='cash-apply';
    const next=button(t('この分を確定して次を数える','Keep this batch and count more'),holdBatch);
    next.id='cash-next';
    const comparison=node('p','cash-comparison');
    comparison.setAttribute('role','status');
    const submitActions=node('div','actions');
    submitActions.append(apply,next);
    ui={photoStatus,scene,badge,markerStatus,photo,remove,outlines,markers,rows,total,totalLabel,breakdown,progress,error,zero:zero.input,verify:verify.input,apply,next,comparison,
      held,heldText,loader,preview,overlay,visible,pause,freeze,live,actions,amounts,replay,tally:tallyLine,countInputs:[]};
    manual.append(countFields(t('紙幣','Notes'),notes),countFields(t('硬貨','Coins'),coins),zero.label);
    const privacy = node('p','help cash-privacy',t('画像は端末内で処理します。金種は数字・色・穴からの推定です。','Images stay on your device. Values are estimates from numerals, color or holes.'));
    amounts.append(rows,manual,summary,breakdown,progress,verify.label,error,submitActions,comparison,privacy);
    body.replaceChildren(intro,held,actions,loader,scene,retake,markerStatus,photoStatus,amounts);
    update();
  }

  function playPractice(example) {
    if(example!=='animals' && example!=='bundle')return startCapture({example});
    const active=session;
    if(session.photo)removePhoto();
    ui.replay.hidden=true;
    ui.amounts.hidden=true;
    const motion=node('div','ap-motion');
    ui.scene.before(motion);
    window.CheckoutNotePractice.play(motion,example==='bundle',canvas=>{
      motion.remove();
      if(session===active&&dialog.open)displayFrame(canvas);
    });
  }

  function openCounter(example=null) {
    if (dialog.open) return;
    session?.capture?.stop();
    session?.reader?.abort();
    const context = window.CheckoutCashContext();
    // Sample payments are separate exercises. Never write to a real receipt.
    session={...context,example,marks:[],held:[],photo:null,capture:null,reader:null};
    if (example) session.printed=example==='animals'?20000-4000:example==='bundle'?20000-2000:example==='tray'?3000-930:2000-1000;
    document.getElementById('cash-title').textContent = example==='animals'||example==='bundle'?t('どうぶつ紙幣の検算','Animal note practice'): example==='tray' ? t('釣り皿の見本','Practice · Change tray')
      : example==='slot' ? t('精算機の見本','Practice · Cash dispenser') : t('お釣りを数える','Count change');
    render();
    dialog.showModal();
    dialog.scrollTop=0;
    if (example) playPractice(example);
  }

  window.addEventListener('checkout:practice-notes',e=>{
    if(window.CheckoutNotePractice && ['animals','bundle'].includes(e.detail))openCounter(e.detail);
  });
  opener.addEventListener('click',()=>openCounter());
  document.getElementById('cash-enter')?.addEventListener('click',()=>openCounter());
  document.querySelectorAll('[data-cash-example]').forEach(el=>el.addEventListener('click',()=>openCounter(el.dataset.cashExample)));
  dialog.addEventListener('close',()=>{
    if (dialog.open) return;
    session?.capture?.stop();
    session?.reader?.abort();
    session=null;
    ui=null;
    body.replaceChildren();
  });
})();
