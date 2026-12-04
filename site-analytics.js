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
  const pageLabel = page === 'project' ? 'Zeta-0' : '主页';
  const resourceLabels = {
    paper: 'arXiv 论文',
    code: 'GitHub 代码',
    dataset: 'HF 数据集',
  };
  const placementLabels = {
    showcase: '演示区',
    news: '新闻栏',
    publication: '论文卡片',
    navigation: '导航栏',
    hero: '首屏',
    footer: '页脚',
    other: '其他位置',
  };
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

  function trackResource(eventType, data) {
    const action = eventType === 'resource_click' ? '点击' : '曝光';
    const name = `${action} · ${resourceLabels[data.resource]} · ${pageLabel} ${placementLabels[data.placement]}`;
    tracker.track(name, { ...data, event_type: eventType });
  }

  function recordExposure(data) {
    const key = data.resource + ':' + data.placement;
    if (exposed.has(key)) return;
    exposed.add(key);
    trackResource('resource_exposure', data);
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
      trackResource('resource_click', data);
    } else if (page === 'homepage' && link.hostname === location.hostname &&
               link.pathname.replace(/\/+$/, '') === projectPath) {
      tracker.track(`点击 · Zeta-0 项目页 · 主页 ${placementLabels[placement]}`, {
        placement,
        event_type: 'project_link_click',
      });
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
        tracker.track('复制 · BibTeX · Zeta-0', { event_type: 'bibtex_copy' });
      }
    });
    copyObserver.observe(copyBibtex, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  }
})();
