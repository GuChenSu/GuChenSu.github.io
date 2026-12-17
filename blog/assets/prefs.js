/**
 * prefs.js —— 站点偏好：主题三态 + 顶栏/正文自定义底色
 *
 * 这个文件必须放在 <head>、app.css 之前同步执行：自定义底色要在首屏绘制前
 * 就写进 :root 的 CSS 变量，否则会先看到默认色再跳成自定义色（闪一下）。
 *
 * 界面上不再有独立弹层：所有外观设置都在「设置」页（#/settings）里，
 * 这里只负责存、取、立即应用，以及给设置页提供取值/换算的小工具。
 *
 * 存储：localStorage["blog.prefs"] = { light:{shell,content}, dark:{shell,content} }
 * 按主题分开存，是因为同一个颜色在浅色/深色下往往需要不同的值。
 */
const Prefs = (function () {
  const KEY = 'blog.prefs';

  function all() {
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) {
      return {};
    }
  }

  function save(o) {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) {}
  }

  function themeMode() {
    if (typeof Theme === 'undefined') return 'auto';
    return Theme.current();
  }

  function resolvedTheme() {
    if (typeof Theme === 'undefined') return 'light';
    return Theme.resolved(Theme.current());
  }

  function get(themeKey, slot) {
    const g = all()[themeKey] || {};
    return g[slot] || '';
  }

  function set(themeKey, slot, hex) {
    const o = all();
    o[themeKey] = o[themeKey] || {};
    if (hex) o[themeKey][slot] = hex;
    else delete o[themeKey][slot];
    save(o);
    apply();
  }

  function reset(themeKey) {
    const o = all();
    delete o[themeKey];
    save(o);
    apply();
  }

  function apply() {
    const el = document.documentElement;
    const t = resolvedTheme();
    const shell = get(t, 'shell');
    const content = get(t, 'content');
    if (shell) el.style.setProperty('--shell-bg', shell);
    else el.style.removeProperty('--shell-bg');
    if (content) el.style.setProperty('--content-bg', content);
    else el.style.removeProperty('--content-bg');
  }

  /* ---------- 配色工具 ---------- */

  /** getComputedStyle 拿到的是 rgb()/rgba()，转成 <input type=color> 认的 #rrggbb */
  function toHex(v) {
    const s = String(v || '').trim();
    if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase();
    if (/^#[0-9a-f]{3}$/i.test(s)) {
      return ('#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3]).toLowerCase();
    }
    const m = s.match(/rgba?\(([^)]+)\)/i);
    if (!m) return '#ffffff';
    const p = m[1].split(',').map((x) => parseFloat(x));
    const h = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return '#' + h(p[0]) + h(p[1]) + h(p[2]);
  }

  function computed(name, fallback) {
    const v = getComputedStyle(document.documentElement).getPropertyValue(name);
    return v && v.trim() ? v.trim() : fallback;
  }

  /** 老代码/旧书签里可能还有 Prefs.open()：统一转到「设置」页 */
  function open() {
    if (typeof Router !== 'undefined' && Router.go) Router.go('#/settings');
  }

  // 首屏立即应用，避免刷新时颜色跳变
  apply();
  if (typeof Theme !== 'undefined' && Theme.onChange) Theme.onChange(apply);

  return { open, apply, get, set, reset, all, toHex, computed, themeMode, resolvedTheme };
})();

if (typeof window !== 'undefined') window.Prefs = Prefs;