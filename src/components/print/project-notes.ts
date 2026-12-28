// Extract the narrative from the current project, including closed disclosures.
// Keep screen controls, embedded viewers, media captions and screen styles out.
export function projectNotes() {
  const article = document.querySelector('.project-story')!;
  const notes = document.createElement('section');
  notes.className = 'print-sheet print-notes';
  notes.dataset.extra = 'notes';
  const text = (element: Element) => element.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  function append(tag: string, content: string) {
    const el = document.createElement(tag);
    el.textContent = content;
    notes.append(el);
  }
  append('strong', text(document.querySelector('.byline a')!) + ' · Technical notes');
  append('h2', text(document.querySelector('.project-hero h1')!));
  const tags: Record<string, string> = { H3: 'h4', SUMMARY: 'h4', P: 'p' };
  for (const node of article.querySelectorAll('h2,h3,summary,p,dl,ul,table')) {
    if (node.closest('figure,nav,aside,button,[aria-hidden="true"]')) continue;
    if (node.tagName === 'H2') {
      const section = node.closest('section');
      // Media-only sections still need the observation from the demonstration.
      const narrative = section?.querySelector('p:not(figure p),dl,table');
      const caption = section?.querySelector('figcaption p:last-of-type');
      if (!narrative && !caption) continue;
      append('h3', text(node).replace(/^\/\s*/, ''));
      if (!narrative && caption) append('p', text(caption));
    } else if (node instanceof HTMLTableElement) {
      const table = document.createElement('table');
      if (node.caption) table.createCaption().textContent = text(node.caption);
      for (const row of node.rows) {
        const next = table.insertRow();
        for (const cell of row.cells) {
          const copy = document.createElement(cell.localName);
          copy.textContent = text(cell);
          next.append(copy);
        }
      }
      notes.append(table);
    } else if (node.tagName === 'DL') {
      for (const item of node.querySelectorAll('dt')) {
        const description = item.nextElementSibling;
        if (!description) continue;
        const row = document.createElement('p');
        const term = document.createElement('strong');
        term.textContent = text(item);
        row.append(term, ' · ', text(description));
        notes.append(row);
      }
    } else if (node.tagName === 'UL') {
      append('p', [...node.children].map(text).join(' · '));
    } else if (!node.closest('ul,dl,table') && text(node)) {
      append(tags[node.tagName], text(node));
    }
  }
  return notes;
}
