(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const menu = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  const header = document.querySelector('.site-header');
  function closeMenu(restoreFocus = false) {
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', '打开导航菜单');
    if (restoreFocus) menu.focus();
  }
  menu.addEventListener('click', () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
  });
  nav.addEventListener('click', event => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') closeMenu(true);
  });
  document.addEventListener('click', event => {
    if (!header.contains(event.target) && menu.getAttribute('aria-expanded') === 'true') closeMenu();
  });
  const media = matchMedia('(min-width: 761px)');
  media.addEventListener('change', () => closeMenu());
  const tabs = Array.from(document.querySelectorAll('[data-preview]'));
  const title = document.getElementById('preview-title');
  const caption = document.getElementById('preview-caption');
  const descriptions = {
    library: ['收藏，各有归处', '把不同服务器的收藏放到同一个窗口。电影、剧集与音乐，按你的节奏慢慢发现。'],
    playback: ['沉浸，只需按下播放', '基于 libmpv 的播放体验，自由选择字幕与音轨。把画面调到舒服，把时间留给好故事。'],
    organize: ['订阅资源，追踪整理任务', '连接自己部署的 MoviePilot，搜索资源、管理订阅，并查看服务器端整理任务与历史。']
  };
  function selectTab(button, focus) {
    const selected = button.dataset.preview;
    tabs.forEach(tab => {
      const active = tab === button;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    document.querySelectorAll('[data-scene]').forEach(scene => { scene.hidden = scene.dataset.scene !== selected; });
    title.textContent = descriptions[selected][0];
    caption.textContent = descriptions[selected][1];
    if (focus) button.focus();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab, false));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) { event.preventDefault(); selectTab(tabs[next], true); }
    });
  });
  function openFaq(hash) {
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    const item = document.getElementById(id);
    if (item?.matches('details.faq-item')) {
      item.open = true;
      requestAnimationFrame(() => item.scrollIntoView({ block: 'start' }));
    }
  }
  document.querySelectorAll('a[href^="#faq-"]').forEach(link => { link.addEventListener('click', () => openFaq(link.hash)); });
  window.addEventListener('hashchange', () => openFaq(location.hash));
  openFaq(location.hash);
  window.__momokaReady = true;
})();
