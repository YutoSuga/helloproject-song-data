import { element, detailLink } from './common.js';
let sequence = 0;
const instances = new WeakMap();
// All lookups and movement belong to this explicit list, including modal reuse.
export function renderCreatorGroups(list, rows, artist, options = {}) {
  const scroller = list.closest('.picker-body') ?? list;
  const position = scroller.scrollTop;
  instances.get(list)?.();
  const abort = new AbortController();
  const prefix = `creator-list-${++sequence}-`;
  const labels = ['あ','か','さ','た','な','は','ま','や','ら','わ','英字等'];
  const bounds = labels.slice(0,10), grouped = labels.map(() => []);
  for (const row of rows) {
    const kana = (row.name_kana || '').normalize('NFKC').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0)-96)).normalize('NFD').replace(/[\u3099\u309a]/g,'');
    let group = 10;
    if (/^[ぁ-ん]/.test(kana)) { group = 0; for(let i=0;i<bounds.length;i++) if(kana >= bounds[i]) group = i; }
    grouped[group].push(row);
  }
  const index = element('nav',null,'kana-index');
  if (list.id === 'results') index.id = 'kana-index';
  index.setAttribute('aria-label','かなインデックス');
  const sticky = element('div',null,'creator-picker-index');
  const hint = list.parentNode.querySelector('.comparison-hint');
  if(hint) sticky.append(hint);
  sticky.append(index);list.before(sticky);
  const groups = [];
  list.replaceChildren(...grouped.flatMap((entries,i) => {
    if (!entries.length) return [];
    const group = element('li'); group.id = prefix + i; groups[i] = group;
    const grid = element('div',null,'creator-grid');
    grid.append(...entries.map(row => {
      if (!options.onSelect) return detailLink('creator',row.creator_id,row.creator_name,artist);
      const button = element('button',row.creator_name); button.type='button'; button.dataset.creatorId=row.creator_id;
      const slot = (options.selected ?? []).indexOf(row.creator_id);
      button.setAttribute('aria-pressed',String(slot >= 0)); if(slot>=0) button.dataset.slot=slot;
      button.addEventListener('click',()=>options.onSelect(row.creator_id),{signal:abort.signal}); return button;
    }));
    group.append(element('h2',i === 10 ? '他' : labels[i]),grid); return [group];
  }));
  index.append(...labels.map((label,i)=>{
    const button=element('button',label); button.type='button'; button.disabled=!groups[i];
    if(groups[i]) button.setAttribute('aria-controls',groups[i].id);
    button.addEventListener('click',()=>{
      const group=groups[i]; if(!group)return;
      if(matchMedia('(min-width:641px)').matches && !list.closest('dialog')) list.scrollTop += group.getBoundingClientRect().top-list.getBoundingClientRect().top;
      else if(list.closest('.picker-body')) { const body=list.closest('.picker-body');body.scrollTop+=group.getBoundingClientRect().top-body.getBoundingClientRect().top-sticky.getBoundingClientRect().height; }
      else group.scrollIntoView({block:'start'});
    },{signal:abort.signal});return button;
  }));
  scroller.scrollTop = position;
  const destroy=()=>{abort.abort();const currentHint=sticky.querySelector('.comparison-hint');if(currentHint)list.before(currentHint);sticky.remove();}; instances.set(list,destroy);
  return {destroy};
}
