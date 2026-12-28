// Preserve bookmarks from before Findings and Contact had separate pages.
const currentPage = location.pathname.replace(/index\.html$/, '');

if (currentPage === '/' && location.hash === '#findings') {
  location.replace('/findings/');
}
if (currentPage === '/about/' && location.hash === '#contact') {
  location.replace('/contact/');
}

function sameOriginPath(url: string): string | undefined {
  try {
    const parsed = new URL(url, location.origin);
    return parsed.origin === location.origin ? parsed.pathname.replace(/index\.html$/, '') : undefined;
  } catch {
    return undefined;
  }
}

function runSite(): void {
  const items = Array.from(document.querySelectorAll<HTMLAnchorElement>('nav[aria-label="Main"] a'));
  type NavigationWithActivation = Window & {
    navigation?: { activation?: { from?: { url?: string } } };
  };
  const from = (window as NavigationWithActivation).navigation?.activation?.from?.url || document.referrer;
  const previous = from ? sameOriginPath(from) : undefined;
  if (previous !== undefined) {
    const before = items.findIndex(item => item.pathname.replace(/index\.html$/, '') === previous);
    const after = items.findIndex(item => item.hasAttribute('aria-current'));
    if (before >= 0 && after >= 0 && before !== after) {
      document.documentElement.dataset.switch = after > before ? 'forward' : 'back';
    }
  }

  document.querySelectorAll<HTMLElement>('.intro, .profile').forEach(followPointer);
}

function followPointer(panel: HTMLElement): void {
  const enabled = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
  function reset(): void {
    for (const key of ['--tilt', '--x', '--y', '--ridge']) panel.style.removeProperty(key);
  }

  panel.addEventListener('pointermove', (event: PointerEvent) => {
    if (!enabled.matches || event.pointerType === 'touch') return;
    const rect = panel.getBoundingClientRect();
    const x = 2 * (event.clientX - rect.left) / rect.width - 1;
    const y = 2 * (event.clientY - rect.top) / rect.height - 1;
    panel.style.setProperty('--tilt', (x * 6 + y * 4) + 'deg');
    panel.style.setProperty('--x', x * 7 + 'px');
    panel.style.setProperty('--y', y * 8 + 'px');
    panel.style.setProperty('--ridge', -x * 2 + '%');
  });
  panel.addEventListener('pointerleave', reset);
  panel.addEventListener('pointercancel', reset);
  enabled.addEventListener('change', reset);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', runSite);
} else {
  runSite();
}
