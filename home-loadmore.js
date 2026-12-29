// Home page: on phones, Latest articles shows four stories and a
// "Load more articles" button that reveals the other four.
// Desktop always shows all eight.
document.addEventListener('click', function (e) {
  if (!e.target.closest || !e.target.closest('[data-loadmore]')) return;
  document.documentElement.classList.add('hm-latest-all');
  try { if (window.gtag) window.gtag('event', 'load_more_articles'); } catch (err) {}
});
