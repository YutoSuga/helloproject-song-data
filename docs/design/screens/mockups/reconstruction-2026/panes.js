// Mobile panes keep their DOM and input state while collapsed.
for (const [selector, heading] of [['#filters','#filters-heading'],['#main','#results-heading'],['#detail','#detailhead']]) {
  const pane = document.querySelector(selector);
  const row = document.querySelector(heading);
  const button = document.createElement('button');
  button.className = 'pane-toggle icon';
  button.type = 'button';
  button.textContent = '⌃';
  button.setAttribute('aria-label', 'ペインの開閉');
  button.setAttribute('aria-expanded', 'true');
  button.onclick = () => {
    const collapsed = pane.classList.toggle('pane-collapsed');
    button.setAttribute('aria-expanded', String(!collapsed));
    button.textContent = collapsed ? '⌄' : '⌃';
  };
  row.append(button);
  new MutationObserver(() => { if (!row.contains(button)) row.append(button); }).observe(row,{childList:true});
  new MutationObserver(() => button.setAttribute('aria-expanded', String(!pane.classList.contains('pane-collapsed')))).observe(pane,{attributes:true,attributeFilter:['class']});
}
