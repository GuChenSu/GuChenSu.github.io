/* assets/views/bookbatch.js —— 批量编辑一本文集的章节
   由 #/ 的哈希路由挂载（#/batch?id=b_x），自己不是页面。
   能做的事：勾选若干章 → 一起换卷 / 一起上移下移 / 批量重命名（查找替换、加前缀）；
   单章也可以直接改标题、换卷、上下挪。只改索引 gist（标题 / 归属卷 / 卷内顺序），
   不碰文章正文的 gist。 */
(function () {
  window.Views = window.Views || {};

  window.Views.bookbatch = {
    deps: [],
    html: function () {
      return `<div class="wrap">
  <div class="crumbs-host"><div id="crumbs"></div></div>
  <div id="notice"></div>

  <div id="editor" style="display:none">
    <div class="edit-layout">
      <!-- 左栏：这一本文集的卡片，改完标题顺手对照一眼 -->
      <aside class="edit-side">
        <div class="side-sec">
          <div class="side-sec-head">当前文集</div>
          <div id="preview"></div>
          <p class="side-hint">改动只写进索引里的标题、归属卷和卷内顺序，不改文章正文。全部改完点右上角「保存」才生效；保存前可以随时「取消」。</p>
        </div>
      </aside>

      <!-- 右栏：工具条 + 按卷分组的章节列表 -->
      <div class="edit-main">
        <div class="editor-top">
          <h1 class="page-title" style="flex:1">批量编辑章节</h1>
          <button class="btn" id="btn-cancel">取消</button>
          <button class="btn btn-primary" id="btn-save">保存</button>
        </div>
        <div class="batch-bar" id="batch-bar">
          <label class="batch-all"><input type="checkbox" id="chk-all"><span> 全选</span></label>
          <span class="batch-n" id="sel-n">已选 0 篇</span>
          <span class="grow"></span>
          <select id="batch-vol" title="要移到的目标卷"></select>
          <button class="btn btn-sm" id="btn-move" type="button">移到该卷</button>
          <button class="btn btn-sm" id="btn-rename" type="button">重命名…</button>
          <button class="btn btn-sm" id="btn-up" type="button">上移</button>
          <button class="btn btn-sm" id="btn-down" type="button">下移</button>
        </div>
        <div id="body"></div>
        <div class="status-line" id="status"></div>
      </div>
    </div>
  </div>
</div>`;
    },
    mount: function (sub, query) {
      /* 挂载令牌：路由再次挂载本视图后，这次挂载的异步回调必须停手 */
      var TOKEN = (window.Views.bookbatch.token = {});
      function stale() { return window.Views.bookbatch.token !== TOKEN; }
      var bookId = UI.param('id') || '';
      var book = null;
      var vols = [];          // [{id,title}]，按显示顺序
      var lists = {};         // 卷 id（'' = 未分卷）→ [章 id]
      var info = {};          // 章 id → { title }
      var sel = {};           // 章 id → true
      var dirty = false;

      var $ = function (id) { return document.getElementById(id); };
      var elBody = $('body');
      var editorBox = $('editor');

      /* ---------- 登录 ---------- */

      async function gateCheck() {
        await Auth.restore().catch(function () { return false; });
        if (stale()) return false;
        if (Auth.isLoggedIn()) { editorBox.style.display = ''; return true; }
        location.replace('login.html?next=' + encodeURIComponent(UI.here()));
        return false;
      }

      /* ---------- 数据 ---------- */

      function displayOrder() {
        var order = vols.map(function (v) { return v.id; });
        order.push('');   // 未分卷永远排最后
        return order;
      }

      function selIds() {
        var out = [];
        displayOrder().forEach(function (vid) {
          (lists[vid] || []).forEach(function (id) { if (sel[id]) out.push(id); });
        });
        return out;
      }

      function volTitle(vid) {
        if (!vid) return '未分卷';
        for (var i = 0; i < vols.length; i++) if (vols[i].id === vid) return vols[i].title || '未命名卷';
        return '未分卷';
      }

      function volOptions(selected) {
        var html = '';
        vols.forEach(function (v) {
          html += '<option value="' + UI.esc(v.id) + '"' + (v.id === selected ? ' selected' : '') + '>' +
            UI.esc(v.title || '未命名卷') + '</option>';
        });
        html += '<option value=""' + (selected === '' ? ' selected' : '') + '>未分卷</option>';
        return html;
      }

      function renderPreview() {
        var cover = book && book.cover ? UI.safeUrl(book.cover) : '';
        var coverHtml = cover
          ? '<div class="book-cover"><img src="' + UI.esc(cover) + '" alt="" loading="lazy" ' +
            'onerror="this.parentNode.style.display=\'none\'"></div>'
          : '';
        $('preview').innerHTML = book
          ? '<a class="book-card' + (coverHtml ? ' has-cover' : '') + '" href="javascript:void(0)">' + coverHtml +
              '<div class="book-body">' +
                '<div class="book-kicker">' + (book.shelf ? UI.esc(book.shelf) : '文集') + '</div>' +
                '<div class="book-title">' + UI.esc(book.title) + '</div>' +
                (book.author ? '<div class="book-author">' + UI.esc(book.author) + '</div>' : '') +
                '<div class="book-meta">' + vols.length + ' 卷 · ' + Object.keys(info).length + ' 篇</div>' +
                (book.desc ? '<div class="book-desc">' + UI.esc(book.desc) + '</div>' : '') +
                '<div class="book-open">查看目录 →</div>' +
              '</div></a>'
          : '';
      }

      /* ---------- 渲染 ---------- */

      function renderBody() {
        var order = displayOrder();
        var total = Object.keys(info).length;
        if (!total) {
          elBody.innerHTML = '<div class="empty">这本文集还没有章节。</div>';
          updateBar();
          return;
        }
        var html = '';
        order.forEach(function (vid) {
          if (vid === '' && !(lists[''] || []).length) return;   // 没有未分卷的章就不显示这组
          var arr = lists[vid] || [];
          html += '<div class="vol" data-vol="' + UI.esc(vid) + '">' +
            '<div class="vol-head"><h3>' + UI.esc(volTitle(vid)) + '</h3>' +
            '<span class="n">' + arr.length + ' 篇</span></div>' +
            (arr.length
              ? arr.map(function (id, i) {
                  return '<div class="batch-row' + (sel[id] ? ' is-sel' : '') + '" data-id="' + UI.esc(id) + '">' +
                    '<input type="checkbox" class="row-chk"' + (sel[id] ? ' checked' : '') + ' aria-label="勾选这篇">' +
                    '<span class="num">' + (i + 1) + '</span>' +
                    '<input type="text" class="row-title" value="' + UI.esc(info[id].title || '') + '" aria-label="章节标题">' +
                    '<select class="row-vol" aria-label="所属卷"' + (vols.length ? '' : ' disabled') + '>' +
                      volOptions(vid) + '</select>' +
                    '<button class="btn btn-sm row-up" type="button" title="上移"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
                    '<button class="btn btn-sm row-down" type="button" title="下移"' + (i === arr.length - 1 ? ' disabled' : '') + '>↓</button>' +
                  '</div>';
                }).join('')
              : '<div class="vol-empty">这一卷是空的，可以从其他卷勾选章节移过来。</div>') +
          '</div>';
        });
        elBody.innerHTML = html;
        updateBar();
      }

      function updateBar() {
        var ids = selIds();
        var n = ids.length;
        var total = Object.keys(info).length;
        $('sel-n').textContent = '已选 ' + n + ' 篇';
        ['btn-move', 'btn-rename', 'btn-up', 'btn-down'].forEach(function (id) {
          $(id).disabled = n === 0;
        });
        var all = $('chk-all');
        all.disabled = !total;
        all.checked = n > 0 && n === total;
        all.indeterminate = n > 0 && n < total;
      }

      /* ---------- 操作 ---------- */

      function findLoc(id) {
        var keys = Object.keys(lists);
        for (var i = 0; i < keys.length; i++) {
          var k = (lists[keys[i]] || []).indexOf(id);
          if (k >= 0) return { vol: keys[i], i: k };
        }
        return null;
      }

      function moveOne(id, dir) {
        var loc = findLoc(id);
        if (!loc) return;
        var arr = lists[loc.vol];
        var j = loc.i + dir;
        if (j < 0 || j >= arr.length) return;
        var t = arr[j]; arr[j] = arr[loc.i]; arr[loc.i] = t;
        dirty = true;
        renderBody();
      }

      /* 把若干章移到某个卷的末尾：ids 按当前显示顺序传入，相对顺序不变 */
      function moveTo(ids, target) {
        if (target !== '' && !vols.some(function (v) { return v.id === target; })) return;
        var any = false;
        ids.forEach(function (id) {
          var loc = findLoc(id);
          if (!loc || loc.vol === target) return;
          lists[loc.vol].splice(loc.i, 1);
          lists[target] = lists[target] || [];
          lists[target].push(id);
          any = true;
        });
        if (!any) { UI.toast('选中的章节已经都在「' + volTitle(target) + '」里了'); return; }
        dirty = true;
        renderBody();
      }

      /* 勾选的章在各卷内各挪一步（不跨卷；跨卷请用「移到该卷」） */
      function moveSel(dir) {
        var ids = selIds();
        if (!ids.length) return;
        var moved = false;
        Object.keys(lists).forEach(function (vid) {
          var arr = lists[vid];
          var i;
          if (dir < 0) {
            for (i = 1; i < arr.length; i++) {
              if (sel[arr[i]] && !sel[arr[i - 1]]) {
                var t = arr[i]; arr[i] = arr[i - 1]; arr[i - 1] = t;
                moved = true;
              }
            }
          } else {
            for (i = arr.length - 2; i >= 0; i--) {
              if (sel[arr[i]] && !sel[arr[i + 1]]) {
                var t2 = arr[i]; arr[i] = arr[i + 1]; arr[i + 1] = t2;
                moved = true;
              }
            }
          }
        });
        if (!moved) { UI.toast(dir < 0 ? '勾选的章节已经到最上面了' : '勾选的章节已经到最下面了'); return; }
        dirty = true;
        renderBody();
      }

      function openRename() {
        var ids = selIds();
        if (!ids.length) return;
        var mask = document.createElement('div');
        mask.className = 'ui-mask';
        mask.innerHTML = '<div class="ui-dialog batch-rename">' +
          '<h3>批量重命名（' + ids.length + ' 篇）</h3>' +
          '<p class="ui-desc">在已勾选章节的标题里查找并替换。' +
            '「查找」留空时，会在标题最前面加上「替换为」；「替换为」留空就是删掉查找到的部分。</p>' +
          '<input class="ui-input" id="rn-find" type="text" placeholder="查找，例如 第1章">' +
          '<input class="ui-input" id="rn-repl" type="text" placeholder="替换为（留空即删除）">' +
          '<div class="ui-actions">' +
            '<button class="btn" type="button" data-act="cancel">取消</button>' +
            '<button class="btn btn-primary" type="button" data-act="ok">应用</button>' +
          '</div></div>';
        document.body.appendChild(mask);
        var find = mask.querySelector('#rn-find');
        var repl = mask.querySelector('#rn-repl');
        function close() { mask.remove(); document.removeEventListener('keydown', onKey, true); }
        function onKey(e) { if (e.key === 'Escape') close(); }
        document.addEventListener('keydown', onKey, true);
        mask.querySelector('[data-act="cancel"]').onclick = close;
        mask.querySelector('[data-act="ok"]').onclick = function () {
          var f = find.value, r = repl.value;
          if (!f && !r) { UI.toast('查找和替换都空着，没东西可改'); return; }
          ids.forEach(function (id) {
            var t = info[id].title || '';
            info[id].title = f ? t.split(f).join(r) : (r + t);
          });
          close();
          dirty = true;
          renderBody();
        };
        setTimeout(function () { find.focus(); }, 0);
      }

      /* ---------- 保存 / 取消 ---------- */

      async function save() {
        var all = Object.keys(info);
        // 标题不能空；输入框里没 trim 过的顺手 trim 掉
        for (var i = 0; i < all.length; i++) {
          var id = all[i];
          var t = String(info[id].title || '').trim();
          if (!t) {
            var row = elBody.querySelector('.batch-row[data-id="' + id + '"]');
            if (row) {
              var inp = row.querySelector('.row-title');
              inp.classList.add('is-bad');
              inp.focus();
              inp.scrollIntoView({ block: 'center', behavior: 'smooth' });
            }
            UI.toast('标题不能为空（「' + volTitle(findLoc(id) ? findLoc(id).vol : '') + '」第 ' + (findLoc(id) ? findLoc(id).i + 1 : 1) + ' 篇）', 'error');
            return;
          }
          info[id].title = t;
        }

        var plan = {};
        displayOrder().forEach(function (vid) {
          plan[vid] = (lists[vid] || []).map(function (cid) {
            return { id: cid, title: info[cid].title };
          });
        });

        $('btn-save').disabled = true;
        $('status').textContent = '保存中…';
        try {
          Store.applyChapterPlan(bookId, plan);
          await Store.saveIndex();
          if (stale()) return;
          dirty = false;
          UI.toast('已保存 ' + all.length + ' 篇的调整');
          UI.go('#/group?t=book&id=' + encodeURIComponent(bookId));
        } catch (e) {
          if (stale()) return;
          $('status').textContent = '保存失败：' + (e && e.message ? e.message : e);
          UI.toast('保存失败', 'error');
          $('btn-save').disabled = false;
        }
      }

      async function cancel() {
        if (dirty) {
          var ok = await UI.confirmBox('还有没保存的改动，确定放弃吗？');
          if (!ok || stale()) return;
        }
        UI.go('#/group?t=book&id=' + encodeURIComponent(bookId));
      }

      /* ---------- 启动 ---------- */

      async function boot() {
        if (!(await gateCheck())) return;

        if (!window.SITE || !SITE.indexGistId || !bookId) {
          Shell.mount({ current: 'books' });
          $('notice').innerHTML = '<div class="notice">缺少文集 id，或站点还没初始化（先跑 setup.html）。</div>';
          $('btn-save').disabled = true;
          $('btn-cancel').onclick = function () { UI.go('#/books'); };
          return;
        }

        Shell.mount({ current: 'books' });
        try {
          await Store.load();
          if (stale()) return;
        } catch (e) {
          if (stale()) return;
          $('notice').innerHTML = '<div class="notice">索引读取失败：' + UI.esc(e.message) + '</div>';
          $('btn-save').disabled = true;
          $('btn-cancel').onclick = function () { UI.go('#/books'); };
          return;
        }

        if (stale()) return;
        try { Store.migrationBanners($('notice')); } catch (e) {}
        if (Store.hasSecret() && !Store.isUnlocked()) {
          $('editor').style.display = 'none';
          var ub = document.createElement('div');
          ub.className = 'notice notice-warn';
          ub.innerHTML = '<span>🔒 批量编辑前需要先解锁：本站的加密章节在解锁后才会出现在列表里，免得漏改或把顺序弄乱。</span>' +
            '<button class="btn btn-sm btn-primary" id="btn-unlock-bb">输入内容密码解锁</button>';
          $('notice').appendChild(ub);
          Shell.setCrumbs([{ t: '全部文章', href: '#/' }, { t: '文集', href: '#/books' }, { t: '批量编辑章节' }]);
          document.getElementById('btn-unlock-bb').onclick = function () {
            Store.unlockFlow().then(function (ok) { if (ok) Router.render(); });
          };
          return;
        }

        book = Store.books().find(function (x) { return x.id === bookId; });
        if (!book) {
          $('notice').innerHTML = '<div class="notice">找不到这本文集。</div>';
          Shell.setCrumbs([{ t: '全部文章', href: '#/' }, { t: '文集', href: '#/books' }, { t: '批量编辑章节' }]);
          $('btn-save').disabled = true;
          $('btn-cancel').onclick = function () { UI.go('#/books'); };
          return;
        }

        Shell.setCrumbs([
          { t: '全部文章', href: '#/' },
          { t: '文集', href: '#/books' },
          { t: book.title, href: '#/group?t=book&id=' + encodeURIComponent(book.id) },
          { t: '批量编辑章节' }
        ]);
        document.title = '批量编辑章节 · ' + (book.title || '') + ' · ' + Shell.siteTitle();

        vols = Store.volumes(book.id).map(function (v) { return { id: v.id, title: v.title || '' }; });
        lists = { '': [] };
        vols.forEach(function (v) { lists[v.id] = []; });
        info = {};
        sel = {};

        Store.articles({ book: book.id }).forEach(function (a) {
          var vid = a.volume && lists[a.volume] ? a.volume : '';
          lists[vid].push(a.id);
          info[a.id] = { title: a.title || '' };
        });

        $('batch-vol').innerHTML = vols.map(function (v) {
          return '<option value="' + UI.esc(v.id) + '">' + UI.esc(v.title || '未命名卷') + '</option>';
        }).join('') + '<option value="">未分卷</option>';

        renderPreview();
        renderBody();
        UI.setStatus($('status'), '共 ' + Object.keys(info).length + ' 章 · ' + vols.length + ' 卷 · 调整完点「保存」才写回索引', '');

        // 勾选
        $('chk-all').addEventListener('change', function () {
          var on = this.checked;
          Object.keys(info).forEach(function (id) { if (on) sel[id] = true; else delete sel[id]; });
          renderBody();
        });
        elBody.addEventListener('change', function (ev) {
          var t = ev.target;
          if (t.classList.contains('row-chk')) {
            var row = t.closest('.batch-row');
            var id = row.getAttribute('data-id');
            if (t.checked) sel[id] = true; else delete sel[id];
            row.classList.toggle('is-sel', t.checked);
            updateBar();
          } else if (t.classList.contains('row-vol')) {
            var rid = t.closest('.batch-row').getAttribute('data-id');
            moveTo([rid], t.value);
          }
        });
        elBody.addEventListener('input', function (ev) {
          var t = ev.target;
          if (!t.classList.contains('row-title')) return;
          var id = t.closest('.batch-row').getAttribute('data-id');
          info[id].title = t.value;
          t.classList.remove('is-bad');
          dirty = true;
        });
        elBody.addEventListener('click', function (ev) {
          var btn = ev.target.closest ? ev.target.closest('button') : null;
          if (!btn) return;
          var row = btn.closest('.batch-row');
          if (!row) return;
          var id = row.getAttribute('data-id');
          if (btn.classList.contains('row-up')) moveOne(id, -1);
          else if (btn.classList.contains('row-down')) moveOne(id, 1);
        });

        // 批量按钮
        $('btn-move').onclick = function () { moveTo(selIds(), $('batch-vol').value); };
        $('btn-rename').onclick = openRename;
        $('btn-up').onclick = function () { moveSel(-1); };
        $('btn-down').onclick = function () { moveSel(1); };
        $('btn-save').onclick = save;
        $('btn-cancel').onclick = cancel;
      }

      (async function () {
        if (!(await gateCheck())) return;
        await boot();
      })();
    }
  };
})();