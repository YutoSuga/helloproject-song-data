let sectionId = 0;
export function mountSections(root = document) {
  const cleanup = [];
  const media = matchMedia('(max-width: 640px)');
  root.querySelectorAll('section').forEach(section => {
    const heading = section.querySelector('h2');
    if (!heading || heading.querySelector('button')) return;
    const content = document.createElement('div');
    content.className = 'detail-section-content';
    content.id = `${heading.id || `detail-section-${++sectionId}`}-content`;
    while (heading.nextSibling) content.append(heading.nextSibling);
    section.append(content);
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'section-toggle';
    button.textContent = heading.textContent;
    button.setAttribute('aria-controls', content.id);
    heading.replaceChildren(button);
    let open = true;
    const sync = () => {
      button.disabled = !media.matches;
      button.setAttribute('aria-expanded', String(!media.matches || open));
      content.hidden = media.matches && !open;
    };
    button.onclick = () => { open = !open; sync(); };
    media.addEventListener('change', sync);
    cleanup.push(() => {
      media.removeEventListener('change', sync);
      button.onclick = null;
      heading.textContent = button.textContent;
      content.replaceWith(...content.childNodes);
    }); sync();
  });
  return () => cleanup.forEach(remove => remove());
}
