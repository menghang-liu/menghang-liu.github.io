import { enableScrollFilm } from './motion.js';

const status = document.getElementById('status');
const fragment = location.hash.slice(1);
window.addEventListener('hashchange', () => location.reload());

async function unlock(secret) {
  const encoded = secret.replaceAll('-', '+').replaceAll('_', '/');
  const bytes = Uint8Array.from(atob(encoded + '='), x => x.charCodeAt(0));
  const key = await crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['decrypt']);
  async function read(file) {
    const response = await fetch('./' + file, {credentials: 'omit', referrerPolicy: 'no-referrer'});
    if (!response.ok) throw new Error('File unavailable');
    const bytes = new Uint8Array(await response.arrayBuffer());
    return crypto.subtle.decrypt({
      name: 'AES-GCM', iv: bytes.subarray(0, 12), additionalData: new TextEncoder().encode(file)
    }, key, bytes.subarray(12));
  }
  const data = JSON.parse(new TextDecoder().decode(await read('document.bin')));
  const view = new DOMParser().parseFromString(data.html, 'text/html');
  view.querySelector('noscript')?.remove();
  document.title = view.title;
  document.head.append(view.querySelector('style'));
  document.body.replaceChildren(...Array.from(view.body.childNodes));
  const assets = data.assets;
  const downloads = new Map();
  function asset(path) {
    if (!downloads.has(path)) {
      const {file, mime} = assets[path];
      const fetchURL = read(file).then(bytes => URL.createObjectURL(new Blob([bytes], {type: mime})));
      downloads.set(path, fetchURL.catch(error => { downloads.delete(path); throw error; }));
    }
    return downloads.get(path);
  }

  const activate = new Map();
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      activate.get(target)();
    }
  }, {rootMargin: '350px'});

  function prepare(element, work) {
    let busy = false, done = false, message;
    async function load() {
      if (busy || done) return;
      busy = true;
      try {
        await work();
        done = true;
        message?.remove();
      } catch {
        if (!message) {
          message = document.createElement('p');
          message.className = 'asset-message';
          message.setAttribute('role', 'status');
          const retry = document.createElement('button');
          retry.type = 'button';
          retry.textContent = 'Retry';
          retry.onclick = load;
          message.append('Media could not be loaded. ', retry);
          (element.closest('figure') || element).after(message);
        }
      } finally { busy = false; }
    }
    activate.set(element, load);
    if (observer) observer.observe(element);
    else load();
    return load;
  }

  for (const img of document.querySelectorAll('img[data-offline-src]')) {
    prepare(img, async () => {
      img.src = await asset(img.dataset.offlineSrc);
      const link = img.closest('a[data-offline-href]');
      if (link) link.href = img.src;
    });
  }
  for (const video of document.querySelectorAll('video')) {
    const source = video.querySelector('source[data-offline-src]');
    const load = prepare(video, async () => {
      const url = await asset(source.dataset.offlineSrc);
      source.src = url;
      video.load();
      for (const a of video.closest('figure')?.querySelectorAll('a[data-offline-href]') || []) a.href = url;
    });
    if (video.dataset.offlinePoster) {
      const picture = video.dataset.offlinePoster;
      const loadPoster = () => asset(picture).then(url => {video.poster = url;}).catch(() => {});
      if (observer) {
        activate.set(video, () => { loadPoster(); load(); });
      } else loadPoster();
    }
    video.addEventListener('pointerdown', load);
    video.addEventListener('focus', load);
  }

  for (const a of document.querySelectorAll('a[data-offline-href]')) {
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.href = '#open';
    a.addEventListener('click', async event => {
      if (a.protocol === 'blob:') return;
      event.preventDefault();
      const tab = window.open('about:blank', '_blank');
      if (tab) { tab.opener = null; tab.document.body.textContent = 'Loading media…'; }
      try {
        a.href = await asset(a.dataset.offlineHref);
        if (tab) tab.location.replace(a.href);
        else a.focus();
      } catch {
        if (tab) tab.document.body.textContent = 'Media could not be loaded. Close this tab and try again.';
      }
    });
  }
  // Section navigation keeps the complete invitation valid on a refresh.
  for (const a of document.querySelectorAll('a[href^="#"]:not([data-offline-href])')) {
    const target = document.getElementById(a.hash.slice(1));
    if (target) a.addEventListener('click', event => {
      event.preventDefault();
      target.scrollIntoView({block: 'start'});
    });
  }
  enableScrollFilm();
}

if (/^[A-Za-z0-9_-]{43}$/.test(fragment)) {
  status.textContent = 'Opening portfolio…';
  unlock(fragment).catch(() => {
    status.textContent = 'Unable to open the portfolio. Check your internet connection and reopen the complete invitation link.';
  });
}
