/** 注册同域 Service Worker；失败静默（旧浏览器 / 非 HTTPS）。 */
(function registerPwa() {
  if (!('serviceWorker' in navigator)) return;
  const scope =
    typeof window.BioAI?.siteBase === 'function'
      ? window.BioAI.siteBase()
      : (() => {
          const raw = document.documentElement?.dataset?.base || '/ai/';
          return raw.endsWith('/') ? raw : `${raw}/`;
        })();
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${scope}sw.js`, { scope }).catch(() => {});
  });
})();
