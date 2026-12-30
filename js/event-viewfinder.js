// Event pages share the homepage footage, with a still for reduced motion and data saver.
(() => {
  'use strict';
  const header = document.querySelector('[data-head]');
  const banner = document.getElementById('banner');
  const video = banner.querySelector('.vf-video');
  const timecode = banner.querySelector('[data-tc]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const pad = n => String(n).padStart(2, '0');
  let inView = true;

  function updateHeader() {
    header.classList.toggle('solid', scrollY > 28 || banner.hidden);
  }
  function sync() {
    updateHeader();
    if (reduce.matches || connection?.saveData || document.hidden || banner.hidden || !inView) {
      video.pause();
      return;
    }
    if (!video.src) video.src = video.dataset.file;
    video.muted = true;
    if (video.paused) video.play().catch(() => {}); // Keep the poster if autoplay is unavailable.
  }

  video.addEventListener('timeupdate', () => {
    const frame = 17 + Math.floor(video.currentTime * 60);
    timecode.textContent = '00:12:' + pad(4 + Math.floor(frame / 60)) + ':' + pad(frame % 60);
  });
  window.addEventListener('scroll', updateHeader, { passive:true });
  window.addEventListener('hashchange', sync);
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener?.('change', sync);
  connection?.addEventListener?.('change', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    }).observe(banner);
  }
  sync();
})();
