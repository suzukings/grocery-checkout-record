(() => {
  'use strict';

  const host = document.getElementById('checkout-story');
  if (!host) return;

  const chapters = [
    { start: 0, ja: 'スーパーに到着', en: 'Arrive at the supermarket',
      jaCue: 'スーパーに着いたら、値札とレシートの金額を見比べてみましょう。',
      enCue: 'At the supermarket, check the shelf price against what you pay.' },
    { start: 4, ja: 'お皿の値札と個数', en: 'Plate shelf tag and quantity',
      jaCue: 'お皿は330円を2枚、ヨーグルトは160円を2個。買い物の見込みは980円です。',
      enCue: 'Two plates at ¥330 and two yogurts at ¥160 give an estimated total of ¥980.' },
    { start: 10, ja: 'セルフレジの明細', en: 'Self-checkout list',
      jaCue: 'セルフレジでは、自分で商品をスキャンし、明細と小計980円を確認します。',
      enCue: 'At self-checkout, scan the items and check that the list adds up to ¥980.' },
    { start: 15, ja: '有人レジの客側画面', en: 'Staffed checkout display',
      jaCue: '有人レジを使う場合は、撮影できる店舗で客側画面を取り込みます。読み取った個数はアプリで直せます。',
      enCue: 'At a staffed till, capture the customer display where photography is allowed, then correct quantities in the app.' },
    { start: 20, ja: 'レシートで検算', en: 'Check the receipt',
      jaCue: 'レシートは980円から50円引きで930円。1,000円を渡したので、お釣りは70円です。',
      enCue: 'The receipt shows ¥980 less ¥50, or ¥930. Paying ¥1,000 leaves ¥70 change.' },
    { start: 24, ja: 'お釣りとレシートを照合', en: 'Compare cash change',
      jaCue: '受け取ったお釣りは50円硬貨1枚と10円硬貨2枚。レシートの70円と一致します。',
      enCue: 'One ¥50 coin and two ¥10 coins total ¥70, matching the printed change.' },
  ];

  const make = (tag, className) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  };

  const heading = make('h2');
  heading.id = 'checkout-story-heading';
  host.setAttribute('aria-labelledby', heading.id);

  const layout = make('div', 'story-grid');
  const screen = make('div', 'story-screen');
  const player = make('video', 'story-video');
  player.controls = true;
  player.preload = 'metadata';
  player.playsInline = true;
  player.setAttribute('playsinline', '');
  player.setAttribute('aria-labelledby', heading.id);
  const caption = make('p', 'story-caption');
  caption.hidden = true;
  const status = make('p', 'story-status');
  status.hidden = true;
  status.setAttribute('role', 'status');
  screen.append(player, caption, status);

  const sidebar = make('div', 'story-sidebar');
  const chapterTitle = make('h3');
  chapterTitle.id = 'checkout-story-chapters';
  const chapterList = make('ol', 'story-chapters');
  chapterList.setAttribute('aria-labelledby', chapterTitle.id);
  const transcript = make('details', 'story-transcript');
  const transcriptTitle = make('summary');
  const transcriptList = make('ol');
  transcript.append(transcriptTitle, transcriptList);
  const sampleButton = make('button', 'btn btn-primary story-sample-button');
  sampleButton.type = 'button';
  sampleButton.addEventListener('click', () => {
    if (typeof window.CheckoutEvidence?.open === 'function') {
      window.CheckoutEvidence.open('staffed', true);
      return;
    }
    const openEvidence = document.getElementById('open-evidence');
    if (typeof window.CheckoutEvidenceLoadSample !== 'function' || !openEvidence) return;
    window.CheckoutEvidenceLoadSample();
    openEvidence.click();
  });
  sidebar.append(chapterTitle, chapterList, transcript, sampleButton);

  let sourcePromise;
  let objectUrl;
  let mediaReady = false;
  let tracksAdded = false;
  let playbackStarted = false;
  let pendingChapter = null;
  let mediaState = 'idle';
  let languageShown;
  let chapterShown = -2;

  const labels = {
    ja: { title: '買い物からレシート検算まで', chapters: '場面を選ぶ', transcript: '動画の説明を読む', sample: '動画のサンプルで検算',
      loading: '動画を読み込んでいます。', error: '動画を再生できませんでした。動画の説明を開くと、各場面を確認できます。',
      retry: '再生ボタンを押すと、選んだ場面から再生します。' },
    en: { title: 'From the shelf to the receipt', chapters: 'Choose a scene', transcript: 'Read the video transcript', sample: 'Check the sample receipt',
      loading: 'Loading the video.', error: 'This video could not be played. The transcript lists each scene.',
      retry: 'Press Play to start at the selected scene.' },
  };

  const chapterButtons = chapters.map((chapter, index) => {
    const item = make('li');
    const button = make('button', 'story-chapter');
    const time = make('span', 'story-time');
    const name = make('span');
    button.type = 'button';
    time.textContent = `0:${String(chapter.start).padStart(2, '0')}`;
    time.setAttribute('aria-hidden', 'true');
    button.append(time, name);
    button.addEventListener('click', () => chooseChapter(index));
    item.append(button);
    chapterList.append(item);
    const transcriptItem = make('li');
    transcriptList.append(transcriptItem);
    return { button, name, transcriptItem };
  });

  layout.append(screen, sidebar);
  host.replaceChildren(heading, layout);

  function language() {
    return (window.I18n?.locale || document.documentElement.lang) === 'en' ? 'en' : 'ja';
  }

  function activeChapter() {
    if (!playbackStarted) return -1;
    const time = pendingChapter !== null ? chapters[pendingChapter].start : player.currentTime;
    for (let index = chapters.length - 1; index >= 0; index--) {
      if (time >= chapters[index].start) return index;
    }
    return 0;
  }

  function render() {
    const locale = language();
    const active = activeChapter();
    const copy = labels[locale];
    if (languageShown !== locale) {
      languageShown = locale;
      heading.textContent = copy.title;
      chapterTitle.textContent = copy.chapters;
      transcriptTitle.textContent = copy.transcript;
      sampleButton.textContent = copy.sample;
      chapterButtons.forEach(({ name, transcriptItem }, index) => {
        const chapter = chapters[index];
        name.textContent = chapter[locale];
        transcriptItem.textContent = chapter[`${locale}Cue`];
      });
      chapterShown = -2;
    }
    if (chapterShown !== active) {
      chapterShown = active;
      chapterButtons.forEach(({ button }, index) => {
        if (index === active) button.setAttribute('aria-current', 'true');
        else button.removeAttribute('aria-current');
      });
      caption.hidden = active < 0;
      caption.textContent = active < 0 ? '' : chapters[active][`${locale}Cue`];
    }
    status.hidden = !copy[mediaState];
    status.textContent = copy[mediaState] || '';
  }

  function loadMediaScript() {
    if (typeof window.CheckoutStoryMedia === 'string') return Promise.resolve(window.CheckoutStoryMedia);
    return new Promise((resolve, reject) => {
      const script = make('script');
      script.src = host.dataset.media || './checkout-story-media.js';
      script.addEventListener('load', () => {
        script.remove();
        if (typeof window.CheckoutStoryMedia === 'string') resolve(window.CheckoutStoryMedia);
        else reject(new Error('Missing video data'));
      }, { once: true });
      script.addEventListener('error', () => {
        script.remove();
        reject(new Error('Video data was unavailable'));
      }, { once: true });
      document.head.append(script);
    });
  }

  function loadSource() {
    if (sourcePromise) return sourcePromise;
    mediaState = 'loading';
    render();
    if (host.dataset.video) {
      player.src = host.dataset.video;
      sourcePromise = Promise.resolve();
    } else {
      sourcePromise = loadMediaScript().then(base64 => {
        const bytes = Uint8Array.from(window.atob(base64), char => char.charCodeAt(0));
        objectUrl = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
        player.src = objectUrl;
      });
    }
    sourcePromise = sourcePromise.catch(() => {
      sourcePromise = null;
      mediaState = 'error';
      render();
    });
    return sourcePromise;
  }

  function seek() {
    if (!mediaReady || pendingChapter === null) return;
    player.currentTime = chapters[pendingChapter].start;
    pendingChapter = null;
  }

  function tryPlay() {
    player.play().catch(() => {
      if (mediaState !== 'error') {
        mediaState = 'retry';
        render();
      }
    });
  }

  function chooseChapter(index) {
    pendingChapter = index;
    playbackStarted = true;
    if (mediaReady) {
      seek();
      tryPlay();
    } else {
      loadSource();
    }
    render();
  }

  player.addEventListener('loadedmetadata', () => {
    mediaReady = true;
    mediaState = 'ready';
    if (!tracksAdded && typeof player.addTextTrack === 'function' && typeof window.VTTCue === 'function') {
      tracksAdded = true;
      for (const [locale, label] of [['ja', '日本語'], ['en', 'English']]) {
        const track = player.addTextTrack('captions', label, locale);
        chapters.forEach((chapter, index) => {
          const end = chapters[index + 1]?.start ?? player.duration;
          if (end > chapter.start) track.addCue(new window.VTTCue(chapter.start, end, chapter[`${locale}Cue`]));
        });
      }
    }
    if (pendingChapter !== null) {
      seek();
      tryPlay();
    }
    render();
  });
  player.addEventListener('error', () => {
    mediaState = 'error';
    mediaReady = false;
    render();
  });
  player.addEventListener('play', () => {
    playbackStarted = true;
    mediaState = 'ready';
    render();
  });
  player.addEventListener('seeking', () => {
    playbackStarted = true;
    render();
  });
  player.addEventListener('timeupdate', render);

  new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      loadSource();
    }, { rootMargin: '320px 0px' });
    observer.observe(host);
  } else {
    loadSource();
  }

  window.addEventListener('pagehide', event => {
    if (objectUrl && !event.persisted) URL.revokeObjectURL(objectUrl);
  });
  render();
})();
