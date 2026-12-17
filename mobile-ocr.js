(function (root) {
  'use strict';

  const dist = 'https://cdn.jsdelivr.net/npm/tesseract.js@6.0.0/dist';
  const corePath = 'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0';
  const langPath = 'https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0';
  const integrity = 'sha384-cg/CNFTnJj9eomcdphymykGoQz4rAmwjouGYZnjsVOgXFXAsXn1pAsuoteQwQJGh';
  const mebibyte = 1024 * 1024;
  const imageLimit = 20 * mebibyte;
  const clipLimit = 60 * mebibyte;
  const clipSeconds = 15;
  const maximumFrames = 5;

  const messages = {
    photo: ['20MB以内の画像を選んでください。', 'Choose an image no larger than 20 MB.'],
    photoDecode: ['画像を開けませんでした。画面のスクリーンショットかJPEGをお試しください。', 'The image could not be opened. Try a screenshot or a JPEG.'],
    clip: ['60MB以内の動画を選んでください。', 'Choose a video no larger than 60 MB.'],
    clipDecode: ['動画を読み取れませんでした。別の動画か、画面の写真をお試しください。', 'The video could not be read. Try another video or a photo of the screen.'],
    clipDuration: ['15秒以内の動画を選ぶか、画面の写真を使ってください。', 'Choose a clip of 15 seconds or less, or use a photo of the screen.'],
    unavailable: ['このブラウザーでは文字認識を開始できません。文字を貼り付けるか、手入力してください。', 'Text recognition could not start in this browser. Paste the text or type it in.'],
    startup: ['文字認識を準備できませんでした。通信状態を確認して再試行するか、手入力してください。', 'Text recognition could not load. Check your connection and retry, or type the text in.'],
    recognition: ['文字を認識できませんでした。文字が大きく写るように撮り直すか、手入力してください。', 'Text recognition failed. Try a closer photo or type the text in.'],
  };

  let engineScript;

  function errorFor(options, key) {
    return new Error(messages[key][options.language === 'en' ? 1 : 0]);
  }

  function report(options, phase, progress) {
    if (options.signal?.aborted) return;
    const update = { phase, progress };
    if (options.frames) {
      update.frame = options.frame;
      update.frames = options.frames;
    }
    options.onProgress?.(update);
  }

  function abortError() {
    return new DOMException('The OCR request was cancelled.', 'AbortError');
  }

  function checkAbort(options) {
    if (options.signal?.aborted) throw abortError();
  }

  function bounded(operation, options, milliseconds, errorKey) {
    const { signal } = options;
    return new Promise((resolve, reject) => {
      const aborted = () => finish(reject, abortError());
      const timer = setTimeout(() => finish(reject, errorFor(options, errorKey)), milliseconds);

      function finish(complete, value) {
        clearTimeout(timer);
        signal?.removeEventListener('abort', aborted);
        complete(value);
      }

      operation.then(value => finish(resolve, value), error => finish(reject, error));
      if (signal?.aborted) aborted();
      else signal?.addEventListener('abort', aborted, { once: true });
    });
  }

  function loadEngine(options) {
    if (!engineScript) {
      engineScript = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        const timer = setTimeout(fail, 20000);
        script.src = `${dist}/tesseract.min.js`;
        script.crossOrigin = 'anonymous';
        script.integrity = integrity;
        script.referrerPolicy = 'no-referrer';
        script.onload = () => {
          if (!root.Tesseract?.createWorker) {
            fail();
            return;
          }
          clearTimeout(timer);
          resolve(root.Tesseract);
        };
        script.onerror = fail;
        document.head.append(script);

        function fail() {
          clearTimeout(timer);
          script.remove();
          reject(new Error('Tesseract.js did not load.'));
        }
      }).catch(error => {
        engineScript = undefined;
        throw error;
      });
    }
    return bounded(engineScript, options, 22000, 'startup').catch(error => {
      if (error.name === 'AbortError') throw error;
      throw errorFor(options, 'startup');
    });
  }

  function arrangeNativeText(results) {
    const blocks = results.filter(result => result.rawValue?.trim());
    if (blocks.some(block => !block.boundingBox || block.rawValue.includes('\n'))) {
      return blocks.map(block => block.rawValue.trim()).join('\n');
    }
    const rows = [];
    const sorted = blocks.map(({ rawValue, boundingBox }) => ({
      text: rawValue.trim(),
      x: boundingBox.x,
      middle: boundingBox.y + boundingBox.height / 2,
      height: boundingBox.height,
    })).sort((a, b) => a.middle - b.middle);
    for (const block of sorted) {
      const row = rows[rows.length - 1];
      if (row && Math.abs(row.middle - block.middle) < Math.min(row.height, block.height) * 0.6) {
        row.blocks.push(block);
      } else {
        rows.push({ middle: block.middle, height: block.height, blocks: [block] });
      }
    }
    return rows.map(row => row.blocks.sort((a, b) => a.x - b.x).map(block => block.text).join(' ')).join('\n');
  }

  function createRecognizer() {
    let nativeAvailable = typeof root.TextDetector === 'function';
    let worker;
    let failure;
    let current;

    async function startWorker(options) {
      if (typeof Worker !== 'function' || typeof WebAssembly !== 'object') {
        throw errorFor(options, 'unavailable');
      }
      report(options, 'loading', 0);
      const tesseract = await loadEngine(options);
      checkAbort(options);

      let reportFailure;
      failure = new Promise((_, reject) => {
        reportFailure = () => reject(errorFor(options, 'recognition'));
      });
      // Checkout text may be Japanese even when the rest of the app is in English.
      const pendingWorker = tesseract.createWorker((options.digitsOnly || options.usReceipt) ? ['eng'] : ['jpn', 'eng'], 1, {
        workerPath: `${dist}/worker.min.js`,
        workerBlobURL: true,
        corePath,
        langPath,
        cachePath: 'grocery-checkout-tessdata-fast-4.1.0',
        gzip: false,
        errorHandler: reportFailure,
        logger(message) {
          if (!current || !Number.isFinite(message.progress)) return;
          if (message.status === 'recognizing text') {
            report(current, 'reading', message.progress);
          } else if (!worker) {
            report(current, 'loading', message.progress);
          }
        },
      });
      try {
        worker = await bounded(Promise.race([pendingWorker, failure]), options, 60000, 'startup');
        await bounded(Promise.race([worker.setParameters(options.digitsOnly
          ? { tessedit_char_whitelist: '0123456789,', tessedit_pageseg_mode: '6' }
          : { preserve_interword_spaces: '1' }), failure]), options, 10000, 'startup');
      } catch (error) {
        if (!worker) pendingWorker.then(created => created.terminate()).catch(() => {});
        if (error.name === 'AbortError') throw error;
        throw errorFor(options, 'startup');
      }
    }

    return {
      async read(canvas, options) {
        current = options;
        checkAbort(options);
        if (nativeAvailable) {
          report(options, 'reading', 0);
          try {
            const results = await bounded(new root.TextDetector().detect(canvas), options, 8000, 'recognition');
            const value = arrangeNativeText(results);
            if (value) {
              report(options, 'reading', 1);
              return value;
            }
          } catch (error) {
            if (error.name === 'AbortError') throw error;
          }
          nativeAvailable = false;
        }
        if (!worker) await startWorker(options);
        checkAbort(options);
        report(options, 'reading', 0);
        try {
          const result = await bounded(Promise.race([worker.recognize(canvas), failure]), options, 30000, 'recognition');
          report(options, 'reading', 1);
          return result.data.text.trim();
        } catch (error) {
          if (error.name === 'AbortError') throw error;
          throw errorFor(options, 'recognition');
        }
      },
      async close() {
        current = null;
        await worker?.terminate();
      },
    };
  }

  function waitForMedia(element, event, start, options, errorKey) {
    let removeListeners;
    const operation = new Promise((resolve, reject) => {
      const failed = () => reject(errorFor(options, errorKey));
      removeListeners = () => {
        element.removeEventListener(event, resolve);
        element.removeEventListener('error', failed);
      };
      element.addEventListener(event, resolve, { once: true });
      element.addEventListener('error', failed, { once: true });
      start();
    });
    return bounded(operation, options, 12000, errorKey).finally(removeListeners);
  }

  function snapshot(source, width, height, options, errorKey) {
    if (!(width > 0 && height > 0)) throw errorFor(options, errorKey);
    const scale = Math.min(1, 2600 / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw errorFor(options, errorKey);
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  async function prepareImage(source, options) {
    if (source instanceof HTMLCanvasElement) {
      return snapshot(source, source.width, source.height, options, 'photoDecode');
    }
    if (!(source instanceof Blob) || !source.size || source.size > imageLimit || (source.type && !source.type.startsWith('image/'))) {
      throw errorFor(options, 'photo');
    }
    const url = URL.createObjectURL(source);
    try {
      const image = document.createElement('img');
      await waitForMedia(image, 'load', () => { image.src = url; }, options, 'photoDecode');
      return snapshot(image, image.naturalWidth, image.naturalHeight, options, 'photoDecode');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function releaseCanvas(canvas) {
    canvas.width = 1;
    canvas.height = 1;
  }

  async function readImage(source, options = {}) {
    checkAbort(options);
    const canvas = await prepareImage(source, options);
    const recognizer = createRecognizer();
    try {
      return await recognizer.read(canvas, options);
    } finally {
      await recognizer.close();
      releaseCanvas(canvas);
    }
  }

  async function readClip(file, options = {}) {
    checkAbort(options);
    if (!(file instanceof Blob) || !file.size || file.size > clipLimit || (file.type && !file.type.startsWith('video/'))) {
      throw errorFor(options, 'clip');
    }
    const video = document.createElement('video');
    video.playsInline = true;
    video.muted = true;
    video.preload = 'auto';
    video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
    const url = URL.createObjectURL(file);
    const recognizer = createRecognizer();

    try {
      // WebKit only supplies decoded frames to canvas when the video has a renderer.
      document.body.append(video);
      await waitForMedia(video, 'loadedmetadata', () => { video.src = url; }, options, 'clipDecode');
      if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth) {
        throw errorFor(options, 'clipDecode');
      }
      if (video.duration > clipSeconds) throw errorFor(options, 'clipDuration');
      const frameCount = Math.min(maximumFrames, Math.ceil(video.duration * 2));
      const edge = Math.min(0.2, video.duration / 4);
      const texts = [];

      for (let index = 0; index < frameCount; index += 1) {
        checkAbort(options);
        const time = frameCount === 1
          ? video.duration / 2
          : edge + (video.duration - edge * 2) * index / (frameCount - 1);
        if (video.readyState < 2 || Math.abs(video.currentTime - time) > 0.01) {
          await waitForMedia(video, 'seeked', () => { video.currentTime = time; }, options, 'clipDecode');
        }
        const canvas = snapshot(video, video.videoWidth, video.videoHeight, options, 'clipDecode');
        try {
          texts.push(await recognizer.read(canvas, { ...options, frame: index + 1, frames: frameCount }));
        } finally {
          releaseCanvas(canvas);
        }
      }
      return texts;
    } finally {
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
      video.remove();
      await recognizer.close();
    }
  }

  // One worker per capture keeps mixed stacks fast. Its digit-only settings
  // never affect receipt, price-tag or register recognition.
  function createNoteReader() {
    const recognizer = createRecognizer();
    return {
      read: (canvas, options = {}) => recognizer.read(canvas, {...options, digitsOnly:true}),
      close: () => recognizer.close(),
    };
  }
  root.MobileOCR = { readImage, readClip, createNoteReader };
})(globalThis);
