// A capture session owns one video, camera stream or local image at a time.
// Only a deliberately chosen frame is handed to the change calculator.
(() => {
  'use strict';
  const { CashVision, I18n } = window;
  const t = (ja, en) => I18n.t(ja, en);
  function capture({preview, overlay, captureButton, pauseButton, onStatus, onFrame, onStop, onCount}) {
    let closed = false;
    let stream, url, timer, currentVideo;
    const track = CashVision.liveCounter();

    function stop() {
      if (closed) return;
      closed = true;
      clearInterval(timer);
      stream?.getTracks().forEach(track => track.stop());
      if (currentVideo) {
        currentVideo.pause();
        currentVideo.srcObject = null;
        currentVideo.removeAttribute('src');
        currentVideo.load();
        currentVideo.remove();
      }
      if (url) URL.revokeObjectURL(url);
      overlay.replaceChildren();
      document.removeEventListener('visibilitychange', hidden);
      window.removeEventListener('pagehide', stop);
      onStop();
    }

    function hidden() {
      if (document.hidden) stop();
    }

    function fail(message) {
      if (closed) return;
      stop();
      onStatus(message || t('映像を開けません。写真を選ぶか枚数を入力してください。', 'Media unavailable. Choose a photo or enter quantities.'));
    }

    function examine() {
      if (closed || currentVideo.readyState < 2 || currentVideo.seeking) return;
      captureButton.disabled = false;
      const marks = track(CashVision.detect(currentVideo));
      overlay.replaceChildren();
      for (const mark of marks) {
        const frame = document.createElement('span');
        frame.className = 'cash-box ' + mark.kind;
        Object.assign(frame.style, {left: mark.x*100+'%', top: mark.y*100+'%', width: mark.w*100+'%', height: mark.h*100+'%'});
        overlay.append(frame);
      }
      onCount(marks);
    }

    function freeze(source = currentVideo) {
      if (closed || !source || (source === currentVideo && (source.seeking || source.readyState < 2))) return;
      const width = source.videoWidth || source.naturalWidth;
      const height = source.videoHeight || source.naturalHeight;
      if (!width || !height) return fail();
      const canvas = document.createElement('canvas');
      const ratio = Math.min(1,1920 / Math.max(width,height));
      canvas.width = Math.round(width*ratio);
      canvas.height = Math.round(height*ratio);
      try {
        canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);
      } catch { fail(); return; }
      stop();
      onFrame(canvas);
    }

    async function start({file, example} = {}) {
      captureButton.disabled = true;
      try {
        if (file?.type.startsWith('image/')) {
          if (file.size > 20*1024*1024) return fail(t('写真は20MB以内を選んでください。','Choose a photo up to 20 MB.'));
          const photo = new Image();
          photo.onload = () => freeze(photo);
          photo.onerror = () => fail();
          url = URL.createObjectURL(file);
          photo.src = url;
          return;
        }
        if (file && (!file.type.startsWith('video/') || file.size > 100*1024*1024)) {
          return fail(t('100MB以内の動画を選んでください。','Choose a video up to 100 MB.'));
        }
        const video = document.createElement('video');
        currentVideo = video;
        video.muted = true;
        video.defaultMuted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.setAttribute('playsinline','');
        video.setAttribute('aria-label', t('お釣りの映像', 'Cash preview'));
        preview.prepend(video);
        video.addEventListener('error', () => fail());
        video.addEventListener('loadeddata', examine);
        video.addEventListener('seeked', examine);
        video.addEventListener('play', () => { pauseButton.textContent = t('一時停止','Pause'); });
        video.addEventListener('pause', () => { pauseButton.textContent = t('再生','Play'); });
        video.addEventListener('ended', () => {
          // Some mobile decoders release their surface immediately at EOF.
          if (closed) return;
          if (example && video.readyState >= 2) freeze();
          else if (!example) pauseButton.textContent = t('もう一度','Replay');
        });
        if (file || example) {
          if (file) {
            url = URL.createObjectURL(file);
            video.src = url;
            video.controls = true;
          } else {
            const data = window.CheckoutCashMedia?.[example];
            if (data) {
              const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0));
              url = URL.createObjectURL(new Blob([bytes], {type:'video/mp4'}));
            }
            video.src = url || './demo/cash-'+example+'.mp4';
          }
        } else {
          if (!navigator.mediaDevices?.getUserMedia) return fail(t('ライブカメラはHTTPSの対応ブラウザで開いてください。写真も選べます。','Live camera needs HTTPS and browser support. You can choose a photo instead.'));
          onStatus(t('カメラの使用を許可してください。','Allow access to the camera.'));
          const media = await navigator.mediaDevices.getUserMedia({
            audio:false,
            video:{facingMode:{ideal:'environment'}, width:{ideal:1280}, height:{ideal:960}},
          });
          if (closed) { media.getTracks().forEach(track => track.stop()); return; }
          stream = media;
          stream.getVideoTracks()[0]?.addEventListener('ended', () => fail(t('カメラが停止しました。','Camera stopped.')));
          video.srcObject = stream;
        }
        document.addEventListener('visibilitychange', hidden);
        window.addEventListener('pagehide', stop);
        onStatus(t('見えている枚数だけを表示します。重なった札は広げてください。','Only visible pieces are counted. Separate overlapping banknotes.'));
        timer = setInterval(examine,190);
        await video.play().catch(() => {
          if (closed) return;
          pauseButton.hidden = false;
          pauseButton.textContent = t('再生','Play');
          onStatus(t('再生を押してください。','Tap Play.'));
        });
      } catch {
        fail(t('カメラを開始できませんでした。権限を確認するか写真を使ってください。','Camera unavailable. Check permissions or use a photo.'));
      }
    }
    function toggle() {
      if (!currentVideo || closed) return;
      if (!currentVideo.paused) currentVideo.pause();
      else currentVideo.play().catch(() => fail());
    }
    return {start, toggle, stop, freeze: () => freeze()};
  }
  window.CashCapture = {capture};
})();
