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
  const denominations = [...notes, ...coins];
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

  function calculation() {
    const counts = {};
    for (const [denomination, input] of ui.countInputs) {
      const count = input.valueAsNumber;
      if (Number.isInteger(count) && count > 0 && input.validity.valid) counts[denomination] = count;
    }
    for (const mark of session.marks) {
      if (mark.value !== null && !mark.ignored) counts[mark.value] = (counts[mark.value] ?? 0) + 1;
    }
    const change = Object.entries(counts).reduce((sum, [denomination, count]) => sum + Number(denomination) * count, 0);
    return { change, counts };
  }

  function update() {
    const { change } = calculation();
    const unresolved = session.marks.filter(mark => mark.value === null && !mark.ignored).length;
    const invalid = ui.countInputs.some(([, input]) => !input.validity.valid);
    const zeroConflict = ui.zero.checked && change > 0;
    ui.total.textContent = money(change);
    ui.progress.textContent = unresolved ? t(`金種や除外を確認する候補が${unresolved}件あります。`, `${unresolved} photo candidates still need a denomination or exclusion.`) : '';
    ui.error.textContent = invalid
      ? t('枚数は0〜999の整数で入力してください。', 'Enter quantities as whole numbers from 0 to 999.')
      : zeroConflict ? t('現金を数えた場合は「お釣りなし」のチェックを外してください。', 'If you counted cash, clear “I received no change”.') : '';
    ui.apply.disabled = session.loading || !ui.verify.checked || unresolved > 0 || invalid || zeroConflict || (!change && !ui.zero.checked);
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
    for (const [index, mark] of session.marks.entries()) {
      const label = candidateLabel(mark, index);
      const row = node('li', 'cash-mark-row');
      const select = denominationSelect(mark, index);
      const selectLabel = node('label', 'field');
      selectLabel.append(node('span', '', label), select);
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
      marker.style.left = `${(mark.x + mark.w / 2) * 100}%`;
      marker.style.top = `${(mark.y + mark.h / 2) * 100}%`;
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
  }

  function releasePhoto(state) {
    if (state?.photo) URL.revokeObjectURL(state.photo);
    if (state?.pendingPhoto) URL.revokeObjectURL(state.pendingPhoto);
  }

  function removePhoto() {
    releasePhoto(session);
    session.photo = null;
    session.pendingPhoto = null;
    session.loading = false;
    session.marks = [];
    ui.photo.removeAttribute('src');
    ui.scene.hidden = true;
    ui.remove.hidden = true;
    showMarks();
    photoNote('');
    countsChanged();
  }

  async function selectPhoto(file) {
    if (!file) return;
    if ((file.type && !file.type.startsWith('image/')) || file.size > 20 * 1024 * 1024) {
      photoNote(t('20MB以下の画像ファイルを選んでください。', 'Choose an image file no larger than 20 MB.'));
      return;
    }
    const state = session;
    if (state.pendingPhoto) URL.revokeObjectURL(state.pendingPhoto);
    const url = URL.createObjectURL(file);
    state.pendingPhoto = url;
    state.loading = true;
    countsChanged();
    photoNote(t('写真を確認しています。', 'Checking the photo…'));
    let image;
    try {
      image = await new Promise((resolve, reject) => {
        const source = new Image();
        source.onload = () => resolve(source);
        source.onerror = reject;
        source.src = url;
      });
    } catch {
      if (session !== state || state.pendingPhoto !== url) return;
      state.pendingPhoto = null;
      state.loading = false;
      URL.revokeObjectURL(url);
      photoNote(t('写真を開けませんでした。別の画像を選ぶか、枚数を手入力してください。', 'This photo could not be opened. Choose another image or type the quantities.'));
      update();
      return;
    }
    if (session !== state || state.pendingPhoto !== url) return;

    let candidates = [];
    try {
      const detected = await window.CashVision?.detect(image);
      if (Array.isArray(detected)) candidates = detected;
    } catch {
      // An image can still be useful for visual verification without candidates.
    }
    if (session !== state || state.pendingPhoto !== url) return;
    if (state.photo) URL.revokeObjectURL(state.photo);
    state.photo = url;
    state.pendingPhoto = null;
    state.loading = false;
    state.marks = candidates.map(candidate => ({ ...candidate, value: null, ignored: false }));
    ui.photo.src = url;
    ui.scene.hidden = false;
    ui.remove.hidden = false;
    showMarks();
    photoNote(candidates.length
      ? t('印の位置を目視で確認し、金種を選ぶか除外してください。印のない現金は写真をタップして追加できます。', 'Check each marker by sight, then choose a denomination or exclude it. Tap the photo to mark any missing cash.')
      : t('自動候補がありません。写真の現金をタップして印を付けるか、下の枚数欄を使えます。', 'No candidates were found. Tap the cash in the photo to mark it, or enter quantities below.'));
    countsChanged();
  }

  function fileField(text, camera) {
    const label = node('label', 'cash-file');
    label.append(node('span', '', text));
    const input = node('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (camera) input.setAttribute('capture', 'environment');
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.value = '';
      selectPhoto(file);
    });
    label.append(input);
    return label;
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
    const intro = node('p', 'help', t('無地の背景にお釣りを重ねずに並べ、上から撮影します。候補の位置が出たら、現物または写真を見て金種を選んでください。', 'Lay the change out without overlapping on a plain background and take a photo from above. Check the cash or the image to identify each marked denomination.'));
    const actions = node('div', 'cash-photo-actions');
    const remove = button(t('写真を外す', 'Remove photo'), removePhoto);
    remove.hidden = true;
    actions.append(fileField(t('カメラで撮影', 'Take a photo'), true), fileField(t('写真を選ぶ', 'Choose a photo'), false));
    const photoStatus = node('p', 'help');
    photoStatus.setAttribute('aria-live', 'polite');
    const scene = node('div', 'cash-photo-scene');
    scene.hidden = true;
    const photo = node('img', 'cash-photo');
    photo.alt = t('撮影したお釣り。下の一覧でも金種を選べます。', 'Photo of your change. The list below also lets you choose denominations.');
    scene.addEventListener('click', addMark);
    const markers = node('div', 'cash-markers');
    scene.append(photo, markers);
    const rows = node('ol', 'cash-mark-list');
    rows.hidden = true;

    const manual = node('section', 'cash-manual');
    manual.append(node('h3', '', t('金種と枚数を入力', 'Enter denominations and quantities')),
      node('p', 'help', t('写真を使わない場合や、写真に印を付けていない現金の枚数を入力します。', 'Use these fields without a photo, or enter quantities for cash you have not marked in the photo.')));

    const zero = checkbox(t('お釣りは受け取っていません（0円）', 'I received no change (¥0)'));
    zero.input.addEventListener('change', countsChanged);
    const verify = checkbox(t('お釣りの金種と枚数を目視で確認しました', 'I visually checked the denominations and quantities'));
    verify.input.addEventListener('change', update);
    const summary = node('div', 'cash-total');
    const total = node('strong');
    summary.setAttribute('aria-live', 'polite');
    summary.append(node('span', '', t('数えたお釣り', 'Change counted')), total);
    const progress = node('p', 'help');
    progress.setAttribute('aria-live', 'polite');
    const error = node('p', 'cash-validation');
    error.setAttribute('aria-live', 'polite');
    const apply = button(t('この金額をレシートと照合', 'Compare this amount with the receipt'), () => {
      if (ui.apply.disabled) return;
      const detail = calculation();
      dialog.close();
      window.dispatchEvent(new CustomEvent('checkout:change-counted', { detail }));
    }, true);
    const submitActions = node('div', 'actions');
    submitActions.append(apply);

    ui = { photoStatus, scene, photo, remove, markers, rows, total, progress, error, zero: zero.input, verify: verify.input, apply, countInputs: [] };
    manual.append(countFields(t('硬貨', 'Coins'), coins), countFields(t('紙幣', 'Notes'), notes), zero.label);
    const removeActions = node('div', 'actions');
    removeActions.append(remove);
    body.replaceChildren(intro, actions, photoStatus, scene, rows, removeActions, manual, summary, progress, verify.label, error, submitActions);
    update();
  }

  opener.addEventListener('click', () => {
    if (dialog.open) return;
    session = { marks: [], photo: null, pendingPhoto: null, loading: false };
    render();
    dialog.showModal();
  });

  dialog.addEventListener('close', () => {
    releasePhoto(session);
    session = null;
    ui = null;
    body.replaceChildren();
  });
})();
