import { restorePosition } from './common.js';
import { pathOf, readState, isPublished, isCreatorId, isWorkId, single } from './site-state.js';

// Existing URLs remain the navigation contract. Only the host presentation differs.
const mounts = { '/compare/': () => import('./creator-compare-body.js').then(m => m.mountCreatorComparison), '/creators/detail/': () => import('./creator-detail-body.js').then(m => m.mountCreatorDetail), '/analysis/detail/': () => import('./collaboration-detail-body.js').then(m => m.mountCollaborationDetail), '/songs/detail/': () => import('./song-detail-body.js').then(m => m.mountSongDetail) };
const wide = matchMedia('(min-width:641px)');
const main = document.querySelector('main');
const sourcePath = pathOf(location);
const icons = ['M3 10 12 3l9 7v11H3z M9 21v-7h6v7', 'M3 21V10h5v11z M10 21V3h5v18z M17 21V7h4v14z', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M2 21v-3a7 7 0 0 1 14 0v3 M17 4a4 4 0 0 1 0 8 M18 15a6 6 0 0 1 4 6', 'M7 7l10 10 M7 17 17 7 M9 5a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M23 19a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M23 5a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M9 19a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M21 21l-5-5 M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z', 'M4 6h16 M4 12h16 M4 18h16'];
const menus = [ ['/', 'ホーム', 'ホーム', '⌂'], ['/ranking/', 'ランキング', 'ランキング', '▥'], ['/search/?tab=creators', '作家一覧・比較', '作家比較', '♧'], ['/analysis/', '共同制作ランキング', '共同制作', '♧'], ['/search/?tab=songs', '楽曲検索', '楽曲検索', '⌕'], ['/more/', 'その他', 'その他', '☰'] ];
for (const nav of document.querySelectorAll('nav.desktop, nav.mobile')) {
  nav.replaceChildren(...menus.map(([href, pc, sp, icon]) => {
    const a = document.createElement('a'); a.href = href; a.dataset.nav = ''; a.title = pc;
    const glyph = document.createElement('span'); glyph.className = 'nav-icon'; glyph.innerHTML = `<svg viewBox="0 0 24 24"><path d="${icons[menus.findIndex(menu => menu[0] === href)]}"/></svg>`; glyph.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span'); label.className = 'nav-label'; label.textContent = nav.classList.contains('mobile') ? sp : pc;
    a.append(glyph, label);
    if (sourcePath === pathOf(new URL(href, location.origin)) && (!href.includes('tab=') || new URL(href, location.origin).searchParams.get('tab') === (new URLSearchParams(location.search).get('tab') ?? 'songs'))) a.setAttribute('aria-current', 'page');
    const artist = new URLSearchParams(location.search).get('artist_id'); if (artist) a.search += (a.search ? '&' : '?') + 'artist_id=' + encodeURIComponent(artist);
    return a;
  }));
}
function syncMenu() {
 const current = new URL(location);
 for (const a of document.querySelectorAll('nav.desktop a, nav.mobile a')) {
  const u = new URL(a.href);
  const selected = sourcePath === pathOf(u) && (!u.searchParams.has('tab') || u.searchParams.get('tab') === (current.searchParams.get('tab') ?? 'songs'));
  if (selected) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
 }
}
window.addEventListener('popstate', syncMenu);
document.addEventListener('click', () => queueMicrotask(syncMenu));
const sidebar = document.querySelector('.sidebar');
if (sidebar) {
  const toggle = document.createElement('button'); toggle.className = 'sidebar-toggle'; toggle.textContent = '☰'; toggle.title = 'ナビゲーションを開閉'; toggle.setAttribute('aria-label', toggle.title); toggle.setAttribute('aria-expanded', 'true');
  toggle.onclick = () => { const closed = document.body.classList.toggle('sidebar-collapsed'); toggle.setAttribute('aria-expanded', String(!closed)); };
  sidebar.prepend(toggle);
}
if (main && ['/ranking/', '/search/', '/analysis/'].includes(sourcePath)) setupPanes();

function setupPanes() {
  document.body.classList.add('pane-screen');
  const heading = main.querySelector('h1');
  const layout = document.createElement('div'); layout.className = 'screen-panes';
  const left = document.createElement('div'); left.className = 'screen-left';
  function section(label, cls) {
    const el = document.createElement('details'); el.className = cls; el.open = true;
    const summary = document.createElement('summary'); summary.textContent = label; el.append(summary); return el;
  }
  const searching = sourcePath === '/search/';
  const conditions = section(searching ? '検索条件' : '集計条件', 'conditions-pane'); const results = section(searching ? '検索結果' : sourcePath === '/ranking/' ? '作家ランキング' : '集計結果', 'results-pane');
  const resultPanel = main.querySelector('[role=tabpanel], #tab-panel');
  for (const node of [...main.children]) if (node !== heading) (node === resultPanel ? results : conditions).append(node);
  // Move existing controls without recreating listeners or duplicating IDs.
  for (const node of [...resultPanel.children]) {
    if (node.matches('.lab-controls, .creator-combobox, #pair-clear')) conditions.append(node);
  }
  if (sourcePath === '/ranking/') {
    const tabs = conditions.querySelector('[role=tablist]');
    if (tabs) { tabs.classList.add('ranking-tabs'); }
    const cards = conditions.querySelector('#aggregate-counts'); if(cards) results.children[0].after(cards);
    left.append(heading, conditions); if(tabs) left.append(tabs); left.append(results);
  } else left.append(heading, conditions, results); layout.append(left); main.append(layout);
  const divider = document.createElement('div'); divider.className = 'pane-divider'; divider.tabIndex = 0; divider.setAttribute('role', 'separator'); divider.setAttribute('aria-label', '一覧と詳細の幅'); divider.setAttribute('aria-orientation', 'vertical');
  const pane = document.createElement('aside'); pane.className = 'detail-pane artist-detail'; pane.setAttribute('aria-label', '詳細');
  const bar = document.createElement('div'); bar.className = 'detail-toolbar';
  const title = document.createElement('h2'); title.textContent = '詳細';
  const back = document.createElement('button'); back.textContent = '←'; back.title = '前の詳細へ戻る'; back.setAttribute('aria-label', back.title);
  const close = document.createElement('button'); close.textContent = '×'; close.title = '詳細を閉じる'; close.setAttribute('aria-label', close.title);
  const body = document.createElement('div'); body.className = 'pane-detail-body'; bar.append(title, back, close); pane.append(bar, body); layout.append(divider, pane);
  let mounted, generation = 0, active = null, origin = null;
  if (history.state?.paneOpen) { conditions.open = history.state.paneOpen.conditions; results.open = history.state.paneOpen.results; }
  for (const section of [conditions, results]) section.addEventListener('toggle', () => history.replaceState({ ...history.state, paneOpen: { conditions: conditions.open, results: results.open } }, ''));
  window.addEventListener('load', restorePosition);

  const snapshot = () => {
    const creatorListY = document.querySelector('#results.creator-groups')?.scrollTop ?? history.state?.creatorListY;
    const focus = pane.contains(document.activeElement) ? document.activeElement?.dataset.restore : null;
    history.replaceState({ ...history.state, creatorListY, shell: { ...history.state?.shell, detailY: pane.scrollTop, listY: results.scrollTop, conditionY: conditions.scrollTop, focus } }, '');
  };
  function baseURL() { const u = new URL(location); u.searchParams.delete('detail'); return u.pathname + u.search + u.hash; }
  async function render() {
    const ticket = ++generation; mounted?.destroy(); mounted = null;
    const selected = new URLSearchParams(location.search).get('detail');
    active = selected;
    layout.classList.toggle('has-detail', !!selected); pane.hidden = divider.hidden = !selected;
    if (!selected) { body.replaceChildren(); return; }
    let url; try { url = new URL(selected, location.origin); } catch { history.replaceState(history.state, '', baseURL()); return render(); }
    const mount = mounts[pathOf(url)];
    if (!mount || url.origin !== location.origin || !isPublished(single(url.searchParams, 'artist_id')) || (pathOf(url) === '/songs/detail/' ? !isWorkId(single(url.searchParams, 'work_id')) : !isCreatorId(single(url.searchParams, 'creator_id'))) || (['/analysis/detail/','/compare/'].includes(pathOf(url)) && !isCreatorId(single(url.searchParams, 'partner_id'))) || (pathOf(url) === '/compare/' && single(url.searchParams,'creator_id') === single(url.searchParams,'partner_id'))) { history.replaceState({ ...history.state, shell: null }, '', baseURL()); return render(); }
    if (!wide.matches && sourcePath === '/search/' && new URLSearchParams(location.search).get('tab') === 'creators') { body.replaceChildren(); return; }
    if (!wide.matches) { url.searchParams.set('from', baseURL()); location.replace(url); return; }
    back.disabled = !history.state?.shell?.trail?.length;
    body.textContent = 'データを読み込んでいます。';
    let factory;
    try { factory = await mount(); } catch {
      if (ticket !== generation) return;
      body.textContent = '詳細を読み込めませんでした。';
      const retry = document.createElement('button'); retry.textContent = '再読み込み'; retry.onclick = () => location.reload(); body.append(retry); return;
    }
    if (ticket !== generation || !wide.matches) return;
    body.replaceChildren();
    mounted = factory(body, {
      onTitle: value => { if (ticket === generation) title.textContent = value; },
      onNavigate: anchor => {
        const next = new URL(anchor.href); if (!mounts[pathOf(next)] || next.origin !== location.origin) return false;
        navigate(next, false); return true;
      },
      onChange: patch => {
        const next = new URL(active, location.origin); for (const [key, value] of Object.entries(patch)) value == null ? next.searchParams.delete(key) : next.searchParams.set(key, value);
        const u = new URL(location); u.searchParams.set('detail', next.pathname + next.search + next.hash); history.replaceState(history.state, '', u); active = next.pathname + next.search + next.hash;
      }
    });
    await mounted.render(readState(pathOf(url), url.searchParams), url.searchParams);
    if (ticket !== generation) return;
    const failure = body.querySelector('[role=status]')?.textContent ?? '';
    if (/見つかりません/.test(failure)) { history.replaceState({ ...history.state, shell: null }, '', baseURL()); return render(); }
    pane.scrollTop = history.state?.shell?.detailY ?? 0;
    if (history.state?.shell?.focus) body.querySelector(`[data-restore="${CSS.escape(history.state.shell.focus)}"]`)?.focus({ preventScroll: true });
  }
  function navigate(url, fresh, anchor) {
    if (fresh && active === url.pathname + url.search + url.hash) return;
    snapshot(); if (fresh) origin = anchor;
    const target = new URL(location); target.searchParams.set('detail', url.pathname + url.search + url.hash);
    const trail = fresh ? [] : [...(history.state?.shell?.trail ?? []), { url: active, shell: { ...history.state?.shell, trail: undefined } }];
    // One browser entry per open pane; detail navigation belongs to the pane.
    const write = fresh && !active ? 'pushState' : 'replaceState';
    if (write === 'pushState') { const previous = new URL(location); previous.searchParams.delete('selected'); history.replaceState(history.state,'',previous); }
    history[write]({ ...history.state, shell: { trail, listY: results.scrollTop, conditionY: conditions.scrollTop, detailY: 0, originFocus: fresh ? anchor?.dataset.restore : history.state?.shell?.originFocus } }, '', target);
    render();
  }
  document.addEventListener('creator-selection-navigation', event => {
    if(event.detail.url) navigate(new URL(event.detail.url,location.origin),true);
    else { history.replaceState({...history.state,shell:null},'',baseURL());render(); }
  });
  document.addEventListener('click', event => {
    if(event.target.closest('.compare-checkbox, [data-creator-id]'))return;
    if (!wide.matches || event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const a = event.target.closest('a[data-detail]'); if (!a || pane.contains(a)) return;
    const url = new URL(a.href); if (!mounts[pathOf(url)] || url.origin !== location.origin) return;
    event.preventDefault(); navigate(url, true, a);
  }, true);
  back.onclick = () => {
    const previous = history.state?.shell?.trail?.at(-1);
    if (!previous) return;
    const target = new URL(location); target.searchParams.set('detail', previous.url);
    history.replaceState({ ...history.state, shell: { ...previous.shell, trail: history.state.shell.trail.slice(0, -1) } }, '', target); render();
  };
  close.onclick = () => { document.dispatchEvent(new Event('creator-selection-closed')); snapshot(); const focus = history.state?.shell?.originFocus; history.replaceState({ ...history.state, shell: null }, '', baseURL()); render(); if (origin?.isConnected) origin.focus({ preventScroll: true }); else if (focus) results.querySelector(`[data-restore="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true }); };
  document.addEventListener('list-artist-change', () => {
    // The selection host reconciles UI87 after the new artist data arrives.
    history.replaceState({ ...history.state, shell: null }, '', baseURL()); render();
  });
  window.addEventListener('popstate', () => { render(); results.scrollTop = history.state?.shell?.listY ?? results.scrollTop; conditions.scrollTop = history.state?.shell?.conditionY ?? conditions.scrollTop; });
  window.addEventListener('pagehide', snapshot);
  function resize(value) {
    const max = Math.max(240, layout.clientWidth - 300); const width = Math.max(240, Math.min(value, max));
    layout.style.setProperty('--detail-width', width + 'px'); divider.setAttribute('aria-valuenow', String(Math.round(width)));
  }
  divider.addEventListener('pointerdown', event => { divider.setPointerCapture(event.pointerId); });
  divider.addEventListener('pointermove', event => { if (divider.hasPointerCapture(event.pointerId)) resize(layout.getBoundingClientRect().right - event.clientX); });
  divider.addEventListener('pointerup', event => { if (divider.hasPointerCapture(event.pointerId)) divider.releasePointerCapture(event.pointerId); });
  divider.addEventListener('keydown', event => { if (['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); resize(pane.clientWidth + (event.key === 'ArrowLeft' ? 20 : -20)); } });
  window.addEventListener('resize', () => { if (active) resize(pane.clientWidth); });
  wide.addEventListener('change', () => { if (sourcePath === '/search/' && new URLSearchParams(location.search).get('tab') === 'creators') { render(); return; } if (!wide.matches && active) { const u = new URL(active, location.origin); u.searchParams.set('from', baseURL()); location.assign(u); } });
  render();
}
