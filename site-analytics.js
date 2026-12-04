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

  function recordLinkClick(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;

    const resource = resourceFor(link);
    const placement = placementFor(link);
    if (resource) {
      const name = `点击 · ${resourceLabels[resource]} · ${pageLabel} ${placementLabels[placement]}`;
      tracker.track(name, { page, resource, placement, event_type: 'resource_click' });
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
