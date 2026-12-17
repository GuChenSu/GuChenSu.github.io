/* assets/views/home.js —— 首页（全部文章 / 散章 / 文集）
   由 #/ 的哈希路由挂载（#/ · #/loose · #/books），自己不是页面。 */
(function () {
  window.Views = window.Views || {};

  window.Views.home = {
    deps: [],
    html: function () {
      return `<div class="wrap">
  <div class="crumbs-host"><div id="crumbs"></div></div>
  <div id="notice"></div>

  <div class="layout">
    <aside class="tree-col">
      <div class="tree" id="tree"></div>
      <div class="tree-actions" id="tree-actions"></div>
    </aside>

    <main>
      <div class="page-head" id="page-head">
        <div class="kicker" id="view-kicker" style="display:none"></div>
        <div class="head-line">
          <h1 id="view-title">全部文章</h1>
          <span class="n" id="view-count"></span>
        </div>
        <p class="sub" id="view-sub" style="display:none"></p>
        <div class="head-actions" id="head-actions"></div>
      </div>
      <div class="chips" id="chips" style="display:none"></div>
      <div id="lock-hint"></div>

      <section id="books-section"></section>
      <div class="list" id="list"></div>
      <div class="status-line" id="status"></div>
    </main>
  </div>
</div>`;
    },
    mount: function (sub, query) {
  /* 一个页面管三种视图：全部文章 / 散章 / 文集（含书架分组）。
     切换时只换 DOM，不重新加载页面 —— 左侧目录、顶栏、面包屑都不会动。 */

  var IDX = null;
  var state = { view: 'all', q: '', tag: '', shelf: null };
  var unlocked = false;

  var elList = document.getElementById('list');
  var elTree = document.getElementById('tree');
  var elTreeActions = document.getElementById('tree-actions');
  var elStatus = document.getElementById('status');
  var elNotice = document.getElementById('notice');
  var elHead = document.getElementById('page-head');
  var elKicker = document.getElementById('view-kicker');
  var elTitle = document.getElementById('view-title');
  var elCount = document.getElementById('view-count');
  var elSub = document.getElementById('view-sub');
  var elActions = document.getElementById('head-actions');
  var elChips = document.getElementById('chips');
  var elBooks = document.getElementById('books-section');
  var elLockHint = document.getElementById('lock-hint');

  /* ---------- URL ---------- */

  // 视图（all / loose / books）由路由决定，查询串只管搜索词、标签、书架
  function parseSearch(search) {
    var p = new URLSearchParams(search || '');
    state.q = p.get('q') || '';
    state.tag = p.get('tag') || '';
    state.shelf = (state.view === 'books' && p.has('shelf')) ? (p.get('shelf') || '') : null;
  }

  /** 当前状态对应的地址：视图走路由（#/loose、#/books?shelf=…），查询串跟在后面 */
  function urlFor() {
    var p = new URLSearchParams();
    if (state.shelf !== null) p.set('shelf', state.shelf);
    if (state.q) p.set('q', state.q);
    if (state.tag) p.set('tag', state.tag);
    var qs = p.toString();
    var base = state.view === 'all' ? '#/' : '#/' + state.view;
    return base + (qs ? '?' + qs : '');
  }

  /* 只换地址、不重新挂载：搜索框每敲一个字都走这里，所以用 replaceState */
  function commit(push) {
    var url = urlFor();
    try {
      if (push) history.pushState(state, '', url);
      else history.replaceState(state, '', url);
    } catch (e) {}
    render();
  }

  /* ---------- 顶栏 / 侧栏：先画结构，不等数据 ---------- */

  function paintShell() {
    Shell.mount({
      current: state.view,
      search: true,
      query: state.q,
      onSearch: function (v) {
        state.q = String(v || '').trim();
        state.tag = '';
        commit(false);
      }
    });
  }

  function paintTree() {
    Shell.tree(elTree, state.view);
  }

  /* ---------- 标签 ---------- */

  function renderChips() {
    // 标签只属于「全部文章」这一屏，切到散章/文集时收起来
    if (!IDX || (state.view !== 'all' && !state.tag)) { elChips.style.display = 'none'; return; }
    var counter = {};
    Object.keys(IDX.articles).forEach(function (k) {
      (IDX.articles[k].tags || []).forEach(function (t) { counter[t] = (counter[t] || 0) + 1; });
    });
    var tags = Object.keys(counter).sort(function (a, b) { return counter[b] - counter[a]; }).slice(0, 12);
    if (!tags.length) { elChips.style.display = 'none'; return; }
    elChips.style.display = '';
    var html = '';
    tags.forEach(function (t) {
      html += '<button class="chip' + (state.tag === t ? ' on' : '') + '" data-tag="' + UI.esc(t) + '">' +
        UI.esc(t) + ' <span style="opacity:.6">' + counter[t] + '</span></button>';
    });
    elChips.innerHTML = html;
    UI.qsa('.chip', elChips).forEach(function (ch) {
      ch.onclick = function () {
        state.tag = state.tag === ch.dataset.tag ? '' : ch.dataset.tag;
        state.view = 'all';
        state.shelf = null;
        commit(false);
      };
    });
  }

  /* ---------- 文章卡片 ---------- */

  function articleCard(a, opts) {
    var o = opts || {};
    var book = a.book ? Store.books().find(function (b) { return b.id === a.book; }) : null;
    var lock = a.locked ? '<span class="badge-lock">加密</span>' : '<span class="badge-open">公开</span>';
    var tags = (a.tags || []).map(function (t) {
      return '<span class="tag">' + UI.esc(t) + '</span>';
    }).join(' ');

    var where = '';
    if (book) {
      var vol = a.volume ? Store.volumes(book.id).find(function (v) { return v.id === a.volume; }) : null;
      where = '<span>' + UI.esc(book.title) + (vol ? ' · ' + UI.esc(vol.title) : '') + '</span>';
    } else if (a.collection) {
      var c = Store.collection(a.collection);
      var sec = a.section ? Store.section(a.section) : null;
      if (c) where = '<span>' + UI.esc(c.title) + (sec ? ' · ' + UI.esc(sec.title) : '') + '</span>';
    }

    return '<article class="card' + (o.first ? ' first' : '') + '">' +
      '<h2><a href="#/read?a=' + encodeURIComponent(a.id) + '">' + UI.esc(a.title) + '</a></h2>' +
      '<div class="meta">' +
        '<span>' + UI.fmtDate(a.date) + '</span>' + lock +
        (a.words ? '<span>' + a.words + ' 字</span>' : '') +
        where + tags +
      '</div>' +
      (a.summary ? '<p class="summary">' + UI.esc(a.summary) + '</p>' : '') +
      '</article>';
  }

  function looseCard(a) {
    return articleCard(a, {});
  }

  /* 页头统一：kicker + 26px 标题 + 一行副标题。三种视图高度一样，切换时不会跳。 */
  function head(kicker, title, sub, count) {
    elHead.className = 'page-head';
    elKicker.style.display = '';
    elKicker.textContent = kicker;
    elTitle.textContent = title;
    elCount.textContent = count == null ? '' : String(count);
    elSub.style.display = '';
    elSub.textContent = sub || '';
    elActions.innerHTML = '';
  }

  /* ---------- 视图一：全部文章 ---------- */

  function renderAll() {
    var all = Store.articles({});
    var books = Store.books();
    var colls = Store.collections();
    var loose = Store.articles({ loose: true });
    // 散章里属于某个合集的，收进合集卡片；只有真正「哪儿都不属于」的才平铺成文章卡片
    var alone = loose.filter(function (a) { return !a.collection; });

    head('目录', '全部文章',
      all.length
        ? loose.length + ' 篇散章'
          + (colls.length ? '（' + colls.length + ' 个合集）' : '')
          + ' · ' + books.length + ' 本文集'
        : '还没有文章。登录后到「写文章」开始。',
      all.length + ' 篇');

    if (books.length) {
      elBooks.innerHTML = '<div class="section-head">' +
        '<h3>文集</h3><a class="more" href="#/books">全部 ' + books.length + ' 本 →</a></div>' +
        '<div class="book-grid">' + books.map(Shell.bookCard).join('') + '</div>';
    } else {
      elBooks.innerHTML = '';
    }

    if (!loose.length) {
      elList.innerHTML = all.length ? '' : '<div class="empty">还没有文章。登录后到「写文章」开始。</div>';
      return;
    }

    var html = '';
    if (colls.length) {
      html += '<div class="section-head"><h3>散章 · 合集</h3>' +
        '<a class="more" href="#/loose">全部 ' + colls.length + ' 个 →</a></div>' +
        '<div class="book-grid">' + colls.map(collCard).join('') + '</div>';
    }
    if (alone.length) {
      var shown = alone.slice(0, 10);
      html += '<div class="section-head"><h3>散章 · 未归类</h3>' +
        (alone.length > shown.length
          ? '<a class="more" href="#/loose">全部 ' + alone.length + ' 篇 →</a>'
          : '<span class="more">' + alone.length + ' 篇</span>') + '</div>' +
        '<div class="list">' + shown.map(function (a) { return articleCard(a, {}); }).join('') + '</div>';
    }
    if (!html) {
      html = '<div class="empty">散章都收在合集里了。点上面的卡片进去看具体文章，或到 <a href="#/loose">散章</a> 页按小节浏览。</div>';
    }
    elList.innerHTML = html;
  }

  /* ---------- 视图二：散章 ---------- */

  function collCard(c) {
    var list = Store.articles({ collection: c.id });
    var secs = Store.sections(c.id).length;
    return '<a class="book-card coll-card" href="#/group?t=coll&id=' + encodeURIComponent(c.id) + '">' +
      '<div class="book-body">' +
        '<div class="book-kicker">合集' + (c.locked ? ' <span class="badge-lock">🔒 整体加密</span>' : '') + '</div>' +
        '<div class="book-title">' + UI.esc(c.title) + '</div>' +
        '<div class="book-meta">' + secs + ' 个小节 · ' + list.length + ' 篇</div>' +
        (c.desc ? '<div class="book-desc">' + UI.esc(c.desc) + '</div>' : '') +
      '</div></a>';
  }

  function renderLoose() {
    var colls = Store.collections();
    var loose = Store.articles({ loose: true });
    var alone = loose.filter(function (a) { return !a.collection; });

    head('书架', '散章',
      (colls.length ? colls.length + ' 个合集 · ' : '') + alone.length + ' 篇未归类',
      loose.length + ' 篇');

    var html = '';
    if (colls.length) {
      html += '<div class="section-head"><h3>合集</h3><span class="more">按小节顺序排列</span></div>';
      html += '<div class="book-grid">' + colls.map(collCard).join('') + '</div>';
    }
    if (alone.length) {
      html += '<div class="section-head"><h3>未归类</h3><span class="more">' + alone.length + ' 篇</span></div>';
      html += '<div class="list">' + alone.map(looseCard).join('') + '</div>';
    }
    if (!loose.length) {
      html = '<div class="empty">还没有散章。文集里的章节算在文集下面，不算散章。</div>';
    }
    elBooks.innerHTML = '';
    elList.innerHTML = html;
  }

  /* ---------- 视图三：文集（书架分组） ---------- */

  function renderBooks() {
    var books = Store.books();
    var shelves = Store.shelves();
    var total = books.reduce(function (s, b) { return s + Store.articles({ book: b.id }).length; }, 0);

    if (state.shelf !== null) {
      var only = shelves.filter(function (s) { return (s.name || '') === state.shelf; })[0];
      head('书架', state.shelf || '未分组',
        only ? only.count + ' 本文集' : '这个分组是空的',
        only ? only.count + ' 本' : '');
      if (state.shelf && Auth.isLoggedIn()) {
        var shelfLocked = only && Store.booksInShelf(state.shelf).some(function (x) { return x.locked; });
        elActions.innerHTML =
          '<button class="btn btn-sm" id="btn-edit-shelf">编辑分组</button>' +
          '<button class="btn btn-sm" id="btn-lock-shelf">' + (shelfLocked ? '🔓 公开分组' : '🔒 加密分组') + '</button>' +
          '<button class="btn btn-sm btn-danger" id="btn-del-shelf">删除分组</button>';
        document.getElementById('btn-edit-shelf').onclick = function () { editShelf(state.shelf); };
        document.getElementById('btn-lock-shelf').onclick = function () { toggleShelfLock(state.shelf, !shelfLocked); };
        document.getElementById('btn-del-shelf').onclick = async function () {
          var ok = await UI.confirmBox('删除书架分组「' + state.shelf + '」：组里的 ' + (only ? only.count : 0) +
            ' 本文集不会删，会变成「未分组」。确定吗？');
          if (!ok) return;
          try {
            var r = await Store.removeShelf(state.shelf);
            UI.toast('已删除分组「' + state.shelf + '」' + (r ? '，' + r.books + ' 本文集回到未分组' : ''));
            Router.go('#/books');
          } catch (e) { UI.toast('删除失败：' + e.message, 'error'); }
        };
      }
      elBooks.innerHTML = '';
      elList.innerHTML = only
        ? '<div class="shelf-block"><div class="book-grid">' +
            Store.booksInShelf(state.shelf).map(Shell.bookCard).join('') + '</div></div>'
        : '<div class="empty">这个分组里还没有文集。回 <a href="#/books">全部文集</a> 看看。</div>';
      return;
    }

    var groups = shelves.filter(function (s) { return !!s.name; }).length;
    head('书架', '文集',
      books.length
        ? (groups ? groups + ' 个书架分组 · ' : '') + '共 ' + total + ' 篇'
        : '还没有文集',
      books.length + ' 本');

    if (!books.length) {
      elBooks.innerHTML = '';
      elList.innerHTML = '<div class="empty">还没有文集。在「写文章」里把文章归到一本新文集下就能建起来。</div>';
      return;
    }

    var html = '';
    shelves.forEach(function (s) {
      var shelfLocked = s.name && Store.booksInShelf(s.name).some(function (x) { return x.locked; });
      html += '<div class="shelf-block">' +
        '<div class="section-head"><h3>' + (s.name ? UI.esc(s.name) : '未分组') + '</h3>' +
        '<span class="more">' + s.count + ' 本' +
        (s.name && Auth.isLoggedIn()
          ? ' <button class="btn btn-xs shelf-edit" data-shelf="' + UI.esc(s.name) + '" title="改名 / 加密这个分组">编辑</button>' +
            ' <button class="btn btn-xs shelf-lock" data-shelf="' + UI.esc(s.name) + '" data-locked="' + (shelfLocked ? '1' : '') + '" title="整体加密 / 公开这个分组">' + (shelfLocked ? '🔓 公开' : '🔒 加密') + '</button>' +
            ' <button class="btn btn-xs btn-danger shelf-del" data-shelf="' + UI.esc(s.name) + '" title="删除这个分组">删除</button>'
          : '') +
        '</span></div>' +
        '<div class="book-grid">' + Store.booksInShelf(s.name).map(Shell.bookCard).join('') + '</div>' +
        '</div>';
    });
    elBooks.innerHTML = '';
    elList.innerHTML = html;
    UI.qsa('.shelf-edit', elList).forEach(function (btn) {
      btn.onclick = function () { editShelf(btn.dataset.shelf); };
    });
    UI.qsa('.shelf-lock', elList).forEach(function (btn) {
      btn.onclick = function () { toggleShelfLock(btn.dataset.shelf, !btn.dataset.locked); };
    });
    UI.qsa('.shelf-del', elList).forEach(function (btn) {
      btn.onclick = async function () {
        var name = btn.dataset.shelf;
        var cnt = Store.booksInShelf(name).length;
        var ok = await UI.confirmBox('删除书架分组「' + name + '」：组里的 ' + cnt +
          ' 本文集不会删，会变成「未分组」。确定吗？');
        if (!ok) return;
        try {
          await Store.removeShelf(name);
          UI.toast('已删除分组「' + name + '」');
          Router.render();
        } catch (e) { UI.toast('删除失败：' + e.message, 'error'); }
      };
    });
  }

  /* ---------- 书架分组：改名 / 整体加密（v18） ---------- */

  function editShelf(name) {
    UI.form('编辑书架分组', [{ name: 'name', label: '分组名称', value: name, placeholder: '例如 小说' }], { okText: '保存' })
      .then(async function (res) {
        if (!res) return;
        var nm = String(res.name || '').trim();
        if (!nm) { UI.toast('分组名不能为空', 'error'); return; }
        if (nm === name) return;
        try {
          await Store.renameShelf(name, nm);
          await Store.saveIndex();
          UI.toast('已改名为「' + nm + '」');
          Router.go('#/books?shelf=' + encodeURIComponent(nm));
        } catch (e) { UI.toast('改名失败：' + e.message, 'error'); }
      });
  }

  async function toggleShelfLock(name, lock) {
    if (lock && Store.hasSecret() && !Store.isUnlocked()) {
      var ok0 = await Store.unlockFlow();
      if (!ok0) return;
      Router.render();
      return;
    }
    var list = Store.booksInShelf(name);
    var cnt = list.reduce(function (s, b) { return s + Store.articles({ book: b.id }).length; }, 0);
    var msg = lock
      ? '整体加密书架分组「' + name + '」：组里的 ' + list.length + ' 本文集（连同卷、小节与 ' + cnt +
        ' 篇文章）都会藏进加密索引。其中公开章节会用站点密码重新加密，并新建干净的 gist、删除旧公开 gist（清掉历史里的明文）。未解锁 / 未登录时完全看不到这个分组。确定吗？'
      : '把书架分组「' + name + '」恢复公开：组里被整体加密的文集会回到公开索引，原本公开过的章节解回公开；单独加密的章节仍然保持加密。确定吗？';
    var ok = await UI.confirmBox(msg);
    if (!ok) return;
    var pg = UI.progress(lock ? '正在加密分组…' : '正在公开分组…', '分组「' + name + '」');
    try {
      await Store.setShelfLocked(name, lock, function (d, t, label) { pg.set(d, t, label); });
      pg.close();
      UI.toast(lock ? '已加密分组「' + name + '」' : '已公开分组「' + name + '」');
      if (lock && Store.hasSecret() && !Store.isUnlocked()) { /* 保持已解锁状态，无需处理 */ }
      Router.render();
    } catch (e) {
      pg.close();
      UI.toast((lock ? '加密' : '公开') + '失败：' + e.message, 'error');
    }
  }

  /* ---------- 搜索 / 标签结果 ---------- */

  function renderHits() {
    var hit = Store.articles({ q: state.q, tag: state.tag });
    head('筛选', state.q ? '搜索：' + state.q : '标签：' + state.tag,
      hit.length ? '' : '没有匹配的文章',
      hit.length + ' 篇');
    elBooks.innerHTML = '';
    elList.innerHTML = hit.length
      ? hit.map(function (a, i) { return articleCard(a, { first: i === 0 }); }).join('')
      : '<div class="empty">没有匹配的文章。 <a href="#/">回到全部文章</a></div>';
  }

  /* ---------- 面包屑 ---------- */

  function paintCrumbs() {
    var items;
    if (state.view === 'loose') {
      items = [{ t: '全部文章', href: '#/' }, { t: '散章' }];
    } else if (state.view === 'books') {
      items = [{ t: '全部文章', href: '#/' }];
      if (state.shelf !== null) {
        items.push({ t: '文集', href: '#/books' });
        items.push({ t: state.shelf || '未分组' });
      } else {
        items.push({ t: '文集' });
      }
    } else {
      items = [{ t: '首页' }];
    }
    Shell.setCrumbs(items);
  }

  /* ---------- 侧栏下方按钮 ---------- */

  function renderTreeActions() {
    if (!IDX) {
      elTreeActions.innerHTML = '';
      return;
    }
    var v3 = Store.isV3();
    var secret = Store.hasSecret();
    var html = '';
    if (Auth.isLoggedIn()) {
      html += '<a class="btn btn-sm btn-primary" href="#/edit" style="width:100%;margin-top:12px">＋ 写文章</a>';
    }
    if (!v3) {
      // 旧版索引（未升级）：加密文章还在公开索引里，保持原来的「登录后解锁」按钮
      if (Auth.isLoggedIn()) {
        var locked = Object.keys(IDX.articles).filter(function (k) { return IDX.articles[k].locked; }).length;
        if (locked) {
          html += '<button class="btn btn-sm" id="btn-unlock" style="width:100%;margin-top:6px">' +
            (unlocked ? '已解锁 · 点此锁定' : '解锁加密文章') + '</button>';
        }
      }
    } else if (secret) {
      // v3：所有访客都能解锁（解锁后才看得到加密文章）
      html += '<button class="btn btn-sm" id="btn-unlock" style="width:100%;' +
        (Auth.isLoggedIn() ? 'margin-top:6px' : 'margin-top:12px') + '">' +
        (unlocked ? '🔓 已解锁 · 点此锁定' : '🔒 解锁加密内容') + '</button>';
    }
    elTreeActions.innerHTML = html;

    var btn = document.getElementById('btn-unlock');
    if (!btn) return;
    btn.onclick = async function () {
      if (!v3) {
        // —— 旧版索引的解锁 / 锁定（行为与旧版一致）——
        if (unlocked) {
          Sec.clearSession();
          unlocked = false;
          UI.toast('已锁定');
          renderTreeActions();
          return;
        }
        UI.ask('输入内容密码', { type: 'password', desc: '用于解开本站加密文章，只保存在当前标签页内存里。' })
          .then(function (pw) {
            if (!pw) return;
            return Sec.openVault(pw).then(function (sk) {
              Sec.saveSession(sk);
              unlocked = true;
              UI.toast('已解锁');
              renderTreeActions();
            }).catch(function () { UI.toast('密码不正确', 'error'); });
          });
        return;
      }
      if (unlocked) {
        await Store.lock();
        unlocked = false;
        UI.toast('已锁定，已解锁的加密文章列表已隐藏');
        Router.render();
        return;
      }
      var ok = await Store.unlockFlow();
      if (!ok) return;
      unlocked = true;
      Router.render();
    };
  }

  /* 未解锁时的提示条：告诉访客本站有加密内容、解锁后才出现在列表里 */
  function renderLockHint() {
    if (!elLockHint) return;
    if (!IDX || !Store.hasSecret() || Store.isUnlocked()) {
      elLockHint.innerHTML = '';
      return;
    }
    elLockHint.innerHTML = '<div class="notice sec-hint">' +
      '<span>🔒 本站有加密内容：输入内容密码解锁后，加密的文章、文集、合集才会显示在目录和列表里。</span>' +
      '<button class="btn btn-sm btn-primary" id="btn-unlock-hint">解锁加密内容</button></div>';
    var b = document.getElementById('btn-unlock-hint');
    if (b) b.onclick = function () {
      Store.unlockFlow().then(function (ok) {
        if (ok) { unlocked = true; Router.render(); }
      });
    };
  }

  /* ---------- 渲染总入口 ---------- */

  function render() {
    if (!IDX) return;

    // 侧栏 / 顶栏：只换高亮，元素一律不重建
    Shell.setTreeActive(state.view);
    Shell.setNavActive(state.view);
    Shell.treeSubs({
      collections: Store.collections().map(function (c) {
        return { id: c.id, title: c.title, count: Store.articles({ collection: c.id }).length };
      }),
      shelves: Store.shelves()
    }, { shelf: state.view === 'books' ? state.shelf : undefined });

    paintCrumbs();
    renderChips();

    if (state.q || state.tag) renderHits();
    else if (state.view === 'loose') renderLoose();
    else if (state.view === 'books') renderBooks();
    else if (state.view === 'all') renderAll();
    else renderAll();

    renderLockHint();
    document.title = (state.view === 'loose' ? '散章'
      : state.view === 'books' ? (state.shelf !== null ? (state.shelf || '未分组') : '文集')
      : '全部文章') + ' · ' + Shell.siteTitle();
  }

  /* ---------- 启动 ---------- */

  function paintAll(idx) {
    IDX = idx;
    Shell.setTitle((idx.site && idx.site.title) || '我的博客');
    Shell.treeCounts({
      all: Object.keys(idx.articles).length,
      loose: Store.articles({ loose: true }).length,
      books: Store.books().length
    });
    render();
    renderTreeActions();
    try { Store.migrationBanners(elNotice); } catch (e) {}
  }

  async function boot() {
    if (!window.SITE || !SITE.indexGistId) {
      Shell.mount({ current: 'all' });
      Shell.tree(elTree, 'all');
      elNotice.innerHTML = '<div class="notice">站点还没初始化：先打开 <a href="setup.html">setup.html</a> ' +
        '生成密钥和索引 gist，再把配置粘进 <code>assets/config.js</code>。</div>';
      return;
    }

    // 1) 结构先出来（同步）
    paintShell();
    paintTree();
    Shell.skeletonCrumbs();

    // 2) 上一页留下的索引快照：有就直接画完整内容，网络回来再校正
    var snap = Store.peek();
    if (snap) {
      paintAll(snap);
      UI.setStatus(elStatus, '');
    } else {
      elTitle.textContent = state.view === 'loose' ? '散章' : state.view === 'books' ? '文集' : '全部文章';
      UI.setStatus(elStatus, '正在读取索引…');
    }

    // 3) 登录态：**必须等 restore 完成**再发第一个请求。
    //    restore 要读 IndexedDB 再走 WebCrypto 解密 token，不等它，这一发就是匿名的——
    //    吃 IP 的 60 次/小时（而不是令牌的 5000），还会把首屏直接卡在 403 上。
    await Auth.restore().catch(function () { return false; });
    Shell.refreshAuth();
    renderTreeActions();

    // 4) 网络
    try {
      var idx = await Store.load();
      unlocked = Store.isV3() ? Store.isUnlocked() : !!Sec.loadSession();
      paintAll(idx);
      UI.setStatus(elStatus, UI.rateText() || '');
      setTimeout(function () { UI.setStatus(elStatus, ''); }, 1600);
    } catch (e) {
      if (!snap) {
        elList.innerHTML = '<div class="empty" style="color:var(--danger)">加载失败：' + UI.esc(e.message) + '</div>';
        UI.setStatus(elStatus, 'GitHub API 剩余额度见控制台', 'error');
      } else {
        UI.setStatus(elStatus, '离线快照 · ' + UI.esc(e.message), 'error');
      }
    }
  }

  state.view = sub === 'loose' || sub === 'books' ? sub : 'all';
  parseSearch('?' + (query || ''));
  boot();

  // 同一个视图内换子页（/all ↔ /loose ↔ /books）由路由回调，不重新挂载
  window.Views.home.update = function (nextSub, nextQuery) {
    var prev = state.view;
    state.view = nextSub === 'loose' || nextSub === 'books' ? nextSub : 'all';
    parseSearch('?' + (nextQuery || ''));
    unlocked = Store.isV3() ? Store.isUnlocked() : !!Sec.loadSession();
    var cur = Store.get();
    if (cur) {
      IDX = cur;
      Shell.treeCounts({
        all: Object.keys(IDX.articles).length,
        loose: Store.articles({ loose: true }).length,
        books: Store.books().length
      });
    }
    render();
    renderTreeActions();
    try { Store.migrationBanners(); } catch (e) {}
    if (prev !== state.view) window.scrollTo(0, 0);
  };
    }
  };
})();
