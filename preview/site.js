// Closes the phone menu after a choice, underlines the tab for the section on screen,
// and brightens the vision statement word by word as it scrolls into view.
const menu = document.querySelector('.menu');
document.addEventListener('click', e => {
  if (!e.target.closest('.menu summary')) menu.open = false;
  // browsers can ignore a second tab clicked while the page is still scrolling to the first, so ask again
  const link = e.target.closest('a[href*="#"]');
  if (link && link.pathname === location.pathname) setTimeout(() => document.getElementById(link.hash.slice(1))?.scrollIntoView());
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
});

if (document.getElementById('home')) {
  const sections = [...document.querySelectorAll('[data-tab]')];
  const tabs = document.querySelectorAll('.top li a');
  const vision = document.querySelector('.vision');
  let words = [];
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    words = vision.textContent.split(' ').map(w => Object.assign(document.createElement('span'), { textContent: w }));
    vision.replaceChildren(...words.flatMap(w => [w, ' ']));
    vision.classList.add('dim');
  }

  let queued = false;
  const update = () => {
    queued = false;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const now = atEnd ? sections.at(-1) : sections.filter(s => s.getBoundingClientRect().top <= innerHeight * 0.4).pop() ?? sections[0];
    for (const a of tabs) {
      if (a.hash === `#${now.dataset.tab}`) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    }
    // starts as the statement enters the lower part of the screen, done before it reaches the middle
    const done = (0.85 - vision.getBoundingClientRect().top / innerHeight) / 0.4;
    words.forEach((w, i) => w.classList.toggle('on', done * words.length > i));
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  update();
}
