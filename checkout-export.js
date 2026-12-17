(function () {
  'use strict';

  const formats = {
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    csv: 'text/csv;charset=utf-8',
    txt: 'text/plain;charset=utf-8'
  };
  const labels = {
    ja: ['店舗', '購入日', '商品名', '数量', '金額（円）', '小計（円）', '値引き合計（円）', '外税（円）', 'レシート合計（円）'],
    en: ['Store', 'Purchase date', 'Item', 'Quantity', 'Amount (JPY)', 'Subtotal (JPY)', 'Discount total (JPY)', 'Added tax (JPY)', 'Receipt total (JPY)']
  };
  const encoder = new TextEncoder();
  const integer = value => Number.isSafeInteger(value) ? value : null;
  const text = value => typeof value === 'string' ? value : '';

  function reportRows(report) {
    const [store, date, item, quantity, amount, subtotal, discount, tax, total] = labels[report.locale === 'en' ? 'en' : 'ja'];
    return [
      [text(report.title), null, null],
      [store, text(report.store), null],
      [date, text(report.date), null],
      [null, null, null],
      [item, quantity, amount],
      ...report.items.map(row => [text(row.name), integer(row.qty), integer(row.amount)]),
      [null, null, null],
      [subtotal, null, integer(report.subtotal)],
      [discount, null, integer(report.discountTotal)],
      [tax, null, integer(report.externalTax)],
      [total, null, integer(report.total)]
    ];
  }

  function delimitedCell(value, delimiter) {
    if (value === null) return '';
    if (typeof value === 'number') return String(value);
    // Spreadsheet software may interpret imported text as a formula, even in a quoted field.
    const safe = /^[\s\u0000-\u001f\ufeff]*[=+\-@＝＋－＠]/u.test(value) || /^[\t\r\n]/u.test(value)
      ? "'" + value : value;
    return safe.includes(delimiter) || /["\r\n]/u.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe;
  }

  function delimitedBytes(rows, delimiter) {
    const lines = rows.map(row => row.map(value => delimitedCell(value, delimiter)).join(delimiter));
    return encoder.encode('\ufeff' + lines.join('\r\n') + '\r\n');
  }

  function xmlText(value) {
    // OOXML interprets these patterns as character escapes even inside an inline string.
    return value.replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/gu, character =>
        '_x' + character.charCodeAt(0).toString(16).padStart(4, '0').toUpperCase() + '_')
      .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('\r', '&#13;');
  }

  const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const relationships = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageTypes = 'http://schemas.openxmlformats.org/package/2006/content-types';
  const packageRelationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const spreadsheetMime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';

  function worksheet(rows) {
    const data = rows.map((row, index) => {
      const number = index + 1;
      const bold = number === 1 || number === 5 || number === rows.length;
      const cells = row.map((value, col) => {
        if (value === null) return '';
        const ref = 'ABC'[col] + number;
        if (typeof value === 'number') {
          const style = bold ? ' s="2"' : '';
          return `<c r="${ref}"${style}><v>${value}</v></c>`;
        }
        const style = bold ? ' s="1"' : '';
        return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
      }).join('');
      return cells ? `<row r="${number}">${cells}</row>` : '';
    }).join('');
    return `<worksheet xmlns="${spreadsheet}"><cols><col min="1" max="1" width="44" customWidth="1"/><col min="2" max="2" width="15" customWidth="1"/><col min="3" max="3" width="19" customWidth="1"/></cols><sheetData>${data}</sheetData></worksheet>`;
  }

  const workbookStyles = `<styleSheet xmlns="${spreadsheet}">
    <fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
    <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="3" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1"/></cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>`;

  function workbookBytes(rows, english) {
    return storedZip({
      '[Content_Types].xml': `<Types xmlns="${packageTypes}"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${spreadsheetMime}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${spreadsheetMime}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${spreadsheetMime}styles+xml"/></Types>`,
      '_rels/.rels': `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      'xl/workbook.xml': `<workbook xmlns="${spreadsheet}" xmlns:r="${relationships}"><sheets><sheet name="${english ? 'Checkout' : '買い物集計'}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelationships}"><Relationship Id="rId1" Type="${relationships}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${relationships}/styles" Target="styles.xml"/></Relationships>`,
      'xl/styles.xml': workbookStyles,
      'xl/worksheets/sheet1.xml': worksheet(rows)
    });
  }

  const crcTable = Uint32Array.from({length: 256}, (_, byte) => {
    for (let bit = 0; bit < 8; bit += 1) byte = (byte >>> 1) ^ ((byte & 1) ? 0xedb88320 : 0);
    return byte;
  });

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
    return (crc ^ 0xffffffff) >>> 0;
  }

  function storedZip(entries) {
    const files = Object.entries(entries).map(([fileName, content]) => {
      const name = encoder.encode(fileName);
      const data = encoder.encode(xml + content);
      return {name, data, crc: crc32(data)};
    });
    const localSize = files.reduce((length, {name, data}) => length + 30 + name.length + data.length, 0);
    const centralSize = files.reduce((length, {name}) => length + 46 + name.length, 0);
    const bytes = new Uint8Array(localSize + centralSize + 22);
    const view = new DataView(bytes.buffer);
    const set16 = (offset, value) => view.setUint16(offset, value, true);
    const set32 = (offset, value) => view.setUint32(offset, value, true);
    let local = 0;
    let central = localSize;
    for (const {name, data, crc} of files) {
      // Both headers use stored mode and a fixed valid DOS date. Unset fields are zero.
      set32(local, 0x04034b50);
      set16(local + 4, 20);
      set16(local + 12, 33);
      set32(local + 14, crc);
      set32(local + 18, data.length);
      set32(local + 22, data.length);
      set16(local + 26, name.length);
      bytes.set(name, local + 30);
      bytes.set(data, local + 30 + name.length);

      set32(central, 0x02014b50);
      set16(central + 4, 20);
      set16(central + 6, 20);
      set16(central + 14, 33);
      set32(central + 16, crc);
      set32(central + 20, data.length);
      set32(central + 24, data.length);
      set16(central + 28, name.length);
      set32(central + 42, local);
      bytes.set(name, central + 46);
      local += 30 + name.length + data.length;
      central += 46 + name.length;
    }
    set32(central, 0x06054b50);
    set16(central + 8, files.length);
    set16(central + 10, files.length);
    set32(central + 12, centralSize);
    set32(central + 16, localSize);
    return bytes;
  }

  function makeTableFile(report, format) {
    if (!Object.hasOwn(formats, format)) throw new RangeError('Unsupported checkout export format');
    const rows = reportRows(report);
    const bytes = format === 'xlsx' ? workbookBytes(rows, report.locale === 'en') : delimitedBytes(rows, format === 'txt' ? '\t' : ',');
    return {bytes, mime: formats[format], extension: format};
  }

  const api = Object.freeze({makeTableFile, reportRows});
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof window === 'object') window.CheckoutExport = api;
})();
