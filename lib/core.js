/**
 * 浏览器端最小核心工具：siteBase / resolveAssetUrl / escapeHtml / externalRel。
 * 由布局静态加载（见 src/layouts/*），window.BioAI 命名空间；lib/fetch-json.js 在其上扩展。
 */
(function () {
  function siteBase() {
    const raw = document.documentElement?.dataset?.base || '/ai/';
    return raw.endsWith('/') ? raw : `${raw}/`;
  }

  /** 相对 data-base 的资源路径 → 绝对路径；绝对/协议/锚点/data URI 原样返回 */
  function resolveAssetUrl(path) {
    const p = String(path || '');
    if (
      /^(https?:)?\/\//i.test(p) ||
      p.startsWith('/') ||
      p.startsWith('#') ||
      p.startsWith('data:') ||
      p.startsWith('mailto:')
    ) {
      return p;
    }
    return `${siteBase()}${p.replace(/^\//, '')}`;
  }

  function escapeHtml(s) {
    const d = document.createElement('div');
    d.textContent = s == null ? '' : String(s);
    return d.innerHTML;
  }

  function externalRel() {
    return 'noopener noreferrer';
  }

  const BioAI = (window.BioAI = window.BioAI || {});
  BioAI.siteBase = siteBase;
  BioAI.resolveAssetUrl = resolveAssetUrl;
  BioAI.escapeHtml = escapeHtml;
  BioAI.externalRel = externalRel;
})();
