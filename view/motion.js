export function enableScrollFilm() {
  const section = document.getElementById('glasses-preview');
  const film = document.getElementById('glasses-film');
  const stage = document.getElementById('glasses-stage');
  const modeButton = document.getElementById('glasses-playback');
  if (!section || !film || !stage) return;

  let queued = false;
  let manual = false;
  const frameRate = 30;

  function progress() {
    const distance = Math.max(1, section.offsetHeight - stage.offsetHeight);
    return Math.min(1, Math.max(0, (16 - section.getBoundingClientRect().top) / distance));
  }

  function sync() {
    queued = false;
    if (manual) return;
    const position = progress();
    section.style.setProperty('--scroll-progress', String(position));
    if (!Number.isFinite(film.duration) || film.duration <= 0 || film.readyState < 1 || film.seeking) return;
    const lastFrame = Math.max(0, film.duration - 1 / frameRate);
    const time = position * lastFrame;
    if (Math.abs(film.currentTime - time) > 1 / (frameRate * 2)) film.currentTime = time;
  }

  function schedule() {
    if (queued || manual) return;
    queued = true;
    window.requestAnimationFrame(sync);
  }

  function applyMode() {
    section.dataset.motion = manual ? 'manual' : 'scroll';
    film.controls = manual;
    film.tabIndex = manual ? 0 : -1;
    film.pause();
    if (modeButton) {
      modeButton.textContent = manual ? 'Scroll animation' : 'Play video';
      modeButton.setAttribute('aria-pressed', String(manual));
    }
    if (!manual) schedule();
  }

  if (modeButton) modeButton.addEventListener('click', () => {
    manual = !manual;
    applyMode();
    window.scrollTo({top: Math.max(0, window.scrollY + section.getBoundingClientRect().top - 16), behavior: 'auto'});
    if (manual) {
      film.currentTime = 0;
      const playing = film.play();
      if (playing && typeof playing.catch === 'function') playing.catch(() => {});
    } else {
      schedule();
    }
  });

  window.addEventListener('scroll', schedule, {passive: true});
  window.addEventListener('resize', schedule, {passive: true});
  window.addEventListener('pageshow', schedule);
  film.addEventListener('loadedmetadata', schedule);
  film.addEventListener('loadeddata', schedule);
  film.addEventListener('seeked', schedule);
  applyMode();
}
