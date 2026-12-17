const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
export function renderYearly(detail, root = document) {
  root.querySelector('.detail-yearly')?.remove();
  const ranks = root.querySelector('.creator-ranks');
  const parent = ranks.closest('section');
  const id = ranks.querySelector('tbody').id === 'creator-ranks' ? 'detail-yearly' : `${ranks.querySelector('tbody').id}-yearly`;
  if (!detail.years.length) {
    const empty = el('section', null, 'detail-yearly'); empty.id = id;
    empty.append(el('h2', '年別提供楽曲数'), el('p', 'このアーティストへの提供楽曲はありません。'));
    parent.after(empty); return;
  }
  const mobile = matchMedia('(max-width: 640px)').matches;
  let mode = mobile ? 'graph' : 'table';
  const area = el('section', null, 'detail-yearly');

  area.id = id;
  const disclosure = el('div');
  disclosure.open = true;
  const summary = el('h2', '年別提供楽曲数');
  disclosure.append(summary);
  const controls = el('div', null, 'yearly-controls');
  const tableButton = el('button', '表');
  const graphButton = el('button', 'グラフ');
  const select = el('div', null, 'category-tabs yearly-role-tabs');
  let selected = 0;
  select.setAttribute('aria-label', 'グラフの担当区分');
  detail.rows.forEach((row, i) => {
    const button = el('button', row.label, 'tab');
    button.type = 'button';
    button.onclick = () => { selected = i; draw(); };
    select.append(button);
  });
  controls.append(tableButton, graphButton);
  const tableWrap = el('div', null, 'yearly-mobile-table');
  const table = el('table');
  const head = table.createTHead().insertRow();
  ['年', ...detail.rows.map(r => r.label.replaceAll(' ', '').replaceAll('&', '＆') === '作詞＆作曲' ? '詞＆曲' : r.label)].forEach(label => { const th = el('th', label); th.scope = 'col'; head.append(th); });
  const body = table.createTBody();
  [...detail.years, '合計'].forEach((year, i) => {
    const row = body.insertRow(); const th = el('th', year); th.scope = 'row'; row.append(th);
    detail.rows.forEach((r, category) => { const cell = row.insertCell(); const n = i === detail.years.length ? r.workCount : detail.yearly[category][i]; cell.textContent = n; cell.classList.toggle('zero', n === 0); });
  });
  tableWrap.append(table);
  const graph = el('div', null, 'yearly-graph');
  function draw() {
    [...select.children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
    graph.replaceChildren();
    const values = detail.yearly[selected];
    const max = Math.max(1, ...values);
    graph.style.setProperty('--year-count', detail.years.length);
    detail.years.forEach((year, i) => {
      const row = el('div', null, 'yearly-bar-item');
      const label = el('span', `${year}年`, 'yearly-label');
      const track = el('div', null, 'yearly-track');
      const bar = el('div', null, 'yearly-bar');
      bar.style.setProperty('--value', values[i] / max);
      bar.append(el('span', values[i], 'yearly-value'));
      track.append(bar); row.append(label, track); graph.append(row);
    });
    const axis = el('div', null, 'yearly-axis');
    [...new Set([0, Math.ceil(max / 2), max])].forEach(n => { const tick = el('span', `${n}曲`); tick.style.setProperty('--tick', n / max); axis.append(tick); });
    graph.append(axis);
  }
  function show(value) {
    mode = value;
    tableButton.setAttribute('aria-pressed', String(mode === 'table'));
    graphButton.setAttribute('aria-pressed', String(mode === 'graph'));
    tableWrap.hidden = mode !== 'table'; graph.hidden = mode !== 'graph'; select.hidden = mode !== 'graph';
    desktopWrap.hidden = mode !== 'table';
  }
  tableButton.onclick = () => show('table'); graphButton.onclick = () => show('graph');
  disclosure.append(controls); area.append(disclosure); parent.after(area);
  const desktopWrap = el('div', null, 'yearly-desktop-table');
  const desktop = el('table');
  const heading = desktop.createTHead().insertRow();
  ['カテゴリ', ...detail.years.map(year => `${year}年`), '合計'].forEach(label => { const th = el('th', label); th.scope = 'col'; heading.append(th); });
  const desktopBody = desktop.createTBody();
  detail.rows.forEach((category, i) => {
    const row = desktopBody.insertRow(); row.append(el('th', category.label));
    [...detail.yearly[i], category.workCount].forEach(n => row.append(el('td', n)));
  });
  desktopWrap.append(desktop);
  const viewport = el('div', null, 'yearly-viewport');
  viewport.style.setProperty('--year-count', detail.years.length);
  viewport.append(select, tableWrap, desktopWrap, graph);
  disclosure.append(viewport);
  draw(); show(mode);
}
