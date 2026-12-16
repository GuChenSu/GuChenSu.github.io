/**
 * store.js —— 索引与文章读写
 *
 * 数据布局（v3，v16 起）：
 *   索引 gist        → index.json       公开索引：站点设置、文集/卷、合集/小节、公开文章元信息
 *                      index.enc.json   加密索引（整份用 K_meta 加密）：所有「加密文章」的元信息
 *   文章 gist（每篇） → 公开文章：meta.json + content.md（明文）
 *                      加密文章：meta.json（只有解密必需的 locked / content / wrap / style）+ content.b64
 *
 * K_meta = HKDF-SHA256(ML-KEM 私钥 sk, info='blog/index-meta/v1')；sk 只有内容密码（或已登录且
 * 记住过 sk 的设备）才拿得到。所以未解锁时，加密文章在公开索引里连标题、日期、gist id 都不出现。
 *
 * 兼容：旧版（v ≤ 2）索引里加密文章的元信息是明文写在公开 index.json 里的——读照旧，作者登录后
 * 在页面顶部点「升级索引」做一次迁移（重建干净的文章 gist 与索引 gist → 校验 → 删旧 gist）。
 */
const Store = (function () {
  const CHUNK = 400000; // 单文件字符上限，留足 1MB 余量（base64 后仍在安全区）
  let idx = null;        // 公开索引（v3）或旧版索引（v ≤ 2）
  let secret = null;     // 已解密的加密索引 { v, articles }；未解锁时为 null（不写进快照）
  let hasEnc = false;    // 索引 gist 里存在 index.enc.json（或 site.secret 标记）
  let idxGist = '';      // 当前实际使用的索引 gist id（可能经墓碑指针跳到新 gist）

  /* ---------- 基础 ---------- */

  function emptyIndex() {
    return {
      v: 3,
      site: { title: '我的个人博客', updated: new Date().toISOString() },
      books: [],        // 文集：可分卷，卷下按 order 排章；可挂书架分组
      shelfOrder: [],   // 书架分组的排列顺序
      collections: [],  // 合集：散章的轻量分组，里面是小节
      sections: [],     // 小节：属于某个合集，自身是个分组，下面才挂文章
      articles: {}
    };
  }

  function newId(prefix) {
    const r = Math.random().toString(36).slice(2, 6);
    return (prefix || 'a') + '_' + Date.now().toString(36) + r;
  }

  function requireInit() {
    if (!window.SITE || !SITE.indexGistId) {
      throw new Error('NO_INIT');
    }
  }

  function isV3() {
    return !!idx && (idx.v || 1) >= 3;
  }

  /* ---------- 索引 gist 指针（迁移后 config.js 还指着旧 gist 时用） ---------- */

  const PTR = 'blog.idx.moved';   // { 旧索引 gist id: 新索引 gist id }
  const OLD = 'blog.idx.old';     // { oldId, newId, at, leftover?: [旧文章 gist id] }

  function ptrMap() {
    try { return JSON.parse(localStorage.getItem(PTR) || '{}') || {}; } catch (e) { return {}; }
  }

  function ptrSet(from, to) {
    if (!from || !to || from === to) return;
    const m = ptrMap();
    m[from] = to;
    try { localStorage.setItem(PTR, JSON.stringify(m)); } catch (e) {}
  }

  /** config.js 的 indexGistId 顺着墓碑指针解析后的实际索引 gist id */
  function activeGistId() {
    let cur = (window.SITE || {}).indexGistId || '';
    const m = ptrMap();
    let n = 0;
    while (cur && m[cur] && n++ < 5) cur = m[cur];
    return cur;
  }

  function oldIndexRecord() {
    try { return JSON.parse(localStorage.getItem(OLD) || 'null'); } catch (e) { return null; }
  }

  /** 整页刷新前留一句话，刷新完由 Shell.mount 弹 toast */
  function flash(msg) {
    try { sessionStorage.setItem('blog.flash', String(msg)); } catch (e) {}
  }

  function saveOldRecord(rec) {
    try {
      if (rec) localStorage.setItem(OLD, JSON.stringify(rec));
      else localStorage.removeItem(OLD);
    } catch (e) {}
  }

  /* ---------- 首屏快照 ----------
   * 页面之间跳转时，新页面要等 fetch 回来才有数据，目录/标题会先空一下再出现，
   * 看起来就是闪。这里每次 load 成功后把索引写进 sessionStorage，下一个页面
   * 同步读出来先画一版，网络回来再校正（内容没变就什么都不做）。
   * 只存公开部分；加密索引从不落盘（只在内存里）。
   */

  const SNAP = 'blog.idx';

  function normalize(o) {
    const d = o || {};
    d.books = d.books || [];
    d.shelfOrder = d.shelfOrder || [];
    d.collections = d.collections || [];
    d.sections = d.sections || [];
    d.articles = d.articles || {};
    d.site = d.site || {};
    return d;
  }

  function writeSnap() {
    try {
      sessionStorage.setItem(SNAP, JSON.stringify({
        gist: idxGist || activeGistId(),
        at: Date.now(),
        data: idx
      }));
    } catch (e) {}
  }

  /** 公开 + 已解密的加密条目 合并视图 */
  function merged() {
    if (!idx) return null;
    if (!isV3() || !secret || !secret.articles) return idx;
    const arts = Object.assign({}, idx.articles);
    Object.keys(secret.articles).forEach((id) => { arts[id] = secret.articles[id]; });
    const out = Object.assign({}, idx, { articles: arts });
    return out;
  }

  /** 同步拿上次的索引（可能为 null）。命中时同时把它设成当前 idx。 */
  function peek() {
    if (idx) return merged();
    try {
      const raw = sessionStorage.getItem(SNAP);
      if (!raw) return null;
      const o = JSON.parse(raw);
      if (!o || !o.data) return null;
      if (o.gist !== activeGistId()) return null;
      idx = normalize(o.data);
      idxGist = o.gist;
      hasEnc = isV3() && !!(idx.site && idx.site.secret);
      return merged();
    } catch (e) {
      return null;
    }
  }

  /** 手动塞一份索引（测试 / 迁移用） */
  function setIndex(o) {
    idx = normalize(o);
    idxGist = activeGistId();
    secret = null;
    hasEnc = isV3() && !!(idx.site && idx.site.secret);
    writeSnap();
    return merged();
  }

  async function load(opts) {
    requireInit();
    let id = activeGistId();
    let r = await GH.getGist(id, { force: opts && opts.force, ttl: 3 * 60 * 1000 });
    let gist = r.gist;
    let f = gist.files && gist.files['index.json'];
    if (!f) throw new Error('索引 gist 里没有 index.json');
    let parsed;
    try {
      parsed = JSON.parse(f.content);
    } catch (e) {
      throw new Error('index.json 解析失败：' + e.message);
    }

    // 别的设备做过迁移：旧索引 gist 里只剩墓碑 { v:3, movedTo: 新 id }，跟着指针走
    let hops = 0;
    while (parsed && parsed.movedTo && hops < 4) {
      const from = id;
      const to = String(parsed.movedTo);
      ptrSet(from, to);
      id = to;
      r = await GH.getGist(id, { force: opts && opts.force, ttl: 3 * 60 * 1000 });
      gist = r.gist;
      f = gist.files && gist.files['index.json'];
      if (!f) throw new Error('索引 gist 里没有 index.json');
      try { parsed = JSON.parse(f.content); } catch (e) { throw new Error('index.json 解析失败：' + e.message); }
      hops++;
    }

    idxGist = id;
    idx = normalize(parsed);
    if (migrateLegacy()) {
      try { await saveIndex(); } catch (e) { /* 只读访客没有写权限，忽略即可 */ }
    }
    // 旧版索引里没有加密文章 → 没有任何东西暴露过，直接算 v3（下次保存就是新格式）
    if (!isV3() && !Object.keys(idx.articles).some((k) => idx.articles[k].locked)) idx.v = 3;

    hasEnc = isV3() && !!(idx.site.secret || (gist.files && gist.files['index.enc.json']));
    secret = null;
    if (hasEnc && Sec.loadSession()) {
      await loadSecret(opts && opts.force);
    }
    writeSnap();
    // 索引里有 site.lookGist 时，顺手把云端外观配置拉回来（本地已先行应用）
    if (typeof Look !== 'undefined' && Look.sync) {
      try { Look.sync(merged()); } catch (e) {}
    }
    return merged();
  }

  /**
   * 旧数据（v1）里「一篇文章就是合集的一节」：collection + part 数字。
   * v2 起一节是分组，可以装多篇。迁移时把每篇旧文章各自升成一个同名小节。
   */
  function migrateLegacy() {
    if ((idx.v || 1) >= 2) return false;
    idx.sections = idx.sections || [];
    Object.keys(idx.articles || {}).forEach((id) => {
      const a = idx.articles[id];
      if (!a.collection || a.part == null || a.section) return;
      const p = Number(a.part);
      let s = idx.sections.find((x) => x.collection === a.collection && Number(x.order) === p);
      if (!s) {
        s = { id: newId('s'), collection: a.collection, title: a.title || ('第 ' + p + ' 节'), order: p };
        idx.sections.push(s);
      }
      a.section = s.id;
      a.order = 1;
      delete a.part;
    });
    idx.v = 2;
    return true;
  }

  function get() {
    return merged();
  }

  /* ---------- 加密索引：读写 ---------- */

  function hasSecret() {
    return !!(idx && isV3() && (hasEnc || (idx.site && idx.site.secret)));
  }

  /** 「解锁」= v3 且（没有密文索引，或已在内存里解开）；旧版索引看会话 sk 是否存在 */
  function isUnlocked() {
    if (!idx) return false;
    if (!isV3()) return !!Sec.loadSession();
    return !hasSecret() || !!secret;
  }

  function ensureSecretObj() {
    if (!secret) secret = { v: 1, articles: {} };
    if (!secret.articles) secret.articles = {};
    return secret;
  }

  async function loadSecret(force) {
    if (!isV3() || !hasEnc) { secret = null; return false; }
    const sk = Sec.loadSession();
    if (!sk) { secret = null; return false; }
    try {
      const r = await GH.getGist(idxGist || activeGistId(), { force: !!force, ttl: 3 * 60 * 1000 });
      const f = r.gist.files && r.gist.files['index.enc.json'];
      if (!f) { secret = null; hasEnc = false; return false; }
      const obj = await Sec.decryptMeta(sk, JSON.parse(f.content));
      secret = { v: (obj && obj.v) || 1, articles: (obj && obj.articles) || {} };
      return true;
    } catch (e) {
      secret = null;
      return false;
    }
  }

  /** 用内容密码解锁：openVault → 存会话 → 已登录则记住 sk → 解 index.enc.json */
  async function unlock(password) {
    if (!idx) await load();
    const sk = await Sec.openVault(password); // 密码错会抛错
    Sec.saveSession(sk);
    if (isV3() && hasEnc) {
      const ok = await loadSecret(true);
      if (!ok) throw new Error('内容密码正确，但加密索引解不开（数据可能损坏）');
    }
    try { if (typeof Auth !== 'undefined' && Auth.rememberSk) await Auth.rememberSk(sk); } catch (e) {}
    return true;
  }

  /** 锁定：清内存与本次会话的 sk，同时忘掉登录态里记住的 sk（等删除真的写完再返回） */
  async function lock() {
    secret = null;
    try { Sec.clearSession(); } catch (e) {}
    try { if (typeof Auth !== 'undefined' && Auth.forgetSk) await Auth.forgetSk(); } catch (e) {}
  }

  /** 弹出内容密码框 → 解锁。返回 true 表示已解锁 */
  async function unlockFlow() {
    if (!idx) {
      try { await load(); } catch (e) {}
    }
    if (isV3() && (!hasSecret() || secret)) return true;
    const pw = await UI.ask('输入内容密码', {
      type: 'password',
      desc: '本站有加密内容。输入站点内容密码后，解锁期间在本标签页显示。'
    });
    if (pw == null) return false;
    try {
      await unlock(pw);
      UI.toast('已解锁加密内容');
      return true;
    } catch (e) {
      UI.toast('内容密码不正确', 'error');
      return false;
    }
  }

  async function saveIndex() {
    requireInit();
    idx.site = idx.site || {};
    idx.site.updated = new Date().toISOString();
    const target = idxGist || activeGistId();
    const files = {};
    if (isV3() && secret) {
      const hasEntries = Object.keys(secret.articles || {}).length > 0;
      if (hasEntries) {
        const sk = Sec.loadSession();
        if (!sk) throw new Error('内容密钥已失效，请重新解锁加密内容后再保存');
        files['index.enc.json'] = {
          content: JSON.stringify(await Sec.encryptMeta(sk, { v: 1, articles: secret.articles }), null, 2)
        };
        idx.site.secret = true;
        hasEnc = true;
      } else {
        delete idx.site.secret;
        files['index.enc.json'] = null; // 删掉空的密文索引文件
        hasEnc = false;
      }
    }
    files['index.json'] = { content: JSON.stringify(idx, null, 2) };
    // 注意：secret === null（未解锁）时不传 index.enc.json，PATCH 不会动它
    await GH.updateGist(target, 'blog:index', files);
    writeSnap();
  }

  /* ---------- 条目遍历（公开 + 加密 两表统一） ---------- */

  function eachEntry(fn) {
    if (!idx) return;
    Object.keys(idx.articles || {}).forEach((id) => fn(idx.articles[id], id));
    if (isV3() && secret && secret.articles) {
      Object.keys(secret.articles).forEach((id) => fn(secret.articles[id], id));
    }
  }

  /** 找一篇的索引条目（公开表或已解密的加密表）；未解锁时加密文章返回 null */
  function entryOf(id) {
    if (!idx) return null;
    if (idx.articles && Object.prototype.hasOwnProperty.call(idx.articles, id)) return idx.articles[id];
    if (isV3() && secret && secret.articles && Object.prototype.hasOwnProperty.call(secret.articles, id)) {
      return secret.articles[id];
    }
    return null;
  }

  /** 删除/改卷/改章节这类可能牵涉隐藏加密章的操作：未解锁就先拦住 */
  function needUnlockedForStructure() {
    if (!idx) return;
    if (hasSecret() && !secret) {
      throw new Error('请先解锁加密内容，再操作（避免漏掉不在列表里的加密章节）');
    }
  }

  /* ---------- 文集 / 卷 ---------- */

  function ensureBook(title) {
    const name = String(title || '').trim();
    if (!name) return null;
    let b = idx.books.find((x) => x.title === name);
    if (!b) {
      b = { id: newId('b'), title: name, order: idx.books.length + 1, volumes: [] };
      idx.books.push(b);
    }
    return b;
  }

  function ensureVolume(bookId, title) {
    const name = String(title || '').trim();
    if (!bookId || !name) return null;
    const b = idx.books.find((x) => x.id === bookId);
    if (!b) return null;
    b.volumes = b.volumes || [];
    let v = b.volumes.find((x) => x.title === name);
    if (!v) {
      v = { id: newId('v'), title: name, order: b.volumes.length + 1 };
      b.volumes.push(v);
    }
    return v;
  }

  function books() {
    return (idx.books || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  /** 书架分组：返回 [{ name, count }]，name 为空串表示未分组；未分组永远排最后 */
  function shelves() {
    const list = [];
    const seen = {};
    books().forEach((b) => {
      const g = String(b.shelf || '').trim();
      if (!Object.prototype.hasOwnProperty.call(seen, g)) {
        seen[g] = { name: g, count: 0 };
        list.push(g);
      }
      seen[g].count += 1;
    });

    // 有 shelfOrder 记录的按记录顺序，其余按出现顺序
    const ord = shelfNames();
    list.sort((a, b) => {
      if (!a) return 1;
      if (!b) return -1;
      const ia = ord.indexOf(a);
      const ib = ord.indexOf(b);
      if (ia < 0 && ib < 0) return 0;
      if (ia < 0) return 1;
      if (ib < 0) return -1;
      return ia - ib;
    });

    return list.map((g) => seen[g]);
  }

  /** 按书架分组捞出这组文集 */
  function booksInShelf(name) {
    const g = String(name || '').trim();
    return books().filter((b) => String(b.shelf || '').trim() === g);
  }

  /** 书架分组名，文档顺序（写回索引时保持一致） */
  function shelfNames() {
    return (idx.shelfOrder || []).slice();
  }

  function rememberShelf(name) {
    const n = String(name || '').trim();
    if (!n) return;
    idx.shelfOrder = idx.shelfOrder || [];
    if (idx.shelfOrder.indexOf(n) < 0) idx.shelfOrder.push(n);
  }

  /** 改文集信息（标题、分组、作者、封面、简介、外链），不改卷和章 */
  function updateBook(id, patch) {
    const b = (idx.books || []).find((x) => x.id === id);
    if (!b) return null;
    Object.keys(patch || {}).forEach((k) => {
      if (k === 'id' || k === 'volumes') return;
      b[k] = patch[k];
    });
    if (b.shelf) rememberShelf(b.shelf);
    return b;
  }

  function volumes(bookId) {
    const b = (idx.books || []).find((x) => x.id === bookId);
    return b ? (b.volumes || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0)) : [];
  }

  /**
   * 整组替换一本文集的卷（新增 / 删除 / 改名 / 调序一次写完）。
   *   list: [{ id?, title }]，数组顺序就是显示顺序；order 重新编号为 1..n。
   * 删掉的卷里如果还有章，这些章的 volume 清空、回到「未分卷」——
   * 不清的话它们既不属于任何卷、又因为 a.volume 非空而不在「未分卷」里，会从文集页上凭空消失。
   */
  function setVolumes(bookId, list) {
    const b = (idx.books || []).find((x) => x.id === bookId);
    if (!b) return null;
    const used = {};
    const out = [];
    (list || []).forEach((v, i) => {
      let id = v && v.id ? String(v.id) : newId('v');
      if (used[id]) id = newId('v');
      used[id] = 1;
      out.push({ id, title: String((v && v.title) || '').trim(), order: i + 1 });
    });
    b.volumes = out;
    eachEntry((a) => {
      if (a.book === bookId && a.volume && !used[a.volume]) a.volume = '';
    });
    return b.volumes;
  }

  /**
   * 批量写回一本文集的章节：plan = { '<volumeId 或空串>': [{ id, title }] }。
   * 同一个键里的数组顺序就是卷内顺序（order 重排为 1..n）；title 为空则保留原标题。
   * 不认识的卷 id 直接跳过，不属于这本书的章也不动。
   */
  function applyChapterPlan(bookId, plan) {
    const known = {};
    volumes(bookId).forEach((v) => { known[v.id] = 1; });
    Object.keys(plan || {}).forEach((vid) => {
      if (vid && !known[vid]) return;
      (plan[vid] || []).forEach((it, i) => {
        const a = entryOf(it.id);
        if (!a || a.book !== bookId) return;
        const t = String(it.title == null ? '' : it.title).trim();
        if (t) a.title = t;
        a.volume = vid;
        a.order = i + 1;
      });
    });
    return idx;
  }

  /* ---------- 合集（散章的小节分组） ---------- */

  function collections() {
    return (idx.collections || []).slice().sort((a, b) => (a.order || 0) - (b.order || 0));
  }

  function ensureCollection(title, desc) {
    const name = String(title || '').trim();
    if (!name) return null;
    let c = (idx.collections || []).find((x) => x.title === name);
    if (!c) {
      idx.collections = idx.collections || [];
      c = { id: newId('c'), title: name, desc: String(desc || '').trim(), order: idx.collections.length + 1 };
      idx.collections.push(c);
    }
    return c;
  }

  function collection(id) {
    return (idx.collections || []).find((x) => x.id === id) || null;
  }

  /* ---------- 小节（合集里的分组） ---------- */

  function sections(collId) {
    const all = (idx.sections || []);
    const list = collId ? all.filter((s) => s.collection === collId) : all.slice();
    return list.sort((a, b) => {
      const oa = a.order == null ? 1e9 : Number(a.order);
      const ob = b.order == null ? 1e9 : Number(b.order);
      if (oa !== ob) return oa - ob;
      return String(a.title).localeCompare(String(b.title));
    });
  }

  function section(id) {
    return (idx.sections || []).find((x) => x.id === id) || null;
  }

  function ensureSection(collId, title) {
    const name = String(title || '').trim();
    if (!collId || !name) return null;
    idx.sections = idx.sections || [];
    const same = idx.sections.find((s) => s.collection === collId && s.title === name);
    if (same) return same;
    const list = sections(collId);
    const s = {
      id: newId('s'), collection: collId, title: name,
      order: list.length ? (Number(list[list.length - 1].order) || 0) + 1 : 1
    };
    idx.sections.push(s);
    return s;
  }

  function nextSectionOrder(collId) {
    const list = sections(collId);
    if (!list.length) return 1;
    return (Number(list[list.length - 1].order) || 0) + 1;
  }

  /** 合集内排序：先按小节序号，再按小节内的篇序 */
  function sortBySection(list) {
    const map = {};
    (idx.sections || []).forEach((s) => { map[s.id] = s.order == null ? 1e9 : Number(s.order); });
    return list.sort((a, b) => {
      const sa = a.section ? map[a.section] : 1e9;
      const sb = b.section ? map[b.section] : 1e9;
      const va = Number.isFinite(sa) ? sa : 1e9;
      const vb = Number.isFinite(sb) ? sb : 1e9;
      if (va !== vb) return va - vb;
      const oa = a.order == null ? 1e9 : Number(a.order);
      const ob = b.order == null ? 1e9 : Number(b.order);
      if (oa !== ob) return oa - ob;
      return String(a.date).localeCompare(String(b.date));
    });
  }

  function sortArticles(list, byDate) {
    if (byDate) return list.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return list.sort((a, b) => {
      const oa = a.order == null ? 1e9 : a.order;
      const ob = b.order == null ? 1e9 : b.order;
      if (oa !== ob) return oa - ob;
      return String(a.date).localeCompare(String(b.date));
    });
  }

  /** 取文章条目（已解锁时含加密文章）；book/volume 为空表示不过滤 */
  function articles(filter) {
    const f = filter || {};
    let list = [];
    eachEntry((a, id) => { list.push(Object.assign({ id }, a)); });
    if (f.book) list = list.filter((a) => a.book === f.book);
    if (f.volume) list = list.filter((a) => a.volume === f.volume);
    if (f.loose) list = list.filter((a) => !a.book);
    if (f.tag) list = list.filter((a) => (a.tags || []).indexOf(f.tag) >= 0);
    if (f.collection) list = list.filter((a) => a.collection === f.collection);
    if (f.uncollected) list = list.filter((a) => !a.collection);
    if (f.q) {
      const q = String(f.q).toLowerCase();
      list = list.filter((a) => {
        const hay = [a.title, a.summary, (a.tags || []).join(' ')].join(' ').toLowerCase();
        return hay.indexOf(q) >= 0;
      });
    }
    if (f.collection) return sortBySection(list);
    return sortArticles(list, !f.book);
  }

  /* ---------- 正文分片 ---------- */

  function splitChunks(str) {
    const out = [];
    for (let i = 0; i < str.length || (i === 0 && str.length === 0); i += CHUNK) {
      out.push(str.slice(i, i + CHUNK));
    }
    return out.length ? out : [''];
  }

  function chunkName(enc, i) {
    const base = enc ? 'content.b64' : 'content.md';
    return i === 0 ? base : base + '.' + (i + 1);
  }

  function joinChunks(files, meta) {
    const enc = !!(meta.content && meta.content.enc);
    const parts = (meta.content && meta.content.parts) || 1;
    let s = '';
    for (let i = 0; i < parts; i++) {
      const name = chunkName(enc, i);
      const f = files[name];
      if (!f) throw new Error('缺少正文分片：' + name);
      s += f.content;
    }
    return s;
  }

  /* ---------- 读文章 ---------- */

  /**
   * @returns {{entry:object, meta:object, raw:string, enc:boolean, cached:boolean}}
   *   raw 在未加密时是 markdown 明文，加密时是 base64 密文
   */
  async function readArticle(id, opts) {
    const entry = entryOf(id);
    if (!entry) throw new Error('文章不在索引里：' + id);
    const { gist, cached } = await GH.getGist(entry.gist, {
      force: opts && opts.force,
      ttl: 10 * 60 * 1000
    });
    const files = gist.files || {};
    let meta = {};
    if (files['meta.json']) {
      try {
        meta = JSON.parse(files['meta.json'].content);
      } catch (e) {}
    }
    const raw = joinChunks(files, meta);
    return { entry, meta, raw, enc: !!(meta.content && meta.content.enc), cached, gist };
  }

  /* ---------- 写文章 ---------- */

  /** 旧 gist 原地更新：把上次有、这次没有的文件置 null 删掉 */
  async function updateInPlace(gistId, desc, files) {
    const old = await GH.getGist(gistId, { force: true });
    const oldNames = Object.keys(old.gist.files || {});
    oldNames.forEach((n) => {
      if (!files[n]) files[n] = null;
    });
    return GH.updateGist(gistId, desc, files);
  }

  /** 读回刚建的 gist：分片齐全、meta 里没有任何明文字段才放行 */
  async function verifyCleanGist(id, parts, enc) {
    const g = await GH.getGist(id, { force: true });
    const fs = g.gist.files || {};
    if (!fs['meta.json'] || typeof fs['meta.json'].content !== 'string') {
      throw new Error('新 gist 校验失败：缺少 meta.json');
    }
    for (let i = 0; i < parts; i++) {
      const n = chunkName(enc, i);
      if (!fs[n] || typeof fs[n].content !== 'string') throw new Error('新 gist 校验失败：缺少 ' + n);
    }
    const m = JSON.parse(fs['meta.json'].content);
    if (m.title || m.hint || m.summary || m.date) throw new Error('新 gist 校验失败：meta 里仍有明文字段');
    return g.gist;
  }

  /** v3 保存加密文章前：必须拿到 sk 且加密索引已解开（或本站还没有加密索引） */
  async function ensureSecretForWrite() {
    if (secret) return;
    if (hasEnc) {
      const ok = await loadSecret(true);
      if (!ok) throw new Error('请先解锁内容密码，再保存加密文章');
      return;
    }
    if (!Sec.loadSession()) throw new Error('请先解锁内容密码，再保存加密文章');
    secret = { v: 1, articles: {} };
  }

  /**
   * @param {object} input
   *   id?       已有文章 id（编辑时传）
   *   title, bookId, volumeId, order, tags, summary, text
   *   locked    是否加密
   *   password  加密时使用（只用于生成 DEK，不会上传）
   *   hint      密码提示
   */
  async function saveArticle(input) {
    requireInit();
    const v3 = isV3();
    const text = String(input.text || '');
    const id = input.id || newId('a');
    const oldEntry = entryOf(id);
    const gistId = input.gistId || (oldEntry && oldEntry.gist) || null;
    const locked = !!input.locked;
    const now = new Date().toISOString();

    // 1. 准备正文载荷
    let payload = text;
    let contentMeta;
    let wrap = null;

    if (locked) {
      const dek = Sec.newDEK();
      const enc = await Sec.encryptBody(text, dek);
      payload = Sec.b64(enc.ct);
      if (input.password) {
        // 这篇文章有自己的密码，和站点密码无关
        wrap = await Sec.wrapDEKWithPassword(input.password, dek);
      } else {
        if (!SITE.kem || !SITE.kem.publicKey) throw new Error('站点没有初始化加密公钥，无法用站点密码加密');
        wrap = await Sec.wrapDEK(SITE.kem.publicKey, dek);
      }
      contentMeta = { enc: true, alg: 'AES-256-GCM', iv: enc.iv, parts: 0 };
    } else {
      contentMeta = { enc: false, alg: 'plain', parts: 0 };
    }

    const chunks = splitChunks(payload);
    contentMeta.parts = chunks.length;

    // 2. 检查单文件体积（API 单文件 > 1MB 会截断）
    for (const c of chunks) {
      if (c.length > 900000) throw new Error('正文过长，单个分片仍超过 900KB，请拆分文章');
    }

    const date0 = input.date || (oldEntry && oldEntry.date) || now;
    const style = input.style ? { size: input.style.size || 'md', font: input.style.font || 'sans' } : null;

    const files = {};
    chunks.forEach((c, i) => {
      files[chunkName(locked, i)] = { content: c };
    });

    if (v3 && locked) {
      // v3 加密文章：meta.json 只留解密必需，不写标题 / 日期 / 提示 / 摘要等任何明文字段
      const clean = { v: 1, locked: true, content: contentMeta, wrap: wrap };
      if (style) clean.style = style;
      files['meta.json'] = { content: JSON.stringify(clean, null, 2) };
    } else {
      const meta = {
        v: 1,
        id,
        title: input.title || '无题',
        date: date0,
        updated: now,
        format: 'markdown',
        locked: locked,
        hint: input.hint || '',
        content: contentMeta
      };
      if (wrap) meta.wrap = wrap;
      if (style) meta.style = style;
      files['meta.json'] = { content: JSON.stringify(meta, null, 2) };
    }

    // 3. 写 gist
    let result;
    const desc = `blog:${id}`;
    if (v3 && locked) {
      await ensureSecretForWrite();
      const reuse = !!(gistId && oldEntry && oldEntry.locked); // 生来就干净的 v3 加密 gist 才能原地改
      if (reuse) {
        result = await updateInPlace(gistId, desc, files);
      } else {
        // 新建（公开转加密 / 旧版脏 gist / 新文章）→ 读回校验 → 才删旧 gist
        result = await GH.createGist(desc, files, true);
        try {
          await verifyCleanGist(result.id, chunks.length, true);
        } catch (e) {
          try { await GH.deleteGist(result.id); } catch (e2) {}
          throw e;
        }
        if (gistId) {
          try { await GH.deleteGist(gistId); } catch (e) {}
        }
      }
    } else if (gistId) {
      result = await updateInPlace(gistId, desc, files);
    } else {
      result = await GH.createGist(desc, files, true);
    }

    // 4. 更新索引
    const entry = {
      gist: result.id,
      title: input.title || '无题',
      date: date0,
      updated: now,
      book: input.bookId || '',
      volume: input.bookId ? (input.volumeId || '') : '',
      order: input.order === '' || input.order == null ? null : Number(input.order),
      collection: !input.bookId && input.collectionId ? input.collectionId : '',
      section: !input.bookId && input.collectionId ? (input.sectionId || '') : '',
      tags: (input.tags || []).filter(Boolean),
      summary: input.summary || '',
      locked: locked,
      hint: input.hint || '',
      words: text.length,
      parts: chunks.length
    };
    if (style) entry.style = style;

    if (v3) {
      if (locked) {
        if (idx.articles[id]) delete idx.articles[id];
        ensureSecretObj();
        secret.articles[id] = entry;
      } else {
        if (secret && secret.articles && secret.articles[id]) delete secret.articles[id];
        idx.articles[id] = entry;
      }
    } else {
      idx.articles[id] = entry;
    }
    await saveIndex();

    return { id, gistId: result.id };
  }

  async function removeArticle(id) {
    const entry = entryOf(id);
    if (!entry) throw new Error('文章不存在');
    await GH.deleteGist(entry.gist);
    if (idx.articles[id]) delete idx.articles[id];
    if (secret && secret.articles && secret.articles[id]) delete secret.articles[id];
    await saveIndex();
  }

  /* ---------- 删除：文集 / 书架分组 / 合集 / 小节（全站统一） ---------- */

  /** 删除文集：连同其下全部章节（含隐藏的加密章）的 gist 一起删除 */
  async function removeBook(id) {
    needUnlockedForStructure();
    const b = (idx.books || []).find((x) => x.id === id);
    if (!b) return null;
    const chs = articles({ book: id });
    const vols = (b.volumes || []).length;
    chs.forEach((a) => {
      delete idx.articles[a.id];
      if (secret && secret.articles) delete secret.articles[a.id];
    });
    idx.books = idx.books.filter((x) => x.id !== id);
    idx.shelfOrder = (idx.shelfOrder || []).slice();
    await saveIndex();
    let failed = 0;
    for (const a of chs) {
      try { await GH.deleteGist(a.gist); } catch (e) { failed++; }
    }
    return { chapters: chs.length, volumes: vols, failed: failed };
  }

  /** 删除书架分组：书不动，只是变回「未分组」 */
  async function removeShelf(name) {
    const g = String(name || '').trim();
    if (!g) return null;
    let n = 0;
    (idx.books || []).forEach((b) => {
      if (String(b.shelf || '').trim() === g) { b.shelf = ''; n++; }
    });
    idx.shelfOrder = (idx.shelfOrder || []).filter((x) => x !== g);
    await saveIndex();
    return { books: n };
  }

  /** 删除合集：文章不删，回到「散章 · 未归类」；合集的小节一并删除 */
  async function removeCollection(id) {
    needUnlockedForStructure();
    const c = (idx.collections || []).find((x) => x.id === id);
    if (!c) return null;
    const secIds = {};
    (idx.sections || []).forEach((s) => { if (s.collection === id) secIds[s.id] = 1; });
    let n = 0;
    eachEntry((a) => {
      const inColl = a.collection === id || (a.section && secIds[a.section]);
      if (!inColl) return;
      if (a.collection === id) n++;
      a.collection = '';
      a.section = '';
    });
    const secCount = Object.keys(secIds).length;
    idx.sections = (idx.sections || []).filter((s) => s.collection !== id);
    idx.collections = (idx.collections || []).filter((x) => x.id !== id);
    await saveIndex();
    return { articles: n, sections: secCount };
  }

  /** 删除小节：这一节的章回到合集里的「未归入小节」，文章不删 */
  async function removeSection(sectionId) {
    needUnlockedForStructure();
    const s = (idx.sections || []).find((x) => x.id === sectionId);
    if (!s) return null;
    let n = 0;
    eachEntry((a) => {
      if (a.section === sectionId) { a.section = ''; n++; }
    });
    idx.sections = (idx.sections || []).filter((x) => x.id !== sectionId);
    await saveIndex();
    return { articles: n };
  }

  /* ---------- 旧索引迁移（v2 → v3）：重建干净 gist → 校验 → 删旧 ---------- */

  /** 需要升级吗？旧版索引里还有 locked 的明文条目 */
  function needsMigration() {
    if (!idx || isV3()) return false;
    return Object.keys(idx.articles || {}).some((k) => idx.articles[k].locked);
  }

  function countB64Parts(files) {
    return Object.keys(files || {}).filter((n) => n === 'content.b64' || /^content\.b64\.\d+$/.test(n)).length || 1;
  }

  /**
   * 一次性把旧索引升级到 v3：
   *   ① 每篇加密文章：用旧 gist 里的密文分片 + 精简后的 meta.json 新建 gist → 读回校验
   *   ② 全部建好 → 新建索引 gist（index.json + index.enc.json）→ 读回校验（含解密比对条数）
   *   ③ 旧索引 gist 的 index.json 改写成墓碑 { v:3, movedTo: 新 id }（不再含明文）
   *   ④ 才删旧的文章 gist
   * 任一步失败：回滚内存、删掉本次新建的 gist，旧 gist 一个都不动。
   */
  async function upgradeLegacy() {
    if (!idx) await load();
    if (isV3() || !needsMigration()) return { skipped: true, migrated: 0 };
    const sk = Sec.loadSession();
    if (!sk) throw new Error('需要先解锁内容密码才能升级');
    const backup = JSON.stringify(idx);
    const prevSecret = secret;
    const prevHas = hasEnc;
    const prevGist = idxGist;
    const oldIdxGist = idxGist || activeGistId();
    const now = new Date().toISOString();
    const toHide = Object.keys(idx.articles).filter((k) => idx.articles[k].locked);
    const newSecret = { v: 1, articles: {} };
    const oldGists = [];   // 迁移成功后要删的旧文章 gist
    const created = [];    // 本次新建的 gist（失败时要清掉）
    let committed = false;

    try {
      for (const aid of toHide) {
        const e = idx.articles[aid];
        if (!e || !e.gist) throw new Error('文章条目缺少 gist：' + aid);
        const old = await GH.getGist(e.gist, { force: true });
        const files = old.gist.files || {};
        let m = {};
        try { m = JSON.parse((files['meta.json'] || {}).content || '{}'); } catch (err) {}
        const cm = m.content || {};
        const parts = cm.parts || countB64Parts(files);
        if (!cm.iv) throw new Error('文章「' + (e.title || aid) + '」缺少加密参数 iv，无法迁移');
        if (!m.wrap) throw new Error('文章「' + (e.title || aid) + '」缺少 wrap（密钥包裹），无法迁移');

        // ① 干净的新 gist：密文分片原样搬，meta.json 只留解密必需
        const next = {};
        Object.keys(files).forEach((n) => {
          if (n === 'meta.json') return;
          next[n] = { content: files[n].content };
        });
        const cleanMeta = {
          v: 1, locked: true,
          content: { enc: true, alg: cm.alg || 'AES-256-GCM', iv: cm.iv, parts: parts },
          wrap: m.wrap
        };
        if (m.style) cleanMeta.style = m.style;
        next['meta.json'] = { content: JSON.stringify(cleanMeta, null, 2) };

        const ng = await GH.createGist('blog:' + aid, next, true);
        created.push(ng.id);
        // ② 读回校验
        const chk = await verifyCleanGist(ng.id, parts, true);
        const chkMeta = JSON.parse(chk.files['meta.json'].content);
        if (JSON.stringify(chkMeta.wrap) !== JSON.stringify(m.wrap)) {
          throw new Error('校验失败：新 gist 的 wrap 与旧的不一致（' + (e.title || aid) + '）');
        }

        const ne = {
          gist: ng.id,
          title: e.title || m.title || '无题',
          date: e.date || m.date || now,
          updated: e.updated || m.updated || now,
          book: e.book || '',
          volume: e.volume || '',
          order: e.order == null ? null : e.order,
          collection: e.collection || '',
          section: e.section || '',
          tags: (e.tags || []).filter(Boolean),
          summary: e.summary || '',
          locked: true,
          hint: e.hint || m.hint || '',
          words: e.words || m.words || 0,
          parts: parts
        };
        if (e.style || m.style) ne.style = e.style || m.style;
        newSecret.articles[aid] = ne;
        oldGists.push(e.gist);
      }

      // ③ 组装 v3 索引并新建索引 gist
      idx.v = 3;
      idx.site = idx.site || {};
      idx.site.secret = true;
      toHide.forEach((aid) => { delete idx.articles[aid]; });
      secret = newSecret;
      hasEnc = true;

      const filesIdx = {
        'index.json': { content: JSON.stringify(idx, null, 2) },
        'index.enc.json': { content: JSON.stringify(await Sec.encryptMeta(sk, { v: 1, articles: newSecret.articles }), null, 2) }
      };
      const ngIdx = await GH.createGist('blog:index', filesIdx, true);
      created.push(ngIdx.id);
      const newIdxId = ngIdx.id;

      // ④ 读回校验新索引
      const vg = await GH.getGist(newIdxId, { force: true });
      const vfs = vg.gist.files || {};
      const vj = JSON.parse(vfs['index.json'].content);
      if (vj.v !== 3 || !vj.site || !vj.site.secret) throw new Error('校验失败：新索引缺少 v3 / secret 标记');
      if (Object.keys(vj.articles || {}).some((k) => vj.articles[k].locked)) throw new Error('校验失败：新索引公开表里仍有加密文章');
      const vDec = await Sec.decryptMeta(sk, JSON.parse(vfs['index.enc.json'].content));
      const vn = Object.keys((vDec && vDec.articles) || {}).length;
      if (vn !== Object.keys(newSecret.articles).length) throw new Error('校验失败：加密索引条数对不上');
      if (JSON.stringify(vj).indexOf(newSecret.articles[Object.keys(newSecret.articles)[0]].gist) >= 0) {
        throw new Error('校验失败：公开发布的索引里仍出现加密文章 gist id');
      }

      // ⑤ 旧索引 gist 改写成墓碑（不再含任何明文元信息）
      await GH.updateGist(oldIdxGist, 'blog:index', {
        'index.json': { content: JSON.stringify({ v: 3, movedTo: newIdxId }, null, 2) }
      });
      committed = true;

      // ⑥ 切换指针，旧索引 gist 留待作者改完 config.js 后再删（历史里还有明文）
      ptrSet(oldIdxGist, newIdxId);
      idxGist = newIdxId;
      saveOldRecord({ oldId: oldIdxGist, newId: newIdxId, at: Date.now() });

      // ⑦ 才删旧的文章 gist
      const leftover = [];
      for (const g of oldGists) {
        try { await GH.deleteGist(g); } catch (e) { leftover.push(g); }
      }
      if (leftover.length) {
        saveOldRecord({ oldId: oldIdxGist, newId: newIdxId, at: Date.now(), leftover: leftover });
      }
      writeSnap();
      return { migrated: toHide.length, oldGist: oldIdxGist, newGist: newIdxId, leftover: leftover };
    } catch (e) {
      if (!committed) {
        idx = normalize(JSON.parse(backup));
        secret = prevSecret;
        hasEnc = prevHas;
        idxGist = prevGist;
        for (const g of created) { try { await GH.deleteGist(g); } catch (e2) {} }
      }
      throw e;
    }
  }

  async function upgradeFlow() {
    if (!idx) await load();
    if (!needsMigration()) return { skipped: true, migrated: 0 };
    if (!Sec.loadSession()) {
      const pw = await UI.ask('升级索引：输入内容密码', {
        type: 'password',
        desc: '升级会把加密文章的标题、简介、提示等元信息加密进单独的文件，需要先用内容密码解开站点密钥（之后登录状态下不用再输）。'
      });
      if (pw == null) return null;
      try {
        const sk = await Sec.openVault(pw);
        Sec.saveSession(sk);
        try { if (typeof Auth !== 'undefined' && Auth.rememberSk) await Auth.rememberSk(sk); } catch (e) {}
      } catch (e) {
        UI.toast('内容密码不正确', 'error');
        return null;
      }
    }
    return upgradeLegacy();
  }

  /** 删除旧索引 gist（连同没删干净的旧文章 gist）。失败会抛错并保留记录以便重试 */
  function isMissingErr(e) {
    return !!e && /404|不存在/.test(String(e.message || ''));
  }

  async function deleteOldIndexGist() {
    const rec = oldIndexRecord();
    if (!rec) return null;
    const remain = [];
    for (const g of (rec.leftover || [])) {
      try { await GH.deleteGist(g); } catch (e) { if (!isMissingErr(e)) remain.push(g); }
    }
    let okOld = true;
    try { await GH.deleteGist(rec.oldId); } catch (e) { if (!isMissingErr(e)) okOld = false; }
    if (!okOld || remain.length) {
      saveOldRecord({ oldId: rec.oldId, newId: rec.newId, at: rec.at, leftover: remain });
      throw new Error('旧索引 gist 没删掉（网络问题或权限不足），稍后再试');
    }
    saveOldRecord(null);
    return rec;
  }

  /**
   * 迁移提醒：不再往顶栏塞操作按钮，只在顶栏最右「设置」链接上加一个小圆点，
   * 具体的「升级索引 / 删旧索引」按钮都放在设置页（#/settings）的「索引与迁移」里。
   * 只对登录的作者显示。
   */
  function migrationBanners() {
    const a = document.getElementById('nav-settings');
    if (!a) return;
    const dot = a.querySelector('.nav-dot');
    if (dot) dot.remove();
    a.classList.remove('has-mig');
    if (typeof Auth === 'undefined' || !Auth.isLoggedIn() || !idx) return;
    const need = needsMigration();
    const rec = oldIndexRecord();
    if (!need && !rec) return;
    a.classList.add('has-mig');
    const d = document.createElement('span');
    d.className = 'nav-dot';
    d.title = need ? '有旧版索引待升级（到设置页处理）' : '旧索引 gist 待删除（到设置页处理）';
    a.appendChild(d);
  }

  return {
    emptyIndex,
    newId,
    load,
    peek,
    setIndex,
    get,
    saveIndex,
    activeGistId,
    isV3,
    hasSecret,
    isUnlocked,
    unlock,
    lock,
    unlockFlow,
    entryOf,
    books,
    shelves,
    booksInShelf,
    shelfNames,
    rememberShelf,
    updateBook,
    volumes,
    setVolumes,
    applyChapterPlan,
    ensureBook,
    ensureVolume,
    collections,
    collection,
    ensureCollection,
    sections,
    section,
    ensureSection,
    nextSectionOrder,
    articles,
    readArticle,
    saveArticle,
    removeArticle,
    removeBook,
    removeShelf,
    removeCollection,
    removeSection,
    needsMigration,
    upgradeLegacy,
    upgradeFlow,
    oldIndexRecord,
    deleteOldIndexGist,
    migrationBanners
  };
})();