if (['pocketseven.com', 'www.pocketseven.com'].includes(location.hostname) && 'serviceWorker' in navigator) {
  const worker = new URL('sw.js', document.currentScript.src);
  navigator.serviceWorker.register(worker, { updateViaCache: 'none' }).catch(() => {});
}
