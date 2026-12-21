/* ============================================================
   Git Quest — sanal Git motoru
   Gerçek git çalıştırmaz; tüm depo durumunu JS içinde simüle eder.
   Böylece oyun her tarayıcıda, kurulum gerektirmeden çalışır.
   ============================================================ */
(function (global) {
  'use strict';

  const MAIN = 'main';

  const PALETTE = ['#a78bfa', '#34d399', '#60a5fa', '#f472b6', '#fbbf24', '#22d3ee', '#f87171'];

  /* ---------- küçük yardımcılar ---------- */

  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).padStart(8, '0').slice(0, 7);
  }

  function L(text, cls) {
    return { text: String(text), cls: cls || '' };
  }

  function res(lines, ok) {
    return { lines: lines || [], ok: ok !== false };
  }

  function fail(text) {
    return { lines: [L(text, 'err')], ok: false };
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  /* ---------- durum ---------- */

  function createState() {
    return {
      initialized: false,
      config: { 'user.name': 'oyuncu', 'user.email': 'oyuncu@ornek.com' },
      files: {}, // çalışma klasörü: path -> içerik
      index: {}, // sahne: path -> içerik
      commits: [], // tüm commit nesneleri
      branches: {}, // dal adı -> commit id
      head: { branch: MAIN, detachedAt: null },
      remotes: {}, // ad -> { url, refs: {dal: id}, commits: {id: commit} }
      upstream: null, // 'origin/main'
      stash: [],
      tags: {},
      merging: null, // { branch, branchId, conflicts: [] }
      prs: [],
      used: {}, // komut kullanım sayacı
      visited: [], // girilen dallar
      clock: 1700000000000,
      server: null, // klonlama görevi için "uzak sunucu"
    };
  }

  function findCommit(s, id) {
    if (!id) return null;
    return s.commits.find((c) => c.id === id) || null;
  }

  function treeAt(s, id) {
    const c = findCommit(s, id);
    return c ? c.tree : {};
  }

  function headId(s) {
    if (s.head.detachedAt) return s.head.detachedAt;
    return s.branches[s.head.branch] || null;
  }

  function headCommit(s) {
    return findCommit(s, headId(s));
  }

  function headTree(s) {
    return treeAt(s, headId(s));
  }

  function headLabel(s) {
    if (s.head.detachedAt) return '(HEAD detached at ' + s.head.detachedAt + ')';
    return s.head.branch;
  }

  function commitTree(s, tree, message, parents, branch) {
    s.clock += 60000;
    const cleanParents = (parents || []).filter(Boolean);
    const id = hash([message, JSON.stringify(tree), cleanParents.join('|'), s.clock].join('#'));
    const c = {
      id,
      message,
      parents: cleanParents,
      tree: Object.assign({}, tree),
      time: s.clock,
      author: s.config['user.name'],
      branch: branch || MAIN,
    };
    s.commits.push(c);
    return c;
  }

  function reachable(s, startId) {
    const out = [];
    const seen = new Set();
    const stack = startId ? [startId] : [];
    while (stack.length) {
      const id = stack.pop();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const c = findCommit(s, id);
      if (!c) continue;
      out.push(c);
      for (const p of c.parents) stack.push(p);
    }
    return out.sort((a, b) => b.time - a.time);
  }

  function isAncestor(s, a, b) {
    if (!a) return false;
    if (a === b) return true;
    return reachable(s, b).some((c) => c.id === a);
  }

  function mergeBase(s, a, b) {
    if (!a || !b) return null;
    const set = new Set(reachable(s, a).map((c) => c.id));
    const queue = [b];
    const seen = new Set();
    while (queue.length) {
      const id = queue.shift();
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (set.has(id)) return id;
      const c = findCommit(s, id);
      if (c) queue.push(...c.parents);
    }
    return null;
  }

  function resolveRef(s, name) {
    if (!name) return null;
    if (name === 'HEAD') return headId(s);
    const tilde = /^HEAD~(\d+)$/.exec(name);
    if (tilde) {
      let id = headId(s);
      for (let i = 0; i < Number(tilde[1]); i++) {
        const c = findCommit(s, id);
        id = c ? c.parents[0] || null : null;
      }
      return id;
    }
    if (Object.prototype.hasOwnProperty.call(s.branches, name)) return s.branches[name];
    if (name.includes('/')) {
      const [r, b] = name.split('/');
      if (s.remotes[r] && s.remotes[r].refs[b] !== undefined) return s.remotes[r].refs[b];
    }
    const exact = s.commits.find((c) => c.id === name);
    if (exact) return exact.id;
    const pref = s.commits.find((c) => c.id.startsWith(name));
    return pref ? pref.id : null;
  }

  function applyTree(s, id) {
    const t = treeAt(s, id);
    s.files = Object.assign({}, t);
    s.index = Object.assign({}, t);
  }

  function statusSets(s) {
    const hTree = headTree(s);
    const all = new Set([...Object.keys(s.files), ...Object.keys(s.index), ...Object.keys(hTree)]);
    const staged = [];
    const unstaged = [];
    const untracked = [];
    const conflicts = s.merging ? s.merging.conflicts.slice() : [];

    for (const p of [...all].sort()) {
      const inHead = p in hTree;
      const inIndex = p in s.index;
      const inWork = p in s.files;
      const h = hTree[p];
      const i = s.index[p];
      const w = s.files[p];

      if (inIndex && (!inHead || i !== h)) staged.push({ path: p, type: inHead ? 'modified' : 'new' });
      else if (!inIndex && inHead) staged.push({ path: p, type: 'deleted' });

      if (inIndex && inWork && w !== i) unstaged.push({ path: p, type: 'modified' });
      else if (inIndex && !inWork) unstaged.push({ path: p, type: 'deleted' });

      if (inWork && !inIndex && !inHead) untracked.push(p);
    }
    return { staged, unstaged, untracked, conflicts };
  }

  function isDirty(s) {
    const st = statusSets(s);
    return st.staged.length > 0 || st.unstaged.length > 0;
  }

  function diffLines(aText, bText) {
    const a = (aText || '').split('\n');
    const b = (bText || '').split('\n');
    const n = a.length;
    const m = b.length;
    if (n * m > 60000) {
      return [...a.map((s) => ({ t: '-', s })), ...b.map((s) => ({ t: '+', s }))];
    }
    const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const out = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        out.push({ t: ' ', s: a[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        out.push({ t: '-', s: a[i] });
        i++;
      } else {
        out.push({ t: '+', s: b[j] });
        j++;
      }
    }
    while (i < n) out.push({ t: '-', s: a[i++] });
    while (j < m) out.push({ t: '+', s: b[j++] });
    return out;
  }

  function renderDiff(path, oldText, newText) {
    const lines = [];
    lines.push(L(`diff --git a/${path} b/${path}`, 'diff-meta'));
    if (oldText === undefined) lines.push(L('new file mode 100644', 'diff-meta'));
    if (newText === undefined) lines.push(L('deleted file mode 100644', 'diff-meta'));
    lines.push(L(`--- ${oldText === undefined ? '/dev/null' : 'a/' + path}`, 'diff-meta'));
    lines.push(L(`+++ ${newText === undefined ? '/dev/null' : 'b/' + path}`, 'diff-meta'));
    const oldLines = (oldText || '').split('\n').length;
    const newLines = (newText || '').split('\n').length;
    lines.push(L(`@@ -1,${oldLines} +1,${newLines} @@`, 'diff-hunk'));
    for (const d of diffLines(oldText || '', newText || '')) {
      lines.push(
        L((d.t === ' ' ? ' ' : d.t) + d.s, d.t === '+' ? 'diff-add' : d.t === '-' ? 'diff-del' : 'diff-ctx')
      );
    }
    return lines;
  }

  function conflictContent(base, ours, theirs) {
    return [
      '<<<<<<< HEAD',
      ours || '',
      '=======',
      theirs || '',
      '>>>>>>> gelen-dal',
    ].join('\n');
  }

  function diffStat(oldTree, newTree) {
    const paths = new Set([...Object.keys(oldTree), ...Object.keys(newTree)]);
    let changed = 0;
    let ins = 0;
    let del = 0;
    for (const p of paths) {
      const a = oldTree[p];
      const b = newTree[p];
      if ((a === undefined ? null : a) === (b === undefined ? null : b)) continue;
      changed++;
      const al = a ? a.split('\n').filter((x) => x !== '').length : 0;
      const bl = b ? b.split('\n').filter((x) => x !== '').length : 0;
      if (bl > al) ins += bl - al;
      else del += al - bl;
    }
    return { changed, ins, del };
  }

  function plural(n, one, many) {
    return n + ' ' + (n === 1 ? one : many);
  }

  /* ---------- tokenizer ---------- */

  function tokenize(line) {
    const tokens = [];
    let cur = '';
    let quote = null;
    let has = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quote) {
        if (ch === quote) quote = null;
        else cur += ch;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        has = true;
      } else if (ch === '>' && !cur) {
        if (line[i + 1] === '>') {
          tokens.push('>>');
          i++;
        } else {
          tokens.push('>');
        }
        has = false;
      } else if (/\s/.test(ch)) {
        if (cur || has) {
          tokens.push(cur);
          cur = '';
          has = false;
        }
      } else {
        cur += ch;
      }
    }
    if (cur || has) tokens.push(cur);
    return tokens;
  }

  function splitChains(line) {
    const parts = [];
    let cur = '';
    let quote = null;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quote) {
        cur += ch;
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        cur += ch;
      } else if (ch === '&' && line[i + 1] === '&') {
        parts.push(cur);
        cur = '';
        i++;
      } else {
        cur += ch;
      }
    }
    parts.push(cur);
    return parts.map((p) => p.trim()).filter(Boolean);
  }

  /* ---------- yardımcı komutlar ---------- */

  function cmdInit(s) {
    if (s.initialized) {
      return res([L('Reinitialized existing Git repository in /proje/.git/', 'muted')]);
    }
    s.initialized = true;
    s.branches = { [MAIN]: null };
    s.head = { branch: MAIN, detachedAt: null };
    s.index = {};
    return res([
      L('Initialized empty Git repository in /proje/.git/', 'ok'),
      L('İpucu: "git status" ile deponun durumuna bakabilirsin.', 'muted'),
    ]);
  }

  function cmdStatus(s, args) {
    const st = statusSets(s);
    const short = args.includes('-s') || args.includes('--short');
    const lines = [];

    if (short) {
      for (const x of st.staged) lines.push(L((x.type === 'new' ? 'A' : x.type === 'deleted' ? 'D' : 'M') + '  ' + x.path, 'ok'));
      for (const x of st.unstaged) lines.push(L(' ' + (x.type === 'deleted' ? 'D' : 'M') + ' ' + x.path, 'warn'));
      for (const p of st.untracked) lines.push(L('?? ' + p, 'muted'));
      if (!lines.length) lines.push(L('(temiz)', 'muted'));
      return res(lines);
    }

    lines.push(L('On branch ' + headLabel(s), 'branch'));
    if (!headId(s)) lines.push(L('No commits yet', 'muted'));

    if (s.upstream) {
      const [r, b] = s.upstream.split('/');
      const remoteId = s.remotes[r] && s.remotes[r].refs[b];
      const local = headId(s);
      if (remoteId && local) {
        const ahead = reachable(s, local).filter((c) => !isAncestor(s, c.id, remoteId)).length;
        const behind = reachable(s, remoteId).filter((c) => !isAncestor(s, c.id, local)).length;
        if (!ahead && !behind) lines.push(L(`Your branch is up to date with '${s.upstream}'.`, 'muted'));
        else {
          if (ahead) lines.push(L(`Your branch is ahead of '${s.upstream}' by ${plural(ahead, 'commit', 'commits')}.`, 'warn'));
          if (behind) lines.push(L(`Your branch is behind '${s.upstream}' by ${plural(behind, 'commit', 'commits')}.`, 'warn'));
        }
      }
    }

    if (s.merging) {
      lines.push(L('You have unmerged paths.', 'err'));
      lines.push(L('  (çakışmaları çöz, "git add <dosya>" ve "git commit" yap)', 'muted'));
      for (const p of s.merging.conflicts) lines.push(L('  both modified:   ' + p, 'err'));
    }

    if (st.staged.length) {
      lines.push(L('Changes to be committed:', 'ok'));
      lines.push(L('  (commit için: git commit -m "mesaj")', 'muted'));
      for (const x of st.staged) {
        lines.push(L(`        ${x.type}:   ${x.path}`, 'ok'));
      }
    }

    if (st.unstaged.length) {
      lines.push(L('Changes not staged for commit:', 'warn'));
      lines.push(L('  (sahneye almak için: git add <dosya>)', 'muted'));
      for (const x of st.unstaged) {
        lines.push(L(`        ${x.type}:   ${x.path}`, 'warn'));
      }
    }

    if (st.untracked.length) {
      lines.push(L('Untracked files:', 'muted'));
      lines.push(L('  (takibe almak için: git add <dosya>)', 'muted'));
      for (const p of st.untracked) lines.push(L('        ' + p, 'muted'));
    }

    if (!st.staged.length && !st.unstaged.length && !st.untracked.length && !s.merging) {
      lines.push(L('nothing to commit, working tree clean', 'muted'));
    }

    return res(lines);
  }

  function cmdAdd(s, args) {
    const paths = args.filter((a) => !a.startsWith('-'));
    const all = args.some((a) => a === '.' || a === '-A' || a === '--all');
    if (!paths.length && !all) return fail('Nothing specified, nothing added. (örn: git add . ya da git add dosya.txt)');

    const hTree = headTree(s);
    const added = [];
    const targets = all
      ? new Set([...Object.keys(s.files), ...Object.keys(s.index), ...Object.keys(hTree)])
      : new Set(paths);

    for (const p of targets) {
      if (p in s.files) {
        s.index[p] = s.files[p];
        added.push(p);
      } else if (p in s.index || p in hTree) {
        delete s.index[p];
        added.push(p + ' (silindi)');
      } else if (!all) {
        return fail(`fatal: pathspec '${p}' did not match any files`);
      }
    }

    if (s.merging) s.merging.conflicts = s.merging.conflicts.filter((p) => !targets.has(p));

    if (!added.length) return res([L('Değişiklik yok, sahne zaten güncel.', 'muted')]);
    return res([L('sahneye eklendi: ' + added.join(', '), 'muted')]);
  }

  function cmdCommit(s, args) {
    let msg = null;
    let all = false;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-m' || a === '--message') msg = args[++i];
      else if (a === '-am' || a === '-a -m') {
        all = true;
        msg = args[++i];
      } else if (a === '-a' || a === '--all') all = true;
      else if (a === '-am') all = true;
      else if (!a.startsWith('-')) msg = msg || a;
    }

    if (!msg) return fail('hata: commit mesajı gerekli. Örnek: git commit -m "İlk commit"');

    if (all) {
      const hTree = headTree(s);
      for (const p of Object.keys(hTree)) {
        if (p in s.files) s.index[p] = s.files[p];
        else delete s.index[p];
      }
    }

    if (s.merging && s.merging.conflicts.length) {
      return fail('hata: çakışmalar hâlâ çözülmedi. Dosyayı düzenle ve "git add <dosya>" çalıştır.');
    }

    const parentId = headId(s);
    const parentTree = treeAt(s, parentId);
    const stat = diffStat(parentTree, s.index);
    if (!stat.changed && !s.merging) {
      const st = statusSets(s);
      if (st.untracked.length) {
        return res([
          L('nothing added to commit but untracked files present (git add ile ekle)', 'warn'),
        ], false);
      }
      return res([L('nothing to commit, working tree clean', 'muted')], false);
    }

    const parents = [];
    if (parentId) parents.push(parentId);
    if (s.merging) parents.push(s.merging.branchId);

    const tree = Object.assign({}, s.index);
    const c = commitTree(s, tree, msg, parents, s.head.branch);

    if (s.head.detachedAt) s.head.detachedAt = c.id;
    else s.branches[s.head.branch] = c.id;

    s.index = Object.assign({}, tree);
    const wasMerging = !!s.merging;
    s.merging = null;

    const lines = [L(`[${headLabel(s)} ${c.id}] ${msg}`, 'ok')];
    if (wasMerging) lines.push(L(`Birleştirme tamamlandı (${parents.length} ebeveynli commit).`, 'ok'));
    lines.push(
      L(
        ` ${plural(stat.changed, 'file', 'files')} changed, ${plural(stat.ins, 'insertion(+)', 'insertions(+)')}, ${plural(
          stat.del,
          'deletion(-)',
          'deletions(-)'
        )}`,
        'muted'
      )
    );
    return res(lines);
  }

  function cmdLog(s, args) {
    const oneline = args.includes('--oneline');
    const graph = args.includes('--graph');
    const nIdx = args.findIndex((a) => a === '-n' || a === '--max-count');
    let limit = nIdx >= 0 ? Number(args[nIdx + 1]) || 20 : 20;

    const commits = reachable(s, headId(s)).slice(0, limit);
    if (!commits.length) return res([L('fatal: geçmişte henüz commit yok', 'muted')]);

    const lines = [];
    for (const c of commits) {
      const prefix = graph ? '* ' : '';
      if (oneline) {
        lines.push(L(`${prefix}${c.id} ${c.message}`, c.id === headId(s) ? 'ok' : ''));
      } else {
        lines.push(L(`${prefix}commit ${c.id}${c.parents.length > 1 ? ' (merge)' : ''}`, 'warn'));
        lines.push(L(`Author: ${c.author} <${s.config['user.email']}>`, 'muted'));
        lines.push(L(`Date:   ${new Date(c.time).toUTCString()}`, 'muted'));
        lines.push(L(''));
        lines.push(L('    ' + c.message, ''));
        lines.push(L(''));
      }
    }
    return res(lines);
  }

  function cmdDiff(s, args) {
    const staged = args.includes('--staged') || args.includes('--cached');
    const paths = args.filter((a) => !a.startsWith('-'));
    const hTree = headTree(s);
    const left = staged ? hTree : s.index;
    const right = staged ? s.index : s.files;
    const all = new Set([...Object.keys(left), ...Object.keys(right)]);
    const lines = [];

    for (const p of [...all].sort()) {
      if (paths.length && !paths.includes(p)) continue;
      const a = left[p];
      const b = right[p];
      if ((a === undefined ? null : a) === (b === undefined ? null : b)) continue;
      lines.push(...renderDiff(p, a, b));
    }

    if (!lines.length) return res([L(staged ? 'Sahnede değişiklik yok.' : 'Çalışma klasöründe değişiklik yok.', 'muted')]);
    return res(lines);
  }

  function cmdBranch(s, args) {
    const del = args.includes('-d') || args.includes('-D');
    const showAll = args.includes('-a') || args.includes('--all');
    const names = args.filter((a) => !a.startsWith('-'));
    const lines = [];

    if (del) {
      const name = names[0];
      if (!name) return fail('hata: silinecek dal adı gerekli');
      if (!(name in s.branches)) return fail(`error: branch '${name}' not found`);
      if (name === s.head.branch) return fail(`error: '${name}' dalındayken silinemez`);
      delete s.branches[name];
      return res([L(`Deleted branch ${name}.`, 'ok')]);
    }

    if (names.length) {
      const name = names[0];
      if (name in s.branches) return fail(`fatal: '${name}' dalı zaten var`);
      s.branches[name] = headId(s);
      return res([L(`Dal oluşturuldu: ${name}`, 'ok')]);
    }

    for (const b of Object.keys(s.branches).sort()) {
      const cur = b === s.head.branch && !s.head.detachedAt;
      lines.push(L(`${cur ? '*' : ' '} ${b}${s.branches[b] ? '  ' + s.branches[b] : ''}`, cur ? 'ok' : ''));
    }
    if (s.head.detachedAt) lines.push(L(`* (HEAD detached at ${s.head.detachedAt})`, 'warn'));

    if (showAll) {
      for (const r of Object.keys(s.remotes)) {
        for (const b of Object.keys(s.remotes[r].refs)) {
          lines.push(L(`  remotes/${r}/${b}`, 'muted'));
        }
      }
    }
    if (!lines.length) lines.push(L('Henüz dal yok (önce bir commit gerekir).', 'muted'));
    return res(lines);
  }

  function switchTo(s, name, opts) {
    if (!(name in s.branches)) return fail(`error: pathspec '${name}' did not match any file(s) known to git`);
    if (isDirty(s) && !(opts && opts.force)) {
      return fail(
        'error: Your local changes would be overwritten by checkout.\n' +
          'Lütfen önce commit\'le veya "git stash" ile kenara al.'
      );
    }
    s.head.branch = name;
    s.head.detachedAt = null;
    applyTree(s, s.branches[name]);
    if (!s.visited.includes(name)) s.visited.push(name);
    return res([L(`Switched to branch '${name}'`, 'ok')]);
  }

  function cmdCheckout(s, args) {
    const isNew = args[0] === '-b' || args[0] === '-B' || args[0] === '-c';
    const rest = args.filter((a) => !a.startsWith('-') && a !== '-b' && a !== '-B' && a !== '-c');
    const dashDash = args.indexOf('--');

    if (dashDash >= 0) {
      const files = args.slice(dashDash + 1);
      return restoreFiles(s, files);
    }
    if (args[0] === '--') return restoreFiles(s, rest);

    if (isNew) {
      const name = rest[0];
      if (!name) return fail('hata: dal adı gerekli (git checkout -b ozellik)');
      if (name in s.branches) return fail(`fatal: '${name}' dalı zaten var`);
      s.branches[name] = headId(s);
      s.head.branch = name;
      s.head.detachedAt = null;
      if (!s.visited.includes(name)) s.visited.push(name);
      return res([L(`Switched to a new branch '${name}'`, 'ok')]);
    }

    const target = rest[0];
    if (!target) return fail('hata: dal adı veya dosya gerekli');

    if (target in s.branches) return switchTo(s, target);

    const id = resolveRef(s, target);
    if (id) {
      if (isDirty(s)) return fail('error: yerel değişiklikler var, önce commit/stash yap.');
      s.head.detachedAt = id;
      applyTree(s, id);
      return res([L(`Note: switching to '${target}'.`, 'muted'), L('HEAD şimdi detached (bir dala bağlı değil).', 'warn')]);
    }

    // dosya geri getirme (git checkout dosya.txt)
    if (target in s.index || target in headTree(s)) return restoreFiles(s, [target]);
    return fail(`error: pathspec '${target}' did not match any file(s) known to git`);
  }

  function restoreFiles(s, files) {
    if (!files.length) return fail('hata: dosya adı gerekli');
    const hTree = headTree(s);
    const lines = [];
    for (const p of files) {
      if (p in s.index) {
        s.files[p] = s.index[p];
        lines.push(L(`Geri getirildi: ${p}`, 'muted'));
      } else if (p in hTree) {
        s.files[p] = hTree[p];
        lines.push(L(`Geri getirildi: ${p}`, 'muted'));
      } else {
        return fail(`error: pathspec '${p}' did not match any file(s) known to git`);
      }
    }
    return res(lines);
  }

  function cmdRestore(s, args) {
    const staged = args.includes('--staged');
    const files = args.filter((a) => !a.startsWith('-'));
    if (!files.length) return fail('hata: dosya adı gerekli (git restore dosya.txt)');
    const hTree = headTree(s);
    const lines = [];
    for (const p of files) {
      if (staged) {
        if (p in hTree) s.index[p] = hTree[p];
        else delete s.index[p];
        lines.push(L(`Sahneden geri alındı: ${p}`, 'muted'));
      } else if (p in s.index) {
        s.files[p] = s.index[p];
        lines.push(L(`Geri getirildi: ${p}`, 'muted'));
      } else if (p in hTree) {
        s.files[p] = hTree[p];
        lines.push(L(`Geri getirildi: ${p}`, 'muted'));
      } else {
        return fail(`error: pathspec '${p}' did not match any file(s) known to git`);
      }
    }
    return res(lines);
  }

  function mergeInto(s, targetId, label) {
    const head = headId(s);
    const lines = [];

    if (!head) {
      s.branches[s.head.branch] = targetId;
      applyTree(s, targetId);
      return res([L('Fast-forward', 'ok')]);
    }
    if (isAncestor(s, targetId, head)) return res([L('Already up to date.', 'muted')]);
    if (isAncestor(s, head, targetId)) {
      s.branches[s.head.branch] = targetId;
      applyTree(s, targetId);
      return res([L(`Updating ${head}..${targetId}`, 'muted'), L('Fast-forward', 'ok')]);
    }

    const base = mergeBase(s, head, targetId);
    const baseTree = treeAt(s, base);
    const ourTree = treeAt(s, head);
    const theirTree = treeAt(s, targetId);
    const paths = new Set([...Object.keys(baseTree), ...Object.keys(ourTree), ...Object.keys(theirTree)]);
    const merged = {};
    const conflicts = [];

    for (const p of paths) {
      const b = baseTree[p];
      const o = ourTree[p];
      const t = theirTree[p];
      const eq = (x, y) => (x === undefined ? null : x) === (y === undefined ? null : y);

      if (eq(o, t)) {
        if (o !== undefined) merged[p] = o;
      } else if (eq(o, b)) {
        if (t !== undefined) merged[p] = t;
      } else if (eq(t, b)) {
        if (o !== undefined) merged[p] = o;
      } else {
        conflicts.push(p);
        merged[p] = conflictContent(b, o, t);
      }
    }

    if (conflicts.length) {
      s.files = Object.assign({}, merged);
      s.index = Object.assign({}, merged);
      s.merging = { branch: label, branchId: targetId, conflicts };
      lines.push(L(`Auto-merging ${conflicts.join(', ')}`, 'muted'));
      for (const p of conflicts) lines.push(L(`CONFLICT (content): Merge conflict in ${p}`, 'err'));
      lines.push(L('Automatic merge failed; çakışmaları çöz ve sonra "git add" + "git commit" yap.', 'warn'));
      lines.push(L('İpucu: "cat ' + conflicts[0] + '" ile dosyadaki <<<<<<< işaretlerini gör.', 'muted'));
      return res(lines, false);
    }

    const c = commitTree(s, merged, `Merge branch '${label}' into ${s.head.branch}`, [head, targetId], s.head.branch);
    s.branches[s.head.branch] = c.id;
    s.files = Object.assign({}, merged);
    s.index = Object.assign({}, merged);

    const stat = diffStat(ourTree, merged);
    lines.push(L("Merge made by the 'ort' strategy.", 'ok'));
    lines.push(L(` ${plural(stat.changed, 'file', 'files')} changed`, 'muted'));
    return res(lines);
  }

  function cmdMerge(s, args) {
    const name = args.filter((a) => !a.startsWith('-'))[0];
    if (!name) return fail('hata: birleştirilecek dal adı gerekli (git merge ozellik)');
    if (!(name in s.branches) && !resolveRef(s, name)) return fail(`merge: ${name} - not something we can merge`);
    if (isDirty(s)) return fail('error: yerel değişiklikler var. Önce commit veya "git stash" yap.');
    const id = resolveRef(s, name);
    if (!id) return fail(`merge: ${name} - birleştirilecek commit yok`);
    return mergeInto(s, id, name);
  }

  function cmdRemote(s, args) {
    const lines = [];
    const action = args[0];

    if (!action || action === '-v' || action === '--verbose') {
      for (const name of Object.keys(s.remotes)) {
        lines.push(L(`${name}\t${s.remotes[name].url} (fetch)`, ''));
        lines.push(L(`${name}\t${s.remotes[name].url} (push)`, ''));
      }
      if (!lines.length) lines.push(L('(uzak depo yok — git remote add origin <url>)', 'muted'));
      return res(lines);
    }

    if (action === 'add') {
      const name = args[1];
      const url = args[2];
      if (!name || !url) return fail('kullanım: git remote add origin https://github.com/kullanici/repo.git');
      if (s.remotes[name]) return fail(`error: remote ${name} already exists.`);
      s.remotes[name] = { url, refs: {}, commits: {} };
      return res([L(`Uzak depo eklendi: ${name} -> ${url}`, 'ok')]);
    }

    if (action === 'remove' || action === 'rm') {
      const name = args[1];
      if (!s.remotes[name]) return fail(`error: No such remote: '${name}'`);
      delete s.remotes[name];
      if (s.upstream && s.upstream.startsWith(name + '/')) s.upstream = null;
      return res([L(`Uzak depo silindi: ${name}`, 'muted')]);
    }

    if (action === 'set-url') {
      const name = args[1];
      if (!s.remotes[name]) return fail(`error: No such remote: '${name}'`);
      s.remotes[name].url = args[2];
      return res([L(`URL güncellendi: ${s.remotes[name].url}`, 'muted')]);
    }

    return fail('kullanım: git remote add|remove|set-url ...');
  }

  function importRemoteCommits(s, remoteName) {
    const r = s.remotes[remoteName];
    for (const id of Object.keys(r.commits)) {
      if (!findCommit(s, id)) s.commits.push(clone(r.commits[id]));
    }
  }

  function cmdPush(s, args) {
    const force = args.includes('-f') || args.includes('--force');
    const setUpstream = args.includes('-u') || args.includes('--set-upstream');
    const plain = args.filter((a) => !a.startsWith('-'));

    let remoteName = plain[0] || (s.upstream ? s.upstream.split('/')[0] : 'origin');
    let branch = plain[1] || (s.upstream ? s.upstream.split('/')[1] : s.head.branch);

    if (!s.remotes[remoteName]) {
      return fail(`fatal: '${remoteName}' does not appear to be a git repository.\nÖnce: git remote add ${remoteName} <url>`);
    }
    if (!s.upstream && !plain.length) {
      return fail(`fatal: The current branch ${branch} has no upstream branch.\nÖnce: git push -u ${remoteName} ${branch}`);
    }

    const localId = s.head.detachedAt ? s.head.detachedAt : s.branches[branch];
    if (!localId) return fail('error: gönderilecek commit yok (önce commit oluştur).');

    const r = s.remotes[remoteName];
    const remoteId = r.refs[branch] || null;

    if (remoteId && !isAncestor(s, remoteId, localId) && !force) {
      return fail(
        '! [rejected]  ' + branch + ' -> ' + branch + ' (non-fast-forward)\n' +
          'hata: uzak depoda sende olmayan commitler var. Önce "git pull" yap.'
      );
    }

    const toSend = reachable(s, localId).filter((c) => !r.commits[c.id]);
    for (const c of reachable(s, localId)) r.commits[c.id] = clone(c);
    r.refs[branch] = localId;
    if (setUpstream) s.upstream = `${remoteName}/${branch}`;

    const lines = [];
    lines.push(L(`Enumerating objects: ${toSend.length + 1}, done.`, 'muted'));
    lines.push(L(`Writing objects: 100% (${toSend.length + 1}/${toSend.length + 1}), done.`, 'muted'));
    lines.push(L(`To ${r.url}`, 'muted'));
    if (!remoteId) lines.push(L(` * [new branch]      ${branch} -> ${branch}`, 'ok'));
    else lines.push(L(`   ${remoteId.slice(0, 7)}..${localId.slice(0, 7)}  ${branch} -> ${branch}`, 'ok'));
    if (setUpstream) lines.push(L(`branch '${branch}' set up to track '${remoteName}/${branch}'.`, 'ok'));
    return res(lines);
  }

  function cmdFetch(s, args) {
    const remoteName = args.find((a) => !a.startsWith('-')) || 'origin';
    if (!s.remotes[remoteName]) return fail(`fatal: '${remoteName}' does not appear to be a git repository.`);
    const r = s.remotes[remoteName];
    importRemoteCommits(s, remoteName);
    const lines = [L(`remote: Enumerating objects: done.`, 'muted')];
    for (const b of Object.keys(r.refs)) {
      lines.push(L(` * [new branch]      ${b} -> ${remoteName}/${b}`, 'ok'));
    }
    if (lines.length === 1) lines.push(L('Zaten güncel.', 'muted'));
    return res(lines);
  }

  function cmdPull(s, args) {
    const plain = args.filter((a) => !a.startsWith('-'));
    let remoteName = plain[0] || (s.upstream ? s.upstream.split('/')[0] : null);
    let branch = plain[1] || (s.upstream ? s.upstream.split('/')[1] : s.head.branch);

    if (!remoteName) {
      return fail('hata: takip edilen dal yok. Örnek: git pull origin main');
    }
    if (!s.remotes[remoteName]) return fail(`fatal: '${remoteName}' does not appear to be a git repository.`);

    importRemoteCommits(s, remoteName);
    const r = s.remotes[remoteName];
    const targetId = r.refs[branch];
    if (!targetId) return fail(`fatal: couldn't find remote ref ${branch}`);

    if (isDirty(s)) return fail('error: yerel değişiklikler var. Önce commit veya "git stash" yap.');

    const out = mergeInto(s, targetId, `${remoteName}/${branch}`);
    if (out.ok && out.lines.some((l) => l.text.startsWith('Already'))) {
      return res([L(`Already up to date. (${remoteName}/${branch})`, 'muted')]);
    }
    return res([L(`Pulling from ${remoteName}/${branch}...`, 'muted'), ...out.lines], out.ok);
  }

  function cmdClone(s, args) {
    const url = args.find((a) => !a.startsWith('-'));
    if (!url) return fail('kullanım: git clone https://github.com/kullanici/repo.git');
    if (s.initialized) return fail('fatal: hedef klasör zaten bir git deposu.');
    if (!s.server) return fail(`fatal: repository '${url}' not found`);
    if (s.server.url !== url) {
      return fail(`fatal: repository '${url}' not found\nİpucu: doğru adres: ${s.server.url}`);
    }

    const srv = s.server;
    s.initialized = true;
    s.commits = clone(srv.commits);
    s.branches = Object.assign({}, srv.branches);
    const mainBranch = Object.keys(s.branches).includes(MAIN) ? MAIN : Object.keys(s.branches)[0];
    s.head = { branch: mainBranch, detachedAt: null };
    s.remotes.origin = {
      url: srv.url,
      refs: Object.assign({}, srv.refs),
      commits: {},
    };
    for (const c of srv.commits) s.remotes.origin.commits[c.id] = clone(c);
    s.upstream = `origin/${mainBranch}`;
    applyTree(s, s.branches[mainBranch]);

    return res([
      L(`Cloning into 'proje'...`, 'muted'),
      L('remote: Enumerating objects: done.', 'muted'),
      L(`Checking out ${mainBranch}...`, 'ok'),
      L(`Depo kopyalandı. ${Object.keys(s.files).length} dosya hazır.`, 'ok'),
    ]);
  }

  function cmdStash(s, args) {
    const action = args[0];
    const lines = [];

    if (!action || action === 'push' || action === 'save') {
      if (!isDirty(s)) return res([L('No local changes to save', 'muted')]);
      const mIdx = args.indexOf('-m');
      const message = mIdx >= 0 ? args[mIdx + 1] : null;
      s.stash.unshift({
        files: Object.assign({}, s.files),
        index: Object.assign({}, s.index),
        message,
        branch: s.head.branch,
        head: headId(s),
      });
      const h = headTree(s);
      s.files = Object.assign({}, h);
      s.index = Object.assign({}, h);
      const hc = headCommit(s);
      return res([
        L(`Saved working directory and index state WIP on ${s.head.branch}: ${hc ? hc.id : '0000000'} ${hc ? hc.message : ''}`, 'ok'),
      ]);
    }

    if (action === 'list') {
      if (!s.stash.length) return res([L('(stash boş)', 'muted')]);
      return res(
        s.stash.map((x, i) =>
          L(`stash@{${i}}: WIP on ${x.branch}: ${x.message || (x.head ? x.head.slice(0, 7) : '')}`, '')
        )
      );
    }

    if (action === 'pop' || action === 'apply') {
      if (!s.stash.length) return fail('error: stash listesi boş');
      const item = s.stash[0];
      s.files = Object.assign({}, item.files);
      s.index = Object.assign({}, item.index);
      if (action === 'pop') s.stash.shift();
      lines.push(L(`Değişiklikler geri yüklendi${action === 'pop' ? ' ve stash silindi' : ''}.`, 'ok'));
      lines.push(L('İpucu: "git status" ile kontrol et.', 'muted'));
      return res(lines);
    }

    if (action === 'drop') {
      if (!s.stash.length) return fail('error: stash listesi boş');
      s.stash.shift();
      return res([L('stash@{0} silindi.', 'muted')]);
    }

    if (action === 'clear') {
      s.stash = [];
      return res([L('stash temizlendi.', 'muted')]);
    }

    return fail('kullanım: git stash | git stash list | git stash pop');
  }

  function cmdReset(s, args) {
    const modes = ['--soft', '--mixed', '--hard'];
    const mode = args.find((a) => modes.includes(a)) || '--mixed';
    const target = args.find((a) => !a.startsWith('-')) || 'HEAD';
    const id = resolveRef(s, target);
    if (!id) return fail(`fatal: ambiguous argument '${target}'`);

    if (s.head.detachedAt) s.head.detachedAt = id;
    else s.branches[s.head.branch] = id;

    const t = treeAt(s, id);
    const lines = [];
    if (mode === '--hard') {
      s.files = Object.assign({}, t);
      s.index = Object.assign({}, t);
      const c = findCommit(s, id);
      lines.push(L(`HEAD is now at ${id} ${c ? c.message : ''}`, 'ok'));
    } else if (mode === '--mixed') {
      s.index = Object.assign({}, t);
      const st = statusSets(s);
      lines.push(L('Unstaged changes after reset:', 'muted'));
      for (const x of st.unstaged) lines.push(L(`M\t${x.path}`, 'warn'));
      if (!st.unstaged.length) lines.push(L('(değişiklik yok)', 'muted'));
    } else {
      lines.push(L(`HEAD ${id} konumuna alındı (sahne ve dosyalar korundu).`, 'ok'));
    }
    return res(lines);
  }

  function cmdRevert(s, args) {
    const target = args.find((a) => !a.startsWith('-'));
    const id = resolveRef(s, target || 'HEAD');
    if (!id) return fail(`fatal: bad revision '${target}'`);
    const c = findCommit(s, id);
    if (!c) return fail('fatal: commit bulunamadı');
    const parentTree = treeAt(s, c.parents[0]);
    const head = headId(s);
    const tree = Object.assign({}, treeAt(s, head));
    const paths = new Set([...Object.keys(parentTree), ...Object.keys(c.tree)]);
    for (const p of paths) {
      if ((parentTree[p] === undefined ? null : parentTree[p]) === (c.tree[p] === undefined ? null : c.tree[p])) continue;
      if (p in parentTree) tree[p] = parentTree[p];
      else delete tree[p];
    }
    const nc = commitTree(s, tree, `Revert "${c.message}"`, head ? [head] : [], s.head.branch);
    if (s.head.detachedAt) s.head.detachedAt = nc.id;
    else s.branches[s.head.branch] = nc.id;
    s.files = Object.assign({}, tree);
    s.index = Object.assign({}, tree);
    return res([L(`[${headLabel(s)} ${nc.id}] Revert "${c.message}"`, 'ok')]);
  }

  function cmdRebase(s, args) {
    const name = args.find((a) => !a.startsWith('-'));
    if (!name) return fail('kullanım: git rebase main');
    const ontoId = resolveRef(s, name);
    if (!ontoId) return fail(`fatal: invalid upstream '${name}'`);
    if (isDirty(s)) return fail('error: yerel değişiklikler var. Önce commit veya stash yap.');

    const head = headId(s);
    if (!head) return fail('error: rebase için en az bir commit gerekli');
    if (isAncestor(s, head, ontoId)) return res([L(`Current branch ${s.head.branch} is up to date.`, 'muted')]);

    const ontoSet = new Set(reachable(s, ontoId).map((c) => c.id));
    const ours = reachable(s, head)
      .filter((c) => !ontoSet.has(c.id))
      .sort((a, b) => a.time - b.time);

    let base = ontoId;
    const replay = [];
    for (const c of ours) {
      const parentTree = treeAt(s, c.parents[0]);
      const tree = Object.assign({}, treeAt(s, base));
      const paths = new Set([...Object.keys(parentTree), ...Object.keys(c.tree)]);
      for (const p of paths) {
        const a = parentTree[p] === undefined ? null : parentTree[p];
        const b = c.tree[p] === undefined ? null : c.tree[p];
        if (a === b) continue;
        if (p in c.tree) tree[p] = c.tree[p];
        else delete tree[p];
      }
      const nc = commitTree(s, tree, c.message, [base], s.head.branch);
      base = nc.id;
      replay.push(nc);
    }

    s.branches[s.head.branch] = base;
    s.files = Object.assign({}, treeAt(s, base));
    s.index = Object.assign({}, treeAt(s, base));

    return res([
      L(`Successfully rebased and updated refs/heads/${s.head.branch}.`, 'ok'),
      L(`${replay.length} commit ${name} dalının ucuna taşındı.`, 'muted'),
    ]);
  }

  function cmdTag(s, args) {
    const del = args.includes('-d');
    const names = args.filter((a) => !a.startsWith('-') && a !== '-m');
    if (!names.length) {
      const keys = Object.keys(s.tags);
      if (!keys.length) return res([L('(etiket yok)', 'muted')]);
      return res(keys.map((k) => L(k, 'ok')));
    }
    if (del) {
      if (!(names[0] in s.tags)) return fail(`error: tag '${names[0]}' not found.`);
      delete s.tags[names[0]];
      return res([L(`Deleted tag '${names[0]}'`, 'muted')]);
    }
    const id = headId(s);
    if (!id) return fail('fatal: etiketlemek için commit gerekli');
    s.tags[names[0]] = id;
    return res([L(`Etiket oluşturuldu: ${names[0]} -> ${id}`, 'ok')]);
  }

  function cmdConfig(s, args) {
    const list = args.includes('--list') || args.includes('-l');
    const globalFlag = args.includes('--global');
    const key = args.find((a) => !a.startsWith('-') && a !== '--global');
    if (list || !key) {
      return res(Object.keys(s.config).map((k) => L(`${k}=${s.config[k]}`, '')));
    }
    const value = args[args.indexOf(key) + 1];
    if (!value) return fail('kullanım: git config --global user.name "Adın"');
    s.config[key] = value;
    return res([L(`${key} = ${value}${globalFlag ? ' (global)' : ''}`, 'muted')]);
  }

  /* ---------- GitHub (gh) ---------- */

  function ghCommand(s, args) {
    const sub = args[0];
    const rest = args.slice(1);

    if (!sub || sub === 'help') {
      return res([
        L('gh auth status        — giriş durumu', ''),
        L('gh repo create <ad>   — GitHub deposu oluştur ve origin ekle', ''),
        L('gh pr create --title "..."  — pull request aç', ''),
        L('gh pr list            — PR listesi', ''),
        L('gh pr merge <no>      — PR\'ı birleştir', ''),
      ]);
    }

    if (sub === 'auth') {
      return res([L('github.com', ''), L('  ✓ Logged in to github.com as oyuncu (keyring)', 'ok')]);
    }

    if (sub === 'repo') {
      if (rest[0] === 'create') {
        const name = rest[1] || 'proje';
        if (s.remotes.origin) return fail('error: origin zaten var');
        s.remotes.origin = {
          url: `https://github.com/oyuncu/${name}.git`,
          refs: {},
          commits: {},
        };
        return res([
          L(`✓ Created repository oyuncu/${name} on GitHub`, 'ok'),
          L(`origin -> https://github.com/oyuncu/${name}.git`, 'muted'),
        ]);
      }
      return fail('kullanım: gh repo create <ad>');
    }

    if (sub === 'pr') {
      const action = rest[0];
      if (action === 'create') {
        if (!s.remotes.origin) return fail('hata: önce bir GitHub deposu bağla (git remote add origin ...)');
        if (s.head.branch === MAIN) return fail('hata: main dalındayken PR açılmaz. Önce bir özellik dalına geç.');
        const pushed = s.remotes.origin.refs[s.head.branch];
        if (!pushed) return fail(`hata: '${s.head.branch}' dalı GitHub'a gönderilmemiş. Önce: git push -u origin ${s.head.branch}`);
        const tIdx = rest.indexOf('--title');
        const title = tIdx >= 0 ? rest[tIdx + 1] : `Yeni özellik: ${s.head.branch}`;
        const pr = {
          number: s.prs.length + 1,
          title,
          head: s.head.branch,
          base: MAIN,
          status: 'open',
        };
        s.prs.push(pr);
        return res([
          L(`✓ Pull request #${pr.number} oluşturuldu`, 'ok'),
          L(`https://github.com/oyuncu/proje/pull/${pr.number}`, 'muted'),
          L(`${pr.head} -> ${pr.base}  "${title}"`, ''),
        ]);
      }

      if (action === 'list') {
        if (!s.prs.length) return res([L('Açık pull request yok.', 'muted')]);
        return res(
          s.prs.map((p) =>
            L(`#${p.number}  ${p.status === 'merged' ? '✓' : '●'}  ${p.title}  (${p.head} -> ${p.base})`, p.status === 'merged' ? 'muted' : 'ok')
          )
        );
      }

      if (action === 'merge') {
        const num = rest[1] ? Number(rest[1].replace('#', '')) : null;
        const pr = num ? s.prs.find((p) => p.number === num) : s.prs.find((p) => p.head === s.head.branch && p.status === 'open');
        if (!pr) return fail('hata: birleştirilecek açık PR bulunamadı');
        if (pr.status === 'merged') return fail('hata: bu PR zaten birleştirildi');
        const r = s.remotes.origin;
        if (!r) return fail('hata: origin uzak deposu yok');
        const headIdR = r.refs[pr.head];
        const baseIdR = r.refs[pr.base];
        if (!headIdR) return fail(`hata: '${pr.head}' dalı uzak depoda yok`);
        if (!baseIdR || isAncestor(s, baseIdR, headIdR)) {
          r.refs[pr.base] = headIdR;
        } else {
          const c = commitTree(s, treeAt(s, headIdR), `Merge pull request #${pr.number} from ${pr.head}`, [baseIdR, headIdR], pr.base);
          r.refs[pr.base] = c.id;
          r.commits[c.id] = clone(c);
        }
        pr.status = 'merged';
        return res([
          L(`✓ Pull request #${pr.number} birleştirildi (${pr.head} -> ${pr.base})`, 'ok'),
          L('Yerel main güncel değil: "git pull" ile indir.', 'warn'),
        ]);
      }

      return fail('kullanım: gh pr create|list|merge');
    }

    return fail(`gh: bilinmeyen komut '${sub}'`);
  }

  /* ---------- dosya komutları ---------- */

  function cmdEcho(s, tokens) {
    const gt = tokens.indexOf('>');
    const ggt = tokens.indexOf('>>');
    const idx = gt >= 0 ? gt : ggt;
    if (idx < 0) {
      const text = tokens.slice(1).join(' ');
      return res([L(text)]);
    }
    const text = tokens.slice(1, idx).join(' ');
    const path = tokens[idx + 1];
    if (!path) return fail('hata: dosya adı yok (echo "selam" > not.txt)');
    if (idx === gt) s.files[path] = text + '\n';
    else s.files[path] = (s.files[path] || '') + text + '\n';
    return res([L(`yazıldı: ${path}`, 'muted')]);
  }

  function cmdLs(s) {
    const st = statusSets(s);
    const marks = {};
    for (const x of st.staged) marks[x.path] = x.type === 'new' ? 'A' : x.type === 'deleted' ? 'D' : 'M';
    for (const x of st.unstaged) marks[x.path] = x.type === 'deleted' ? 'D' : 'M';
    for (const p of st.untracked) marks[p] = 'U';
    const files = Object.keys(s.files).sort();
    if (!files.length) return res([L('(klasör boş)', 'muted')]);
    return res(
      files.map((p) => {
        const m = marks[p];
        const cls = m === 'U' ? 'muted' : m === 'A' ? 'ok' : m === 'M' ? 'warn' : m === 'D' ? 'err' : '';
        return L(`${m ? m + '  ' : '   '}${p}`, cls);
      })
    );
  }

  /* ---------- yardım ---------- */

  const HELP = {
    init: 'Yeni bir git deposu başlatır (.git klasörü oluşturur).',
    status: 'Çalışma klasörü, sahne ve commit durumunu gösterir.',
    add: 'Dosyaları sahneye (index) ekler. "git add ." hepsini ekler.',
    commit: 'Sahnedeki değişiklikleri kalıcı bir kayıt olarak saklar. -m "mesaj"',
    log: 'Commit geçmişini gösterir. --oneline kısa liste verir.',
    diff: 'Değişiklikleri satır satır gösterir. --staged sahneyi gösterir.',
    branch: 'Dalları listeler veya yeni dal oluşturur.',
    checkout: 'Dal değiştirir ya da dosyaları eski haline getirir.',
    switch: 'Dal değiştirmenin modern yolu (git switch dal).',
    merge: 'Bir dalı bulunduğun dala birleştirir.',
    remote: 'Uzak depo (GitHub) bağlantılarını yönetir.',
    push: 'Commitleri GitHub\'a gönderir. -u ile takip bağlantısı kurar.',
    pull: 'GitHub\'daki değişiklikleri indirir ve birleştirir.',
    fetch: 'GitHub\'daki değişiklikleri indirir ama birleştirmez.',
    clone: 'Var olan bir depoyu bilgisayarına kopyalar.',
    stash: 'Yarım kalan değişiklikleri geçici olarak kenara alır.',
    reset: 'Commit geçmişini/sahneyi geri alır. --soft, --mixed, --hard.',
    revert: 'Bir commit\'in etkisini yeni bir commit ile geri alır.',
    rebase: 'Commitlerini başka bir dalın ucuna taşır.',
    tag: 'Sürüm etiketi ekler (git tag v1.0).',
    restore: 'Dosyayı son commit/sahne haline döndürür.',
    config: 'Kullanıcı adı/e-posta ayarları.',
    rm: 'Dosyayı siler (git rm).',
  };

  function cmdHelp(s, args) {
    const topic = args[0];
    if (topic) {
      const key = topic.replace(/^git\s+/, '');
      if (HELP[key]) return res([L(`git ${key}`, 'ok'), L(HELP[key])]);
      return fail(`'${topic}' için yardım yok. "help" yaz.`);
    }
    const lines = [L('GIT QUEST — komut rehberi', 'ok'), L('')];
    lines.push(L('Dosya işlemleri:', 'warn'));
    lines.push(L('  ls                 klasördeki dosyalar ve durumları', ''));
    lines.push(L('  cat <dosya>        dosya içeriğini göster', ''));
    lines.push(L('  echo "metin" > dosya   dosya oluştur/yaz', ''));
    lines.push(L('  echo "metin" >> dosya  dosyaya ekle', ''));
    lines.push(L('  touch <dosya>      boş dosya oluştur', ''));
    lines.push(L('  rm <dosya>         dosyayı sil', ''));
    lines.push(L(''));
    lines.push(L('Git komutları:', 'warn'));
    for (const k of ['init', 'status', 'add', 'commit', 'log', 'diff', 'branch', 'checkout', 'switch', 'merge', 'remote', 'push', 'pull', 'fetch', 'clone', 'stash', 'reset', 'revert', 'rebase', 'tag', 'restore']) {
      lines.push(L(`  git ${k}`.padEnd(18, ' ') + HELP[k], ''));
    }
    lines.push(L(''));
    lines.push(L('Oyun komutları:', 'warn'));
    lines.push(L('  ipucu / hint      görev ipucu', ''));
    lines.push(L('  kontrol / check   görevi elle kontrol et', ''));
    lines.push(L('  görevler / levels görev haritası', ''));
    lines.push(L('  temizle / clear   terminali temizle', ''));
    return res(lines);
  }

  /* ---------- ana yürütücü ---------- */

  function gitCommand(s, args) {
    const sub = args[0];

    if (sub === 'help') return cmdHelp(s, args.slice(1));
    if (sub === '--version' || sub === 'version') return res([L('git version 2.47.1 (git-quest simülasyonu)', '')]);

    if (!s.initialized && sub !== 'init' && sub !== 'clone' && sub !== 'config') {
      return fail('fatal: not a git repository (or any of the parent directories): .git\nİpucu: önce "git init" çalıştır.');
    }

    s.used[sub] = (s.used[sub] || 0) + 1;

    switch (sub) {
      case 'init':
        return cmdInit(s, args.slice(1));
      case 'status':
        return cmdStatus(s, args.slice(1));
      case 'add':
        return cmdAdd(s, args.slice(1));
      case 'commit':
        return cmdCommit(s, args.slice(1));
      case 'log':
        return cmdLog(s, args.slice(1));
      case 'diff':
        return cmdDiff(s, args.slice(1));
      case 'branch':
        return cmdBranch(s, args.slice(1));
      case 'checkout':
        return cmdCheckout(s, args.slice(1));
      case 'switch':
        return cmdCheckout(s, args.slice(1).map((a) => (a === '-c' ? '-b' : a)));
      case 'restore':
        return cmdRestore(s, args.slice(1));
      case 'merge':
        return cmdMerge(s, args.slice(1));
      case 'remote':
        return cmdRemote(s, args.slice(1));
      case 'push':
        return cmdPush(s, args.slice(1));
      case 'pull':
        return cmdPull(s, args.slice(1));
      case 'fetch':
        return cmdFetch(s, args.slice(1));
      case 'clone':
        return cmdClone(s, args.slice(1));
      case 'stash': {
        const r = cmdStash(s, args.slice(1));
        if (args[1] === 'pop') s.used['stash-pop'] = (s.used['stash-pop'] || 0) + 1;
        return r;
      }
      case 'reset':
        return cmdReset(s, args.slice(1));
      case 'revert':
        return cmdRevert(s, args.slice(1));
      case 'rebase':
        return cmdRebase(s, args.slice(1));
      case 'tag':
        return cmdTag(s, args.slice(1));
      case 'config':
        return cmdConfig(s, args.slice(1));
      case 'rm': {
        const files = args.slice(1).filter((a) => !a.startsWith('-'));
        for (const p of files) delete s.files[p];
        return res(files.map((p) => L(`silindi: ${p}`, 'muted')));
      }
      default:
        return fail(`git: '${sub}' bilinmeyen bir komut. "help" ile listeyi gör.`);
    }
  }

  function execOne(s, part) {
    const tokens = tokenize(part);
    if (!tokens.length) return res([]);
    const cmd = tokens[0];

    if (cmd === 'git') return gitCommand(s, tokens.slice(1));
    if (cmd === 'gh') return ghCommand(s, tokens.slice(1));

    switch (cmd) {
      case 'ls':
      case 'dir':
        return cmdLs(s);
      case 'pwd':
        return res([L('/proje')]);
      case 'clear':
        return { lines: [], ok: true, clear: true };
      case 'echo':
        return cmdEcho(s, tokens);
      case 'cat': {
        const p = tokens[1];
        if (!p) return fail('kullanım: cat dosya.txt');
        if (!(p in s.files)) return fail(`cat: ${p}: No such file or directory`);
        return res(s.files[p].split('\n').map((line) => L(line || ' ')));
      }
      case 'touch': {
        const p = tokens[1];
        if (!p) return fail('kullanım: touch dosya.txt');
        if (!(p in s.files)) s.files[p] = '';
        return res([L(`oluşturuldu: ${p}`, 'muted')]);
      }
      case 'rm': {
        const p = tokens[1];
        if (!p) return fail('kullanım: rm dosya.txt');
        if (!(p in s.files)) return fail(`rm: ${p}: No such file or directory`);
        delete s.files[p];
        return res([L(`silindi: ${p}`, 'muted')]);
      }
      case 'help':
        return cmdHelp(s, tokens.slice(1));
      case 'whoami':
        return res([L(s.config['user.name'])]);
      default:
        return fail(`komut bulunamadı: ${cmd}. "help" yazabilirsin.`);
    }
  }

  function exec(s, rawLine) {
    const line = String(rawLine == null ? '' : rawLine).trim();
    if (!line) return res([]);
    const chains = splitChains(line);
    const all = [];
    let ok = true;
    for (const part of chains) {
      const r = execOne(s, part);
      all.push(...r.lines);
      ok = ok && r.ok;
      if (r.clear) return { lines: all, ok, clear: true };
      if (!r.ok) break;
    }
    return { lines: all, ok };
  }

  /* ---------- seviye kurulum yardımcıları ---------- */

  function buildRepo(spec) {
    spec = spec || {};
    const s = createState();
    s.initialized = true;
    const base = spec.branch || MAIN;
    s.branches = { [base]: null };
    s.head = { branch: base, detachedAt: null };

    let tree = {};
    for (const step of spec.history || []) {
      Object.assign(tree, step.files || {});
      const br = step.branch || s.head.branch;
      if (!(br in s.branches)) s.branches[br] = null;
      const parents = s.branches[br] ? [s.branches[br]] : [];
      const c = commitTree(s, tree, step.message || 'commit', parents, br);
      s.branches[br] = c.id;
    }

    s.files = Object.assign({}, tree);
    s.index = Object.assign({}, tree);
    Object.assign(s.files, spec.files || {});
    Object.assign(s.files, spec.working || {});
    Object.assign(s.index, spec.staged || {});
    for (const p of spec.deleted || []) delete s.files[p];

    if (spec.remote) {
      addRemote(s, spec.remote.name || 'origin', spec.remote.url || 'https://github.com/oyuncu/proje.git', { mirror: true });
      if (spec.upstream) s.upstream = `${spec.remote.name || 'origin'}/${s.head.branch}`;
    }
    return s;
  }

  function addRemote(s, name, url, opts) {
    const r = { url, refs: {}, commits: {} };
    s.remotes[name] = r;
    if (opts && opts.mirror) {
      for (const b of Object.keys(s.branches)) if (s.branches[b]) r.refs[b] = s.branches[b];
      for (const c of s.commits) r.commits[c.id] = clone(c);
    }
    return r;
  }

  function remoteCommit(s, remoteName, branch, files, message) {
    const r = s.remotes[remoteName];
    const baseId = r.refs[branch] || null;
    const baseTree = baseId ? treeAt(s, baseId) : {};
    const tree = Object.assign({}, baseTree, files);
    const c = commitTree(s, tree, message, baseId ? [baseId] : [], branch);
    r.refs[branch] = c.id;
    r.commits[c.id] = clone(c);
    return c;
  }

  function createBranch(s, name, fromId) {
    s.branches[name] = fromId !== undefined ? fromId : headId(s);
    return s.branches[name];
  }

  function switchBranch(s, name) {
    s.head.branch = name;
    s.head.detachedAt = null;
    if (!(name in s.branches)) s.branches[name] = headId(s);
    applyTree(s, s.branches[name]);
  }

  function commitFiles(s, files, message) {
    Object.assign(s.files, files);
    Object.assign(s.index, files);
    const parent = headId(s);
    const c = commitTree(s, Object.assign({}, s.index), message, parent ? [parent] : [], s.head.branch);
    s.branches[s.head.branch] = c.id;
    return c;
  }

  const Engine = {
    MAIN,
    PALETTE,
    createState,
    exec,
    tokenize,
    splitChains,
    // okuma yardımcıları
    headId,
    headCommit,
    headTree,
    headLabel,
    findCommit,
    treeAt,
    reachable,
    isAncestor,
    mergeBase,
    resolveRef,
    statusSets,
    isDirty,
    diffStat,
    // kurulum yardımcıları
    buildRepo,
    addRemote,
    remoteCommit,
    createBranch,
    switchBranch,
    commitFiles,
    commitTree,
    applyTree,
    HELP,
  };

  global.GQEngine = Engine;
})(typeof window !== 'undefined' ? window : globalThis);
