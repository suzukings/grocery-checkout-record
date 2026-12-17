(function () {
  'use strict';

  const width = 595;
  const height = 842;
  const scale = 2;
  const margin = 42;
  const right = width - margin;
  const bottom = height - 58;
  const tableWidth = right - margin;
  const qtyX = right - 124;
  const amountX = right - 10;
  const rowLine = 15;
  const colors = {ink: '#132c27', muted: '#526560', rule: '#cedbd5', soft: '#edf4f0', white: '#fff'};
  const fonts = '-apple-system, BlinkMacSystemFont, "Hiragino Sans", "Yu Gothic", "Noto Sans CJK JP", sans-serif';
  const encoder = new TextEncoder();

  const labels = {
    ja: {
      store: '店舗', date: '会計日', item: '商品名', qty: '数量', amount: '金額（円）',
      subtotal: '値引き前の小計', discounts: '値引き合計', tax: '外税',
      total: 'レシート合計', empty: '商品明細はありません', page: 'ページ', currency: '円'
    },
    en: {
      store: 'Store', date: 'Checkout date', item: 'Item', qty: 'Quantity', amount: 'Amount (JPY)',
      subtotal: 'Subtotal before discounts', discounts: 'Total discounts', tax: 'Tax added',
      total: 'Receipt total', empty: 'No item details', page: 'Page', currency: 'JPY'
    }
  };

  function pageJPEG(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob?.type === 'image/jpeg') blob.arrayBuffer().then(buffer => resolve(new Uint8Array(buffer)), reject);
        else reject(new Error('Could not encode the PDF page'));
      }, 'image/jpeg', 0.9);
    });
  }

  function assemblePDF(pages) {
    const chunks = [];
    const offsets = [0];
    let size = 0;
    function add(chunk) {
      const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
      chunks.push(bytes);
      size += bytes.length;
    }
    function object(id, ...body) {
      offsets[id] = size;
      add(id + ' 0 obj\n');
      body.forEach(add);
      add('\nendobj\n');
    }

    add('%PDF-1.4\n');
    add(Uint8Array.of(0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a));
    object(1, '<< /Type /Catalog /Pages 2 0 R >>');
    const kids = pages.map((_, index) => `${3 + index * 3} 0 R`).join(' ');
    object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`);
    const content = `q\n${width} 0 0 ${height} 0 0 cm\n/ReceiptPage Do\nQ\n`;

    pages.forEach((jpeg, index) => {
      const page = 3 + index * 3;
      const contents = page + 1;
      const image = page + 2;
      object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /ReceiptPage ${image} 0 R >> >> /Contents ${contents} 0 R >>`);
      object(contents, `<< /Length ${content.length} >>\nstream\n${content}endstream`);
      object(image, `<< /Type /XObject /Subtype /Image /Width ${width * scale} /Height ${height * scale} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
    });

    const xref = size;
    add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
    for (const offset of offsets.slice(1)) add(`${String(offset).padStart(10, '0')} 00000 n \n`);
    add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

    const file = new Uint8Array(size);
    let position = 0;
    for (const bytes of chunks) {
      file.set(bytes, position);
      position += bytes.length;
    }
    return file;
  }

  function wrap(context, value, limit) {
    return String(value ?? '—').split(/\r?\n/u).flatMap(paragraph => {
      const lines = [];
      let pending = '';
      const words = paragraph.match(/[A-Za-z0-9][A-Za-z0-9'’-]*|\s+|./gu) || [];
      for (const word of words) {
        if (context.measureText(pending + word).width <= limit) {
          pending += word;
          continue;
        }
        if (pending.trim()) lines.push(pending.trimEnd());
        pending = '';
        for (const char of word.trimStart()) {
          if (pending && context.measureText(pending + char).width > limit) {
            lines.push(pending);
            pending = '';
          }
          pending += char;
        }
      }
      if (pending.trim() || !lines.length) lines.push(pending.trimEnd());
      return lines;
    });
  }

  async function makePDF(report) {
    const locale = report.locale === 'en' ? 'en' : 'ja';
    const copy = labels[locale];
    const number = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'ja-JP');
    const value = amount => Number.isSafeInteger(amount) ? number.format(amount) : '—';
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const context = canvas.getContext('2d', {alpha: false});
    if (!context) throw new Error('Could not draw the PDF page');

    context.scale(scale, scale);
    context.textBaseline = 'middle';
    const pages = [];
    let y;

    function font(size = 11, weight = 400) {
      context.font = `${weight} ${size}px ${fonts}`;
    }
    function text(label, x, top, align = 'left', color = colors.ink) {
      context.textAlign = align;
      context.fillStyle = color;
      context.fillText(label, x, top);
    }
    function rect(x, top, w, h, color) {
      context.fillStyle = color;
      context.fillRect(x, top, w, h);
    }
    function tableHeader() {
      rect(margin, y, tableWidth, 27, colors.soft);
      font(10, 700);
      text(copy.item, margin + 10, y + 14);
      text(copy.qty, qtyX, y + 14, 'right');
      text(copy.amount, amountX, y + 14, 'right');
      y += 27;
    }
    function beginPage(showTable) {
      rect(0, 0, width, height, colors.white);
      rect(margin, 39, 33, 3, colors.ink);
      font(21, 700);
      text(report.title, margin, 65);
      y = 90;
      font(10);
      const metadata = [
        `${copy.store}  ${report.store || '—'}`, `${copy.date}  ${report.date || '—'}`
      ];
      for (const line of metadata.flatMap(field => wrap(context, field, tableWidth))) {
        text(line, margin, y, 'left', colors.muted);
        y += rowLine;
      }
      y += 14;
      if (showTable) tableHeader();
    }
    async function finishPage() {
      rect(margin, height - 44, tableWidth, 0.5, colors.rule);
      font(9);
      text(`${copy.page} ${pages.length + 1}`, right, height - 28, 'right', colors.muted);
      pages.push(await pageJPEG(canvas));
    }

    beginPage(true);
    for (const [index, item] of report.items.entries()) {
      font();
      const lines = wrap(context, item.name, qtyX - margin - 74);
      let first = true;
      for (let start = 0; start < lines.length;) {
        if (y + rowLine + 10 > bottom) {
          await finishPage();
          beginPage(true);
        }
        const count = Math.min(lines.length - start, Math.floor((bottom - y - 10) / rowLine));
        const rowHeight = count * rowLine + 10;
        if (index % 2) rect(margin, y, tableWidth, rowHeight, '#f7faf8');
        font();
        for (const [line, name] of lines.slice(start, start + count).entries()) {
          text(name, margin + 10, y + 13 + line * rowLine);
        }
        if (first) {
          text(value(item.qty), qtyX, y + 13, 'right');
          text(value(item.amount), amountX, y + 13, 'right');
        }
        y += rowHeight;
        rect(margin, y - 0.5, tableWidth, 0.5, colors.rule);
        start += count;
        first = false;
      }
    }
    if (!report.items.length) {
      font();
      text(copy.empty, margin + 10, y + 15, 'left', colors.muted);
      y += 28;
    }

    const breakdown = [
      [copy.subtotal, report.subtotal],
      [copy.discounts, report.discountTotal],
      [copy.tax, report.externalTax]
    ];
    if (y + 120 > bottom) {
      await finishPage();
      beginPage(false);
    }
    y += 18;
    font(10);
    for (const [label, sum] of breakdown) {
      text(label, right - 256, y, 'left', colors.muted);
      text(value(sum), amountX, y, 'right');
      y += 19;
    }
    rect(right - 268, y - 9, 268, 36, colors.ink);
    font(12, 700);
    text(copy.total, right - 256, y + 9, 'left', colors.white);
    const currency = locale === 'en' ? ' ' + copy.currency : copy.currency;
    text(value(report.total) + currency, amountX, y + 9, 'right', colors.white);

    await finishPage();
    return {bytes: assemblePDF(pages), mime: 'application/pdf', extension: 'pdf'};
  }

  window.CheckoutExportPDF = {makePDF};
})();
