const prose = document.querySelector<HTMLElement>('.prose');
const contents = document.querySelector<HTMLElement>('.toc');
const article = document.querySelector<HTMLElement>('article');

if (prose && contents && article) {
  const sections = Array.from(prose.querySelectorAll<HTMLElement>('section'));
  const links = Array.from(contents.querySelectorAll<HTMLAnchorElement>('a'));

  // Estimate prose and code separately before the copy controls are added.
  const words = Array.from(prose.querySelectorAll<HTMLElement>('p, li, h2'))
    .reduce((sum, node) => sum + (node.textContent ?? '').trim().split(/\s+/).length, 0);
  const lines = Array.from(prose.querySelectorAll<HTMLElement>('pre'))
    .reduce((sum, node) => sum + (node.textContent ?? '').trim().split('\n').length, 0);
  const lengthLabel = document.createElement('span');
  lengthLabel.className = 'read-length';
  lengthLabel.textContent = Math.ceil(words / 220 + lines / 35) + ' min read';
  article.querySelector('time')?.after(lengthLabel);

  let current: HTMLAnchorElement | undefined;
  function positionBar(): void {
    if (!current || !contents!.offsetWidth) return;
    const box = current.getBoundingClientRect();
    contents!.style.setProperty('--bar-y', (box.top - contents!.getBoundingClientRect().top) + 'px');
    contents!.style.setProperty('--bar-height', box.height + 'px');
  }

  function markSection(): void {
    const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    // Near the footer multiple anchors can share the same final scroll position.
    const target = end ? sections.findIndex(section =>
      section.matches(':target') && section.getBoundingClientRect().top >= parseFloat(getComputedStyle(section).scrollMarginTop) - 2
    ) : -1;
    const index = end ? (target >= 0 ? target : sections.length - 1) :
      sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * .3);
    const next = links[Math.max(0, index)];
    if (next === current || !next) return;
    current?.removeAttribute('aria-current');
    current = next;
    current.setAttribute('aria-current', 'location');
    positionBar();
  }

  addEventListener('scroll', markSection, { passive: true });
  addEventListener('resize', markSection);
  addEventListener('hashchange', markSection);
  new ResizeObserver(positionBar).observe(contents);
  markSection();
}
