(() => {
  'use strict';

  const menu = document.getElementById('menu-toggle');
  const nav = document.getElementById('site-nav');
  const header = document.querySelector('.site-header');
  const narrow = matchMedia('(max-width: 720px)');
  const menuIsOpen = () => menu.getAttribute('aria-expanded') === 'true';
  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? '关闭导航菜单' : '打开导航菜单');
  }
  menu.addEventListener('click', () => setMenu(!menuIsOpen()));
  header.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !narrow.matches) return;
    setMenu(false);
    document.getElementById(link.hash.slice(1))?.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menuIsOpen()) return;
    event.preventDefault();
    setMenu(false);
    menu.focus();
  });
  document.addEventListener('click', event => {
    if (menuIsOpen() && !header.contains(event.target)) setMenu(false);
  });
  narrow.addEventListener('change', () => {
    const focusWasInNav = nav.contains(document.activeElement);
    setMenu(false);
    if (narrow.matches && focusWasInNav) menu.focus();
  });

  const pictures = [...document.querySelectorAll('.hero-image')];
  const controls = document.querySelector('.art-controls');
  let picture = 0;
  function showPicture(offset) {
    picture = (picture + offset + pictures.length) % pictures.length;
    pictures.forEach((image, i) => image.classList.toggle('is-active', i === picture));
    controls.querySelector('.art-title').textContent = pictures[picture].dataset.title;
    controls.querySelector('.art-count').textContent = `${picture + 1} / ${pictures.length}`;
  }
  const [previousPicture, nextPicture] = controls.querySelectorAll('button');
  previousPicture.addEventListener('click', () => showPicture(-1));
  nextPicture.addEventListener('click', () => showPicture(1));
  showPicture(0);
  controls.hidden = false;

  const tabList = document.querySelector('.preview-tabs');
  const scenes = [...tabList.querySelectorAll('[role="tab"]')].map(tab => ({
    tab,
    panel: document.getElementById(tab.getAttribute('aria-controls')),
  }));
  function selectScene(index, moveFocus = false) {
    scenes.forEach(({ tab, panel }, sceneIndex) => {
      const active = sceneIndex === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    });
    if (moveFocus) scenes[index].tab.focus();
  }
  scenes.forEach(({ tab, panel }, index) => {
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', () => selectScene(index));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % scenes.length;
      if (event.key === 'ArrowLeft') next = (index - 1 + scenes.length) % scenes.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = scenes.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      selectScene(next, true);
    });
  });
  selectScene(0);
  tabList.hidden = false;

  function openFaq(hash) {
    let id;
    try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
    const item = document.getElementById(id);
    if (!item?.matches('details.faq-item')) return;
    item.open = true;
    requestAnimationFrame(() => item.scrollIntoView({ block: 'start' }));
  }
  function followFragment() {
    if (location.hash === '#player') selectScene(1);
    else openFaq(location.hash);
  }
  document.querySelectorAll('a[href^="#faq-"]').forEach(link => {
    link.addEventListener('click', () => openFaq(link.hash));
  });
  window.addEventListener('hashchange', followFragment);
  followFragment();
  document.documentElement.classList.add('js');
})();
