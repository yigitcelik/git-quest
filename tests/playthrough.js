/* Basit "oynanabilirlik" testi: her görevin bir çözümü var mı?
   Çalıştır: node tests/playthrough.js */
'use strict';

require('../js/engine.js');
require('../js/levels.js');

const E = globalThis.GQEngine;
const LEVELS = globalThis.GQ_LEVELS;

const SOLUTIONS = {
  init: ['git init'],
  'ilk-commit': ['git add merhaba.txt', 'git commit -m "İlk commit"'],
  'secici-sahne': ['git add app.js', 'git commit -m "app.js güncellendi"'],
  'geri-getir': ['git restore notlar.txt'],
  'dal-ac': ['git checkout -b ozellik'],
  birlestir: ['git checkout main', 'git merge ozellik'],
  cakisma: [
    'git merge ozellik',
    "echo 'const baslik = \"Git Quest — Birleşik\";' > app.js",
    'git add app.js',
    'git commit -m "Çakışma çözüldü"',
  ],
  'remote-push': ['git remote add origin https://github.com/oyuncu/proje.git', 'git push -u origin main'],
  pull: ['git pull'],
  clone: ['git clone https://github.com/oyuncu/hesap-makinesi.git'],
  pr: ['git push -u origin yazi-ekle', 'gh pr create --title "İlk yazı"', 'gh pr merge', 'git checkout main', 'git pull'],
  stash: ['git stash', 'git checkout acil', 'git checkout main', 'git stash pop'],
  'geri-al': ['git reset --hard HEAD~1'],
  rebase: ['git rebase main'],
  surum: ['git tag v1.0', 'git remote add origin https://github.com/oyuncu/proje.git', 'git push -u origin main'],
};

let failed = 0;

function check(name, cond, extra) {
  if (!cond) {
    failed++;
    console.log('  ✗ ' + name + (extra ? ' — ' + extra : ''));
  }
}

for (const level of LEVELS) {
  const state = level.setup ? level.setup(E) : E.createState();
  const cmds = SOLUTIONS[level.id];
  console.log('\n▶ ' + level.index + ' ' + level.title + ' (' + level.id + ')');

  if (!cmds) {
    console.log('  ✗ çözüm tanımlı değil');
    failed++;
    continue;
  }

  for (const cmd of cmds) {
    const r = E.exec(state, cmd);
    const errors = r.lines.filter((l) => l.cls === 'err');
    if (errors.length) console.log('  ! "' + cmd + '" -> ' + errors.map((e) => e.text.split('\n')[0]).join(' | '));
  }

  level.tasks.forEach((t, i) => {
    let ok = false;
    try {
      ok = !!t.test(state);
    } catch (err) {
      ok = false;
    }
    if (!ok) {
      console.log('  ✗ hedef ' + (i + 1) + ': ' + t.text);
      failed++;
    }
  });

  if (level.tasks.every((t) => {
    try {
      return !!t.test(state);
    } catch (e) {
      return false;
    }
  })) {
    console.log('  ✓ tamamlanabilir');
  }
}

/* --- ek davranış testleri --- */
console.log('\n▶ motor davranış testleri');

{
  const s = E.createState();
  const r = E.exec(s, 'git status');
  check('depo yokken status hata verir', r.ok === false);

  E.exec(s, 'git init');
  const st = E.exec(s, 'git status');
  check('init sonrası status çalışır', st.ok === true);

  E.exec(s, "echo 'selam' > a.txt");
  E.exec(s, 'git add .');
  E.exec(s, 'git commit -m "ilk"');
  check('commit oluştu', E.headId(s) !== null);

  const dup = E.exec(s, 'git commit -m "boş"');
  check('boş commit reddedilir', dup.ok === false);

  const pushFail = E.exec(s, 'git push');
  check('remote yokken push hata verir', pushFail.ok === false);
}

{
  const s = E.buildRepo({
    history: [{ message: 'a', files: { 'x.txt': '1\n' } }],
    remote: { mirror: true },
    upstream: true,
  });
  E.remoteCommit(s, 'origin', 'main', { 'y.txt': '2\n' }, 'uzaktan');
  const r = E.exec(s, 'git push');
  check('geride kalınca push reddedilir', r.ok === false);
  E.exec(s, 'git pull');
  check('pull sonrası dosya gelir', (s.files['y.txt'] || '') === '2\n');
  const r2 = E.exec(s, 'git push');
  check('pull sonrası push başarılı', r2.ok === true);
}

{
  const s = E.buildRepo({ history: [{ message: 'a', files: { 'x.txt': '1\n' } }] });
  E.exec(s, 'git checkout -b dal');
  E.exec(s, "echo '2' > x.txt");
  E.exec(s, 'git commit -am "dal degisikligi"');
  E.exec(s, 'git checkout main');
  E.exec(s, "echo 'kirli' > x.txt");
  const blocked = E.exec(s, 'git checkout dal');
  check('kirli ağaçta checkout engellenir', blocked.ok === false);
}

console.log(failed === 0 ? '\n✅ Tüm testler geçti' : '\n❌ ' + failed + ' test başarısız');
process.exit(failed === 0 ? 0 : 1);
