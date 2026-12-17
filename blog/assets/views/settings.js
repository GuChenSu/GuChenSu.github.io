/* assets/views/settings.js —— 设置页（#/settings）
   顶栏最右侧「设置」进入：外观与主题 / 内容密码与锁定 / 索引与迁移 / 账号，
   原先分散在右上角齿轮弹层、setup.html、顶栏迁移小标签里的东西都集中到这里。 */
(function () {
  window.Views = window.Views || {};

  function esc(s) { return UI.esc(s); }
  function escAttr(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  window.Views.settings = {
    deps: [],
    html: function () {
      return `<div class="wrap">
  <div class="crumbs-host"><div id="crumbs"></div></div>
  <div id="notice"></div>

  <div class="edit-layout settings-layout">
    <aside class="edit-side">
      <div class="side-sec">
        <div class="side-sec-head">设置分类</div>
        <nav class="set-nav" id="set-nav" aria-label="设置分类">
          <a href="javascript:void(0)" data-sec="appearance" class="on">外观与主题</a>
          <a href="javascript:void(0)" data-sec="security">内容密码与锁定</a>
          <a href="javascript:void(0)" data-sec="migrate">索引与迁移</a>
          <a href="javascript:void(0)" data-sec="account">账号</a>
        </nav>
      </div>
      <div class="side-sec">
        <div class="side-sec-head">当前状态</div>
        <div class="set-kv" id="set-side-status"><div><span>索引</span><b>读取中…</b></div></div>
      </div>
    </aside>

    <div class="edit-main">
      <div class="editor-top"><h1 class="page-title">设置</h1></div>

      <section class="meta-box set-sec" id="sec-appearance">
        <div class="set-head">外观与主题</div>

        <div class="set-group">
          <div class="prefs-label">主题<span class="prefs-tip">三选一，立即生效，只影响这台设备</span></div>
          <div class="seg seg-theme" role="radiogroup" aria-label="主题">
            <label><input type="radio" name="pf-theme" value="auto"><span>跟随系统</span></label>
            <label><input type="radio" name="pf-theme" value="light"><span>亮色</span></label>
            <label><input type="radio" name="pf-theme" value="dark"><span>暗色</span></label>
          </div>
        </div>

        <div class="set-group">
          <div class="prefs-label">自定义配色<span class="prefs-tip" id="pf-color-tip"></span></div>
          <div class="prefs-row" id="pf-row-shell">
            <span class="prefs-name">顶栏底色</span>
            <input type="color" class="pf-color" data-slot="shell">
            <span class="pf-hex" data-hex="shell"></span>
            <button class="btn btn-sm" type="button" data-clear="shell">默认</button>
          </div>
          <div class="prefs-row" id="pf-row-content">
            <span class="prefs-name">正文底色</span>
            <input type="color" class="pf-color" data-slot="content">
            <span class="pf-hex" data-hex="content"></span>
            <button class="btn btn-sm" type="button" data-clear="content">默认</button>
          </div>
          <p class="prefs-hint" id="pf-color-hint"></p>
        </div>

        <div class="set-group" id="lk-group">
          <div class="prefs-label">背景与分块<span class="prefs-tip">先存本机，再同步云端</span></div>
          <div class="prefs-col">
            <input class="pf-text" id="lk-url" type="url" spellcheck="false"
              placeholder="背景图直链 https://…（留空即关闭）">
            <div class="prefs-row">
              <span class="prefs-name">模糊</span>
              <input type="range" class="pf-range" id="lk-blur" min="0" max="40" step="1">
              <span class="pf-num" data-num="lk-blur"></span>
            </div>
            <div class="prefs-row">
              <span class="prefs-name">暗度</span>
              <input type="range" class="pf-range" id="lk-dim" min="0" max="85" step="1">
              <span class="pf-num" data-num="lk-dim"></span>
            </div>
            <div class="prefs-row">
              <span class="prefs-name">卡片</span>
              <input type="range" class="pf-range" id="lk-alpha" min="30" max="100" step="1">
              <span class="pf-num" data-num="lk-alpha"></span>
            </div>
            <div class="prefs-acts">
              <button class="btn btn-sm" id="lk-pull" type="button">从云端读取</button>
              <button class="btn btn-sm" id="lk-push" type="button">存到云端</button>
              <button class="btn btn-sm" id="lk-clear" type="button">关闭背景</button>
            </div>
            <p class="prefs-hint" id="lk-status"></p>
          </div>
        </div>
      </section>

      <section class="meta-box set-sec" id="sec-security">
        <div class="set-head">内容密码与锁定</div>
        <div class="set-group">
          <div class="prefs-label">加密内容状态</div>
          <div id="sec-lock-box" class="set-lockbox"><span class="hint">读取中…</span></div>
        </div>
        <div class="set-group" id="rotate-group">
          <div class="prefs-label">更换内容密码<span class="prefs-tip">只重新包裹私钥，已发布文章不用动</span></div>
          <div id="rotate-box"></div>
        </div>
      </section>

      <section class="meta-box set-sec" id="sec-migrate">
        <div class="set-head">索引与迁移</div>
        <div class="set-group">
          <div class="set-kv" id="mig-kv"><div><span>索引</span><b>读取中…</b></div></div>
        </div>
        <div class="set-group">
          <div class="prefs-label">老站迁移<span class="prefs-tip">旧版索引需要做一次，已升级的站点什么都不用点</span></div>
          <div id="mig-box"></div>
        </div>
      </section>

      <section class="meta-box set-sec" id="sec-account">
        <div class="set-head">账号</div>
        <div class="set-group">
          <div class="set-kv" id="acct-kv"></div>
          <div class="actions" id="acct-acts" style="margin-top:12px"></div>
          <p class="prefs-hint">退出登录会同时忘掉本机记住的内容密钥（加密内容需要重新解锁）。</p>
        </div>
      </section>
    </div>
  </div>
</div>`;
    },

    mount: function () {
      var TOKEN = (window.Views.settings.token = {});
      function stale() { return window.Views.settings.token !== TOKEN; }
      var $ = function (id) { return document.getElementById(id); };

      var IDX = null;
      var loadErr = '';
      var logged = false;

      function tKey() { return Prefs.resolvedTheme(); }

      /* ---------- 侧栏目录 ---------- */

      Shell.mount({ current: 'settings' });
      Shell.setCrumbs([{ t: '全部文章', href: '#/' }, { t: '设置' }]);
      document.title = '设置 · ' + Shell.siteTitle();

      var navLinks = UI.qsa('#set-nav a');
      navLinks.forEach(function (a) {
        a.onclick = function () {
          var sec = document.getElementById('sec-' + a.getAttribute('data-sec'));
          if (!sec) return;
          sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
          navLinks.forEach(function (x) { x.classList.toggle('on', x === a); });
        };
      });

      /* ---------- 外观：主题 ---------- */

      function paintTheme() {
        UI.qsa('input[name="pf-theme"]').forEach(function (r) {
          r.checked = r.value === Prefs.themeMode();
        });
      }

      function paintColors(keepHint) {
        var t = tKey();
        var shellDefault = Prefs.computed('--shell-bg', '#ffffff');
        var cardDefault = Prefs.computed('--card', '#ffffff');
        var shellInp = document.querySelector('.pf-color[data-slot="shell"]');
        var contentInp = document.querySelector('.pf-color[data-slot="content"]');
        if (shellInp) shellInp.value = Prefs.toHex(Prefs.get(t, 'shell') || shellDefault);
        if (contentInp) contentInp.value = Prefs.toHex(Prefs.get(t, 'content') || cardDefault);
        UI.qsa('.pf-hex').forEach(function (h) {
          var inp = document.querySelector('.pf-color[data-slot="' + h.getAttribute('data-hex') + '"]');
          if (inp) h.textContent = inp.value;
        });
        var hint = $('pf-color-hint');
        if (hint) {
          hint.textContent = '当前是' + (t === 'dark' ? '深色' : '浅色') +
            '模式，改的是这个模式下的颜色；换主题后再调一次即可。';
        }
        if (keepHint) paintTheme();
      }

      UI.qsa('input[name="pf-theme"]').forEach(function (r) {
        r.addEventListener('change', function () {
          if (!r.checked || typeof Theme === 'undefined') return;
          Theme.set(r.value);
          paintColors(true);
        });
      });

      var loggedInit = typeof Auth !== 'undefined' && (Auth.isLoggedIn() || !!Auth.peekUser());
      function paintColorGate() {
        var dis = !logged;
        UI.qsa('.pf-color').forEach(function (i) { i.disabled = dis; });
        UI.qsa('[data-clear]').forEach(function (b) { b.disabled = dis; });
        UI.qsa('#pf-row-shell, #pf-row-content').forEach(function (row) {
          row.classList.toggle('disabled', dis);
        });
        var tip = $('pf-color-tip');
        if (tip) tip.textContent = logged ? '只影响这台设备' : '登录后可改';
      }

      UI.qsa('.pf-color').forEach(function (inp) {
        inp.oninput = function () {
          var slot = inp.getAttribute('data-slot');
          Prefs.set(tKey(), slot, inp.value);
          var hex = document.querySelector('.pf-hex[data-hex="' + slot + '"]');
          if (hex) hex.textContent = inp.value;
        };
      });

      document.getElementById('sec-appearance').addEventListener('click', function (e) {
        var c = e.target.closest ? e.target.closest('[data-clear]') : null;
        if (!c || c.disabled) return;
        Prefs.set(tKey(), c.getAttribute('data-clear'), '');
        paintColors(false);
      });

      paintTheme();
      paintColors(false);
      paintColorGate();

      /* ---------- 外观：背景与分块 ---------- */

      function lookStatus() {
        if (typeof Look === 'undefined') return '';
        var t = Look.status();
        if (!Look.canWrite()) t += '；未登录，改动只存在这台设备';
        return t;
      }

      function paintLook() {
        if (typeof Look === 'undefined') return;
        var c = Look.get();
        var url = $('lk-url');
        if (url) url.value = c.url || '';
        setRange('lk-blur', c.blur);
        setRange('lk-dim', c.dim);
        setRange('lk-alpha', c.alpha);
        var st = $('lk-status');
        if (st) st.textContent = lookStatus();
      }

      function setRange(id, v) {
        var inp = $(id);
        if (inp) inp.value = v;
        var num = document.querySelector('[data-num="' + id + '"]');
        if (num) num.textContent = v;
      }

      if (typeof Look !== 'undefined') {
        var url = $('lk-url');
        url.addEventListener('change', function () {
          Look.set({ url: url.value.trim() });
          $('lk-status').textContent = lookStatus();
        });
        url.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); url.blur(); url.dispatchEvent(new Event('change')); }
        });
        ['lk-blur', 'lk-dim', 'lk-alpha'].forEach(function (id) {
          var inp = $(id);
          if (!inp) return;
          inp.addEventListener('input', function () {
            var k = id === 'lk-blur' ? 'blur' : id === 'lk-dim' ? 'dim' : 'alpha';
            var patch = {}; patch[k] = Number(inp.value);
            Look.set(patch);
            var num = document.querySelector('[data-num="' + id + '"]');
            if (num) num.textContent = inp.value;
          });
        });

        $('lk-pull').onclick = async function () {
          var b = $('lk-pull'); if (b.disabled) return;
          b.disabled = true;
          $('lk-status').textContent = '正在读取云端配置…';
          try {
            var r = await Look.pull({ force: true });
            paintLook();
            $('lk-status').textContent = r && r.changed ? '已换成云端配置' : '云端与本地一致，没有改动';
          } catch (e) { $('lk-status').textContent = '读取失败：' + e.message; }
          b.disabled = false;
        };

        $('lk-push').onclick = async function () {
          var b = $('lk-push'); if (b.disabled) return;
          b.disabled = true;
          $('lk-status').textContent = '正在写入云端…';
          try {
            var id = await Look.push();
            $('lk-status').textContent = '已保存到云端（' + String(id).slice(0, 8) + '…）';
          } catch (e) { $('lk-status').textContent = '保存失败：' + e.message; }
          b.disabled = false;
        };

        $('lk-clear').onclick = function () {
          Look.set({ url: '' });
          if (url) url.value = '';
          $('lk-status').textContent = '已关闭背景（云端副本还在）';
        };

        paintLook();
      }

      /* ---------- 内容密码与锁定 ---------- */

      function lockedCount() {
        if (!IDX) return 0;
        if (!Store.isV3()) return Object.keys(IDX.articles || {}).filter(function (k) { return IDX.articles[k].locked; }).length;
        if (Store.isV3() && Store.hasSecret() && !Store.isUnlocked()) return -1; // 未解锁，数量不可见
        return Object.keys(IDX.articles || {}).filter(function (k) { return IDX.articles[k].locked; }).length;
      }

      function pubCount() {
        if (!IDX) return 0;
        return Object.keys(IDX.articles || {}).filter(function (k) { return !IDX.articles[k].locked; }).length;
      }

      function renderLockBox() {
        var box = $('sec-lock-box');
        if (!box) return;
        if (loadErr) { box.innerHTML = '<span class="hint">' + esc(loadErr) + '</span>'; return; }
        if (!IDX) { box.innerHTML = '<span class="hint">正在读取索引…</span>'; return; }

        if (Store.isV3() && Store.hasSecret()) {
          if (Store.isUnlocked()) {
            var n = lockedCount();
            box.innerHTML = '<p class="set-line">🔓 <b>已解锁</b>：公开文章 ' + pubCount() + ' 篇 · 加密文章 ' + (n < 0 ? 0 : n) + ' 篇，目录与列表里都能看到。</p>' +
              '<div class="actions"><button class="btn btn-sm" id="btn-set-lock" type="button">锁定加密内容</button></div>' +
              '<p class="prefs-hint">锁定后会清掉本次会话和本机登录态里记住的内容密钥，只看公开文章；想看加密内容要重新输内容密码。</p>';
            $('btn-set-lock').onclick = async function () {
              var b = this; if (b.disabled) return; b.disabled = true;
              await Store.lock();
              try { Store.migrationBanners(); } catch (e) {}
              UI.toast('已锁定，加密内容已隐藏');
              Router.render();
            };
          } else {
            box.innerHTML = '<p class="set-line">🔒 <b>未解锁</b>：公开文章 ' + pubCount() + ' 篇可见；加密文章的标题、摘要、目录位置都在 <code>index.enc.json</code> 密文里，未解锁不显示。</p>' +
              '<div class="actions"><button class="btn btn-sm btn-primary" id="btn-set-unlock" type="button">输入内容密码解锁</button></div>' +
              '<p class="prefs-hint">注：当前索引格式（v3）下，刷新后默认回到未解锁，点一次解锁即可；用作者账号登录时会自动带入上次记住的内容密钥（独立密码的文章除外）。</p>';
            $('btn-set-unlock').onclick = function () {
              Store.unlockFlow().then(function (ok) { if (ok) Router.render(); });
            };
          }
          return;
        }

        if (Store.isV3()) {
          box.innerHTML = '<p class="set-line">本站目前没有加密文章，公开索引里也不含任何加密内容。</p>';
          return;
        }

        // 旧版（v2）索引里还有加密文章
        var lc = lockedCount();
        if (lc > 0) {
          var hasSk = !!Sec.loadSession();
          box.innerHTML = '<p class="set-line">⚠️ <b>旧版索引</b>：有 ' + lc + ' 篇加密文章的标题、日期、摘要等元信息仍明文写在公开索引里；当前' + (hasSk ? '已解锁' : '未解锁') + '。请先在下方「索引与迁移」里做一次升级。</p>' +
            '<div class="actions">' + (hasSk
              ? '<button class="btn btn-sm" id="btn-set-lock" type="button">锁定加密内容</button>'
              : '<button class="btn btn-sm btn-primary" id="btn-set-unlock" type="button">输入内容密码解锁</button>') + '</div>';
          var lu = $('btn-set-lock');
          if (lu) lu.onclick = async function () { await Store.lock(); Router.render(); };
          var uu = $('btn-set-unlock');
          if (uu) uu.onclick = function () { Store.unlockFlow().then(function (ok) { if (ok) Router.render(); }); };
        } else {
          box.innerHTML = '<p class="set-line">旧版索引（v2），没有加密文章需要处理。</p>';
        }
      }

      function configText(cfg) {
        return 'window.SITE = ' + JSON.stringify(cfg, null, 2) + ';\n';
      }

      async function makeAuthBlock(password, user, token) {
        var salt = Sec.b64(Sec.rand(16));
        var kdf = { name: 'scrypt', N: 65536, r: 8, p: 1, salt: salt };
        var kek = await Sec.deriveKeyBySpec(password, kdf);
        var enc = await Sec.encryptBytes(kek, new TextEncoder().encode(token));
        return {
          mode: 'config',
          user: user || 'admin',
          kdf: kdf,
          token: { iv: enc.iv, ct: Sec.b64(enc.ct) }
        };
      }

      function renderRotateBox() {
        var box = $('rotate-box');
        if (!box) return;
        if (!window.SITE || !SITE.vault || !SITE.kem) {
          box.innerHTML = '<div class="notice">站点还没初始化，先打开 <a href="setup.html">setup.html</a> 生成配置。</div>';
          return;
        }
        if (!logged) {
          box.innerHTML = '<div class="notice">更换内容密码需要先用作者账号登录，免得别人打开设置页也能试密码。' +
            '<a class="btn btn-sm" href="login.html?next=' + encodeURIComponent(UI.here()) + '">去登录</a></div>';
          return;
        }
        var cfgMode = !!(SITE.auth && SITE.auth.mode === 'config');
        box.innerHTML =
          '<p class="hint set-lead">文章是用公钥加密的，换内容密码只需要用新密码重新包裹私钥：' +
            '<b>已发布的文章不用动，加密索引 <code>index.enc.json</code> 也不用重写</b>' +
            '（它的密钥来自私钥本身，私钥没变）。生成新配置后，整段覆盖 <code>assets/config.js</code> 并提交发布，刷新本页后新密码生效。' +
          '</p>' +
          (cfgMode
            ? '<div class="notice set-lead" style="font-size:12.5px;margin:0 0 12px">当前是「密码登录」模式：新配置里<b>登录密码和内容密码是同一个</b>，生成后登录密码也变成新密码。' +
              '如果你现在的登录密码和旧内容密码不一样，请填下面的「当前登录密码（可选）」，用来解出登录令牌再用新密码重新加密。</div>'
            : '') +
          '<div class="row">' +
            '<div class="field"><label>旧内容密码</label><input type="password" id="pw-old" autocomplete="current-password" placeholder="验证身份"></div>' +
            (cfgMode
              ? '<div class="field"><label>当前登录密码（可选）</label><input type="password" id="pw-login" autocomplete="current-password" placeholder="和旧内容密码不同时才填，留空=相同"></div>'
              : '') +
            '<div class="field"><label>新内容密码</label><input type="password" id="pw-new" autocomplete="new-password" placeholder="' + (cfgMode ? '至少 12 位' : '至少 8 位') + '"></div>' +
            '<div class="field"><label>重复新密码</label><input type="password" id="pw-new2" autocomplete="new-password" placeholder="再输一次"></div>' +
          '</div>' +
          '<div class="actions">' +
            '<button class="btn btn-primary" id="btn-rotate" type="button">生成新配置</button>' +
            '<span class="status-line" id="rotate-info" style="margin:0"></span>' +
          '</div>' +
          '<div id="rotate-result" style="display:none">' +
            '<p class="hint" style="margin:14px 0 8px">把下面整段复制或下载后，完全覆盖 <code>assets/config.js</code>，再发布站点：</p>' +
            '<pre class="code-out" id="rotate-out"></pre>' +
            '<div class="actions" style="margin-top:10px">' +
              '<button class="btn btn-primary" id="btn-rotate-copy" type="button">复制 config.js</button>' +
              '<button class="btn" id="btn-rotate-download" type="button">下载 config.js</button>' +
            '</div>' +
            '<p class="prefs-hint">发布之前，线上还是旧配置（旧密码照常可用）；替换发布之后旧密码失效，请记牢新密码——忘了只能重新加密文章。</p>' +
          '</div>';

        var btn = $('btn-rotate');
        btn.onclick = async function () {
          var oldPw = $('pw-old').value, np = $('pw-new').value, np2 = $('pw-new2').value;
          var info = $('rotate-info');
          if (!oldPw || !np) { UI.toast('旧密码和新密码都不能为空', 'error'); return; }
          var minLen = cfgMode ? 12 : 8;
          if (np === oldPw) { UI.toast('新密码不能和旧密码一样', 'error'); return; }
          if (np.length < minLen) { UI.toast('新密码至少 ' + minLen + ' 位', 'error'); return; }
          if (np !== np2) { UI.toast('两次新密码不一致', 'error'); return; }
          btn.disabled = true;
          info.className = 'status-line';
          info.textContent = '正在验证旧密码并派生新密钥（可能要几秒）…';
          try {
            var sk = await Sec.openVault(oldPw, SITE); // 旧密码不对会抛错
            var salt = Sec.b64(Sec.rand(16));
            var vault = await Sec.makeVault(np, sk, salt);
            var cfg = {
              version: 1,
              site: SITE.site || { title: '我的个人博客' },
              indexGistId: SITE.indexGistId,
              kdf: { name: 'PBKDF2-SHA256', iterations: Sec.DEFAULT_ITER, salt: salt },
              vault: vault,
              kem: SITE.kem
            };
            if (cfgMode) {
              var loginPw = $('pw-login') ? $('pw-login').value : '';
              var given = loginPw || oldPw;
              var token;
              try {
                var kekOld = await Sec.deriveKeyBySpec(given, SITE.auth.kdf);
                token = new TextDecoder().decode(
                  await Sec.decryptBytes(kekOld, SITE.auth.token.iv, Sec.unb64(SITE.auth.token.ct))
                );
              } catch (eTok) {
                info.className = 'status-line error';
                info.textContent = '内容密码正确，但登录令牌解不开：请在「当前登录密码」里填 config.js 现在的登录密码，再点一次';
                btn.disabled = false;
                return;
              }
              cfg.auth = await makeAuthBlock(np, SITE.auth.user, token);
            }
            var txt = configText(cfg);
            var out = $('rotate-out');
            out.textContent = txt;
            out.dataset.cfg = txt;
            $('rotate-result').style.display = '';
            info.className = 'status-line';
            info.textContent = '新配置已生成，覆盖 assets/config.js 并发布后生效';
            out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          } catch (e) {
            console.error(e);
            info.className = 'status-line error';
            info.textContent = '旧密码不正确，或配置已损坏';
          }
          btn.disabled = false;
        };

        $('btn-rotate-copy').onclick = function () {
          var t = $('rotate-out').dataset.cfg;
          if (!t) { UI.toast('还没生成', 'error'); return; }
          UI.copy(t).then(function (ok) { UI.toast(ok ? '已复制，去覆盖 assets/config.js' : '复制失败，请手动选中'); });
        };

        $('btn-rotate-download').onclick = function () {
          var t = $('rotate-out').dataset.cfg;
          if (!t) { UI.toast('还没生成', 'error'); return; }
          var blob = new Blob([t], { type: 'text/javascript' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'config.js';
          a.click();
          URL.revokeObjectURL(a.href);
        };
      }

      /* ---------- 索引与迁移 ---------- */

      function kvRow(k, v, code) {
        return '<div><span>' + esc(k) + '</span>' + (code ? '<b><code>' + esc(v) + '</code></b>' : '<b>' + esc(v) + '</b>') + '</div>';
      }

      function renderIndexInfo() {
        var side = $('set-side-status');
        var kv = $('mig-kv');
        if (loadErr) {
          if (side) side.innerHTML = kvRow('索引', '读取失败');
          if (kv) kv.innerHTML = kvRow('索引', '读取失败：' + loadErr);
          return;
        }
        if (!IDX) {
          if (side) side.innerHTML = kvRow('索引', '读取中…');
          if (kv) kv.innerHTML = kvRow('索引', '读取中…');
          return;
        }
        var cfgId = (window.SITE && window.SITE.indexGistId) || '';
        var actId = Store.activeGistId ? Store.activeGistId() : cfgId;
        var v3 = Store.isV3();
        var hasSec = v3 && Store.hasSecret();
        var fmt = v3 ? (hasSec ? 'v3（加密索引：index.enc.json）' : 'v3（公开索引）') : '旧版（v' + (IDX.v || 1) + '）';
        var lc = lockedCount();

        var encInfo = !v3 ? '—'
          : hasSec ? (lc < 0 ? '存在（未解锁，条数不可见）' : '存在，' + lc + ' 条加密元信息')
          : '不存在（没有加密文章）';

        var html = '';
        html += kvRow('索引格式', fmt);
        html += kvRow('config.js 的 indexGistId', cfgId || '（空）', true);
        html += kvRow('实际读取的索引 gist', actId || '（空）', true);
        if (actId && cfgId && actId !== cfgId) html += kvRow('', '已按本机迁移指针跳到新 gist；记得改 config.js 并发布', false);
        html += kvRow('index.enc.json', encInfo);
        html += kvRow('文章', '公开 ' + pubCount() + ' 篇 · 加密 ' + (lc < 0 ? '需解锁后可见' : lc + ' 篇'));
        if (kv) kv.innerHTML = html;

        if (side) {
          var legacyLocked = !v3 && Object.keys(IDX.articles || {}).some(function (k) { return IDX.articles[k].locked; });
          var secState = hasSec || legacyLocked
            ? ((v3 ? Store.isUnlocked() : !!Sec.loadSession()) ? '已解锁' : '未解锁')
            : '无';
          var rows = '';
          rows += kvRow('索引', v3 ? 'v3' : '旧版 v' + (IDX.v || 1));
          rows += kvRow('加密内容', secState);
          rows += kvRow('登录', logged ? '已登录' : '未登录');
          side.innerHTML = rows;
        }
      }

      function renderMigrateBox() {
        var box = $('mig-box');
        if (!box) return;
        if (loadErr) { box.innerHTML = '<p class="hint">索引读取失败，无法判断迁移状态：' + esc(loadErr) + '</p>'; return; }
        if (!IDX) { box.innerHTML = '<p class="hint">读取中…</p>'; return; }

        if (Store.needsMigration()) {
          var n = lockedCount();
          box.innerHTML = '<div class="notice notice-warn">' +
            '<span>检测到旧版索引：有 ' + n + ' 篇加密文章的标题、日期、摘要、所属卷等元信息仍明文写在公开索引里（gist 历史版本也留着）。' +
            '升级会为它们重建干净的 gist 与索引，校验无误后删除旧 gist，全部自动完成。' +
            (logged ? '' : '<b>需要先用作者账号登录。</b>') + '</span>' +
            (logged ? '<button class="btn btn-sm btn-primary" id="btn-upgrade-idx" type="button" title="索引还是旧格式：' + n + ' 篇加密文章的标题等元信息仍以明文写在公开索引里（gist 历史版本也留着）。点击升级：为它们重建干净的 gist 与索引，校验无误后删除旧 gist。">🔐 升级索引</button>' : '') +
          '</div>';
          var up = $('btn-upgrade-idx');
          if (up) up.onclick = async function () {
            if (up.dataset.busy) return;
            up.dataset.busy = '1';
            up.disabled = true;
            up.textContent = '升级中…';
            // v18：迁移进度条（原地显示在迁移区里）
            var oldBar = document.getElementById('mig-progress');
            if (oldBar) oldBar.remove();
            var bar = document.createElement('div');
            bar.id = 'mig-progress';
            bar.className = 'mig-progress';
            bar.innerHTML = '<div class="pg-track"><div class="pg-fill" style="width:0%"></div></div>' +
              '<div class="pg-label">准备中…</div><div class="pg-pct">0%</div>';
            box.appendChild(bar);
            var fill = bar.querySelector('.pg-fill');
            var lab = bar.querySelector('.pg-label');
            var pct = bar.querySelector('.pg-pct');
            function onProg(d, t, label) {
              var p = t > 0 ? Math.max(0, Math.min(100, Math.round(d / t * 100))) : 100;
              fill.style.width = p + '%';
              lab.textContent = label || '';
              pct.textContent = p + '%' + (t > 0 ? '（' + d + ' / ' + t + '）' : '');
            }
            try {
              var r = await Store.upgradeFlow(onProg);
              if (!r) { bar.remove(); delete up.dataset.busy; up.disabled = false; up.textContent = '🔐 升级索引'; return; }
              if (r.skipped) { bar.remove(); UI.toast('没有需要升级的内容'); delete up.dataset.busy; up.disabled = false; up.textContent = '🔐 升级索引'; return; }
              onProg(1, 1, '迁移完成，正在刷新页面…');
              var msg = '已升级：' + r.migrated + ' 篇加密文章的元信息已加密，旧文章 gist 已删除';
              if (r.leftover && r.leftover.length) msg += '（有 ' + r.leftover.length + ' 个旧 gist 没删掉，稍后再点一次可重试）';
              try { sessionStorage.setItem('blog.flash', msg); } catch (e) {}
              location.reload();
              return;
            } catch (e) {
              console.error(e);
              if (bar) { lab.textContent = '升级失败：' + e.message; fill.style.width = '0%'; fill.classList.add('is-error'); }
              UI.toast('升级失败：' + e.message, 'error');
              delete up.dataset.busy; up.disabled = false; up.textContent = '🔐 升级索引';
            }
          };
        }

        var rec = Store.oldIndexRecord ? Store.oldIndexRecord() : null;
        if (rec) {
          var ready = ((window.SITE || {}).indexGistId || '') === rec.newId;
          var div = document.createElement('div');
          div.className = 'notice notice-warn';
          if (box.querySelector('.notice')) div.style.marginTop = '10px';
          var title = ready
            ? '旧索引 gist 待删除：它和它的历史版本里还留着升级前的明文元信息。点击删除。'
            : '索引已迁到新 gist。请先把 config.js 的 indexGistId 改成 ' + rec.newId + ' 并重新发布，再回来删除旧索引 gist（其历史版本仍含明文）。';
          div.innerHTML = '<span>' +
              (ready
                ? '旧索引 gist「<code>' + esc(rec.oldId) + '</code>」还没有删除：它和它的历史版本里还留着升级前的明文元信息。<b>config.js 已指向新索引，可以放心删除。</b>'
                : '索引已迁到新 gist「<code>' + esc(rec.newId) + '</code>」，但旧索引 gist「<code>' + esc(rec.oldId) + '</code>」还在：它和它的历史版本里仍留着升级前的明文元信息。' +
                  '<b>请先把 <code>assets/config.js</code> 里的 <code>indexGistId</code> 改成 <code>' + esc(rec.newId) + '</code> 并重新发布</b>，再回来删除（否则还拿着旧配置的访问会打不开站点）。') +
              ((rec.leftover && rec.leftover.length) ? ' 另有 ' + rec.leftover.length + ' 个旧文章 gist 没删掉，会一起重试。' : '') +
            '</span>' +
            (logged ? '<button class="btn btn-sm btn-danger" id="btn-del-oldidx" type="button" title="' + esc(title) + '">🗑 删除旧索引</button>' : '') +
          '</div>';
          box.appendChild(div);
          var del = $('btn-del-oldidx');
          if (del) del.onclick = async function () {
            var ok = await UI.confirmBox(ready
              ? '删除旧索引 gist「' + rec.oldId + '」？它和它的历史版本里还留着升级前的明文元信息，删除后不可恢复。确定吗？'
              : '你还没把 config.js 的 indexGistId 改成 ' + rec.newId + '：现在删掉旧索引后，仍用旧配置的访问会打不开站点。确定仍要删除吗？');
            if (!ok) return;
            del.disabled = true;
            del.textContent = '删除中…';
            try {
              await Store.deleteOldIndexGist();
              try { sessionStorage.setItem('blog.flash', '旧索引 gist 已删除，历史里的明文元信息已清除'); } catch (e) {}
              location.reload();
              return;
            } catch (e) { UI.toast(e.message || '删除失败', 'error'); }
            del.disabled = false; del.textContent = '🗑 删除旧索引';
          };
        }

        if (!box.innerHTML.trim()) {
          var okMsg = Store.isV3()
            ? (Store.hasSecret()
              ? '索引已是新版（v3）：公开的 index.json 里没有任何加密文章，加密文章的元信息整体加密在 index.enc.json 里，没有待迁移的东西。'
              : '索引已是新版（v3），目前没有加密文章，也没有待迁移的东西。')
            : '索引是旧版格式（v2），但没有加密文章，不需要迁移。';
          box.innerHTML = '<p class="set-line set-ok">✓ ' + okMsg + '</p>';
        }
      }

      /* ---------- 账号 ---------- */

      function renderAccount() {
        var kv = $('acct-kv');
        var acts = $('acct-acts');
        if (!kv || !acts) return;
        var name = (typeof Auth !== 'undefined' && (Auth.user() || Auth.peekUser())) || '';
        var mode = typeof Auth !== 'undefined' && Auth.mode ? Auth.mode() : '';
        var modeText = mode === 'config' ? '密码登录（令牌加密写在 config.js）'
          : mode === 'local' ? '本机账号（令牌加密存在这台设备）'
          : mode === 'worker' ? '服务端账号' : '—';
        if (logged || name) {
          kv.innerHTML = kvRow('状态', '已登录' + (name ? ' · ' + name : '')) + kvRow('登录方式', modeText);
          acts.innerHTML = '<button class="btn btn-sm btn-danger" id="btn-set-logout" type="button">退出登录</button>';
          $('btn-set-logout').onclick = async function () {
            var ok = await UI.confirmBox('退出登录？令牌会从本机清掉，本机记住的内容密钥也会一起忘掉。');
            if (!ok) return;
            await Auth.logout();
            location.reload();
          };
        } else {
          kv.innerHTML = kvRow('状态', '未登录') + kvRow('登录方式', SITE && SITE.auth && SITE.auth.mode === 'config' ? '密码登录（config.js 已配置）' : '本机账号 / 服务端账号');
          acts.innerHTML = '<a class="btn btn-sm btn-primary" href="login.html?next=' + encodeURIComponent(UI.here()) + '">去登录</a>';
        }
      }

      /* ---------- 启动 ---------- */

      async function boot() {
        if (typeof Auth !== 'undefined' && Auth.restore) {
          await Auth.restore().catch(function () { return false; });
          if (stale()) return;
        }
        logged = typeof Auth !== 'undefined' && Auth.isLoggedIn();
        try { Shell.refreshAuth(); } catch (e) {}
        paintColorGate();
        renderRotateBox();
        renderAccount();

        if (!window.SITE || !SITE.indexGistId) {
          $('notice').innerHTML = '<div class="notice">站点还没初始化：先打开 <a href="setup.html">setup.html</a> 生成配置。</div>';
          renderIndexInfo();
          renderMigrateBox();
          renderLockBox();
          return;
        }

        try {
          IDX = await Store.load();
          if (stale()) return;
        } catch (e) {
          loadErr = e.message || String(e);
          if (stale()) return;
          $('notice').innerHTML = '<div class="notice">索引读取失败：' + esc(loadErr) + '</div>';
        }

        renderLockBox();
        renderIndexInfo();
        renderMigrateBox();
        try { Store.migrationBanners(); } catch (e) {}
      }

      boot();
    }
  };
})();