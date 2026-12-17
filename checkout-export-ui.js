(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const dialog = byId('export-dialog');
  if (!dialog) return;

  const format = byId('export-format');
  const preview = byId('export-preview');
  const itemList = byId('export-item-list');
  const save = byId('export-save');
  const share = byId('export-share');
  const support = byId('export-support');
  const status = byId('export-status');
  const t = (ja, en) => window.I18n.t(ja, en);
  let revision = 0;
  let ready = null;

  function reset() {
    revision += 1;
    ready = null;
    save.disabled = true;
    share.disabled = true;
    support.hidden = true;
    status.textContent = '';
  }

  function showPreview(report) {
    preview.replaceChildren();
    itemList.replaceChildren();
    const yen = new Intl.NumberFormat(report.locale, {style: 'currency', currency: 'JPY'});
    const labels = [t('商品明細', 'Item lines'), t('レシート合計', 'Receipt total')];
    const values = [new Intl.NumberFormat(report.locale).format(report.items.length), yen.format(report.total)];
    labels.forEach((label, index) => {
      const card = document.createElement('div');
      const name = document.createElement('span');
      const value = document.createElement('strong');
      card.className = 'budget-item';
      name.textContent = label;
      value.textContent = values[index];
      card.append(name, value);
      preview.append(card);
    });
    for (const {name, qty, amount} of report.items) {
      const row = document.createElement('div');
      const label = document.createElement('span');
      const price = document.createElement('strong');
      row.className = 'item-row';
      label.textContent = name + ' × ' + qty;
      price.textContent = yen.format(amount);
      row.append(label, price);
      itemList.append(row);
    }
  }

  function canShare(file) {
    try {
      return typeof navigator.share === 'function' && navigator.canShare?.({files: [file]}) === true;
    } catch {
      return false;
    }
  }

  async function prepare() {
    reset();
    const report = window.CheckoutExportContext();
    if (!report) {
      preview.replaceChildren();
      itemList.replaceChildren();
      status.textContent = t('明細とレシート合計を確認してください。', 'Review the items and receipt total first.');
      return;
    }
    const version = revision;
    const selected = format.value;
    showPreview(report);
    status.textContent = t('ファイルを作成しています…', 'Preparing the file…');
    try {
      const exported = selected === 'pdf' ? await window.CheckoutExportPDF.makePDF(report)
        : window.CheckoutExport.makeTableFile(report, selected);
      if (!dialog.open || version !== revision) return;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(report.date) ? '-' + report.date : '';
      const filename = 'shopping-record' + date + (report.sample ? '-sample' : '') + '.' + exported.extension;
      const file = new File([exported.bytes], filename, {type: exported.mime.split(';', 1)[0]});
      ready = {file, title: report.title, reportKey: JSON.stringify(report), format: selected};
      save.disabled = false;
      share.disabled = !canShare(file);
      support.hidden = !share.disabled;
      status.textContent = filename;
    } catch {
      if (version === revision && dialog.open) {
        status.textContent = t('ファイルを作成できませんでした。形式を切り替えるか、画面を開き直してください。',
          'The file could not be prepared. Choose another format or reopen the dialog.');
      }
    }
  }

  function preparedFile() {
    if (!ready || !dialog.open) return null;
    if (ready.format === format.value && ready.reportKey === JSON.stringify(window.CheckoutExportContext())) return ready;
    prepare();
    return null;
  }

  save.addEventListener('click', () => {
    const prepared = preparedFile();
    if (!prepared) return;
    let url;
    const link = document.createElement('a');
    try {
      url = URL.createObjectURL(prepared.file);
      link.href = url;
      link.download = prepared.file.name;
      link.hidden = true;
      dialog.append(link);
      link.click();
      status.textContent = t('ダウンロードを開始しました。', 'Download started.');
    } catch {
      status.textContent = t('ダウンロードを開始できませんでした。', 'The download could not be started.');
    } finally {
      link.remove();
      if (url) setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  });

  share.addEventListener('click', async () => {
    const prepared = preparedFile();
    if (!prepared) return;
    if (!canShare(prepared.file)) {
      share.disabled = true;
      support.hidden = false;
      return;
    }
    share.disabled = true;
    try {
      await navigator.share({title: prepared.title, files: [prepared.file]});
    } catch (error) {
      if (ready === prepared && error?.name !== 'AbortError') {
        status.textContent = t('共有できませんでした。ファイルに保存してから共有できます。',
          'Sharing failed. Save the file and share it from your files app.');
      }
    } finally {
      if (ready === prepared && dialog.open) {
        share.disabled = !canShare(prepared.file);
        support.hidden = !share.disabled;
      }
    }
  });

  byId('open-export').addEventListener('click', () => {
    byId('export-items').open = false;
    dialog.showModal();
    prepare();
  });
  format.addEventListener('change', prepare);
  dialog.addEventListener('close', reset);
  byId('language').addEventListener('change', () => {
    if (dialog.open) prepare();
  });
})();
