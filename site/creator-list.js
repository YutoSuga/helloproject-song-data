import { $, element, detailLink } from './common.js';

// Shared list presentation for the P6 picker; selection remains owned by its host.
export function renderCreatorGroups(list, rows, artist) {
  const labels = ['あ','か','さ','た','な','は','ま','や','ら','わ','英字等'];
  const bounds = ['あ','か','さ','た','な','は','ま','や','ら','わ'];
  const grouped = labels.map(() => []);
  for (const row of rows) {
    const kana = (row.name_kana || '').normalize('NFKC').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0)-96)).normalize('NFD').replace(/[\u3099\u309a]/g,'');
    let group = 10;
    if (/^[ぁ-ん]/.test(kana)) { group = 0; for(let i=0;i<bounds.length;i++) if(kana >= bounds[i]) group = i; }
    grouped[group].push(row);
  }
  let index = $('kana-index');
  if (!index) { index = element('nav'); index.id = 'kana-index'; index.setAttribute('aria-label','かなインデックス'); list.before(index); }
  index.replaceChildren(...labels.map((label,i) => {
    const button = element('button',label); button.disabled = !grouped[i].length;
    button.onclick = () => { const group = $('kana-group-'+i); if(group) list.scrollTop += group.getBoundingClientRect().top - list.getBoundingClientRect().top; }; return button;
  }));
  list.replaceChildren(...grouped.flatMap((entries,i) => {
    if(!entries.length) return [];
    const group = element('li'); group.id = 'kana-group-'+i;
    const grid = element('div',null,'creator-grid');
    grid.append(...entries.map(row => detailLink('creator',row.creator_id,row.creator_name,artist)));
    group.append(element('h2',i === 10 ? '他' : labels[i]),grid); return [group];
  }));
  list.scrollTop = history.state?.creatorListY ?? 0;
}
