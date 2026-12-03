import { $, element, state, update } from './common.js';
import { periodIndex } from './period-filter.js';
export function mountPeriod(render) {
  if (!$('year-from')) return () => {};
  const controls = { year_from: $('year-from'), year_to: $('year-to') };
  for (const [key, control] of Object.entries(controls)) control.addEventListener('change', () => {
    const patch = { [key]: control.value || null };
    const current = { ...state(), ...patch };
    if (current.year_from && current.year_to && current.year_from > current.year_to) patch[key === 'year_from' ? 'year_to' : 'year_from'] = control.value;
    update(patch, { keepPosition: true });
    render(true);
  });
  $('period-clear').addEventListener('click', () => {
    update({ year_from: null, year_to: null }, { keepPosition: true });
    render(true);
  });
  return works => {
    const years = [...periodIndex(works).values()];
    const min = Math.min(...years), max = Math.max(...years);
    const current = state();
    if (['year_from', 'year_to'].some(key => current[key] && (Number(current[key]) < min || Number(current[key]) > max))) {
      update({ year_from: null, year_to: null }, { replace: true });
    }
    for (const [key, control] of Object.entries(controls)) {
      control.replaceChildren(new Option('指定なし', ''));
      for (let year = min; year <= max; year++) control.append(new Option(`${year}年`, year));
      control.value = state()[key] ?? '';
    }
  };
}
