/**
 * 浏览器运行时核心：siteBase / resolveAssetUrl / escapeHtml
 * 布局须最先加载；其它 lib 与页面脚本经 window.BioAI 复用。
 */
(function initBioAiCore() {
  window.BioAI = window.BioAI || {};

  function siteBase() {
    const raw = document.documentElement.dataset.base || '/ai/';
    return raw.endsWith('/') ? raw : `${raw}/`;
  }

  function resolveAssetUrl(path) {
    if (/^https?:\/\//i.test(path) || String(path).startsWith('data:')) return path;
    return `${siteBase()}${String(path).replace(/^\//, '')}`;
  }

  function escapeHtml(s) {
    const d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }

  window.BioAI.siteBase = siteBase;
  window.BioAI.resolveAssetUrl = resolveAssetUrl;
  window.BioAI.escapeHtml = escapeHtml;
})();
