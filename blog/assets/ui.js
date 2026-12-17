/** ui.js —— 页面公共小工具：弹窗、提示、格式化 */
const UI = (function () {
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  }

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  /**
   * 哈希路由下「当前页面的查询串」在 # 后面（#/read?a=xxx）。
   * 是 #/… 形式的地址就以它为准，否则退回 location.search（登录页那种独立页面）。
   */
  function search() {
    var h = location.hash || '';
    if (h.slice(0, 2) !== '#/') return location.search;
    var i = h.indexOf('?');
    return i >= 0 ? h.slice(i) : '';
  }

  function param(name) {
    return new URLSearchParams(search()).get(name);
  }

  /** 站内跳转：有路由就走路由（不重载文档），没有就整页跳 */
  function go(url) {
    if (window.Router && Router.go) { Router.go(url); return; }
    location.href = url;
  }

  /** 当前所在位置（给登录页的 next 用）：哈希路由下 hash 才是真地址 */
  function here() {
    return location.hash ? location.pathname + location.hash
                         : location.pathname + location.search;
  }

  function fmtDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  function fmtDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  /** 精确到秒：YYYY-MM-DD HH:mm:ss（文章的"最后编辑"用这个） */
  function fmtFull(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
      `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  /** 只放行 http(s) 与站内绝对路径，挡掉 javascript: / data: 之类 */
  function safeUrl(u) {
    const s = String(u == null ? '' : u).trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^\/[^\/]/.test(s)) return s;
    return '';
  }

  let toastTimer = null;
  function toast(msg, type) {
    let el = document.getElementById('ui-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ui-toast';
      el.className = 'ui-toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = 'ui-toast show ' + (type || '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.className = 'ui-toast';
    }, 3200);
  }

  /** 单输入框弹窗，返回 Promise<string|null> */
  function ask(title, opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      const mask = document.createElement('div');
      mask.className = 'ui-mask';
      mask.innerHTML = `
        <div class="ui-dialog">
          <h3>${esc(title)}</h3>
          ${o.desc ? `<p class="ui-desc">${esc(o.desc)}</p>` : ''}
          <input class="ui-input" type="${o.type || 'text'}" placeholder="${esc(o.placeholder || '')}">
          <div class="ui-actions">
            <button class="btn" data-act="cancel">取消</button>
            <button class="btn btn-primary" data-act="ok">确定</button>
          </div>
        </div>`;
      document.body.appendChild(mask);
      const input = mask.querySelector('.ui-input');
      const done = (v) => {
        mask.remove();
        resolve(v);
      };
      mask.querySelector('[data-act="cancel"]').onclick = () => done(null);
      mask.querySelector('[data-act="ok"]').onclick = () => done(input.value);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') done(input.value);
        if (e.key === 'Escape') done(null);
      });
      input.focus();
    });
  }

  function confirmBox(text) {
    return new Promise((resolve) => {
      const mask = document.createElement('div');
      mask.className = 'ui-mask';
      mask.innerHTML = `
        <div class="ui-dialog">
          <h3>请确认</h3>
          <p class="ui-desc">${esc(text)}</p>
          <div class="ui-actions">
            <button class="btn" data-act="cancel">取消</button>
            <button class="btn btn-danger" data-act="ok">确定</button>
          </div>
        </div>`;
      document.body.appendChild(mask);
      const done = (v) => {
        mask.remove();
        resolve(v);
      };
      mask.querySelector('[data-act="cancel"]').onclick = () => done(false);
      mask.querySelector('[data-act="ok"]').onclick = () => done(true);
    });
  }

  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {}
    ta.remove();
    return Promise.resolve(ok);
  }

  /** 多字段表单弹窗：fields [{ name, label, type('text'|'textarea'|'select'), value, placeholder, options:[{value,label}], hint }] */
  function form(title, fields, opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      const mask = document.createElement('div');
      mask.className = 'ui-mask';
      let body = '';
      (fields || []).forEach((f) => {
        const val = f.value == null ? '' : String(f.value);
        body += '<div class="ui-field"><label for="uif-' + esc(f.name) + '">' + esc(f.label || f.name) + '</label>';
        if (f.type === 'textarea') {
          body += '<textarea class="ui-input" id="uif-' + esc(f.name) + '" data-name="' + esc(f.name) + '" rows="' + (f.rows || 4) +
            '" placeholder="' + esc(f.placeholder || '') + '">' + esc(val) + '</textarea>';
        } else if (f.type === 'select') {
          body += '<select class="ui-input" id="uif-' + esc(f.name) + '" data-name="' + esc(f.name) + '">';
          (f.options || []).forEach((op) => {
            body += '<option value="' + esc(op.value) + '"' + (String(op.value) === val ? ' selected' : '') + '>' + esc(op.label) + '</option>';
          });
          body += '</select>';
        } else {
          body += '<input class="ui-input" type="' + esc(f.type || 'text') + '" id="uif-' + esc(f.name) + '" data-name="' + esc(f.name) +
            '" value="' + esc(val) + '" placeholder="' + esc(f.placeholder || '') + '">';
        }
        if (f.hint) body += '<p class="ui-field-hint">' + esc(f.hint) + '</p>';
        body += '</div>';
      });
      mask.innerHTML = '<div class="ui-dialog ui-form">' +
        '<h3>' + esc(title) + '</h3>' +
        (o.desc ? '<p class="ui-desc">' + esc(o.desc) + '</p>' : '') +
        body +
        '<div class="ui-actions">' +
          '<button class="btn" data-act="cancel" type="button">取消</button>' +
          '<button class="btn btn-primary" data-act="ok" type="button">' + esc(o.okText || '保存') + '</button>' +
        '</div></div>';
      document.body.appendChild(mask);
      const done = (v) => { mask.remove(); resolve(v); };
      const collect = () => {
        const out = {};
        qsa('[data-name]', mask).forEach((el) => { out[el.dataset.name] = el.value; });
        return out;
      };
      qsa('[data-act="cancel"]', mask).forEach((b) => { b.onclick = () => done(null); });
      qsa('[data-act="ok"]', mask).forEach((b) => { b.onclick = () => done(collect()); });
      mask.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') done(null);
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) done(collect());
      });
      const first = mask.querySelector('input,textarea,select');
      if (first) first.focus();
    });
  }

  /** 进度弹窗：set(done, total, label) 更新进度条，close() 关闭 */
  function progress(title, desc) {
    const mask = document.createElement('div');
    mask.className = 'ui-mask';
    mask.innerHTML = '<div class="ui-dialog ui-progress">' +
      '<h3>' + esc(title || '处理中') + '</h3>' +
      (desc ? '<p class="ui-desc">' + esc(desc) + '</p>' : '') +
      '<div class="pg-track"><div class="pg-fill" style="width:0%"></div></div>' +
      '<p class="pg-label">准备中…</p>' +
      '<p class="pg-pct">0%</p>' +
      '</div>';
    document.body.appendChild(mask);
    const fill = mask.querySelector('.pg-fill');
    const label = mask.querySelector('.pg-label');
    const pct = mask.querySelector('.pg-pct');
    return {
      set: function (done, total, text) {
        const t = Number(total) || 0;
        const d = Number(done) || 0;
        const p = t > 0 ? Math.max(0, Math.min(100, Math.round(d / t * 100))) : 100;
        fill.style.width = p + '%';
        pct.textContent = p + '%' + (t > 0 ? '（' + d + ' / ' + t + '）' : '');
        if (text) label.textContent = text;
      },
      close: function () { mask.remove(); }
    };
  }

  /** 右上角配额显示 */
  function rateText() {
    const r = GH.getRate();
    if (!r) return '';
    return `API 剩余 ${r.remaining}/${r.limit}`;
  }

  function setStatus(el, text, kind) {
    if (!el) return;
    el.textContent = text || '';
    el.className = 'status-line' + (kind ? ' ' + kind : '');
  }

  return { esc, qs, qsa, param, search, go, here, fmtDate, fmtDateTime, fmtFull, safeUrl, toast, ask, confirmBox, form, progress, copy, rateText, setStatus };
})();
