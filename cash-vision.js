(function (root, factory) {
  'use strict';

  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CashVision = api;
})(typeof globalThis === 'undefined' ? this : globalThis, function () {
  'use strict';

  const MAX_SIDE = 560;
  const MAX_CANDIDATES = 40;

  function percentile(values, fraction) {
    const sorted = values.slice().sort((a, b) => a - b);
    return sorted[Math.floor((sorted.length - 1) * fraction)];
  }

  function colourDistance(data, offset, reference) {
    return Math.max(
      Math.abs(data[offset] - reference[0]),
      Math.abs(data[offset + 1] - reference[1]),
      Math.abs(data[offset + 2] - reference[2]),
    );
  }

  function backgroundFromEdges(data, width, height) {
    const marginX = Math.floor(width * 0.025);
    const marginY = Math.floor(height * 0.025);
    const offsets = [];
    const at = (x, y) => (y * width + x) * 4;
    for (let pos = 1; pos < 32; pos += 1) {
      const x = Math.floor((width - 1) * pos / 32);
      const y = Math.floor((height - 1) * pos / 32);
      offsets.push(at(x, marginY), at(x, height - marginY - 1), at(marginX, y), at(width - marginX - 1, y));
    }
    const colour = [0, 1, 2].map(channel => percentile(offsets.map(offset => data[offset + channel]), 0.5));
    const noise = percentile(offsets.map(offset => colourDistance(data, offset, colour)), 0.8);
    // A busy border gives too weak a background reference for useful segmentation.
    if (noise > 32) return null;
    return { colour, threshold: Math.max(25, noise * 2 + 14) };
  }

  function shapeOf(queue, count, width, bounds) {
    const w = bounds.right - bounds.left + 1;
    const h = bounds.bottom - bounds.top + 1;
    const ratio = Math.max(w, h) / Math.min(w, h);
    const fill = count / (w * h);
    if (ratio < 1.22 && fill >= 0.58 && fill <= 0.90) {
      let outside = 0;
      for (let i = 0; i < count; i += 1) {
        const x = queue[i] % width;
        const y = Math.floor(queue[i] / width);
        const dx = (x - bounds.left + 0.5) / w - 0.5;
        const dy = (y - bounds.top + 0.5) / h - 0.5;
        if (dx * dx + dy * dy > 0.26) outside += 1;
      }
      if (outside / count <= 0.05) return 'coin';
    }

    if (ratio >= 1.55 && ratio <= 2.55 && fill >= 0.89) return 'note';
    // Combined objects and tilted or partially visible shapes need visual review.
    return 'unknown';
  }

  function detectPixels({ data, width, height } = {}) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || Math.min(width, height) < 24 ||
        Math.max(width, height) > MAX_SIDE || !data || data.length !== width * height * 4) return [];

    const background = backgroundFromEdges(data, width, height);
    if (!background) return [];
    const pixels = width * height;
    const mask = new Uint8Array(pixels);
    const queue = new Int32Array(pixels);
    const minimumArea = Math.max(30, Math.round(pixels * 0.0004));
    const minimumSide = Math.max(7, Math.round(Math.min(width, height) * 0.028));
    for (let idx = 0; idx < pixels; idx += 1) {
      if (colourDistance(data, idx * 4, background.colour) > background.threshold) mask[idx] = 1;
    }

    const candidates = [];
    let count = 0;
    function visit(idx) {
      if (!mask[idx]) return;
      mask[idx] = 0;
      queue[count++] = idx;
    }

    for (let idx = 0; idx < pixels; idx += 1) {
      if (!mask[idx]) continue;
      const startX = idx % width;
      const startY = Math.floor(idx / width);
      const bounds = { left: startX, right: startX, top: startY, bottom: startY };
      count = 0;
      visit(idx);
      for (let next = 0; next < count; next += 1) {
        const current = queue[next];
        const x = current % width;
        const y = Math.floor(current / width);
        bounds.left = Math.min(bounds.left, x);
        bounds.right = Math.max(bounds.right, x);
        bounds.top = Math.min(bounds.top, y);
        bounds.bottom = Math.max(bounds.bottom, y);
        if (x > 0) visit(current - 1);
        if (x + 1 < width) visit(current + 1);
        if (y > 0) visit(current - width);
        if (y + 1 < height) visit(current + width);
      }

      const w = bounds.right - bounds.left + 1;
      const h = bounds.bottom - bounds.top + 1;
      if (count < minimumArea || count > pixels * 0.64 || Math.min(w, h) < minimumSide ||
          bounds.left === 0 || bounds.top === 0 || bounds.right === width - 1 || bounds.bottom === height - 1) continue;
      candidates.push({
        x: bounds.left / width,
        y: bounds.top / height,
        w: w / width,
        h: h / height,
        kind: shapeOf(queue, count, width, bounds),
      });
      if (candidates.length > MAX_CANDIDATES) return [];
    }
    return candidates;
  }

  function detect(image) {
    const width = image?.naturalWidth || image?.width;
    const height = image?.naturalHeight || image?.height;
    if (!(width > 0 && height > 0) || typeof document === 'undefined') return [];
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height));

    try {
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (!context) return [];
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return detectPixels(context.getImageData(0, 0, canvas.width, canvas.height));
    } catch {
      return [];
    }
  }

  return Object.freeze({ detect, detectPixels });
});
