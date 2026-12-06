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
        : hostname === 'arxiv.org' || hostname === 'doi.org' ? '论文'
        : '相关链接';
      return trackHomeAction(`点击 · ${paper} ${kind}`, 'homepage_publication_link', { paper, kind });
    }

    if (link.id === 'reelProjectLink' && pathname.replace(/\/+$/, '') !== '/zeta0-project') {
      const label = REEL_CLIPS[reelIdx].analyticsLabel;
      return trackHomeAction(`点击 · ${label} 项目页`, 'homepage_demo_project', { demo: label });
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
      if (window.innerWidth > 820 && !mobileNav.hidden) closeMobileMenu();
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
  // 2. Hero Interactive Live Robot Reel (5 real-hardware & sim clips)
  // ------------------------------------------------------------------------
  const REEL_CLIPS = [
    {
      src: 'assets/videos/zeta0_tidy_720p.mp4',
      poster: 'assets/videos/zeta0_tidy_poster.jpg',
      analyticsLabel: 'Zeta-0 场景整理',
      badgeHtml: '&zeta;<sub>0</sub> &middot; Unitree G1 Autonomous Rollout',
      caption: 'Continuous 5-stage scene tidying on a physical Unitree G1 with joint scene-and-body foresight.',
      link: 'https://chenyizhi123.github.io/zeta0-project/',
      linkHtml: '&zeta;<sub>0</sub> <span class="reel-link-word">Project</span> &#8599;'
    },
    {
      src: 'assets/videos/zeta0_hair_720p.mp4',
      poster: 'assets/videos/zeta0_hair_poster.jpg',
      analyticsLabel: 'Zeta-0 吹头发',
      badgeHtml: '&zeta;<sub>0</sub> &middot; Human-Robot Interaction (G1)',
      caption: 'Closed-loop hair drying near a person with sustained dual-arm coordination (10/10 trials).',
      link: 'https://chenyizhi123.github.io/zeta0-project/',
      linkHtml: '&zeta;<sub>0</sub> <span class="reel-link-word">Project</span> &#8599;'
    },
    {
      src: 'assets/videos/zeta0_sim_720p.mp4',
      poster: 'assets/videos/zeta0_sim_poster.jpg',
      analyticsLabel: 'Zeta-0 七任务仿真',
      badgeHtml: '&zeta;<sub>0</sub> &middot; HumanoidArena 7-Task Policy',
      caption: 'One shared World Action Model achieves 79.5% mean success across all seven HumanoidArena tasks.',
      link: 'https://chenyizhi123.github.io/zeta0-project/',
      linkHtml: '&zeta;<sub>0</sub> <span class="reel-link-word">Project</span> &#8599;'
    },
    {
      src: 'assets/geoalign-real-robot.mp4',
      poster: 'assets/geoalign-real-robot.jpg',
      analyticsLabel: 'GeoAlign 真机演示',
      badgeHtml: 'GeoAlign &middot; ALOHA (CoRL 2026)',
      caption: 'State-guided spatial alignment brings fine-grained 3D geometry into real-world VLA manipulation.',
      link: 'https://chenyizhi123.github.io/geoalign-project/',
      linkHtml: 'GeoAlign &#8599;'
    },
    {
      src: 'assets/unilab-sharpa.mp4',
      poster: 'assets/unilab-sharpa.jpg',
      analyticsLabel: 'UniLab 训练演示',
      badgeHtml: 'UniLab &middot; Heterogeneous RL (CoRL 2026)',
      caption: 'Decoupling CPU physics simulation and GPU policy learning for scalable cross-platform robot RL.',
      link: 'https://unilabsim.github.io/',
      linkHtml: 'UniLab &#8599;'
    }
  ];

  const reelVideo = $('#reelVideo');
  const reelStage = $('#reelStage');
  const reelBadgeText = $('#reelBadgeText');
  const reelCaption = $('#reelCaption');
  const reelProjectLink = $('#reelProjectLink');
  const reelProgressFill = $('#reelProgressFill');
  const reelPlayPause = $('#reelPlayPause');
  const reelTabs = $$('.reel-tab');
  let reelIdx = 0;
  let reelUserPaused = false;

  function syncReelIcon() {
    if (!reelPlayPause || !reelVideo) return;
    reelPlayPause.classList.toggle('is-paused', reelVideo.paused);
  }

  function loadReelClip(idx, autoplay = true) {
    reelIdx = (idx + REEL_CLIPS.length) % REEL_CLIPS.length;
    const clip = REEL_CLIPS[reelIdx];
    reelTabs.forEach((t, i) => {
      const active = i === reelIdx;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', String(active));
    });
    if (reelBadgeText) reelBadgeText.innerHTML = clip.badgeHtml;
    if (reelCaption) reelCaption.textContent = clip.caption;
    if (reelProjectLink) {
      reelProjectLink.href = clip.link;
      reelProjectLink.innerHTML = clip.linkHtml;
    }
    if (reelProgressFill) reelProgressFill.style.width = '0%';
    if (reelVideo) {
      reelVideo.pause();
      reelVideo.src = clip.src;
      reelVideo.poster = clip.poster;
      reelVideo.load();
      if (autoplay && !reelUserPaused) {
        reelVideo.play().catch(() => {});
      }
      syncReelIcon();
    }
  }

  if (reelVideo) {
    reelTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        reelUserPaused = false;
        loadReelClip(Number(btn.dataset.reelIdx), true);
        const demo = REEL_CLIPS[reelIdx].analyticsLabel;
        trackHomeAction(`选择演示 · ${demo}`, 'homepage_demo_select', { demo });
      });
    });

    reelVideo.addEventListener('timeupdate', () => {
      if (reelVideo.duration && reelProgressFill) {
        reelProgressFill.style.width = `${(reelVideo.currentTime / reelVideo.duration) * 100}%`;
      }
    });

    reelVideo.addEventListener('ended', () => {
      loadReelClip(reelIdx + 1, true);
    });

    reelVideo.addEventListener('play', syncReelIcon);
    reelVideo.addEventListener('pause', syncReelIcon);

    const toggleReel = () => {
      const paused = reelVideo.paused;
      if (paused) {
        reelUserPaused = false;
        reelVideo.play().catch(() => {});
      } else {
        reelUserPaused = true;
        reelVideo.pause();
      }
      syncReelIcon();
      const demo = REEL_CLIPS[reelIdx].analyticsLabel;
      trackHomeAction(`${paused ? '点击播放' : '点击暂停'} · ${demo}`, 'homepage_demo_control', { demo });
    };

    if (reelPlayPause) {
      reelPlayPause.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleReel();
      });
    }
    if (reelStage) {
      reelStage.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        toggleReel();
      });
    }
  }

  // ------------------------------------------------------------------------
  // 3. Publication Card Media Switchers (Live Demo Video <-> Architecture)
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
  // 4. Viewport-aware Autoplay (pauses offscreen videos smoothly)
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
    }, { threshold: 0.2 });

    autoVideos.forEach((v) => vidObserver.observe(v));

    if (reelVideo) {
      const reelObs = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !reelUserPaused) reelVideo.play().catch(() => {});
          else reelVideo.pause();
        }
      }, { threshold: 0.15 });
      reelObs.observe(reelVideo);
    }
  }

  // ------------------------------------------------------------------------
  // 5. Research Explorer (Topic + Status + Instant Search)
  // ------------------------------------------------------------------------
  const explorer = $('#publicationExplorer');
  const paperSearch = $('#paper-search');
  const cards = $$('.pub-card');
  const filterSummary = $('#filterSummary');
  const explorerDesc = $('#explorerDesc');
  const resetBtn = $('#resetResearch');
  const clearBtn = $('#clearResearch');
  const emptyState = $('#researchEmpty');
  const normalizeText = (s) => (s || '').normalize('NFKC').toLowerCase().trim();

  let activeTopic = 'all';
  let activeStatus = 'all';

  const TOPIC_DESCS = {
    all: 'Explore connections across world action models, geometry-aware VLA policies, and whole-body robot control.',
    vla: 'Humanoid World Action Models, state-guided spatial alignment, and perception-driven policies.',
    locomotion: 'Whole-body humanoid control, perceptive terrain walking, and resilient legged locomotion.',
    rl: 'Hierarchical RL, stochastic latent policies, assistive curricula, and heterogeneous training systems.'
  };

  function applyFilters() {
    if (!explorer) return;
    const q = normalizeText(paperSearch ? paperSearch.value : '');
    let visible = 0;

    for (const card of cards) {
      const topics = (card.dataset.topics || '').split(/\s+/);
      const status = card.dataset.status || 'accepted';
      const topicOk = activeTopic === 'all' || topics.includes(activeTopic);
      const statusOk = activeStatus === 'all' || activeStatus === status;
      const hay = normalizeText(card.textContent + ' ' + (card.dataset.keywords || ''));
      const queryOk = !q || hay.includes(q);
      const show = topicOk && statusOk && queryOk;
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
    $$('[data-status-filter]').forEach((b) => {
      const on = b.dataset.statusFilter === activeStatus;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });

    if (explorerDesc) explorerDesc.textContent = TOPIC_DESCS[activeTopic] || TOPIC_DESCS.all;
    if (filterSummary) filterSummary.textContent = `Showing ${visible} of ${cards.length} publications`;
    if (resetBtn) resetBtn.hidden = (activeTopic === 'all' && activeStatus === 'all' && !q);
    if (emptyState) emptyState.hidden = visible !== 0;
  }

  function resetFilters() {
    activeTopic = 'all';
    activeStatus = 'all';
    if (paperSearch) paperSearch.value = '';
    applyFilters();
  }

  if (explorer) {
    $$('[data-topic-filter]').forEach((b) => b.addEventListener('click', () => { activeTopic = b.dataset.topicFilter; applyFilters(); }));
    $$('[data-status-filter]').forEach((b) => b.addEventListener('click', () => { activeStatus = b.dataset.statusFilter; applyFilters(); }));
    if (paperSearch) paperSearch.addEventListener('input', applyFilters);
    if (resetBtn) resetBtn.addEventListener('click', resetFilters);
    if (clearBtn) clearBtn.addEventListener('click', resetFilters);
    applyFilters();
  }

  // Reveal & highlight target publication when jumping from News or Cmd+K
  function revealAnchor(hash) {
    if (!hash || hash.length < 2) return;
    const card = cards.find((c) => '#' + c.id === hash);
    if (!card) return;
    if (card.hidden) resetFilters();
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
  // 6. Zoomable Pan/Drag Figure Lightbox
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

  // ------------------------------------------------------------------------
  // 7. Quick Navigation Command Palette (Cmd+K / Ctrl+K)
  // ------------------------------------------------------------------------
  const cmdDialog = $('.command-dialog');
  const cmdTrigger = $('.command-trigger');
  if (cmdDialog && typeof cmdDialog.showModal === 'function' && cmdTrigger) {
    const input = $('input', cmdDialog);
    const results = $('.command-results', cmdDialog);
    const entries = [
      ...navLinks.map((l) => ({ label: l.textContent.trim(), href: l.hash, kind: 'Section', keywords: l.textContent })),
      ...cards.map((c) => {
        const strongTitle = $('.row-title strong', c);
        const flagshipLink = $('.pub-title a', c);
        let label = c.id;
        if (c.id === 'zeta0') label = 'ζ₀ (Zeta0)';
        else if (strongTitle) label = strongTitle.textContent.replace(/:$/, '').trim();
        else if (flagshipLink && flagshipLink.firstChild) label = flagshipLink.firstChild.textContent.trim();
        return { label, href: '#' + c.id, kind: 'Publication', keywords: c.textContent + ' ' + (c.dataset.keywords || '') };
      })
    ];
    let prevFocus = null;
    let linksRendered = [];

    function renderCmds() {
      const q = normalizeText(input.value);
      results.replaceChildren();
      linksRendered = [];
      for (const item of entries.filter((e) => normalizeText(e.label + ' ' + e.keywords).includes(q))) {
        const a = document.createElement('a');
        a.href = item.href;
        a.append(document.createTextNode(item.label));
        const tag = document.createElement('span');
        tag.textContent = `${item.kind} ↗`;
        a.append(tag);
        a.addEventListener('click', () => {
          revealAnchor(item.href);
          cmdDialog.close();
        });
        results.append(a);
        linksRendered.push(a);
      }
      $('.command-empty', cmdDialog).hidden = linksRendered.length !== 0;
    }

    function openCmd() {
      if (cmdDialog.open) { cmdDialog.close(); return; }
      if (dialog?.open) dialog.close();
      closeMobileMenu();
      prevFocus = document.activeElement;
      input.value = '';
      renderCmds();
      cmdDialog.showModal();
      input.focus();
    }

    const kbd = $('kbd', cmdTrigger);
    if (kbd) kbd.textContent = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';
    cmdTrigger.addEventListener('click', openCmd);
    $('.command-close', cmdDialog).addEventListener('click', () => cmdDialog.close());
    input.addEventListener('input', renderCmds);

    cmdDialog.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); cmdDialog.close(); return; }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && linksRendered.length) {
        e.preventDefault();
        const idx = linksRendered.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown'
          ? (idx + 1) % linksRendered.length
          : (idx < 0 ? linksRendered.length - 1 : (idx - 1 + linksRendered.length) % linksRendered.length);
        linksRendered[next].focus();
      } else if (e.key === 'Enter' && e.target === input && linksRendered.length) {
        e.preventDefault();
        linksRendered[0].click();
      }
    });

    cmdDialog.addEventListener('click', (e) => {
      if (e.target !== cmdDialog) return;
      const r = cmdDialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cmdDialog.close();
    });
    cmdDialog.addEventListener('close', () => {
      if (prevFocus?.isConnected) prevFocus.focus({ preventScroll: true });
    });

    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openCmd();
      } else if (
        e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey &&
        !cmdDialog.open && !dialog?.open &&
        !e.target.closest('input,textarea,[contenteditable=true]')
      ) {
        e.preventDefault();
        if (paperSearch) {
          paperSearch.scrollIntoView({ block: 'center' });
          paperSearch.focus({ preventScroll: true });
        }
      }
    });
  }
})();
