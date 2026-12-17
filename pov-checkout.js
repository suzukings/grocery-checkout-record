(() => {
  'use strict';

  const host = document.getElementById('pov-checkout');
  if (!host) return;

  const stepSeconds = 4;
  const scenes = [
    {id: 'tag', crop: [0.12, 0.424, 0.79, 0.151], name: ['棚の値札', 'Shelf tag'], hint: ['枠に入った値札から商品名と単価を読み取ります。', 'Read the product name and unit price inside the frame.']},
    {id: 'self', crop: [0.025, 0.24, 0.965, 0.278], name: ['セルフレジ', 'Self-checkout'], hint: ['セルフレジの明細から、商品・個数・小計を読み取ります。', 'Read the items, quantities, and subtotal on the self-checkout screen.']},
    {id: 'staffed', crop: [0.062, 0.354, 0.837, 0.207], name: ['有人レジ', 'Staffed checkout'], hint: ['客側画面に表示された明細と会計額を読み取ります。', 'Read the items and amount due on the customer display.']},
    {id: 'receipt', crop: [0.265, 0.221, 0.553, 0.300], name: ['レシート', 'Receipt'], hint: ['紙のレシートを読み取り、レジ画面の読み取り結果と照合します。', 'Read the paper receipt and compare it with the scanned checkout display.']},
    {id: 'change', crop: [0.13, 0.25, 0.70, 0.51], name: ['お釣り', 'Change'], hint: ['トレーに置いたお釣りから、硬貨の候補を見つけます。', 'Find possible coins in the change tray.']},
  ];

  const node = (tag, className) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    return element;
  };
  const makeButton = (className, hook) => {
    const element = node('button', className);
    element.type = 'button';
    if (hook) element.setAttribute(hook, '');
    return element;
  };
  const locale = () => document.documentElement.lang === 'en' ? 'en' : 'ja';
  const t = (ja, en) => locale() === 'en' ? en : ja;
  const money = value => Number.isSafeInteger(value)
    ? new Intl.NumberFormat(locale(), {style: 'currency', currency: 'JPY'}).format(value) : t('未読取', 'Unread');

  const heading = node('h2');
  heading.id = 'pov-checkout-title';
  host.setAttribute('aria-labelledby', heading.id);
  const lead = node('p', 'pov-lead');
  const tabs = node('div', 'pov-scenes');
  tabs.setAttribute('role', 'group');
  const grid = node('div', 'pov-grid');
  const camera = node('div', 'pov-camera');
  const viewfinder = node('div', 'pov-viewfinder');
  const video = node('video');
  video.playsInline = true;
  video.defaultMuted = true;
  video.muted = true;
  video.preload = 'metadata';
  video.setAttribute('aria-labelledby', heading.id);
  const markers = node('div', 'pov-markers');
  markers.setAttribute('aria-hidden', 'true');
  const corners = node('div', 'pov-corners');
  markers.append(corners);
  const starter = makeButton('btn btn-primary pov-start', 'data-pov-start');
  viewfinder.append(video, markers, starter);
  const controls = node('div', 'pov-controls');
  const play = makeButton('btn btn-secondary', 'data-pov-play');
  const scan = makeButton('btn btn-primary', 'data-pov-scan');
  controls.append(play, scan);
  camera.append(viewfinder, controls);

  const panel = node('div', 'pov-panel');
  const hint = node('p', 'pov-hint');
  const status = node('p', 'pov-status');
  status.setAttribute('data-pov-status', '');
  status.setAttribute('role', 'status');
  const result = node('div', 'pov-result');
  result.setAttribute('data-pov-result', '');
  const checks = node('div', 'pov-checks');
  checks.setAttribute('data-pov-checks', '');
  const raw = node('details', 'pov-raw');
  const rawHeading = node('summary');
  const rawText = node('pre');
  rawText.setAttribute('data-pov-raw', '');
  raw.append(rawHeading, rawText);
  const edit = makeButton('btn btn-secondary', 'data-pov-edit');
  panel.append(hint, status, result, checks, raw, edit);
  grid.append(camera, panel);

  const buttons = scenes.map(({id}, index) => {
    const button = makeButton('pov-scene');
    button.dataset.povScene = id;
    button.addEventListener('click', () => choose(index));
    tabs.append(button);
    return button;
  });
  host.replaceChildren(heading, lead, tabs, grid);

  const readings = new Map();
  let active = 0;
  let mediaState = 'idle';
  let message = null;
  let request;
  let objectURL;

  function sceneStart() { return active * stepSeconds; }
  function sceneEnd() { return Math.min(video.duration || Infinity, sceneStart() + stepSeconds); }

  function canCapture() {
    return mediaState === 'ready' && video.readyState >= 2 && !video.seeking
      && video.currentTime >= sceneStart() - 0.04 && video.currentTime < sceneEnd() - 0.03;
  }

  function renderControls() {
    const unused = mediaState === 'idle' || mediaState === 'error';
    starter.hidden = mediaState === 'ready';
    starter.disabled = !unused;
    starter.textContent = mediaState === 'loading' ? t('動画を読み込み中…', 'Loading video…')
      : mediaState === 'error' ? t('動画を再試行', 'Retry video') : t('カメラデモを開始', 'Start camera demo');
    play.disabled = mediaState === 'loading' || Boolean(request);
    const replay = mediaState === 'ready' && video.currentTime >= sceneEnd() - 0.65;
    play.textContent = !video.paused ? t('一時停止', 'Pause') : replay ? t('場面をもう一度', 'Replay scene') : t('動画を再生', 'Play scene');
    scan.disabled = !canCapture() || Boolean(request);
    scan.textContent = request ? t('読み取り中…', 'Scanning…') : t('この画面を読み取る', 'Scan this frame');
    viewfinder.classList.toggle('pov-media-ready', mediaState === 'ready');
    viewfinder.classList.toggle('pov-media-scanning', Boolean(request));
    const target = readings.get(scenes[active].id);
    viewfinder.classList.toggle('pov-frozen-scan', video.paused && Math.abs(video.currentTime - target?.time) < 0.04);
    status.textContent = mediaState === 'loading' ? t('動画を読み込んでいます。', 'Loading the video.') : message ? t(...message) : '';
  }

  function loadEmbeddedMedia() {
    if (typeof window.CheckoutPOVMedia === 'string') return Promise.resolve(window.CheckoutPOVMedia);
    const files = (host.dataset.media || './pov-checkout-media.js').trim().split(/\s+/u);
    function addScript(file) {
      return new Promise((resolve, reject) => {
        const script = node('script');
        script.src = file;
        script.onload = () => { script.remove(); resolve(); };
        script.onerror = () => { script.remove(); reject(new Error('Camera demo video file was unavailable.')); };
        document.head.append(script);
      });
    }
    return Promise.all(files.map(addScript)).then(() => {
      if (typeof window.CheckoutPOVMedia === 'string') return window.CheckoutPOVMedia;
      const parts = window.CheckoutPOVMediaParts;
      if (Array.isArray(parts) && parts.length === files.length && Array.from(parts).every(part => typeof part === 'string' && part.length)) return parts.join('');
      throw new Error('Camera demo video data was unavailable.');
    });
  }

  async function openVideo() {
    if (mediaState === 'loading' || mediaState === 'ready') return;
    mediaState = 'loading';
    message = null;
    renderControls();
    try {
      if (host.dataset.video) {
        if (location.protocol==='file:') video.src=host.dataset.video;
        else {
          const response=await fetch(host.dataset.video);
          if (!response.ok) throw new Error('Unavailable video');
          if (objectURL) URL.revokeObjectURL(objectURL);
          objectURL=URL.createObjectURL(await response.blob());
          video.src=objectURL;
        }
      }
      else {
        const encoded = await loadEmbeddedMedia();
        const bytes = Uint8Array.from(window.atob(encoded), char => char.charCodeAt(0));
        if (objectURL) URL.revokeObjectURL(objectURL);
        objectURL = URL.createObjectURL(new Blob([bytes], {type: 'video/mp4'}));
        video.src = objectURL;
      }
    } catch {
      videoFailed();
    }
  }

  function videoFailed() {
    mediaState = 'error';
    message = ['動画を開けませんでした。通信状態を確認して再試行してください。', 'Could not open the video. Check your connection and retry.'];
    renderControls();
  }

  function tryPlay() {
    video.play().catch(error => {
      if (error.name === 'AbortError' || mediaState !== 'ready') return;
      message = ['再生ボタンを押すか、表示されている画面を読み取ってください。', 'Press Play or scan the frame on screen.'];
      renderControls();
    });
  }

  let endTimer;
  // A mobile decoder can stall on a repeated frame with no timeupdate.
  // Seek to a real still inside the selected scene, keeping user pauses intact.
  function watchScene(){
    clearTimeout(endTimer);
    const stop = sceneEnd()-0.30;
    endTimer=setTimeout(()=>{
      if (!video.paused && !request && stop===sceneEnd()-0.30) {
        video.pause();
        video.currentTime=stop;
      }
    },Math.max(0,stop-video.currentTime)*1000+700);
  }
  video.addEventListener('playing', watchScene);
  video.addEventListener('pause',()=>clearTimeout(endTimer));
  function restartScene() {
    video.currentTime = sceneStart() + 0.18;
    tryPlay();
  }

  function choose(index) {
    request?.abort();
    request = null;
    video.pause();
    active = index;
    message = null;
    raw.open = false;
    render();
    if (mediaState === 'ready') restartScene();
    else openVideo();
  }

  function row(parent, label, value) {
    const line = node('div', 'pov-row');
    const key = node('span');
    const amount = node('strong');
    key.textContent = label;
    amount.textContent = value;
    line.append(key, amount);
    parent.append(line);
  }

  function itemSumDiffers(data) {
    if (!Number.isSafeInteger(data.subtotal) || !data.items.length) return false;
    const amounts = data.items.map(item => item.amount ?? window.RetailEvidence.lineAmount(item));
    return amounts.every(Number.isSafeInteger) && amounts.reduce((sum, amount) => sum + amount, 0) !== data.subtotal;
  }

  function renderChecks() {
    checks.replaceChildren();
    const receipt = readings.get('receipt')?.data;
    if (!receipt) return;
    for (const id of ['self', 'staffed']) {
      const display = readings.get(id)?.data;
      if (!display) continue;
      const final = display.totalKind === 'final';
      const left = final ? display.total : display.subtotal;
      const right = final ? receipt.printedTotal : receipt.subtotal;
      if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right)) continue;
      const label = t(...scenes.find(scene => scene.id === id).name) + (final ? t('とレシートの合計', ' vs. receipt total') : t('とレシートの小計', ' vs. receipt subtotal'));
      row(checks, label, left === right ? t(`${money(right)}で一致`, `Match · ${money(right)}`) : t(`差額 ${money(right - left)}`, `Difference · ${money(right - left)}`));
    }
    const {receiptDelta} = window.Checkout.audit(receipt);
    if (receiptDelta !== null) row(checks, t('レシートの検算', 'Receipt arithmetic'), receiptDelta === 0
      ? t('小計・値引き・合計が一致', 'Subtotal, discount, and total agree') : t(`差額 ${money(receiptDelta)}`, `Difference · ${money(receiptDelta)}`));
  }

  function renderReading() {
    const scene = scenes[active];
    const reading = readings.get(scene.id);
    result.replaceChildren();
    result.hidden = !reading;
    markers.replaceChildren(corners);
    raw.hidden = !reading?.text;
    rawText.textContent = reading?.text || '';
    edit.hidden = !reading?.text || (scene.id === 'receipt' ? typeof window.CheckoutReceiptImportReview !== 'function'
      : typeof window.CheckoutEvidence?.openReading !== 'function');
    if (reading && scene.id === 'change') {
      const {notes,coins:count} = window.CashVision.count(reading.candidates);
      row(result, t('紙幣の候補', 'Possible notes'), t(`${notes}枚`, String(notes)));
      row(result, t('硬貨の候補', 'Possible coins'), t(`${count}枚`, String(count)));
      row(result, t('金種・金額', 'Denominations and total'), t('目視で確認', 'Confirm visually'));
      for (const candidate of reading.candidates) {
        const box = node('span', 'pov-candidate');
        if (candidate.kind === 'note') box.style.borderRadius='5px';
        for (const [axis, property] of [['x', 'left'], ['y', 'top'], ['w', 'width'], ['h', 'height']]) {
          box.style[property] = `${candidate[axis] * 100}%`;
        }
        markers.append(box);
      }
    } else if (reading?.data) {
      const data = reading.data;
      for (const item of data.items) {
        const quantity = item.qty ?? item.quantity;
        const label = item.name || t('商品名未確認', 'Item name unverified');
        row(result, `${label}${quantity > 1 ? ` × ${quantity}` : ''}`,
          money(scene.id === 'tag' ? item.unitPrice : item.amount ?? window.RetailEvidence.lineAmount(item)));
      }
      if (data.subtotal !== null) row(result, t('小計', 'Subtotal'), money(data.subtotal));
      if (scene.id === 'receipt') {
        if (data.discounts.length) row(result, t('値引き', 'Discounts'), money(data.discounts.reduce((sum, entry) => sum + entry.amount, 0)));
        row(result, t('レシート合計', 'Receipt total'), money(data.printedTotal));
        if (data.changePrinted !== null) row(result, t('印字されたお釣り', 'Printed change'), money(data.changePrinted));
      } else if (data.total !== null) row(result, t('画面の合計', 'Display total'), money(data.total));
      if (!result.children.length) row(result, t('商品・金額', 'Items and amounts'), t('確認できませんでした', 'Could not verify'));
      if (itemSumDiffers(data)) {
        const warning = node('p', 'pov-warning');
        warning.textContent = t('商品別の金額と小計が一致しません。読み取った明細を確認してください。', 'The item amounts do not add up to the subtotal. Review the scanned items.');
        result.append(warning);
      }
    }
    renderChecks();
  }

  function render() {
    heading.textContent = t('スマホでのぞく買い物デモ', 'Shop through the phone camera');
    lead.textContent = t('スーパーの再現動画です。場面を選び、スマホの枠に映った明細を読み取ります。', 'Explore a recreated supermarket visit and scan the details inside the phone’s frame.');
    tabs.setAttribute('aria-label', t('読み取り場面', 'Scan scenes'));
    buttons.forEach((button, index) => {
      button.textContent = t(...scenes[index].name);
      button.setAttribute('aria-pressed', String(index === active));
    });
    hint.textContent = t(...scenes[active].hint);
    rawHeading.textContent = t('認識した文字を見る', 'View recognized text');
    edit.textContent = t('読み取った明細を確認・修正', 'Review or edit scanned items');
    scenes[active].crop.forEach((value, index) => markers.style.setProperty(`--pov-${'xywh'[index]}`, `${value * 100}%`));
    renderReading();
    renderControls();
  }

  function captureFrame() {
    const {videoWidth: width, videoHeight: height} = video;
    const [x, y, w, h] = scenes[active].crop;
    const cropWidth = width * w;
    const cropHeight = height * h;
    const canvas = node('canvas');
    canvas.width = Math.round(cropWidth * 2);
    canvas.height = Math.round(cropHeight * 2);
    canvas.getContext('2d').drawImage(video, width * x, height * y, cropWidth, cropHeight,
      0, 0, canvas.width, canvas.height);
    return canvas;
  }

  async function scanFrame() {
    if (!canCapture() || request) return;
    video.pause();
    const {id} = scenes[active];
    const controller = new AbortController();
    request = controller;
    readings.delete(id);
    const started = performance.now();
    const time = video.currentTime;
    message = ['枠の中を読み取っています。', 'Scanning inside the frame.'];
    render();
    try {
      const pixels = captureFrame();
      if (id === 'change') {
        const candidates = window.CashVision.detect(pixels).filter(candidate => ['coin','note'].includes(candidate.kind));
        readings.set(id, {candidates, time});
        message = candidates.length
          ? ['紙幣・硬貨の候補を表示しました。金種は目視で確認してください。', 'Possible notes and coins are marked. Confirm their denominations visually.']
          : ['紙幣・硬貨の候補を検出できませんでした。別のフレームをお試しください。', 'No possible notes or coins were found. Try another frame.'];
        return;
      }
      const text = (await window.MobileOCR.readImage(pixels, {
        language: locale(),
        signal: controller.signal,
        onProgress({phase, progress}) {
          if (request !== controller) return;
          const percent = Math.round(progress * 100);
          message = phase === 'loading' ? [`文字認識を準備中 ${percent}%`, `Preparing OCR ${percent}%`]
            : [`枠の中を読み取り中 ${percent}%`, `Reading frame ${percent}%`];
          renderControls();
        },
      })).trim();
      if (request !== controller) return;
      if (!text) {
        message = ['文字を読み取れませんでした。別のフレームをお試しください。', 'No text was recognized. Try another frame.'];
        return;
      }
      const readingText = text.replace(/([\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}])[ \t]+(?=[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}])/gu, '$1');
      const data = id === 'receipt' ? window.ReceiptInput.parseText(readingText, locale())
        : window.RetailEvidence.parse(readingText, id === 'tag' ? 'tag' : 'display');
      readings.set(id, {text, readingText, data, time});
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      const hasAmount = data.items.some(item => Number.isSafeInteger(item.amount ?? item.unitPrice))
        || [data.printedTotal, data.subtotal, data.total].some(Number.isSafeInteger);
      message = hasAmount ? [`読み取り ${seconds}秒。商品名・個数・金額を確認してください。`, `Scan took ${seconds}s. Review the names, quantities, and amounts.`]
        : ['文字は読み取れましたが、金額を確認できませんでした。別のフレームをお試しください。', 'Text was recognized but there was no readable amount. Try another frame.'];
    } catch (error) {
      if (request === controller && error.name !== 'AbortError') {
        message = ['読み取りを開始できませんでした。通信状態を確認して再試行してください。', 'Could not scan this frame. Check your connection and retry.'];
      }
    } finally {
      if (request === controller) {
        request = null;
        render();
      }
    }
  }

  video.addEventListener('loadedmetadata', () => {
    viewfinder.style.setProperty('--pov-ratio', `${video.videoWidth} / ${video.videoHeight}`);
    mediaState = 'ready';
    renderControls();
    restartScene();
  });
  video.addEventListener('timeupdate', () => {
    if (!video.paused && video.currentTime >= sceneEnd() - 0.38) {
      video.pause();
      if (video.currentTime >= sceneEnd() - 0.03) video.currentTime = sceneEnd() - 0.35;
    }
    renderControls();
  });
  for (const event of ['loadeddata', 'seeking', 'seeked', 'play', 'pause']) video.addEventListener(event, renderControls);
  video.addEventListener('error', videoFailed);
  starter.addEventListener('click', openVideo);
  play.addEventListener('click', () => {
    message = null;
    if (mediaState !== 'ready') openVideo();
    else if (!video.paused) video.pause();
    else if (!canCapture() || video.currentTime >= sceneEnd() - 0.65) restartScene();
    else tryPlay();
    renderControls();
  });
  scan.addEventListener('click', scanFrame);
  edit.addEventListener('click', () => {
    const id = scenes[active].id;
    const reading = readings.get(id);
    if (!reading?.text) return;
    if (id === 'receipt') window.CheckoutReceiptImportReview?.(reading.readingText);
    else window.CheckoutEvidence?.openReading(id, reading.readingText);
  });
  new MutationObserver(render).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
  render();
})();
