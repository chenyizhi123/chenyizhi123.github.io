'use strict';

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const publicationNames = {
    zeta0: 'Zeta-0',
    geoalign: 'GeoAlign',
    hierkick: 'HierKick',
    unilab: 'UniLab',
    glad: 'GLAD',
    p3: 'P³',
    bejepa: 'BeJEPA',
    tamgen: 'TAMGen',
    partigen: 'PartiGen',
    a2cf: 'A2CF',
    daac: 'DAAC',
    makp: 'MAKP',
  };
  const sectionLabels = {
    '#about': '关于我',
    '#news': '最新动态',
    '#research': '研究成果',
    '#platforms': '机器人平台',
    '#projects': '系统项目',
    '#contact': '联系方式',
    '#wechat': '微信入口',
  };
  const mediaLabels = { video: '演示视频', diagram: '方法图', photo: '真机照片' };

  function trackHomeAction(action, eventType, data = {}) {
    window.umami?.track(`${action} · 主页`, { page: 'homepage', event_type: eventType, ...data });
  }

  function trackHomeLink(event) {
    if (event.defaultPrevented || (event.type === 'auxclick' && event.button !== 1)) return;
    const link = event.target?.closest?.('a[href]');
    if (!link) return;

    const { hostname, pathname, hash, protocol } = link;
    if (hostname === 'scholar.google.com' && pathname === '/citations') {
      return trackHomeAction('点击 · Google Scholar', 'homepage_scholar_click');
    }
    if (hostname === 'github.com' && pathname.replace(/\/+$/, '').toLowerCase() === '/chenyizhi123') {
      return trackHomeAction('点击 · GitHub 个人主页', 'homepage_github_click');
    }
    if (protocol === 'mailto:') {
      return trackHomeAction('点击 · 联系邮箱', 'homepage_email_link_click');
    }
    if (link.closest('#wechat') && link.hasAttribute('download')) {
      return trackHomeAction('下载 · 微信二维码', 'homepage_wechat_qr_download');
    }

    const card = link.closest('.pub-card');
    const paper = publicationNames[card?.id];
    if (paper && card.id !== 'zeta0' && link.matches('.pub-title a, .pub-links a, .row-title a, .row-links a')) {
      const kind = link.classList.contains('plink-accent') ? '项目页'
        : hostname === 'github.com' ? '代码'
        : hostname === 'arxiv.org' || hostname === 'doi.org' || hostname === 'openreview.net' ? '论文'
        : '相关链接';
      return trackHomeAction(`点击 · ${paper} ${kind}`, 'homepage_publication_link', { paper, kind });
    }

    if (hostname === location.hostname && pathname === location.pathname && hash) {
      const section = sectionLabels[hash];
      const paperCard = publicationNames[hash.slice(1)];
      if (section) return trackHomeAction(`点击 · ${section}`, 'homepage_section_click', { section });
      if (paperCard) return trackHomeAction(`打开 · ${paperCard} 论文卡片`, 'homepage_publication_navigation', { paper: paperCard });
    }
  }

  document.addEventListener('click', trackHomeLink);
  document.addEventListener('auxclick', trackHomeLink);

  // Year
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Toast helper
  const toastEl = $('#toast');
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  // Copy email buttons
  $$('[data-copy-email]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const addr = btn.dataset.copyEmail;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(addr).then(() => {
          showToast(`Copied ${addr}`);
          trackHomeAction('复制 · 联系邮箱', 'homepage_email_copy');
        }).catch(() => showToast(addr));
      } else {
        showToast(addr);
      }
    });
  });

  // ------------------------------------------------------------------------
  // 1. Mobile Navigation Drawer + Scroll-spy Top Navigation
  // ------------------------------------------------------------------------
  const mobileBtn = $('#mobileMenuBtn');
  const mobileNav = $('#mobileNav');
  function closeMobileMenu() {
    if (!mobileBtn || !mobileNav) return;
    mobileNav.hidden = true;
    mobileBtn.setAttribute('aria-expanded', 'false');
  }
  if (mobileBtn && mobileNav) {
    mobileBtn.addEventListener('click', () => {
      const nextOpen = mobileNav.hidden;
      mobileNav.hidden = !nextOpen;
      mobileBtn.setAttribute('aria-expanded', String(nextOpen));
    });
    $$('a', mobileNav).forEach((a) => a.addEventListener('click', closeMobileMenu));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mobileNav.hidden) closeMobileMenu();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 780 && !mobileNav.hidden) closeMobileMenu();
    });
  }

  const navLinks = $$('.nav-links a');
  const sections = navLinks.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  let scrollQueued = false;

  function updateActiveNav() {
    let current = sections[0];
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top <= 120) current = sec;
    }
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 16) {
      current = sections[sections.length - 1];
    }
    for (const link of navLinks) {
      const active = Boolean(current && link.hash === '#' + current.id);
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    scrollQueued = false;
  }
  window.addEventListener('scroll', () => {
    if (!scrollQueued) {
      scrollQueued = true;
      requestAnimationFrame(updateActiveNav);
    }
  }, { passive: true });
  window.addEventListener('resize', updateActiveNav);
  updateActiveNav();

  // ------------------------------------------------------------------------
  // 2. Publication Card Media Switchers (Demo Video / Photo <-> Architecture)
  // ------------------------------------------------------------------------
  $$('[data-media-switcher]').forEach((box) => {
    const panes = $$('[data-pane]', box);
    const btns = $$('[data-switch]', box);
    btns.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const target = btn.dataset.switch;
        const paper = publicationNames[box.closest('.pub-card')?.id];
        const media = mediaLabels[target];
        if (paper && media) trackHomeAction(`切换 · ${paper} ${media}`, 'homepage_publication_media', { paper, media });
        btns.forEach((b) => b.classList.toggle('active', b === btn));
        panes.forEach((pane) => {
          const isActive = pane.dataset.pane === target;
          pane.classList.toggle('active', isActive);
          const v = $('video', pane);
          if (v) {
            if (isActive) v.play().catch(() => {});
            else v.pause();
          }
        });
      });
    });
  });

  // ------------------------------------------------------------------------
  // 3. Viewport-aware Autoplay (pauses offscreen videos smoothly)
  // ------------------------------------------------------------------------
  const autoVideos = $$('.auto-vis-video');
  if ('IntersectionObserver' in window) {
    const vidObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const v = entry.target;
        const pane = v.closest('[data-pane]');
        const paneActive = !pane || pane.classList.contains('active');
        if (entry.isIntersecting && paneActive) {
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      }
    }, { threshold: 0.25 });

    autoVideos.forEach((v) => vidObserver.observe(v));
  }

  // ------------------------------------------------------------------------
  // 4. Minimalist Topic Filter
  // ------------------------------------------------------------------------
  const explorer = $('#publicationExplorer');
  const cards = $$('.pub-card');
  const filterSummary = $('#filterSummary');
  let activeTopic = 'all';

  function applyFilters() {
    if (!explorer) return;
    let visible = 0;

    for (const card of cards) {
      const topics = (card.dataset.topics || '').split(/\s+/);
      const show = activeTopic === 'all' || topics.includes(activeTopic);
      card.hidden = !show;
      if (show) visible++;
    }

    $$('.group-bar').forEach((bar) => {
      const container = bar.nextElementSibling;
      const count = $$('.pub-card', container).filter((c) => !c.hidden).length;
      bar.hidden = container.hidden = count === 0;
      const badge = $('.group-count', bar);
      if (badge) badge.textContent = `${count} ${count === 1 ? 'paper' : 'papers'}`;
    });

    $$('[data-topic-filter]').forEach((b) => {
      const on = b.dataset.topicFilter === activeTopic;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    if (filterSummary) {
      filterSummary.textContent = activeTopic === 'all'
        ? `${cards.length} publications`
        : `Showing ${visible} of ${cards.length}`;
    }
  }

  if (explorer) {
    $$('[data-topic-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        activeTopic = b.dataset.topicFilter;
        applyFilters();
      });
    });
    applyFilters();
  }

  // Reveal & highlight target publication when jumping from News
  function revealAnchor(hash) {
    if (!hash || hash.length < 2) return;
    const card = cards.find((c) => '#' + c.id === hash);
    if (!card) return;
    if (card.hidden) {
      activeTopic = 'all';
      applyFilters();
    }
    card.classList.remove('is-flash');
    void card.offsetWidth;
    card.classList.add('is-flash');
    setTimeout(() => card.classList.remove('is-flash'), 1600);
  }
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (link) revealAnchor(link.hash);
  });
  window.addEventListener('hashchange', () => revealAnchor(location.hash));

  // ------------------------------------------------------------------------
  // 5. Zoomable Pan/Drag Figure Lightbox
  // ------------------------------------------------------------------------
  const dialog = $('.figure-dialog');
  let returnFocus = null;
  if (dialog && typeof dialog.showModal === 'function') {
    const img = $('img', dialog);
    const title = $('h2', dialog);
    const original = $('.original-link', dialog);
    const viewport = $('.dialog-image-area', dialog);
    const stage = $('.image-stage', dialog);
    const zoomIn = $('.zoom-in', dialog);
    const zoomOut = $('.zoom-out', dialog);
    const zoomValue = $('.zoom-value', dialog);
    let scale = 1;
    let drag = null;

    function renderZoom(next = scale) {
      if (!dialog.open || !img.naturalWidth) return;
      scale = Math.max(1, Math.min(4, next));
      const w = viewport.clientWidth;
      const h = viewport.clientHeight;
      const fit = Math.min((w - 32) / img.naturalWidth, (h - 32) / img.naturalHeight, 1);
      const width = Math.round(img.naturalWidth * fit * scale);
      const height = Math.round(img.naturalHeight * fit * scale);
      const x = (viewport.scrollLeft + w / 2) / Math.max(stage.offsetWidth, 1);
      const y = (viewport.scrollTop + h / 2) / Math.max(stage.offsetHeight, 1);
      img.style.width = `${width}px`;
      img.style.height = `${height}px`;
      stage.style.width = `${Math.max(w, width + 32)}px`;
      stage.style.height = `${Math.max(h, height + 32)}px`;
      viewport.scrollLeft = scale === 1 ? 0 : x * stage.offsetWidth - w / 2;
      viewport.scrollTop = scale === 1 ? 0 : y * stage.offsetHeight - h / 2;
      zoomValue.textContent = `${Math.round(scale * 100)}%`;
      zoomIn.disabled = scale >= 4;
      zoomOut.disabled = scale <= 1;
      viewport.classList.toggle('is-zoomed', scale > 1);
    }

    const resetZoom = () => renderZoom(1);
    zoomIn.addEventListener('click', () => renderZoom(scale + 0.5));
    zoomOut.addEventListener('click', () => renderZoom(scale - 0.5));
    $('.zoom-fit', dialog).addEventListener('click', resetZoom);
    img.addEventListener('load', resetZoom);

    dialog.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (['+', '=', '-', '0'].includes(e.key)) {
        e.preventDefault();
        renderZoom(e.key === '0' ? 1 : scale + (e.key === '-' ? -0.5 : 0.5));
      }
    });

    viewport.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0 || scale <= 1) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
      viewport.setPointerCapture(e.pointerId);
      viewport.classList.add('is-dragging');
      e.preventDefault();
    });
    viewport.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      viewport.scrollLeft = drag.left - (e.clientX - drag.x);
      viewport.scrollTop = drag.top - (e.clientY - drag.y);
    });
    const endDrag = () => { drag = null; viewport.classList.remove('is-dragging'); };
    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('lostpointercapture', endDrag);
    new ResizeObserver(() => renderZoom()).observe(viewport);

    $$('[data-figure]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        returnFocus = link;
        img.src = link.href;
        img.alt = $('img', link)?.alt || '';
        title.textContent = link.dataset.caption || 'Figure preview';
        original.href = link.dataset.orig || link.href;
        dialog.showModal();
        resetZoom();
        const paper = publicationNames[link.closest('.pub-card')?.id];
        if (link.closest('#wechat')) {
          trackHomeAction('打开 · 微信二维码', 'homepage_wechat_qr_open');
        } else if (paper) {
          const media = mediaLabels[link.dataset.pane] || '图片';
          trackHomeAction(`放大 · ${paper} ${media}`, 'homepage_publication_figure', { paper, media });
        }
      });
    });

    $('.dialog-close', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      endDrag();
      if (returnFocus) returnFocus.focus({ preventScroll: true });
    });
  }
})();
