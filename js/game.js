/* ============================================================
   Git Quest — arayüz ve oyun akışı
   ============================================================ */
(function () {
  'use strict';

  const E = window.GQEngine;
  const LEVELS = window.GQ_LEVELS;
  const CHAPTERS = window.GQ_CHAPTERS;
  const SAVE_KEY = 'gitquest.save.v2';
  const XP_PER_LEVEL = 200;

  const $ = (id) => document.getElementById(id);

  const ui = {
    termBody: $('termBody'),
    termForm: $('termForm'),
    cmdInput: $('cmdInput'),
    chips: $('chips'),
    promptBranch: $('promptBranch'),
    chapterBadge: $('chapterBadge'),
    missionIcon: $('missionIcon'),
    missionName: $('missionName'),
    missionStory: $('missionStory'),
    missionGoal: $('missionGoal'),
    missionTip: $('missionTip'),
    taskList: $('taskList'),
    hintBox: $('hintBox'),
    fileList: $('fileList'),
    stageList: $('stageList'),
    branchList: $('branchList'),
    repoBranch: $('repoBranch'),
    repoStatus: $('repoStatus'),
    graph: $('graph'),
    playerLevel: $('playerLevel'),
    xpText: $('xpText'),
    xpFill: $('xpFill'),
    progressText: $('progressText'),
    starText: $('starText'),
    mapBody: $('mapBody'),
    cheatBody: $('cheatBody'),
    toastWrap: $('toastWrap'),
    doneOverlay: $('doneOverlay'),
    doneTitle: $('doneTitle'),
    doneText: $('doneText'),
    doneStars: $('doneStars'),
    doneXp: $('doneXp'),
    btnNext: $('btnNext'),
    finalOverlay: $('finalOverlay'),
    finalStats: $('finalStats'),
    confetti: $('confetti'),
    confettiFinal: $('confettiFinal'),
  };

  const game = {
    state: null,
    levelIndex: 0,
    hints: 0,
    history: [],
    historyIndex: 0,
    lastTasks: [],
    progress: { xp: 0, completed: {}, current: 0 },
  };

  const CHIPS_BY_LEVEL = {
    init: ['git init', 'git status', 'help'],
    'ilk-commit': ['git status', 'git add merhaba.txt', 'git commit -m "İlk commit"', 'git log --oneline'],
    'secici-sahne': ['git status', 'git add app.js', 'git commit -m "app.js güncellendi"', 'git diff'],
    'geri-getir': ['git status', 'git diff', 'git restore notlar.txt', 'git checkout -- notlar.txt'],
    'dal-ac': ['git branch', 'git checkout -b ozellik', 'git status'],
    'birlestir': ['git branch', 'git checkout main', 'git merge ozellik', 'git log --oneline --graph'],
    'cakisma': ['git merge ozellik', 'cat app.js', 'git status', 'git add app.js', 'git commit -m "Çakışma çözüldü"'],
    'remote-push': ['git remote add origin https://github.com/oyuncu/proje.git', 'git push -u origin main', 'git remote -v'],
    'pull': ['git status', 'git pull', 'git log --oneline'],
    'clone': ['git clone https://github.com/oyuncu/hesap-makinesi.git', 'ls', 'git log --oneline'],
    'pr': ['git push -u origin yazi-ekle', 'gh pr create --title "İlk yazı"', 'gh pr merge', 'git checkout main', 'git pull'],
    'stash': ['git stash', 'git checkout acil', 'git checkout main', 'git stash pop', 'git stash list'],
    'geri-al': ['git log --oneline', 'git reset --hard HEAD~1', 'git revert HEAD', 'git status'],
    'rebase': ['git log --oneline', 'git rebase main', 'git log --oneline --graph'],
    'surum': ['git tag v1.0', 'git remote add origin https://github.com/oyuncu/proje.git', 'git push -u origin main', 'git tag'],
  };

  /* ---------------- yardımcılar ---------------- */

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function truncate(str, n) {
    const s = String(str || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(game.progress));
    } catch (err) {
      /* gizli mod olabilir */
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && typeof data === 'object') {
        game.progress.xp = Number(data.xp) || 0;
        game.progress.completed = data.completed && typeof data.completed === 'object' ? data.completed : {};
        game.progress.current = Number(data.current) || 0;
      }
    } catch (err) {
      /* bozuk kayıt: yoksay */
    }
  }

  function toast(msg, cls) {
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.textContent = msg;
    ui.toastWrap.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 2900);
  }

  function show(id) {
    const el = $(id);
    if (el) el.hidden = false;
  }

  function hide(id) {
    const el = $(id);
    if (el) el.hidden = true;
  }

  function closeAll() {
    ['mapOverlay', 'cheatOverlay', 'doneOverlay', 'finalOverlay', 'resetOverlay'].forEach(hide);
  }

  /* ---------------- terminal ---------------- */

  function print(lines) {
    if (!lines || !lines.length) return;
    const frag = document.createDocumentFragment();
    for (const line of lines) {
      const div = document.createElement('div');
      div.className = 'line ' + (line.cls || '');
      div.textContent = line.text === '' ? '\u00a0' : line.text;
      frag.appendChild(div);
    }
    ui.termBody.appendChild(frag);
    ui.termBody.scrollTop = ui.termBody.scrollHeight;
  }

  function echo(line) {
    const div = document.createElement('div');
    div.className = 'line echo';
    const p = document.createElement('span');
    p.className = 'p';
    p.textContent = '➜ ~/proje ';
    div.appendChild(p);
    div.appendChild(document.createTextNode(line));
    ui.termBody.appendChild(div);
    ui.termBody.scrollTop = ui.termBody.scrollHeight;
  }

  function clearTerminal() {
    ui.termBody.innerHTML = '';
  }

  /* ---------------- görev paneli ---------------- */

  function renderHeader() {
    const xp = game.progress.xp;
    const lvl = Math.floor(xp / XP_PER_LEVEL) + 1;
    ui.playerLevel.textContent = 'Seviye ' + lvl;
    ui.xpText.textContent = xp + ' / ' + lvl * XP_PER_LEVEL + ' XP';
    ui.xpFill.style.width = ((xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100 + '%';

    const doneIds = Object.keys(game.progress.completed);
    ui.progressText.textContent = doneIds.length + ' / ' + LEVELS.length + ' görev';

    const stars = doneIds.reduce(function (sum, id) {
      return sum + (Number(game.progress.completed[id]) || 0);
    }, 0);
    ui.starText.textContent = '★ ' + stars;
  }

  function renderMission() {
    const level = LEVELS[game.levelIndex];
    const ch = CHAPTERS.find(function (c) {
      return c.no === level.chapter;
    });

    ui.chapterBadge.textContent = 'BÖLÜM ' + level.chapter + ' · ' + (ch ? ch.name.toUpperCase() : '');
    ui.missionIcon.textContent = level.icon;
    ui.missionName.textContent = level.title;
    ui.missionStory.textContent = level.story;
    ui.missionGoal.textContent = level.goal;
    ui.missionTip.textContent = level.tip;
    ui.hintBox.hidden = true;
    ui.hintBox.innerHTML = '';

    renderTasks(level.tasks.map(function () {
      return false;
    }));
    renderChips(level);
    renderHeader();
  }

  function renderTasks(results) {
    const level = LEVELS[game.levelIndex];
    ui.taskList.innerHTML = '';
    level.tasks.forEach(function (task, i) {
      const li = document.createElement('li');
      if (results[i]) li.className = 'done';
      const box = document.createElement('span');
      box.className = 'box';
      box.textContent = '✓';
      const txt = document.createElement('span');
      txt.textContent = task.text;
      li.appendChild(box);
      li.appendChild(txt);
      ui.taskList.appendChild(li);
    });
  }

  function renderChips(level) {
    const list = CHIPS_BY_LEVEL[level.id] || ['git status', 'help'];
    ui.chips.innerHTML = '';
    list.forEach(function (cmd) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = cmd;
      b.addEventListener('click', function () {
        ui.cmdInput.value = cmd;
        ui.cmdInput.focus();
      });
      ui.chips.appendChild(b);
    });
  }

  function evaluateTasks() {
    const level = LEVELS[game.levelIndex];
    return level.tasks.map(function (t) {
      try {
        return !!t.test(game.state);
      } catch (err) {
        return false;
      }
    });
  }

  function checkTasks(manual) {
    const level = LEVELS[game.levelIndex];
    const results = evaluateTasks();
    renderTasks(results);

    // yeni tamamlanan hedefler için küçük bildirim
    results.forEach(function (ok, i) {
      if (ok && !game.lastTasks[i]) toast('✔ ' + truncate(level.tasks[i].text, 40), 'ok');
    });
    game.lastTasks = results;

    if (manual) {
      const done = results.filter(Boolean).length;
      print([
        {
          text: done === results.length ? '✅ Tüm hedefler tamam!' : '⏳ ' + done + ' / ' + results.length + ' hedef tamamlandı.',
          cls: done === results.length ? 'ok' : 'warn',
        },
      ]);
    }

    if (results.length && results.every(Boolean)) {
      if (game.progress.completed[level.id] === undefined) {
        completeLevel();
      }
    }
  }

  /* ---------------- depo paneli ---------------- */

  function renderRepo() {
    const s = game.state;
    const branch = s.head.detachedAt ? 'detached' : s.head.branch;

    ui.repoBranch.textContent = s.initialized ? branch : 'depo yok';
    ui.promptBranch.textContent = s.initialized ? 'git:(' + branch + ')' : 'git:(yok)';

    // durum özeti
    const rows = [];
    if (!s.initialized) {
      rows.push('<div class="row"><span>Durum</span><span class="tag">git init gerekli</span></div>');
    } else {
      const st = E.statusSets(s);
      rows.push('<div class="row"><span>Commit</span><span class="tag">' + E.reachable(s, E.headId(s)).length + '</span></div>');
      rows.push('<div class="row"><span>Sahne</span><span class="tag">' + st.staged.length + '</span></div>');
      rows.push('<div class="row"><span>Değişiklik</span><span class="tag">' + st.unstaged.length + '</span></div>');
      rows.push('<div class="row"><span>Takipsiz</span><span class="tag">' + st.untracked.length + '</span></div>');

      if (s.upstream) {
        const parts = s.upstream.split('/');
        const remoteId = s.remotes[parts[0]] && s.remotes[parts[0]].refs[parts[1]];
        const local = E.headId(s);
        if (remoteId && local) {
          const ahead = E.reachable(s, local).filter(function (c) {
            return !E.isAncestor(s, c.id, remoteId);
          }).length;
          const behind = E.reachable(s, remoteId).filter(function (c) {
            return !E.isAncestor(s, c.id, local);
          }).length;
          if (ahead) rows.push('<div class="row"><span>origin</span><span class="tag ahead">↑' + ahead + ' gönderilecek</span></div>');
          if (behind) rows.push('<div class="row"><span>origin</span><span class="tag behind">↓' + behind + ' indirilecek</span></div>');
          if (!ahead && !behind) rows.push('<div class="row"><span>origin</span><span class="tag">güncel</span></div>');
        }
      } else if (Object.keys(s.remotes).length) {
        rows.push('<div class="row"><span>origin</span><span class="tag">bağlı</span></div>');
      }
      if (s.merging) rows.push('<div class="row"><span>Durum</span><span class="tag" style="color:#f87171">çakışma var</span></div>');
    }
    ui.repoStatus.innerHTML = rows.join('');

    // dosyalar
    const st = s.initialized ? E.statusSets(s) : { staged: [], unstaged: [], untracked: [], conflicts: [] };
    const marks = {};
    st.untracked.forEach(function (p) {
      marks[p] = 'U';
    });
    st.unstaged.forEach(function (x) {
      marks[x.path] = x.type === 'deleted' ? 'D' : 'M';
    });
    st.staged.forEach(function (x) {
      marks[x.path] = x.type === 'new' ? 'A' : x.type === 'deleted' ? 'D' : 'M';
    });
    st.conflicts.forEach(function (p) {
      marks[p] = 'C';
    });

    const allFiles = Array.from(
      new Set([
        ...Object.keys(s.files),
        ...Object.keys(s.index),
        ...Object.keys(E.headTree(s)),
      ])
    ).sort();

    ui.fileList.innerHTML = '';
    if (!allFiles.length) {
      ui.fileList.innerHTML = '<li class="empty">klasör boş</li>';
    } else {
      allFiles.forEach(function (p) {
        const li = document.createElement('li');
        const badge = document.createElement('span');
        badge.className = 'badge ' + (marks[p] || '');
        badge.textContent = marks[p] || '·';
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = p;
        li.appendChild(badge);
        li.appendChild(name);
        ui.fileList.appendChild(li);
      });
    }

    // sahne
    ui.stageList.innerHTML = '';
    if (!st.staged.length) {
      ui.stageList.innerHTML = '<li class="empty">sahne boş</li>';
    } else {
      st.staged.forEach(function (x) {
        const li = document.createElement('li');
        const badge = document.createElement('span');
        badge.className = 'badge ' + (x.type === 'new' ? 'A' : x.type === 'deleted' ? 'D' : 'M');
        badge.textContent = x.type === 'new' ? 'A' : x.type === 'deleted' ? 'D' : 'M';
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = x.path;
        li.appendChild(badge);
        li.appendChild(name);
        ui.stageList.appendChild(li);
      });
    }

    // dallar
    ui.branchList.innerHTML = '';
    const branches = Object.keys(s.branches);
    if (!s.initialized || !branches.length) {
      ui.branchList.innerHTML = '<li class="empty">dal yok</li>';
    } else {
      branches.forEach(function (b, i) {
        const li = document.createElement('li');
        const current = b === s.head.branch && !s.head.detachedAt;
        if (current) li.className = 'current';
        const dot = document.createElement('span');
        dot.className = 'dot';
        dot.style.background = E.PALETTE[i % E.PALETTE.length];
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = b + (current ? ' (HEAD)' : '');
        const sha = document.createElement('span');
        sha.className = 'small muted';
        sha.textContent = s.branches[b] ? s.branches[b] : 'boş';
        li.appendChild(dot);
        li.appendChild(name);
        li.appendChild(sha);
        ui.branchList.appendChild(li);
      });
    }

    renderGraph();
  }

  function renderGraph() {
    const s = game.state;
    if (!s.initialized) {
      ui.graph.innerHTML = '<p class="empty">Depo yok</p>';
      return;
    }
    const branches = Object.keys(s.branches);
    if (!branches.length) {
      ui.graph.innerHTML = '<p class="empty">Henüz commit yok</p>';
      return;
    }

    const items = [];
    const seen = new Set();
    branches.forEach(function (b, lane) {
      E.reachable(s, s.branches[b]).forEach(function (c) {
        if (seen.has(c.id)) return;
        seen.add(c.id);
        items.push({ c: c, lane: lane });
      });
    });
    if (!items.length) {
      ui.graph.innerHTML = '<p class="empty">Henüz commit yok</p>';
      return;
    }
    items.sort(function (a, b) {
      return b.c.time - a.c.time;
    });

    const rowIndex = {};
    items.forEach(function (it, i) {
      rowIndex[it.c.id] = i;
    });

    const rowH = 42;
    const laneW = 30;
    const padX = 16;
    const padY = 20;
    const lanes = Math.max(1, branches.length);
    const width = padX * 2 + lanes * laneW + 165;
    const height = padY * 2 + items.length * rowH;
    const head = E.headId(s);
    const parts = [];

    parts.push(
      '<svg width="' + width + '" height="' + height + '" viewBox="0 0 ' + width + ' ' + height + '">'
    );

    items.forEach(function (it, i) {
      const x = padX + it.lane * laneW;
      const y = padY + i * rowH;
      it.c.parents.forEach(function (pid) {
        const j = rowIndex[pid];
        if (j === undefined) return;
        const px = padX + items[j].lane * laneW;
        const py = padY + j * rowH;
        const color = E.PALETTE[items[j].lane % E.PALETTE.length];
        if (px === x) {
          parts.push(
            '<line x1="' + x + '" y1="' + y + '" x2="' + px + '" y2="' + py + '" stroke="' + color + '" stroke-opacity=".4" stroke-width="2"/>'
          );
        } else {
          parts.push(
            '<path d="M ' + x + ' ' + y + ' C ' + x + ' ' + (y + rowH * 0.55) + ', ' + px + ' ' + (py - rowH * 0.55) + ', ' + px + ' ' + py +
              '" fill="none" stroke="' + color + '" stroke-opacity=".4" stroke-width="2"/>'
          );
        }
      });
    });

    items.forEach(function (it, i) {
      const x = padX + it.lane * laneW;
      const y = padY + i * rowH;
      const color = E.PALETTE[it.lane % E.PALETTE.length];
      const isHead = it.c.id === head;
      if (isHead) {
        parts.push('<circle cx="' + x + '" cy="' + y + '" r="10.5" fill="none" stroke="' + color + '" stroke-opacity=".55" stroke-width="2"/>');
      }
      parts.push('<circle cx="' + x + '" cy="' + y + '" r="6" fill="' + color + '"/>');
      const tx = padX + lanes * laneW + 4;
      parts.push(
        '<text x="' + tx + '" y="' + (y - 2) + '" fill="' + (isHead ? '#e7edf8' : '#a9b6cc') +
          '" font-size="10.5" font-family="ui-monospace, monospace">' + esc(truncate(it.c.message, 21)) + '</text>'
      );
      parts.push(
        '<text x="' + tx + '" y="' + (y + 10) + '" fill="#5c6b85" font-size="9" font-family="ui-monospace, monospace">' +
          it.c.id + (isHead ? ' ← HEAD' : '') + '</text>'
      );
    });

    parts.push('</svg>');
    ui.graph.innerHTML = parts.join('');
  }

  /* ---------------- görev akışı ---------------- */

  function startLevel(index, quiet) {
    if (index < 0) index = 0;
    if (index >= LEVELS.length) index = LEVELS.length - 1;

    const level = LEVELS[index];
    game.levelIndex = index;
    game.hints = 0;
    game.lastTasks = [];
    game.state = level.setup ? level.setup(E) : E.createState();
    game.progress.current = index;
    save();

    clearTerminal();
    renderMission();
    renderRepo();
    renderHeader();

    if (!quiet) {
      const ch = CHAPTERS.find(function (c) {
        return c.no === level.chapter;
      });
      print([
        { text: '┌─ BÖLÜM ' + level.chapter + ' · ' + (ch ? ch.name : '') + ' ─────────────────────', cls: 'muted' },
        { text: '│ GÖREV ' + (index + 1) + '/' + LEVELS.length + ' — ' + level.title, cls: 'ok' },
        { text: '└──────────────────────────────────────────────', cls: 'muted' },
        { text: '' },
        { text: level.story, cls: 'muted' },
        { text: '' },
        { text: '🎯 ' + level.goal, cls: 'branch' },
        { text: '' },
        { text: 'Hazır olduğunda komutları yaz. Takılırsan "ipucu" yazabilirsin.', cls: 'muted' },
        { text: '' },
      ]);
    }

    ui.cmdInput.value = '';
    ui.cmdInput.focus();
  }

  function showHint() {
    const level = LEVELS[game.levelIndex];
    const hint = level.hints[Math.min(game.hints, level.hints.length - 1)];
    game.hints++;
    ui.hintBox.hidden = false;
    ui.hintBox.innerHTML =
      '<strong>💡 İpucu ' + Math.min(game.hints, level.hints.length) + '/' + level.hints.length + ':</strong><br>' +
      esc(hint).replace(/(git [a-z-]+[^ ]*)/g, '<code>$1</code>');
    print([{ text: '💡 ' + hint, cls: 'warn' }]);
  }

  function completeLevel() {
    const level = LEVELS[game.levelIndex];
    const stars = game.hints === 0 ? 3 : game.hints <= 2 ? 2 : 1;
    const already = game.progress.completed[level.id] !== undefined;

    if (!already) {
      game.progress.completed[level.id] = stars;
      game.progress.xp += level.xp;
    } else {
      game.progress.completed[level.id] = Math.max(Number(game.progress.completed[level.id]) || 0, stars);
    }
    save();
    renderHeader();
    renderTasks(level.tasks.map(function () {
      return true;
    }));

    print([
      { text: '' },
      { text: '╔══════════════════════════════════════╗', cls: 'ok' },
      { text: '║   🎉 GÖREV TAMAMLANDI!               ║', cls: 'ok' },
      { text: '╚══════════════════════════════════════╝', cls: 'ok' },
      { text: (already ? 'Tekrar oynadın. ' : '+' + level.xp + ' XP kazandın. ') + 'Yıldız: ' + '★'.repeat(stars) + '☆'.repeat(3 - stars), cls: 'muted' },
      { text: '' },
    ]);

    ui.doneTitle.textContent = 'Görev Tamamlandı!';
    ui.doneText.textContent = level.tip;
    ui.doneStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    ui.doneXp.textContent = already ? 'tekrar oynandı' : '+' + level.xp + ' XP';
    ui.btnNext.textContent = game.levelIndex === LEVELS.length - 1 ? 'Finali Gör 🏆' : 'Sonraki Görev →';

    confetti(ui.confetti);
    show('doneOverlay');
  }

  function nextLevel() {
    hide('doneOverlay');
    if (game.levelIndex === LEVELS.length - 1) {
      showFinal();
      return;
    }
    startLevel(game.levelIndex + 1);
  }

  function showFinal() {
    const ids = Object.keys(game.progress.completed);
    const stars = ids.reduce(function (sum, id) {
      return sum + (Number(game.progress.completed[id]) || 0);
    }, 0);
    ui.finalStats.innerHTML =
      '<div><b>' + game.progress.xp + '</b>XP</div>' +
      '<div><b>' + ids.length + '/' + LEVELS.length + '</b>görev</div>' +
      '<div><b>' + stars + '/' + LEVELS.length * 3 + '</b>yıldız</div>';
    confetti(ui.confettiFinal);
    show('finalOverlay');
  }

  function skipLevel() {
    const level = LEVELS[game.levelIndex];
    if (game.progress.completed[level.id] === undefined) {
      game.progress.completed[level.id] = 0;
      save();
      renderHeader();
    }
    toast('Görev atlandı (XP verilmedi)');
    if (game.levelIndex === LEVELS.length - 1) showFinal();
    else startLevel(game.levelIndex + 1, true);
  }

  /* ---------------- komutlar ---------------- */

  function normalize(str) {
    return str
      .toLowerCase()
      .replace(/ı/g, 'i')
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c');
  }

  function handleGameCommand(line) {
    const key = normalize(line).trim();
    if (key === 'ipucu' || key === 'hint') {
      showHint();
      return true;
    }
    if (key === 'kontrol' || key === 'check') {
      checkTasks(true);
      return true;
    }
    if (key === 'atla' || key === 'skip') {
      skipLevel();
      return true;
    }
    if (key === 'gorevler' || key === 'levels' || key === 'harita' || key === 'map') {
      openMap();
      return true;
    }
    if (key === 'temizle' || key === 'clear') {
      clearTerminal();
      return true;
    }
    if (key === 'sifirla' || key === 'restart' || key === 'reset') {
      startLevel(game.levelIndex);
      return true;
    }
    if (key === 'kopya' || key === 'cheat' || key === 'kopyakagidi') {
      openCheat();
      return true;
    }
    return false;
  }

  function runCommand(raw) {
    const line = String(raw || '').trim();
    if (!line) return;

    echo(line);
    game.history.push(line);
    game.historyIndex = game.history.length;

    if (handleGameCommand(line)) {
      renderRepo();
      return;
    }

    let result;
    try {
      result = E.exec(game.state, line);
    } catch (err) {
      print([{ text: 'Beklenmedik hata: ' + err.message, cls: 'err' }]);
      return;
    }

    if (result.clear) clearTerminal();
    print(result.lines);
    renderRepo();
    checkTasks(false);
  }

  /* ---------------- modallar ---------------- */

  function openMap() {
    const completed = game.progress.completed;
    let html = '';
    CHAPTERS.forEach(function (ch) {
      const levels = LEVELS.filter(function (l) {
        return l.chapter === ch.no;
      });
      html += '<div class="chapter-block">';
      html += '<div class="chapter-title"><span>' + ch.icon + '</span> Bölüm ' + ch.no + ' · ' + esc(ch.name) + '</div>';
      html += '<div class="level-grid">';
      levels.forEach(function (l) {
        const unlocked = l.index === 0 || completed[LEVELS[l.index - 1].id] !== undefined;
        const stars = completed[l.id];
        const cls = ['level-card'];
        if (stars !== undefined) cls.push('done');
        if (l.index === game.levelIndex) cls.push('active');
        if (!unlocked) cls.push('locked');
        html +=
          '<button class="' + cls.join(' ') + '" data-level="' + l.index + '"' + (unlocked ? '' : ' disabled') + '>' +
          '<div class="lc-top"><span>' + l.icon + '</span><span class="stars-mini">' +
          (stars ? '★'.repeat(Number(stars) || 0) : '') + '</span></div>' +
          '<div class="lc-title">' + esc(l.title) + '</div>' +
          '<div class="lc-sub">' + (stars !== undefined ? 'tamamlandı' : unlocked ? 'oynanabilir' : 'kilitli') + '</div>' +
          '</button>';
      });
      html += '</div></div>';
    });
    ui.mapBody.innerHTML = html;
    ui.mapBody.querySelectorAll('[data-level]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        hide('mapOverlay');
        startLevel(Number(btn.getAttribute('data-level')));
      });
    });
    show('mapOverlay');
  }

  function openCheat() {
    const order = [
      ['git init', 'Yeni depo başlatır.'],
      ['git status', 'Durumu gösterir.'],
      ['git add <dosya>', 'Dosyayı sahneye ekler.'],
      ['git add .', 'Tüm değişiklikleri sahneye ekler.'],
      ['git commit -m "mesaj"', 'Sahnedekileri kaydeder.'],
      ['git log --oneline', 'Commit geçmişini kısa gösterir.'],
      ['git diff', 'Commit\'lenmemiş değişiklikleri gösterir.'],
      ['git branch', 'Dalları listeler.'],
      ['git checkout -b <dal>', 'Dal oluşturur ve geçer.'],
      ['git switch <dal>', 'Dal değiştirir.'],
      ['git merge <dal>', 'Dalı mevcut dalla birleştirir.'],
      ['git remote add origin <url>', 'GitHub deposunu bağlar.'],
      ['git push -u origin main', 'Commitleri GitHub\'a gönderir.'],
      ['git pull', 'GitHub\'daki değişiklikleri indirir.'],
      ['git clone <url>', 'Depoyu kopyalar.'],
      ['git stash', 'Değişiklikleri kenara alır.'],
      ['git stash pop', 'Kenara alınanları geri yükler.'],
      ['git reset --hard HEAD~1', 'Son commit\'i geri alır.'],
      ['git revert HEAD', 'Hatayı yeni commit ile telafi eder.'],
      ['git rebase main', 'Commitleri main\'in ucuna taşır.'],
      ['git tag v1.0', 'Sürüm etiketi ekler.'],
      ['gh pr create', 'Pull request açar.'],
    ];
    ui.cheatBody.innerHTML = order
      .map(function (row) {
        return '<div class="cheat-item"><code>' + esc(row[0]) + '</code><p>' + esc(row[1]) + '</p></div>';
      })
      .join('');
    show('cheatOverlay');
  }

  function confetti(container) {
    if (!container) return;
    container.innerHTML = '';
    const colors = ['#a78bfa', '#34d399', '#60a5fa', '#f472b6', '#fbbf24'];
    for (let i = 0; i < 46; i++) {
      const el = document.createElement('i');
      el.style.left = Math.random() * 100 + '%';
      el.style.background = colors[i % colors.length];
      el.style.animationDuration = 1.3 + Math.random() * 1.4 + 's';
      el.style.animationDelay = Math.random() * 0.5 + 's';
      container.appendChild(el);
    }
  }

  /* ---------------- olaylar ---------------- */

  ui.termForm.addEventListener('submit', function (e) {
    e.preventDefault();
    const value = ui.cmdInput.value;
    ui.cmdInput.value = '';
    runCommand(value);
  });

  ui.cmdInput.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!game.history.length) return;
      game.historyIndex = Math.max(0, game.historyIndex - 1);
      ui.cmdInput.value = game.history[game.historyIndex] || '';
      setTimeout(function () {
        ui.cmdInput.setSelectionRange(ui.cmdInput.value.length, ui.cmdInput.value.length);
      }, 0);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      game.historyIndex = Math.min(game.history.length, game.historyIndex + 1);
      ui.cmdInput.value = game.history[game.historyIndex] || '';
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const value = ui.cmdInput.value;
      if (!value) return;
      const pool = [];
      Object.keys(CHIPS_BY_LEVEL).forEach(function (k) {
        pool.push.apply(pool, CHIPS_BY_LEVEL[k]);
      });
      const match = pool.find(function (cmd) {
        return cmd.toLowerCase().startsWith(value.toLowerCase()) && cmd !== value;
      });
      if (match) ui.cmdInput.value = match;
    }
  });

  $('btnHint').addEventListener('click', showHint);
  $('btnCheck').addEventListener('click', function () {
    checkTasks(true);
    renderRepo();
  });
  $('btnSkip').addEventListener('click', skipLevel);
  $('btnMap').addEventListener('click', openMap);
  $('btnCheat').addEventListener('click', openCheat);
  $('btnClear').addEventListener('click', clearTerminal);
  $('btnNext').addEventListener('click', nextLevel);
  $('btnRestart').addEventListener('click', function () {
    hide('finalOverlay');
    game.progress = { xp: 0, completed: {}, current: 0 };
    save();
    startLevel(0);
  });
  $('btnReset').addEventListener('click', function () {
    show('resetOverlay');
  });
  $('btnConfirmReset').addEventListener('click', function () {
    game.progress = { xp: 0, completed: {}, current: 0 };
    save();
    hide('resetOverlay');
    startLevel(0);
    toast('Oyun sıfırlandı');
  });

  document.querySelectorAll('[data-close]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const overlay = btn.closest('.overlay');
      if (overlay) overlay.hidden = true;
    });
  });

  document.querySelectorAll('.overlay').forEach(function (overlay) {
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay && overlay.id !== 'doneOverlay' && overlay.id !== 'finalOverlay') {
        overlay.hidden = true;
      }
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeAll();
    if (e.key === '/' && document.activeElement !== ui.cmdInput) {
      e.preventDefault();
      ui.cmdInput.focus();
    }
  });

  /* ---------------- başlat ---------------- */

  function boot() {
    load();
    const startIndex =
      Number.isInteger(game.progress.current) && game.progress.current >= 0 && game.progress.current < LEVELS.length
        ? game.progress.current
        : 0;
    startLevel(startIndex);

    if (game.progress.xp === 0 && !Object.keys(game.progress.completed).length) {
      print([
        { text: '  ██████╗ ██╗████████╗  ██████╗ ██╗   ██╗███████╗███████╗████████╗', cls: 'branch' },
        { text: ' ██╔════╝ ██║╚══██╔══╝ ██╔═══██╗██║   ██║██╔════╝██╔════╝╚══██╔══╝', cls: 'branch' },
        { text: ' ██║  ███╗██║   ██║    ██║   ██║██║   ██║█████╗  ███████╗   ██║   ', cls: 'branch' },
        { text: ' ██║   ██║██║   ██║    ██║▄▄ ██║██║   ██║██╔══╝  ╚════██║   ██║   ', cls: 'branch' },
        { text: ' ╚██████╔╝██║   ██║    ╚██████╔╝╚██████╔╝███████╗███████║   ██║   ', cls: 'branch' },
        { text: '  ╚═════╝ ╚═╝   ╚═╝     ╚══▀▀═╝  ╚═════╝ ╚══════╝╚══════╝   ╚═╝   ', cls: 'branch' },
        { text: '' },
        { text: 'Git ve GitHub komutlarını oynayarak öğren. 15 görev, 4 bölüm.', cls: 'muted' },
        { text: '"help" ile komut listesini, "ipucu" ile görev ipucunu görebilirsin.', cls: 'muted' },
        { text: '' },
      ]);
    }
  }

  boot();
})();
