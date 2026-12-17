/* assets/views/bookedit.js —— 文集信息
   由 #/ 的哈希路由挂载（#/bookedit），自己不是页面。 */
(function () {
  window.Views = window.Views || {};

  window.Views.bookedit = {
    deps: ['editor.js'],
    html: function () {
      return `<div class="wrap">
  <div class="crumbs-host"><div id="crumbs"></div></div>
  <div id="notice"></div>

  <div id="editor" style="display:none">
    <div class="edit-layout">
      <!-- 左栏：卡片预览 -->
      <aside class="edit-side">
        <div class="side-sec">
          <div class="side-sec-head">卡片预览</div>
          <div id="preview"></div>
          <p class="side-hint">这是读者在文集列表里看到的卡片，封面按原比例完整显示。</p>
        </div>
      </aside>

      <!-- 右栏：表单 -->
      <div class="edit-main">
        <div class="editor-top">
          <h1 class="page-title" style="flex:1">文集信息</h1>
          <button class="btn" id="btn-cancel">取消</button>
          <button class="btn btn-primary" id="btn-save">保存</button>
        </div>
        <div class="meta-box">
          <div class="row">
            <div class="field" style="flex:2">
              <label>文集名</label>
              <input type="text" id="f-title" placeholder="例如 长篇小说">
            </div>
            <div class="field" style="flex:1">
              <label>书架分组（可空，空即未分组）</label>
              <input type="text" id="f-shelf" list="shelf-list" placeholder="例如 小说 / 笔记">
              <datalist id="shelf-list"></datalist>
            </div>
          </div>

          <div class="row">
            <div class="field" style="flex:1">
              <label>作者</label>
              <input type="text" id="f-author" placeholder="笔名或真名">
            </div>
            <div class="field" style="flex:2">
              <label>封面图地址（可空）</label>
              <input type="text" id="f-cover" placeholder="https://图床/xxx.jpg">
            </div>
          </div>

          <div class="field">
            <label>简介（支持换行分段；显示在卡片和文集页左侧）</label>
            <textarea id="f-desc" rows="3" placeholder="一两句话说清这本文集是什么。换行就是分段，空一行另起一段。"></textarea>
          </div>

          <div class="field">
            <label>外链（可空，例如 豆瓣条目 / 连载地址）</label>
            <div id="links"></div>
            <button class="btn btn-sm" id="btn-add-link" type="button" style="margin-top:8px">＋ 再加一条</button>
          </div>

          <p class="hint">
            封面和外链会原样写进索引 gist，也就等于公开（读者能看到）。图片请填图床直链（<b>http(s) 或站内绝对路径</b>）。
            索引里只存地址，不存图片本身。
          </p>

          <div class="field" style="margin-top:14px">
            <label>可见性</label>
            <div class="seg" role="radiogroup" aria-label="文集可见性">
              <label><input type="radio" name="bookvis" value="public" id="bv-public"><span>公开</span></label>
              <label><input type="radio" name="bookvis" value="locked" id="bv-locked"><span>🔒 整本加密</span></label>
            </div>
            <p class="hint" id="bv-hint" style="margin-top:8px"></p>
          </div>
        </div>

        <div class="meta-box">
          <div class="vol-edit-head">
            <div class="side-sec-head">分卷</div>
            <span class="hint" id="vol-hint"></span>
          </div>
          <div id="vol-list" class="vol-edit-list"></div>
          <div class="actions" style="margin:0 0 14px">
            <button class="btn btn-sm" id="btn-add-vol" type="button">＋ 新增一卷</button>
            <a class="btn btn-sm" id="lnk-batch" href="#/">批量编辑章节 →</a>
          </div>
          <p class="hint" style="margin:0 0 12px">
            这里的顺序就是文集页上的卷顺序。改名只改卷名；<b>删掉一卷不会删文章</b>，里面的章会回到「未分卷」。
          </p>
        </div>

        <div class="meta-box danger-zone">
          <div class="side-sec-head">危险操作</div>
          <p class="hint" style="margin:8px 0 12px">
            删除文集会连同它的全部卷、全部章节（包括不在列表里的加密章节）一起删除，每篇文章的 gist 也会一并删掉，无法恢复。
          </p>
          <button class="btn btn-sm btn-danger" id="btn-del-book" type="button">删除文集</button>
        </div>

        <div class="status-line" id="status"></div>
      </div>
    </div>
  </div>
</div>`;
    },
    mount: function (sub, query) {
  /* 挂载令牌：路由再次挂载本视图后，这次挂载的异步回调必须停手，
     否则会把上一条数据写进新的 DOM 里（SPA 才会有的竞态）。 */
  var TOKEN = (window.Views.bookedit.token = {});
  function stale() { return window.Views.bookedit.token !== TOKEN; }
  var bookId = UI.param('id') || '';
  var book = null;
  var IDX = null;
  var vols = [];        // 分卷的工作副本，点保存才写回索引
  var counts = {};      // 卷 id → 章数（载入时算一次）
  var orphanN = 0;      // 被删掉的卷里有多少章会回到「未分卷」

  var $ = function (id) { return document.getElementById(id); };
  var editorBox = $('editor');

  function linksOf(b) {
    return (b && b.links) || [];
  }

  /* ---------- 登录 ---------- */

  async function gateCheck() {
    await Auth.restore().catch(function () { return false; });
    if (stale()) return;
    if (Auth.isLoggedIn()) { editorBox.style.display = ''; return true; }
    location.replace('login.html?next=' + encodeURIComponent(UI.here()));
    return false;
  }

  /* ---------- 分卷 ---------- */

  function renderVols() {
    var host = $('vol-list');
    if (!vols.length) {
      host.innerHTML = '<div class="vol-empty" style="padding:0 0 6px">还没有分卷，所有章节都算「未分卷」。不分卷也能写章。</div>';
    } else {
      host.innerHTML = vols.map(function (v, i) {
        return '<div class="vol-edit-row" data-idx="' + i + '">' +
          '<span class="vol-idx">' + (i + 1) + '</span>' +
          '<button class="btn btn-sm vol-up" type="button" title="上移"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="btn btn-sm vol-down" type="button" title="下移"' + (i === vols.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<input type="text" class="vol-title" placeholder="卷名，例如 第三卷" value="' + UI.esc(v.title) + '" aria-label="卷名">' +
          '<span class="vol-count" title="这一卷的章数">' + (counts[v.id] || 0) + ' 篇</span>' +
          (book && !book.locked
            ? '<button class="btn btn-sm vol-lock" type="button" data-vid="' + UI.esc(v.id) + '" title="' +
                (v.locked ? '公开这一卷（原本公开过的章节解回公开）' : '整体加密这一卷（公开章节会重新加密并换新 gist）') + '">' +
                (v.locked ? '🔓' : '🔒') + '</button>'
            : '') +
          '<button class="btn btn-sm vol-del" type="button" title="删除这一卷">×</button>' +
        '</div>';
      }).join('');
    }
    $('vol-hint').textContent = vols.length
      ? vols.length + ' 卷' + (orphanN ? ' · 删掉的卷里有 ' + orphanN + ' 章会回到「未分卷」' : '')
      : '';
  }

  async function delVol(i) {
    var v = vols[i];
    if (v.locked) { UI.toast('这一卷已整体加密，请先点 🔓 公开它再删除', 'error'); return; }
    var n = counts[v.id] || 0;
    if (n > 0) {
      var ok = await UI.confirmBox('「' + (v.title || '未命名卷') + '」里还有 ' + n + ' 章。\n删除这一卷后，这些章会回到「未分卷」，文章本身不会被删。');
      if (!ok || stale()) return;
    }
    vols.splice(i, 1);
    orphanN += n;
    renderVols();
    renderPreview();
  }

  /* ---------- 外链行 ---------- */

  function addLinkRow(label, url) {
    var row = document.createElement('div');
    row.className = 'link-row';
    row.innerHTML =
      '<input type="text" class="lk-label" placeholder="名称，例如 豆瓣" value="' +
        UI.esc(label || '') + '">' +
      '<input type="text" class="lk-url" placeholder="https://…" value="' + UI.esc(url || '') + '">' +
      '<button class="btn btn-sm lk-del" type="button" title="删除这条">×</button>';
    row.querySelector('.lk-del').onclick = function () { row.remove(); renderPreview(); };
    row.querySelectorAll('input').forEach(function (i) { i.addEventListener('input', renderPreview); });
    $('links').appendChild(row);
    return row;
  }

  function renderLinks(list) {
    $('links').innerHTML = '';
    var n = Math.max(2, list.length);
    for (var i = 0; i < n; i++) {
      var l = list[i] || {};
      addLinkRow(l.label, l.url);
    }
  }

  function collectLinks() {
    return UI.qsa('.link-row', $('links')).map(function (r) {
      return {
        label: r.querySelector('.lk-label').value.trim(),
        url: r.querySelector('.lk-url').value.trim()
      };
    }).filter(function (l) { return l.url; });
  }

  /* ---------- 预览 ---------- */

  function renderPreview() {
    var b = {
      id: book ? book.id : 'preview',
      title: $('f-title').value.trim() || '未命名文集',
      shelf: $('f-shelf').value.trim(),
      author: $('f-author').value.trim(),
      desc: $('f-desc').value.trim(),
      cover: $('f-cover').value.trim()
    };
    var cover = UI.safeUrl(b.cover)
      ? '<div class="book-cover"><img src="' + UI.esc(UI.safeUrl(b.cover)) + '" alt="" loading="lazy" ' +
        'onerror="this.parentNode.style.display=\'none\'"></div>'
      : '';
    var volCount = vols.length;
    var n = book ? Store.articles({ book: book.id }).length : 0;
    $('preview').innerHTML =
      '<a class="book-card' + (cover ? ' has-cover' : '') + '" href="javascript:void(0)">' + cover +
        '<div class="book-body">' +
          '<div class="book-kicker">' + (b.shelf ? UI.esc(b.shelf) : '文集') + '</div>' +
          '<div class="book-title">' + UI.esc(b.title) + '</div>' +
          (b.author ? '<div class="book-author">' + UI.esc(b.author) + '</div>' : '') +
          '<div class="book-meta">' + volCount + ' 卷 · ' + n + ' 篇</div>' +
          (b.desc ? '<div class="book-desc">' + UI.esc(b.desc) + '</div>' : '') +
          '<div class="book-open">查看目录 →</div>' +
        '</div></a>';
  }

  /* ---------- 可见性（v18 整本加密） ---------- */

  function bookVisValue() {
    var el = document.querySelector('input[name="bookvis"]:checked');
    return el ? el.value : 'public';
  }

  function setBookVis(v) {
    $('bv-public').checked = v !== 'locked';
    $('bv-locked').checked = v === 'locked';
    $('bv-hint').textContent = v === 'locked'
      ? '整本文集（名称、作者、简介、封面、外链、所有卷与章节）都藏进加密索引，未解锁 / 未登录完全看不到。保存时：原本公开的章节会用站点密码重新加密，新建干净 gist、校验后删除旧公开 gist；原本单独加密的章节保持原样。'
      : '公开在索引里，读者可见；单独加密的章节仍然隐藏，不受影响。';
  }
  $('bv-public').onchange = function () { setBookVis('public'); };
  $('bv-locked').onchange = function () { setBookVis('locked'); };

  /** 把表单里的文集信息与分卷写进 Store（不导航） */
  function applyMeta() {
    var links = collectLinks();
    Store.updateBook(bookId, {
      title: $('f-title').value.trim(),
      shelf: $('f-shelf').value.trim(),
      author: $('f-author').value.trim(),
      desc: $('f-desc').value.trim(),
      cover: $('f-cover').value.trim(),
      links: links
    });
    Store.setVolumes(bookId, vols.map(function (v) { return { id: v.id, title: String(v.title || '').trim() }; }));
  }

  /* ---------- 保存 ---------- */

  async function save() {
    var title = $('f-title').value.trim();
    if (!title) { UI.toast('文集名不能为空', 'error'); $('f-title').focus(); return; }

    var links = collectLinks();
    for (var i = 0; i < links.length; i++) {
      if (!UI.safeUrl(links[i].url)) {
        UI.toast('外链只能填 http(s) 地址：' + links[i].url, 'error');
        return;
      }
    }

    // 分卷校验：不能空名、不能重名（重名的话写文章页的「新建卷」会认错卷）
    var bad = -1, badMsg = '';
    for (var vi = 0; vi < vols.length; vi++) {
      var nm = String(vols[vi].title || '').trim();
      vols[vi].title = nm;
      if (!nm) { bad = vi; badMsg = '第 ' + (vi + 1) + ' 卷还没有名字'; break; }
      for (var vj = 0; vj < vi; vj++) {
        if (vols[vj].title === nm) { bad = vi; badMsg = '卷名重复：' + nm; break; }
      }
      if (bad >= 0) break;
    }
    if (bad >= 0) {
      var badRow = document.querySelector('.vol-edit-row[data-idx="' + bad + '"] .vol-title');
      if (badRow) { badRow.classList.add('is-bad'); badRow.focus(); }
      UI.toast(badMsg, 'error');
      return;
    }

    var wasLocked = !!(book && book.locked);
    var wantLocked = bookVisValue() === 'locked';
    if (wantLocked !== wasLocked) {
      if (wantLocked && Store.hasSecret() && !Store.isUnlocked()) {
        var uok = await Store.unlockFlow();
        if (!uok) return;
        Router.render();
        return;
      }
      var ok = await UI.confirmBox(wantLocked
        ? '整本加密文集「' + title + '」：名称、作者、简介、封面、分卷与全部章节都会藏进加密索引；原本公开的章节会用站点密码重新加密（新建干净 gist → 校验 → 删除旧公开 gist，清掉历史里的明文）。未解锁 / 未登录完全看不到。确定吗？'
        : '把文集「' + title + '」恢复公开：名称、简介、作者、封面、分卷回到公开索引，原本公开过的章节解回公开（单独加密的章节仍然保持加密）。确定吗？');
      if (!ok) return;
    }

    $('btn-save').disabled = true;
    $('status').textContent = '保存中…';
    try {
      applyMeta();
      await Store.saveIndex();
      if (wantLocked !== wasLocked) {
        var pg = UI.progress(wantLocked ? '正在加密整本文集…' : '正在恢复公开…', '文集「' + title + '」');
        try {
          await Store.setBookLocked(bookId, wantLocked, function (d, t, label) { pg.set(d, t, label); });
        } finally { pg.close(); }
      }
      UI.toast(wantLocked !== wasLocked ? (wantLocked ? '已保存并整本加密' : '已保存并恢复公开') : '已保存');
      UI.go('#/group?t=book&id=' + encodeURIComponent(bookId));
    } catch (e) {
      $('status').textContent = '保存失败：' + e.message;
      UI.toast('保存失败：' + e.message, 'error');
    } finally {
      $('btn-save').disabled = false;
    }
  }

  async function toggleVolLock(vid, i) {
    var v = vols[i];
    if (!v) return;
    var lock = !v.locked;
    if (lock && Store.hasSecret() && !Store.isUnlocked()) {
      var uok = await Store.unlockFlow();
      if (uok) Router.render();
      return;
    }
    var ok = await UI.confirmBox(lock
      ? '整体加密卷「' + (v.title || '未命名卷') + '」：卷名与这一卷的 ' + (counts[vid] || 0) + ' 章都会藏进加密索引；原本公开的章节会用站点密码重新加密（新建干净 gist → 校验 → 删除旧公开 gist）。确定吗？'
      : '把卷「' + (v.title || '未命名卷') + '」恢复公开：卷名回到公开索引，原本公开过的章节解回公开；单独加密的章节仍然保持加密。确定吗？');
    if (!ok) return;
    $('btn-save').disabled = true;
    try {
      applyMeta();
      await Store.saveIndex();
      var pg = UI.progress(lock ? '正在加密这一卷…' : '正在恢复公开…', '卷「' + (v.title || '') + '」');
      try {
        await Store.setVolumeLocked(bookId, vid, lock, function (d, t, label) { pg.set(d, t, label); });
      } finally { pg.close(); }
      UI.toast(lock ? '已加密这一卷' : '已公开这一卷');
      Router.render();
    } catch (e) {
      UI.toast((lock ? '加密' : '公开') + '失败：' + e.message, 'error');
      $('btn-save').disabled = false;
    }
  }

  /* ---------- 启动 ---------- */

  async function boot() {
    if (!(await gateCheck())) return;

    if (!window.SITE || !SITE.indexGistId || !bookId) {
      Shell.mount({ current: 'books' });
      $('notice').innerHTML = '<div class="notice">缺少文集 id，或站点还没初始化（先跑 setup.html）。</div>';
      return;
    }

    Shell.mount({ current: 'books' });
    try {
      IDX = await Store.load();
      if (stale()) return;
    } catch (e) {
      $('notice').innerHTML = '<div class="notice">索引读取失败：' + UI.esc(e.message) + '</div>';
      return;
    }

    if (stale()) return;
    try { Store.migrationBanners($('notice')); } catch (e) {}

    book = Store.books().find(function (x) { return x.id === bookId; });
    if (!book) {
      $('notice').innerHTML = '<div class="notice">找不到这本文集。</div>';
      return;
    }

    if (Store.hasSecret() && !Store.isUnlocked()) {
      editorBox.style.display = 'none';
      var ub = document.createElement('div');
      ub.className = 'notice notice-warn';
      ub.innerHTML = '<span>🔒 编辑文集（分卷、章节统计、删除）前需要先解锁：本站的加密章节在解锁后才会显示，免得漏算或误删。</span>' +
        '<button class="btn btn-sm btn-primary" id="btn-unlock-be">输入内容密码解锁</button>';
      $('notice').appendChild(ub);
      Shell.setCrumbs([
        { t: '全部文章', href: '#/' },
        { t: '文集', href: '#/books' },
        { t: '编辑信息' }
      ]);
      document.getElementById('btn-unlock-be').onclick = function () {
        Store.unlockFlow().then(function (ok) { if (ok) Router.render(); });
      };
      return;
    }

    Shell.setCrumbs([
      { t: '全部文章', href: '#/' },
      { t: '文集', href: '#/books' },
      { t: book.title, href: '#/group?t=book&id=' + encodeURIComponent(book.id) },
      { t: '编辑信息' }
    ]);

    $('f-title').value = book.title || '';
    $('f-shelf').value = book.shelf || '';
    $('f-author').value = book.author || '';
    $('f-desc').value = book.desc || '';
    $('f-cover').value = book.cover || '';
    renderLinks(linksOf(book));

    vols = Store.volumes(book.id).map(function (v) { return { id: v.id, title: v.title || '', locked: !!v.locked }; });
    counts = {};
    Store.articles({ book: book.id }).forEach(function (a) {
      if (a.volume) counts[a.volume] = (counts[a.volume] || 0) + 1;
    });
    orphanN = 0;
    renderVols();
    setBookVis(book.locked ? 'locked' : 'public');
    $('lnk-batch').setAttribute('href', '#/batch?id=' + encodeURIComponent(bookId));

    $('vol-list').addEventListener('input', function (ev) {
      var inp = ev.target;
      if (!inp.classList || !inp.classList.contains('vol-title')) return;
      var i = Number(inp.closest('.vol-edit-row').getAttribute('data-idx'));
      if (vols[i]) { vols[i].title = inp.value; inp.classList.remove('is-bad'); }
    });
    $('vol-list').addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('button') : null;
      if (!btn) return;
      var row = btn.closest('.vol-edit-row');
      if (!row) return;
      var i = Number(row.getAttribute('data-idx'));
      if (btn.classList.contains('vol-up') && i > 0) {
        var t = vols[i - 1]; vols[i - 1] = vols[i]; vols[i] = t;
        renderVols();
      } else if (btn.classList.contains('vol-down') && i < vols.length - 1) {
        var t2 = vols[i + 1]; vols[i + 1] = vols[i]; vols[i] = t2;
        renderVols();
      } else if (btn.classList.contains('vol-del')) {
        delVol(i);
      } else if (btn.classList.contains('vol-lock')) {
        toggleVolLock(btn.getAttribute('data-vid'), i);
      }
    });
    $('btn-add-vol').onclick = function () {
      vols.push({ id: Store.newId('v'), title: '', locked: false });
      renderVols();
      renderPreview();
      var inputs = $('vol-list').querySelectorAll('.vol-title');
      if (inputs.length) inputs[inputs.length - 1].focus();
    };

    // 已有分组做成候选
    var names = Store.shelves().map(function (s) { return s.name; }).filter(Boolean);
    $('shelf-list').innerHTML = names.map(function (n) {
      return '<option value="' + UI.esc(n) + '">';
    }).join('');

    ['f-title', 'f-shelf', 'f-author', 'f-desc', 'f-cover'].forEach(function (id) {
      $(id).addEventListener('input', renderPreview);
    });
    $('btn-add-link').onclick = function () { addLinkRow('', ''); };
    $('btn-save').onclick = save;
    $('btn-cancel').onclick = function () {
      UI.go('#/group?t=book&id=' + encodeURIComponent(bookId));
    };
    $('btn-del-book').onclick = async function () {
      var cnt = Store.articles({ book: book.id }).length;
      var nvol = Store.volumes(book.id).length;
      var ok = await UI.confirmBox('删除文集「' + book.title + '」：会连同 ' + nvol + ' 卷、' + cnt +
        ' 篇文章一起删除（每篇文章的 gist 也一并删除），无法恢复。确定吗？');
      if (!ok) return;
      try {
        await Store.removeBook(book.id);
        UI.toast('已删除文集「' + book.title + '」');
        Router.go('#/books');
      } catch (e) { UI.toast('删除失败：' + e.message, 'error'); }
    };

    renderPreview();
    UI.setStatus($('status'), '文集信息存在索引 gist 里，保存后对读者立即可见', '');
  }

  boot();
    }
  };
})();
