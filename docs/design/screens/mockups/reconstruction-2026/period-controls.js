// Interaction and histogram from site/period-controls.js. Each mock pane supplies its own state.
import { periodIndex } from '../../../../../site/period-filter.js';
import { withoutCoverWorks } from '../../../../../site/cover-filter.js';

export function mountPeriod(host, { state, update, render }) {
  const id = (key) => host.id + '-' + key;
  const $ = (key) => document.getElementById(id(key));
  host.innerHTML = `<div class="period-heading"><span>集計期間</span><button type="button" id="${id('period-clear')}">クリア</button></div>
    <div class="period-histogram" aria-label="年別作品数"></div>
    <div class="period-slider"><div class="period-track"></div>
    <input type="range" id="${id('period-start')}" aria-label="開始年スライダー"><input type="range" id="${id('period-end')}" aria-label="終了年スライダー"></div>
    <div class="period-years" aria-hidden="true"></div><div class="period-row"><label>開始年<input id="${id('year-from')}" inputmode="numeric" maxlength="4" placeholder="指定なし" aria-label="開始年"></label><span>〜</span><label>終了年<input id="${id('year-to')}" inputmode="numeric" maxlength="4" placeholder="指定なし" aria-label="終了年"></label></div>`;
  const keys = ['year_from', 'year_to'];
  const fields = [$('year-from'), $('year-to')];
  const sliders = [$('period-start'), $('period-end')];
  let min, max;
  const paint = (from, to) => {
    host
      .querySelectorAll('.period-histogram span')
      .forEach((bar) =>
        bar.classList.toggle(
          'outside',
          Number(bar.dataset.year) < from || Number(bar.dataset.year) > to,
        ),
      );
    const position = (year) =>
      max === min ? 50 : ((year - min) / (max - min)) * 100;
    host.style.setProperty('--from', `${position(from)}%`);
    host.style.setProperty('--to', `${position(to)}%`);
  };
  const commit = (patch) => {
    update(patch, { keepPosition: true });
    render(true);
  };
  fields.forEach((field, i) => {
    field.addEventListener('change', () => {
      const raw = field.value.trim();
      if (
        raw &&
        (!/^\d{4}$/.test(raw) || Number(raw) < min || Number(raw) > max)
      ) {
        field.value = state()[keys[i]] ?? '';
        return;
      }
      const patch = { [keys[i]]: raw || null };
      const next = { ...state(), ...patch };
      if (
        next.year_from &&
        next.year_to &&
        Number(next.year_from) > Number(next.year_to)
      )
        patch[keys[1 - i]] = raw;
      commit(patch);
    });
    field.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') field.blur();
    });
  });
  sliders.forEach((slider, i) => {
    slider.addEventListener('input', () => {
      slider.value =
        i === 0
          ? Math.min(Number(slider.value), Number(sliders[1].value))
          : Math.max(Number(slider.value), Number(sliders[0].value));
      fields[i].value = slider.value;
      paint(Number(sliders[0].value), Number(sliders[1].value));
    });
    slider.addEventListener('change', () =>
      commit({ [keys[i]]: slider.value }),
    );
  });
  // Coincident handles choose a side only after the drag direction is known.
  const surface = host.querySelector('.period-slider');
  surface.addEventListener('pointerdown', (event) => {
    if (min == null || min === max) return;
    // Pointer dragging updates values directly; keep keyboard focus under native Tab control.
    event.preventDefault();
    const rect = surface.getBoundingClientRect();
    const valueAt = (e) =>
      Math.max(
        min,
        Math.min(
          max,
          Math.round(
            min + ((e.clientX - rect.left) / rect.width) * (max - min),
          ),
        ),
      );
    const value = valueAt(event),
      a = Number(sliders[0].value),
      b = Number(sliders[1].value);
    let i = a === b ? null : Math.abs(value - a) <= Math.abs(value - b) ? 0 : 1;
    const move = (e) => {
      // Ignore click/tap jitter. Once selected, retain the same handle until release.
      if (i === null) {
        const distance = e.clientX - event.clientX;
        if (Math.abs(distance) < 4) return;
        i = distance < 0 ? 0 : 1;
      }
      sliders[i].value = valueAt(e);
      sliders[i].dispatchEvent(new Event('input'));
    };
    surface.setPointerCapture(event.pointerId);
    if (i !== null) move(event);
    surface.onpointermove = move;
    surface.onpointerup = () => {
      surface.onpointermove = null;
      surface.onpointerup = null;
      if (i !== null) sliders[i].dispatchEvent(new Event('change'));
    };
    surface.onpointercancel = () => {
      surface.onpointermove = null;
      surface.onpointerup = null;
      render(true);
    };
  });
  $('period-clear').onclick = () => commit({ year_from: null, year_to: null });
  return (works, scope) => {
    const dates = periodIndex(works),
      years = [...dates.values()];
    min = years.length ? Math.min(...years) : null;
    max = years.length ? Math.max(...years) : null;
    const current = state();
    if (
      keys.some(
        (key) =>
          current[key] &&
          (Number(current[key]) < min || Number(current[key]) > max),
      )
    )
      update({ year_from: null, year_to: null }, { replace: true });
    const counts = new Map();
    for (const work of state().include_cover
      ? works
      : withoutCoverWorks(works, scope)) {
      const year = Math.min(
        ...work.songs.map((song) => dates.get(song.song_id)),
      );
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
    const histogram = host.querySelector('.period-histogram');
    histogram.replaceChildren();
    const peak = Math.max(1, ...counts.values());
    for (let year = min; min != null && year <= max; year++) {
      const bar = document.createElement('span');
      bar.dataset.year = year;
      bar.style.left = `${max === min ? 50 : ((year - min) / (max - min)) * 100}%`;
      bar.style.width = `${Math.min(18, 100 / (max - min + 1))}%`;
      bar.style.height = `${((counts.get(year) ?? 0) / peak) * 100}%`;
      bar.title = `${year}年: ${counts.get(year) ?? 0}作品`;
      histogram.append(bar);
    }
    keys.forEach((key, i) => {
      fields[i].value = state()[key] ?? '';
      fields[i].disabled = min == null;
      sliders[i].min = min ?? 0;
      sliders[i].max = max ?? 0;
      sliders[i].step = 1;
      sliders[i].disabled = min == null;
      sliders[i].value = state()[key] ?? (i ? max : min);
    });
    host.querySelector('.period-years').replaceChildren(
      ...(min == null ? [] : [min, max]).map((year) => {
        const label = document.createElement('span');
        label.textContent = `${year}年`;
        return label;
      }),
    );
    paint(Number(sliders[0].value), Number(sliders[1].value));
  };
}
