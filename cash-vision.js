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
    if (ratio >= 1.55 && ratio <= 2.56 && fill >= .65) {
      // Ink can remove much of a pale area. Require four solid corners
      // before treating the remaining pixels as a sheet of paper.
      const corners = [0,0,0,0];
      for (let i=0;i<count;i++) {
        const x=(queue[i]%width-bounds.left+.5)/w;
        const y=(Math.floor(queue[i]/width)-bounds.top+.5)/h;
        if (Math.abs(x-.5)>.38 && Math.abs(y-.5)>.38) corners[Number(x>.5)+2*Number(y>.5)]++;
      }
      if (corners.every(n => n > w*h*.12*.12*.42)) return 'note';
    }
    // A tilted note has a low fill ratio in an axis-aligned box. Test the
    // principal axes of the actual component, not the angle of the camera.
    if (count > 140 && fill > .35 && fill < .89) {
      const mx = (bounds.left + bounds.right) / 2;
      const my = (bounds.top + bounds.bottom) / 2;
      let xx=0, yy=0, xy=0;
      for (let i=0; i<count; i+=1) {
        const x=queue[i]%width-mx, y=Math.floor(queue[i]/width)-my;
        xx+=x*x; yy+=y*y; xy+=x*y;
      }
      const a=Math.atan2(2*xy,xx-yy)/2;
      const c=Math.cos(a), s=Math.sin(a);
      let u0=Infinity, u1=-Infinity, v0=Infinity, v1=-Infinity;
      for (let i=0; i<count; i+=1) {
        const x=queue[i]%width-mx, y=Math.floor(queue[i]/width)-my;
        const u=x*c+y*s, v=y*c-x*s;
        u0=Math.min(u0,u); u1=Math.max(u1,u);
        v0=Math.min(v0,v); v1=Math.max(v1,v);
      }
      const long=u1-u0+1, short=v1-v0+1;
      if (long/short>=1.62 && long/short<=2.5 && count/(long*short)>.88) return 'note';
    }
    // Merged or partially visible shapes need visual review.
    return 'unknown';
  }

  function detectPixels({ data, width, height } = {}) {
    if (!Number.isInteger(width) || !Number.isInteger(height) || Math.min(width, height) < 24 ||
        Math.max(width, height) > MAX_SIDE || !data || data.length !== width * height * 4) return [];

    const background = backgroundFromEdges(data, width, height);
    const primary = background ? components(data, width, height, background) : [];
    // Light paper in a dark dispenser sits inside a bright, busy housing.
    // Find isolated paper here even when there is no single edge colour.
    if (primary.some(m => m.kind === 'note')) return primary;
    // Vary the paper threshold for different mobile video color ranges.
    // A proposal must pass the same geometry checks on every pass.
    let paper=[];
    for(const threshold of [112,96,128]){
      paper=components(data,width,height,null,threshold)
        .filter(m => m.kind === 'note' && m.w*m.h > .022);
      if(paper.length)break;
    }
    if (!paper.length) return primary;
    return [...primary.filter(m => !paper.some(p =>
      Math.abs(m.x+m.w/2-p.x-p.w/2)<(p.w+m.w)*.45 &&
      Math.abs(m.y+m.h/2-p.y-p.h/2)<(p.h+m.h)*.45)), ...paper];
  }

  function components(data, width, height, background, threshold=112) {
    const pixels = width * height;
    const mask = new Uint8Array(pixels);
    const queue = new Int32Array(pixels);
    const minimumArea = Math.max(30, Math.round(pixels * 0.0004));
    const minimumSide = Math.max(7, Math.round(Math.min(width, height) * 0.028));
    for (let idx = 0; idx < pixels; idx += 1) {
      const k = idx*4;
      if (background ? colourDistance(data, k, background.colour) > background.threshold
                     : (data[k]+2*data[k+1]+data[k+2]) > 4*threshold) mask[idx] = 1;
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
      if (Math.max(w, h) > 3.7 * Math.min(w,h)) continue; // narrow tray rails
      const kind = shapeOf(queue,count,width,bounds);
      // Do not put a review pin on the entire recess of a payment terminal.
      if (kind === 'unknown' && w*h > .5*pixels) continue;
      candidates.push({
        x: bounds.left / width,
        y: bounds.top / height,
        w: w / width,
        h: h / height,
        kind,
      });
      if (candidates.length > MAX_CANDIDATES) return [];
    }
    // Tiny isolated glints on a tray are smaller than even the smallest
    // coin beside a banknote. Keep full-size ambiguous objects for review.
    const scale = Math.max(0,...candidates.filter(c=>c.kind==='note')
      .map(c=>Math.min(c.w*width,c.h*height)));
    // A printed digit can itself have a rectangular contour. Exclude tiny
    // marks strictly inside a much larger detected sheet, never adjacent cash.
    return candidates.filter(c => {
      if (c.kind==='unknown' && Math.min(c.w*width,c.h*height)<scale*.17) return false;
      return !candidates.some(p => p.kind==='note' && c.w*c.h < p.w*p.h*.035 &&
        c.x>p.x && c.y>p.y && c.x+c.w<p.x+p.w && c.y+c.h<p.y+p.h);
    });
  }

  function detect(image) {
    const width = image?.videoWidth || image?.naturalWidth || image?.width;
    const height = image?.videoHeight || image?.naturalHeight || image?.height;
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

  function count(marks) {
    const tally = {notes: 0, coins: 0, unknown: 0};
    for (const mark of marks) {
      if (mark.ignored) continue;
      const kind = mark.value != null ? (mark.value >= 1000 ? 'note' : 'coin') : mark.kind;
      tally[kind === 'note' ? 'notes' : kind === 'coin' ? 'coins' : 'unknown']++;
    }
    return tally;
  }

  // A live count is a snapshot, never a running sum of the same banknotes.
  function liveCounter() {
    let last = null;
    return frames => {
      const detected = frames.filter(m => m.kind === 'coin' || m.kind === 'note');
      const stable = detected.filter(a => last?.some(b => a.kind === b.kind &&
        Math.abs(a.x + a.w/2 - b.x - b.w/2) < a.w*.33 &&
        Math.abs(a.y + a.h/2 - b.y - b.h/2) < a.h*.33 &&
        Math.abs(a.w-b.w)<a.w*.20 && Math.abs(a.h-b.h)<a.h*.20));
      last = detected;
      return stable;
    };
  }

  function noteValue(text) {
    const clean = String(text).normalize('NFKC').replace(/([1250])[,，](?=000)/g,'$1');
    const tokens = clean.match(/[0-9]+/g) || [];
    if (tokens.some(s=>s.length>=4 && !/^(1000|2000|5000|10000)$/.test(s))) return null;
    const values = new Set(tokens.filter(s => /^(1000|2000|5000|10000)$/.test(s)));
    return values.size === 1 ? Number([...values][0]) : null;
  }

  // Reduce artwork around the large numerals. Read both opposite corners,
  // never using the amount on a receipt to infer a denomination.
  function noteCorners(source, box) {
    const portrait = box.h*source.height > box.w*source.width;
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 450;
    const context = canvas.getContext('2d');
    if (portrait) { context.translate(0,450); context.rotate(-Math.PI/2); }
    context.drawImage(source,box.x*source.width,box.y*source.height,box.w*source.width,box.h*source.height,0,0,portrait?450:960,portrait?960:450);
    const corners = document.createElement('canvas');
    corners.width = 426;
    corners.height = 368;
    const ctx = corners.getContext('2d', {willReadFrequently:true});
    ctx.fillStyle='white';
    ctx.fillRect(0,0,426,368);
    // Strong decorative patterns can touch an OCR digit. Isolate both central
    // number windows only if there is dark ink inside each pale frame.
    const framed = [[61,59,215,77],[705,330,206,73]];
    const top=context.getImageData(364,32,224,85).data;
    let pattern=0;
    for(let j=0;j<top.length;j+=4)if(top[j]+2*top[j+1]+top[j+2]<600)pattern++;
    const hasFrame=pattern>top.length*.008 && framed.every(([x,y,w,h])=>{
      const a=context.getImageData(x,y,w,h).data;
      let ink=0,paper=0;
      for(let j=0;j<a.length;j+=4){
        const gray=(a[j]+2*a[j+1]+a[j+2])/4;
        if(gray<72)ink++;
        if(gray>155)paper++;
      }
      return ink>w*h*.095&&paper>w*h*.40;
    });
    if(hasFrame){
      for(const [i,[x,y,w,h]] of framed.entries())
        ctx.drawImage(canvas,x,y,w,h,61,33+i*169,304,111);
    }else {
      ctx.drawImage(canvas,28,12,360,143,33,18,360,143);
      ctx.drawImage(canvas,572,295,360,143,33,203,360,143);
    }
    const data=ctx.getImageData(0,0,corners.width,corners.height);
    const d=data.data;
    for(let i=0;i<d.length;i+=4) {
      const lum=(d[i]+2*d[i+1]+d[i+2])/4;
      d[i]=d[i+1]=d[i+2]=Math.max(0,Math.min(255,(lum-(hasFrame?83:100))*6+100));
    }
    ctx.putImageData(data,0,0);
    // Keep enough surrounding white space while reducing the tall glyphs
    // to a consistent OCR scale. This never uses receipt or scene amounts.
    const resized = document.createElement('canvas');
    resized.width=277; resized.height=239;
    const target=resized.getContext('2d');
    target.imageSmoothingQuality='high';
    target.drawImage(corners,0,0,resized.width,resized.height);
    return resized;
  }

  // Weak colour/centre-hole evidence only. Leave similar silver coins for review.
  function coinHint(source, box) {
    const W = source.width, H = source.height;
    const x = box.x*W, y = box.y*H, w = box.w*W, h = box.h*H;
    if (Math.min(w,h)<26 || x<w*.2 || y<h*.2 || x+w*1.2>W || y+h*1.2>H) return null;
    const sample=document.createElement('canvas');
    sample.width=sample.height=72;
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(source,x-w*.2,y-h*.2,w*1.4,h*1.4,0,0,72,72);
    const data=ctx.getImageData(0,0,72,72).data;
    function annulus(a,b) {
      const rgb=[0,0,0];
      let n=0;
      for (let i=0; i<72*72; i++) {
        const r=Math.hypot(i%72-35.5, Math.floor(i/72)-35.5)*2.8/72;
        if (r<a || r>=b) continue;
        for (let k=0;k<3;k++) rgb[k]+=data[i*4+k];
        n++;
      }
      return rgb.map(v=>v/n);
    }
    const distance=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
    const centre=annulus(0,.125), face=annulus(.31,.77), outside=annulus(1.17,1.35);
    const [r,g,b]=face;
    if (distance(face,outside)<45) return null;
    if (distance(centre,outside)<24 && distance(centre,face)>50) {
      if (Math.max(...face)-Math.min(...face)<24) return 50;
      if (r>b+45 && g>b+30 && r-g<38) return 5;
    } else if (distance(centre,face)<45 && r>g*1.18 && g>b*1.1 && r>b+42) return 10;
    return null;
  }

  return Object.freeze({ detect, detectPixels, count, liveCounter, noteValue, noteCorners, coinHint });
});
