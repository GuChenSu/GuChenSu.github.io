/* assets/views/group.js —— 文集 / 合集详情
   由 #/ 的哈希路由挂载（#/group），自己不是页面。 */
(function () {
  window.Views = window.Views || {};

  window.Views.group = {
    deps: [],
    html: function () {
      return `<div class="wrap">
  <div class="crumbs-host"><div id="crumbs"></div></div>
  <div id="notice"></div>

  <div class="layout">
    <!-- 左栏：封面、标题、作者、简介、外链、操作（与首页侧栏同宽） -->
    <aside class="tree-col book-side">
      <div class="book-hero" id="hero" style="display:none"><img id="hero-img" alt="" onerror="this.parentNode.style.display='none'"></div>
      <div class="side-kicker" id="kicker">文集</div>
      <h1 class="side-book-title" id="page-title">…</h1>
      <p class="side-sub" id="page-sub"></p>
      <div class="book-byline" id="byline" style="display:none"></div>
      <div class="book-links" id="links" style="display:none"></div>
      <div class="head-actions" id="head-actions"></div>
    </aside>

    <main>
      <section id="body"></section>
      <div class="status-line" id="status"></div>
    </main>
  </div>
</div>`;
    },
    mount: function (sub, query) {
  /* 挂载令牌：路由再次挂载本视图后，这次挂载的异步回调必须停手，
     否则会把上一条数据写进新的 DOM 里（SPA 才会有的竞态）。 */
  var TOKEN = (window.Views.group.token = {});
  function stale() { return window.Views.group.token !== TOKEN; }
  var IDX = null;
  var t = 'book';   // book | coll
  var id = '';

  var elBody = document.getElementById('body');
  var elStatus = document.getElementById('status');
  var elNotice = document.getElementById('notice');
  var elHero = document.getElementById('hero');
  var elHeroImg = document.getElementById('hero-img');
  var elKicker = document.getElementById('kicker');
  var elTitle = document.getElementById('page-title');
  var elSub = document.getElementById('page-sub');
  var elByline = document.getElementById('byline');
  var elLinks = document.getElementById('links');
  var elActions = document.getElementById('head-actions');

  function readParams() {
    t = UI.param('t') === 'coll' ? 'coll' : 'book';
    id = UI.param('id') || '';
  }

  function row(a, n) {
    return '<li class="toc-row">' +
      '<a href="#/read?a=' + encodeURIComponent(a.id) + '">' +
        (n != null ? '<span class="num">' + n + '</span>' : '') +
        '<span class="ti">' + UI.esc(a.title) + '</span>' +
        (a.locked ? '<span class="badge-lock">加密</span>' : '') +
      '</a></li>';
  }

  /* ---------- 未解锁提示 ---------- */

  function lockHintHTML() {
    if (!Store.hasSecret() || Store.isUnlocked()) return '';
    return '<div class="notice sec-hint"><span>🔒 本站有加密内容：解锁后加密的文章、文集、合集才会出现在列表里。</span>' +
      '<button class="btn btn-sm btn-primary" id="btn-unlock-group">解锁加密内容</button></div>';
  }

  function bindLockHint() {
    var b = document.getElementById('btn-unlock-group');
    if (!b) return;
    b.onclick = function () {
      Store.unlockFlow().then(function (ok) { if (ok) Router.render(); });
    };
  }

  /* ---------- v18：容器整体加密 / 公开 + 编辑 ---------- */

  async function ensureUnlockedForAdmin() {
    if (Store.hasSecret() && !Store.isUnlocked()) {
      var ok = await Store.unlockFlow();
      if (!ok) return false;
      Router.render();
      return false; // 重画后再点
    }
    return true;
  }

  async function runLock(what, lock, fn) {
    var ok = await UI.confirmBox(lock
      ? '整体加密' + what + '：它的元信息会从公开索引移进加密索引；里面原本公开的文章会用站点密码重新加密，并新建干净的 gist、删除旧公开 gist（清掉历史里的明文）。未解锁 / 未登录时完全看不到它。确定吗？'
      : '把' + what + '恢复公开：元信息回到公开索引，原本公开过的文章解回公开；单独加密的文章仍然保持加密。确定吗？');
    if (!ok) return;
    var pg = UI.progress(lock ? '正在加密…' : '正在公开…', what);
    try {
      var r = await fn(function (d, t, label) { pg.set(d, t, label); });
      pg.close();
      UI.toast((lock ? '已加密' : '已公开') + what + '（' + r.articles + ' 篇' + (lock ? '已加密' : '已恢复公开') + '）');
      Router.render();
    } catch (e) {
      pg.close();
      UI.toast((lock ? '加密' : '公开') + '失败：' + e.message, 'error');
    }
  }

  /* ---------- 文集 ---------- */

  function renderBook() {
    var b = Store.books().find(function (x) { return x.id === id; });
    if (!b) {
      elBody.innerHTML = '<div class="empty">找不到这本文集，可能已经被删掉了。</div>';
      return;
    }

    var vols = Store.volumes(b.id);
    var list = Store.articles({ book: b.id });
    var stats = vols.length + ' 卷 · ' + list.length + ' 篇';

    elKicker.textContent = (b.shelf || '文集') + (b.locked ? ' · 🔒 整本加密' : '');
    elTitle.textContent = b.title;
    elSub.textContent = b.desc ? b.desc : stats;
    document.title = b.title;

    // 封面：完整显示，不裁剪
    var cover = UI.safeUrl(b.cover);
    if (cover) {
      elHero.style.display = '';
      elHeroImg.src = cover;
    } else {
      elHero.style.display = 'none';
    }

    // 没有简介时 sub 已经显示了 stats，byline 不再重复一遍
    var by = [];
    if (b.author) by.push('作者：' + UI.esc(b.author));
    if (b.desc) by.push(stats);
    if (list.length) {
      var last = list.map(function (a) { return a.updated || a.date; }).sort().pop();
      if (last) by.push('最近更新 ' + UI.fmtFull(last));
    }
    if (by.length) {
      elByline.innerHTML = by.join('<br>');
      elByline.style.display = '';
    } else {
      elByline.style.display = 'none';
    }

    var links = (b.links || []).filter(function (l) { return l && UI.safeUrl(l.url); });
    if (links.length) {
      elLinks.innerHTML = links.map(function (l) {
        return '<a class="book-link" href="' + UI.esc(UI.safeUrl(l.url)) + '" target="_blank" rel="noopener">' +
          UI.esc(l.label || l.url) + '</a>';
      }).join('');
      elLinks.style.display = '';
    } else {
      elLinks.style.display = 'none';
    }

    elActions.innerHTML = '';
    if (Auth.isLoggedIn()) {
      elActions.innerHTML =
        '<a class="btn btn-sm btn-primary" href="#/edit?book=' + encodeURIComponent(b.id) + '">＋ 写新章</a>' +
        '<a class="btn btn-sm" href="#/bookedit?id=' + encodeURIComponent(b.id) + '">编辑文集信息</a>' +
        '<a class="btn btn-sm" href="#/batch?id=' + encodeURIComponent(b.id) + '">批量编辑章节</a>' +
        '<button class="btn btn-sm" id="btn-lock-book">' + (b.locked ? '🔓 公开文集' : '🔒 加密文集') + '</button>' +
        '<button class="btn btn-sm btn-danger" id="btn-del-book">删除文集</button>';
      document.getElementById('btn-lock-book').onclick = async function () {
        if (!(await ensureUnlockedForAdmin())) return;
        runLock('文集「' + b.title + '」', !b.locked, function (cb) {
          return Store.setBookLocked(b.id, !b.locked, cb);
        });
      };
      document.getElementById('btn-del-book').onclick = async function () {
        if (Store.hasSecret() && !Store.isUnlocked()) {
          var uok = await Store.unlockFlow();
          if (uok) Router.render();
          return;
        }
        var cnt = Store.articles({ book: b.id }).length;
        var nvol = Store.volumes(b.id).length;
        var ok = await UI.confirmBox('删除文集「' + b.title + '」：会连同 ' + nvol + ' 卷、' + cnt +
          ' 篇文章一起删除（每篇文章的 gist 也一并删除），无法恢复。确定吗？');
        if (!ok) return;
        try {
          var r = await Store.removeBook(b.id);
          UI.toast('已删除文集「' + b.title + '」' + (r ? '（' + r.chapters + ' 篇）' : ''));
          Router.go('#/books');
        } catch (e) { UI.toast('删除失败：' + e.message, 'error'); }
      };
    }

    if (!list.length) {
      elBody.innerHTML = lockHintHTML() + '<div class="empty">这本文集还没有章节。</div>';
      bindLockHint();
      return;
    }

    var orphan = list.filter(function (a) { return !a.volume; });
    var html = lockHintHTML();

    vols.forEach(function (v) {
      var chs = Store.articles({ book: b.id, volume: v.id });
      html += '<div class="vol">' +
        '<div class="vol-head"><h3>' + UI.esc(v.title) + (v.locked ? ' <span class="badge-lock">加密</span>' : '') + '</h3>' +
        '<span class="n">' + chs.length + ' 篇' +
        (Auth.isLoggedIn() && !b.locked
          ? ' <button class="btn btn-xs vol-lock" data-vid="' + UI.esc(v.id) + '" data-locked="' + (v.locked ? '1' : '') + '">' + (v.locked ? '🔓 公开本卷' : '🔒 加密本卷') + '</button>'
          : '') +
        '</span></div>' +
        (chs.length
          ? '<ol class="toc-list">' + chs.map(function (a, i) { return row(a, i + 1); }).join('') + '</ol>'
          : '<div class="vol-empty">这一卷还是空的。</div>') +
        '</div>';
    });

    if (orphan.length) {
      html += '<div class="vol"><div class="vol-head"><h3>未分卷</h3>' +
        '<span class="n">' + orphan.length + ' 篇</span></div>' +
        '<ol class="toc-list">' + orphan.map(function (a, i) { return row(a, i + 1); }).join('') + '</ol></div>';
    }
    elBody.innerHTML = html;
    bindLockHint();
    UI.qsa('.vol-lock', elBody).forEach(function (btn) {
      btn.onclick = async function () {
        if (!(await ensureUnlockedForAdmin())) return;
        var vid = btn.dataset.vid;
        var was = !!btn.dataset.locked;
        var v0 = Store.volumes(b.id).find(function (x) { return x.id === vid; }) || {};
        runLock('卷「' + (v0.title || '') + '」', !was, function (cb) {
          return Store.setVolumeLocked(b.id, vid, !was, cb);
        });
      };
    });
  }

  /* ---------- 合集：小节是分组，小节下面才是文章 ---------- */

  function renderColl() {
    var c = Store.collection(id);
    if (!c) {
      elBody.innerHTML = '<div class="empty">找不到这个合集。</div>';
      return;
    }

    var list = Store.articles({ collection: c.id });
    var secs = Store.sections(c.id);
    var noSec = list.filter(function (a) { return !a.section || !Store.section(a.section); });
    var stats = secs.length + ' 个小节 · ' + list.length + ' 篇';

    elKicker.textContent = '合集' + (c.locked ? ' · 🔒 整体加密' : '');
    elTitle.textContent = c.title;
    elSub.textContent = c.desc || stats;
    // 有简介时 sub 是简介，署名行补统计；没简介时 sub 就是统计，不再重复
    if (c.desc) {
      elByline.innerHTML = stats;
      elByline.style.display = '';
    } else {
      elByline.style.display = 'none';
    }
    document.title = c.title;
    elHero.style.display = 'none';
    elLinks.style.display = 'none';

    elActions.innerHTML = '';
    if (Auth.isLoggedIn()) {
      elActions.innerHTML +=
        '<a class="btn btn-sm btn-primary" href="#/edit?coll=' + encodeURIComponent(c.id) + '">＋ 写新篇</a>' +
        '<button class="btn btn-sm" id="btn-edit-coll">编辑合集</button>' +
        '<button class="btn btn-sm" id="btn-lock-coll">' + (c.locked ? '🔓 公开合集' : '🔒 加密合集') + '</button>' +
        '<button class="btn btn-sm btn-danger" id="btn-del-coll">删除合集</button>';
    }
    if (list.length) {
      elActions.innerHTML += '<a class="btn btn-sm btn-primary" href="#/read?a=' +
        encodeURIComponent(list[0].id) + '">读第一篇</a>';
    }
    var editColl = document.getElementById('btn-edit-coll');
    if (editColl) editColl.onclick = function () {
      UI.form('编辑合集', [
        { name: 'title', label: '合集名称', value: c.title, placeholder: '合集名称' },
        { name: 'desc', label: '简介（支持换行分段）', type: 'textarea', value: c.desc || '', rows: 4, placeholder: '一两句话说清这个合集是什么' }
      ], { okText: '保存' }).then(async function (res) {
        if (!res) return;
        try {
          Store.updateCollection(c.id, { title: res.title, desc: res.desc });
          await Store.saveIndex();
          UI.toast('已保存合集信息');
          Router.render();
        } catch (e) { UI.toast('保存失败：' + e.message, 'error'); }
      });
    };
    var lockColl = document.getElementById('btn-lock-coll');
    if (lockColl) lockColl.onclick = async function () {
      if (!(await ensureUnlockedForAdmin())) return;
      runLock('合集「' + c.title + '」', !c.locked, function (cb) {
        return Store.setCollectionLocked(c.id, !c.locked, cb);
      });
    };
    var delColl = document.getElementById('btn-del-coll');
    if (delColl) delColl.onclick = async function () {
      if (Store.hasSecret() && !Store.isUnlocked()) {
        var uok = await Store.unlockFlow();
        if (uok) Router.render();
        return;
      }
      var cnt = Store.articles({ collection: c.id }).length;
      var nsec = Store.sections(c.id).length;
      var ok = await UI.confirmBox('删除合集「' + c.title + '」：里面的 ' + cnt +
        ' 篇文章不会删，会回到「散章 · 未归类」；' + nsec + ' 个小节一并删除。确定吗？');
      if (!ok) return;
      try {
        await Store.removeCollection(c.id);
        UI.toast('已删除合集「' + c.title + '」');
        Router.go('#/loose');
      } catch (e) { UI.toast('删除失败：' + e.message, 'error'); }
    };

    if (!list.length && !secs.length) {
      elBody.innerHTML = lockHintHTML() + '<div class="empty">这个合集还没有小节。</div>';
      bindLockHint();
      return;
    }

    var html = lockHintHTML();
    secs.forEach(function (s) {
      var arts = list.filter(function (a) { return a.section === s.id; });
      html += '<div class="vol">' +
        '<div class="vol-head"><h3>' + UI.esc(s.title) + '</h3>' +
        '<span class="n">' + arts.length + ' 篇' +
        (s.locked ? ' <span class="badge-lock">加密</span>' : '') +
        (Auth.isLoggedIn()
          ? ' <button class="btn btn-xs sec-edit" data-sid="' + UI.esc(s.id) + '" title="编辑小节名称">编辑</button>' +
            (c.locked ? '' : ' <button class="btn btn-xs sec-lock" data-sid="' + UI.esc(s.id) + '" data-locked="' + (s.locked ? '1' : '') + '">' + (s.locked ? '🔓 公开' : '🔒 加密') + '</button>') +
            ' <button class="btn btn-xs btn-danger sec-del" data-sid="' + UI.esc(s.id) + '" title="删除这个小节">删除</button>'
          : '') +
        '</span></div>' +
        (arts.length
          ? '<ol class="toc-list">' + arts.map(function (a, i) { return row(a, i + 1); }).join('') + '</ol>'
          : '<div class="vol-empty">这一节还没有文章。</div>') +
        '</div>';
    });

    if (noSec.length) {
      html += '<div class="vol"><div class="vol-head"><h3>未归入小节</h3>' +
        '<span class="n">' + noSec.length + ' 篇</span></div>' +
        '<ol class="toc-list">' + noSec.map(function (a, i) { return row(a, i + 1); }).join('') + '</ol></div>';
    }
    elBody.innerHTML = html;
    bindLockHint();
    UI.qsa('.sec-edit', elBody).forEach(function (btn) {
      btn.onclick = function () {
        var s0 = Store.section(btn.dataset.sid);
        if (!s0) return;
        UI.form('编辑小节', [{ name: 'title', label: '小节名称', value: s0.title, placeholder: '小节名称' }], { okText: '保存' })
          .then(async function (res) {
            if (!res) return;
            try {
              Store.updateSection(s0.id, { title: res.title });
              await Store.saveIndex();
              UI.toast('已保存小节名称');
              Router.render();
            } catch (e) { UI.toast('保存失败：' + e.message, 'error'); }
          });
      };
    });
    UI.qsa('.sec-lock', elBody).forEach(function (btn) {
      btn.onclick = async function () {
        if (!(await ensureUnlockedForAdmin())) return;
        var sid = btn.dataset.sid;
        var s0 = Store.section(sid);
        if (!s0) return;
        var was = !!btn.dataset.locked;
        runLock('小节「' + s0.title + '」', !was, function (cb) {
          return Store.setSectionLocked(sid, !was, cb);
        });
      };
    });
    UI.qsa('.sec-del', elBody).forEach(function (btn) {
      btn.onclick = async function () {
        var sid = btn.dataset.sid;
        var s = Store.section(sid);
        if (!s) return;
        if (Store.hasSecret() && !Store.isUnlocked()) {
          var uok = await Store.unlockFlow();
          if (uok) Router.render();
          return;
        }
        var cnt = Store.articles({ collection: c.id }).filter(function (a) { return a.section === sid; }).length;
        var ok = await UI.confirmBox('删除小节「' + s.title + '」：这一节的 ' + cnt +
          ' 篇文章不会删，会回到合集的「未归入小节」。确定吗？');
        if (!ok) return;
        try {
          await Store.removeSection(sid);
          UI.toast('已删除小节「' + s.title + '」');
          Router.render();
        } catch (e) { UI.toast('删除失败：' + e.message, 'error'); }
      };
    });
  }

  /* ---------- 启动 ---------- */

  function paintCrumbs() {
    if (t === 'coll') {
      var c = Store.collection(id);
      Shell.setCrumbs([
        { t: '全部文章', href: '#/' },
        { t: '散章', href: '#/loose' },
        { t: c ? c.title : '合集' }
      ]);
    } else {
      var b = Store.books().find(function (x) { return x.id === id; });
      var items = [
        { t: '全部文章', href: '#/' },
        { t: '文集', href: '#/books' }
      ];
      if (b && b.shelf) {
        items.push({ t: b.shelf, href: '#/books?shelf=' + encodeURIComponent(b.shelf) });
      }
      items.push({ t: b ? b.title : '文集' });
      Shell.setCrumbs(items);
    }
  }

  async function boot() {
    if (!window.SITE || !SITE.indexGistId) {
      Shell.mount({ current: t === 'coll' ? 'loose' : 'books' });
      elNotice.innerHTML = '<div class="notice">站点还没初始化：先打开 <a href="setup.html">setup.html</a>。</div>';
      return;
    }

    Shell.mount({ current: t === 'coll' ? 'loose' : 'books' });
    Shell.skeletonCrumbs();

    // 上一页的索引快照：封面、标题、章节列表立刻出现，不用等网络
    var snap = Store.peek();
    if (snap) {
      IDX = snap;
      try {
        if (t === 'coll') renderColl(); else renderBook();
        paintCrumbs();
      } catch (e) {}
    }

    // 登录态先就位：restore 是异步的（IndexedDB + 解密），不等它首发请求就是匿名的
    await Auth.restore().catch(function () { return false; });
    if (stale()) return;
    Shell.refreshAuth();
    // 登录态回来了：重画一次，编辑入口才会出现（首屏那次还是未登录）
    if (Auth.isLoggedIn()) {
      try { if (t === 'coll') renderColl(); else renderBook(); paintCrumbs(); } catch (e) {}
    }

    if (!snap) elStatus.textContent = '正在读取索引…';
    try {
      IDX = await Store.load();
      if (stale()) return;
      Shell.setTitle((IDX.site && IDX.site.title) || '我的博客');
      try { Store.migrationBanners(elNotice); } catch (e) {}
      if (t === 'coll') renderColl(); else renderBook();
      paintCrumbs();
      UI.setStatus(elStatus, UI.rateText() || '', '');
    } catch (e) {
      if (stale()) return;
      elBody.innerHTML = '<div class="empty" style="color:var(--danger)">加载失败：' + UI.esc(e.message) + '</div>';
    }
  }

  readParams();
  boot();
    }
  };
})();
