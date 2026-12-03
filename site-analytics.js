(() => {
  const tracker = window.umami;
  if (!tracker) return;

  const projectPath = '/zeta0-project';
  const page = location.pathname.startsWith(projectPath) ? 'project' : 'homepage';
  const resources = new Map([
    ['arxiv.org/abs/2611.29277', 'paper'],
    ['github.com/chenyizhi123/zeta0', 'code'],
    ['huggingface.co/datasets/sii-yizhi/zeta0-real-dataset', 'dataset'],
  ]);
  const exposed = new Set();

  function resourceFor(link) {
    const path = link.pathname.replace(/\/+$/, '');
    return resources.get((link.hostname + path).toLowerCase());
  }

  function placementFor(link) {
    if (link.id === 'reelProjectLink') return 'showcase';
    if (link.closest('#news')) return 'news';
    if (link.closest('#zeta0')) return 'publication';
    if (link.closest('.site-nav')) return 'navigation';
    if (link.closest('.cta-row')) return 'hero';
    if (link.closest('footer')) return 'footer';
    return 'other';
  }

  function recordExposure(data) {
    const key = data.resource + ':' + data.placement;
    if (exposed.has(key)) return;
    exposed.add(key);
    tracker.track('resource_exposure', data);
  }

  function recordLinkClick(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;

    const resource = resourceFor(link);
    const placement = placementFor(link);
    if (resource) {
      const data = { page, resource, placement };
      recordExposure(data);
      tracker.track('resource_click', data);
    } else if (page === 'homepage' && link.hostname === location.hostname &&
               link.pathname.replace(/\/+$/, '') === projectPath) {
      tracker.track('project_link_click', { placement });
    }
  }

  document.addEventListener('click', recordLinkClick);
  document.addEventListener('auxclick', recordLinkClick);

  if ('IntersectionObserver' in window) {
    const resourceLinks = Array.from(document.querySelectorAll('a[href]'))
      .filter(resourceFor);
    const observer = new IntersectionObserver(entries => {
      if (document.hidden) return;
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const resource = resourceFor(entry.target);
        if (resource) {
          recordExposure({ page, resource, placement: placementFor(entry.target) });
        }
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.5 });

    function observeVisiblePage() {
      if (document.hidden) {
        observer.disconnect();
        return;
      }
      for (const link of resourceLinks) {
        if (!exposed.has(resourceFor(link) + ':' + placementFor(link))) {
          observer.observe(link);
        }
      }
    }

    document.addEventListener('visibilitychange', observeVisiblePage);
    observeVisiblePage();
  }

  const copyBibtex = document.querySelector('#copyBibtexBtn');
  if (copyBibtex) {
    const copyObserver = new MutationObserver(changes => {
      if (copyBibtex.classList.contains('copied') &&
          changes.some(change => !change.oldValue?.split(/\s+/).includes('copied'))) {
        tracker.track('bibtex_copy');
      }
    });
    copyObserver.observe(copyBibtex, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }
})();
