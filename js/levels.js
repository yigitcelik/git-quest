/* ============================================================
   Git Quest — görevler (15 seviye, 4 bölüm)
   Her görev: hikâye + hedef + canlı kontrol edilen görevler
   ============================================================ */
(function (global) {
  'use strict';

  const E = global.GQEngine;

  /* --- ortak dosya içerikleri --- */
  const APP_V1 = 'function selam() {\n  return "merhaba";\n}\n';
  const APP_V2 =
    'function selam() {\n  return "merhaba dünya";\n}\n\nfunction topla(a, b) {\n  return a + b;\n}\n';
  const CSS_V1 = 'body {\n  background: #111;\n}\n';
  const CSS_V2 = 'body {\n  background: #0b0f1a;\n  color: #e2e8f0;\n}\n';

  const CHAPTERS = [
    { no: 1, name: 'Temeller', icon: '🌱', color: '#34d399' },
    { no: 2, name: 'Dallar', icon: '🌿', color: '#60a5fa' },
    { no: 3, name: 'GitHub', icon: '☁️', color: '#a78bfa' },
    { no: 4, name: 'İleri Seviye', icon: '🔥', color: '#f472b6' },
  ];

  const LEVELS = [
    /* ---------------- BÖLÜM 1 ---------------- */
    {
      id: 'init',
      chapter: 1,
      icon: '🚀',
      title: 'Depoyu Başlat',
      xp: 40,
      story:
        'Kod dünyasına hoş geldin! Masanda bomboş bir klasör var: ~/proje. Git\'e "bu klasörü artık takip et" demenin tam zamanı.',
      goal: 'Klasörde bir Git deposu başlat.',
      setup: function () {
        return E.createState();
      },
      tasks: [{ text: 'git init komutunu çalıştır', test: function (s) { return s.initialized; } }],
      hints: [
        'Depo başlatmanın komutu: git init',
        'Terminale "git init" yazıp Enter\'a bas.',
      ],
      tip: 'git init, klasörün içinde gizli bir .git dizini oluşturur. Tüm geçmiş orada saklanır.',
    },
    {
      id: 'ilk-commit',
      chapter: 1,
      icon: '📦',
      title: 'İlk Commit',
      xp: 50,
      story:
        'Depo hazır ama içindeki merhaba.txt henüz takip edilmiyor. Git\'in iki aşamalı sihri: önce sahneye al, sonra kaydet.',
      goal: 'merhaba.txt dosyasını sahneye al ve ilk commit\'i oluştur.',
      setup: function () {
        return E.buildRepo({
          files: { 'merhaba.txt': 'Merhaba Dünya!\nBu benim ilk dosyam.\n' },
        });
      },
      tasks: [
        {
          text: 'merhaba.txt sahneye eklendi',
          test: function (s) { return s.index['merhaba.txt'] !== undefined; },
        },
        {
          text: 'En az 1 commit oluşturuldu',
          test: function (s) { return s.commits.length >= 1 && E.headTree(s)['merhaba.txt'] !== undefined; },
        },
      ],
      hints: [
        'Önce dosyayı sahneye al: git add merhaba.txt',
        'Sonra kaydet: git commit -m "İlk commit"',
        'Durumu görmek için: git status',
      ],
      tip: 'Commit = projenin o andaki fotoğrafı. Mesaj yazmak, altı ay sonra "burada ne yapmıştım?" dememeni sağlar.',
    },
    {
      id: 'secici-sahne',
      chapter: 1,
      icon: '🎯',
      title: 'Seçici Sahne',
      xp: 60,
      story:
        'İki dosyada değişiklik var ama stil.css henüz yarım. Sadece app.js\'i commit\'lemek istiyorsun. Git\'in süper gücü: her şeyi birden değil, seçtiğini kaydet.',
      goal: 'Sadece app.js\'i sahneye alıp commit\'le. stil.css sahne dışında kalsın.',
      setup: function () {
        return E.buildRepo({
          history: [{ message: 'İlk sürüm', files: { 'app.js': APP_V1, 'stil.css': CSS_V1 } }],
          working: { 'app.js': APP_V2, 'stil.css': CSS_V2 },
        });
      },
      tasks: [
        {
          text: 'app.js sahneye alındı',
          test: function (s) { return s.index['app.js'] === APP_V2; },
        },
        {
          text: 'stil.css sahnede değil (eski halinde)',
          test: function (s) { return s.index['stil.css'] === CSS_V1; },
        },
        {
          text: 'app.js değişikliği commit\'lendi',
          test: function (s) {
            const c = E.headCommit(s);
            return !!c && c.tree['app.js'] === APP_V2 && c.tree['stil.css'] === CSS_V1;
          },
        },
        {
          text: 'stil.css hâlâ değişiklik olarak bekliyor',
          test: function (s) { return s.files['stil.css'] === CSS_V2 && s.index['stil.css'] === CSS_V1; },
        },
      ],
      hints: [
        'Dosya adı vererek sahneye al: git add app.js',
        '"git add ." HER ŞEYİ ekler — bu görevde işe yaramaz!',
        'Sonra: git commit -m "app.js güncellendi"',
      ],
      tip: 'git add . komutu tüm değişiklikleri ekler. Büyük projelerde bu yüzden dosya dosya eklemek daha güvenlidir.',
    },
    {
      id: 'geri-getir',
      chapter: 1,
      icon: '↩️',
      title: 'Zamanda Geri',
      xp: 60,
      story:
        'notlar.txt dosyasını düzenlerken içindekileri mahvettin. Neyse ki son commit\'te her şey yolundaydı. Git\'ten yardım iste.',
      goal: 'notlar.txt\'i son commit\'teki haline döndür ve çalışma klasörünü temizle.',
      setup: function () {
        return E.buildRepo({
          history: [
            {
              message: 'Alışveriş notları',
              files: { 'notlar.txt': 'Alışveriş listesi:\n- süt\n- ekmek\n- kahve\n' },
            },
          ],
          working: { 'notlar.txt': 'asdfgh jklş iuytre\nqwerty\n' },
        });
      },
      tasks: [
        {
          text: 'notlar.txt eski haline döndü',
          test: function (s) { return s.files['notlar.txt'] === 'Alışveriş listesi:\n- süt\n- ekmek\n- kahve\n'; },
        },
        {
          text: 'Çalışma klasöründe değişiklik kalmadı',
          test: function (s) { const st = E.statusSets(s); return st.unstaged.length === 0 && st.staged.length === 0; },
        },
      ],
      hints: [
        'Dosyayı son commit haline döndürmek için: git restore notlar.txt',
        'Alternatif eski yöntem: git checkout -- notlar.txt',
        'git status ile temiz olduğunu doğrula.',
      ],
      tip: 'git restore, commit\'lenmemiş değişiklikleri çöpe atar. Dikkat: bu işlem geri alınamaz!',
    },

    /* ---------------- BÖLÜM 2 ---------------- */
    {
      id: 'dal-ac',
      chapter: 2,
      icon: '🌿',
      title: 'Yeni Dal',
      xp: 70,
      story:
        'Ana dala dokunmadan yeni bir özellik denemek istiyorsun. Git\'te dallar kopya değil, sadece bir işaretçi: bu yüzden anında oluşur.',
      goal: 'ozellik adında bir dal oluştur ve o dala geç.',
      setup: function () {
        return E.buildRepo({
          history: [
            { message: 'İlk commit', files: { 'app.js': 'console.log("v1");\n' } },
            { message: 'Başlık eklendi', files: { 'index.html': '<h1>Git Quest</h1>\n' } },
          ],
        });
      },
      tasks: [
        {
          text: 'ozellik dalı oluşturuldu',
          test: function (s) { return Object.prototype.hasOwnProperty.call(s.branches, 'ozellik'); },
        },
        { text: 'Şu an ozellik dalındasın', test: function (s) { return s.head.branch === 'ozellik' && !s.head.detachedAt; } },
      ],
      hints: [
        'Tek komutta oluştur ve geç: git checkout -b ozellik',
        'Modern alternatif: git switch -c ozellik',
        'Dalları listelemek için: git branch',
      ],
      tip: 'Dal (branch), commit\'lere verilen hafif bir isim etiketidir. Oluşturmak milisaniye sürer.',
    },
    {
      id: 'birlestir',
      chapter: 2,
      icon: '🔀',
      title: 'Birleştir',
      xp: 80,
      story:
        'ozellik dalında yeni bir modül yazdın. Şimdi bu güzelliği ana dala taşıma zamanı. Git\'in merge komutu iki geçmişi birleştirir.',
      goal: 'ozellik dalındaki çalışmayı main dalına birleştir.',
      setup: function () {
        const s = E.buildRepo({
          history: [
            {
              message: 'Ana iskelet',
              files: { 'index.html': '<h1>Uygulama</h1>\n', 'app.js': 'console.log("başladı");\n' },
            },
          ],
        });
        E.createBranch(s, 'ozellik');
        E.switchBranch(s, 'ozellik');
        E.commitFiles(
          s,
          { 'ozellik.js': 'export function yeniOzellik() {\n  return "harika";\n}\n' },
          'Yeni özellik modülü'
        );
        E.switchBranch(s, 'main');
        return s;
      },
      tasks: [
        { text: 'main dalındasın', test: function (s) { return s.head.branch === 'main'; } },
        { text: 'git merge kullanıldı', test: function (s) { return (s.used.merge || 0) >= 1; } },
        {
          text: 'ozellik.js main dalına geldi',
          test: function (s) { return (E.headTree(s)['ozellik.js'] || '').indexOf('yeniOzellik') >= 0; },
        },
      ],
      hints: [
        'Önce ana dala geç: git checkout main',
        'Sonra birleştir: git merge ozellik',
        'Bu örnekte "Fast-forward" göreceksin: main sadece ileri sarılır.',
      ],
      tip: 'Fast-forward birleştirmede Git yeni commit oluşturmaz; sadece dal işaretçisini ileri taşır.',
    },
    {
      id: 'cakisma',
      chapter: 2,
      icon: '💥',
      title: 'Çakışma!',
      xp: 100,
      story:
        'Aynı satırı iki farklı dalda değiştirdin. Git ne yapacağını bilemiyor ve sana soruyor: "Hangisi doğru?" İşte efsanevi merge conflict.',
      goal: 'Çakışmayı çöz, dosyayı sahneye al ve birleştirmeyi tamamla.',
      setup: function () {
        const s = E.buildRepo({
          history: [{ message: 'Başlangıç', files: { 'app.js': 'const baslik = "Git Quest";\n' } }],
        });
        E.createBranch(s, 'ozellik');
        E.switchBranch(s, 'ozellik');
        E.commitFiles(s, { 'app.js': 'const baslik = "Git Quest — Özellik";\n' }, 'Başlığı özellik dalında değiştir');
        E.switchBranch(s, 'main');
        E.commitFiles(s, { 'app.js': 'const baslik = "Git Quest — Ana";\n' }, 'Başlığı main dalında değiştir');
        return s;
      },
      tasks: [
        { text: 'git merge denendi', test: function (s) { return (s.used.merge || 0) >= 1; } },
        {
          text: 'app.js içinde çakışma işareti kalmadı',
          test: function (s) { return !(s.files['app.js'] || '').includes('<<<<<<<'); },
        },
        {
          text: 'Çözüm sahneye alındı (git add)',
          test: function (s) { return s.index['app.js'] !== undefined && !(s.index['app.js'] || '').includes('<<<<<<<'); },
        },
        {
          text: 'İki ebeveynli birleştirme commit\'i oluştu',
          test: function (s) {
            const c = E.headCommit(s);
            return !!c && c.parents.length === 2 && !s.merging;
          },
        },
      ],
      hints: [
        'Önce birleştirmeyi başlat: git merge ozellik',
        'cat app.js ile <<<<<<< ======= >>>>>>> işaretlerini gör.',
        'Dosyayı düzenle: echo \'const baslik = "Git Quest — Birleşik";\' > app.js',
        'Sonra: git add app.js && git commit -m "Çakışma çözüldü"',
      ],
      tip: 'Çakışma bir hata değil, Git\'in "burada senin kararına ihtiyacım var" demesi. İşaretleri silip istediğin içeriği bırakırsın.',
    },

    /* ---------------- BÖLÜM 3 ---------------- */
    {
      id: 'remote-push',
      chapter: 3,
      icon: '🔗',
      title: 'Uzağa Bağlan',
      xp: 90,
      story:
        'Yerel depon harika ama sadece senin bilgisayarında. GitHub\'a bağlanma ve yedeğini buluta gönderme vakti.',
      goal: 'GitHub deposunu origin olarak ekle ve main dalını gönder.',
      setup: function () {
        return E.buildRepo({
          history: [
            { message: 'README ekle', files: { 'README.md': '# Süper Projem\n' } },
            { message: 'app.js ekle', files: { 'app.js': 'console.log("merhaba");\n' } },
          ],
        });
      },
      tasks: [
        {
          text: 'origin uzak deposu eklendi',
          test: function (s) { return !!s.remotes.origin && /github\.com/.test(s.remotes.origin.url); },
        },
        {
          text: 'Commitler GitHub\'a gönderildi',
          test: function (s) { return !!s.remotes.origin && s.remotes.origin.refs.main === E.headId(s); },
        },
        {
          text: 'Takip bağlantısı kuruldu (upstream)',
          test: function (s) { return s.upstream === 'origin/main'; },
        },
      ],
      hints: [
        'Uzak depo ekle: git remote add origin https://github.com/oyuncu/proje.git',
        'Gönder: git push -u origin main',
        '-u parametresi "bu dalı origin/main\'e bağla" demektir.',
      ],
      tip: 'git remote -v ile tanımlı uzak depoları listeleyebilirsin.',
    },
    {
      id: 'pull',
      chapter: 3,
      icon: '🤝',
      title: 'İşbirliği',
      xp: 90,
      story:
        'Takım arkadaşın Ayşe, GitHub\'a yeni bir dosya ekledi. Sende yok. Git\'e "getir şunları" demenin zamanı geldi.',
      goal: 'GitHub\'daki yeni commit\'i yerel depona indir ve birleştir.',
      setup: function () {
        const s = E.buildRepo({
          history: [{ message: 'İlk commit', files: { 'README.md': '# Ekip Projesi\n' } }],
          remote: { mirror: true },
          upstream: true,
        });
        E.remoteCommit(
          s,
          'origin',
          'main',
          { 'KATKIDA_BULUNANLAR.md': '# Katkıda Bulunanlar\n- Ayşe\n- Mehmet\n' },
          'Katkıda bulunanlar listesi eklendi'
        );
        return s;
      },
      tasks: [
        {
          text: 'git pull çalıştırıldı',
          test: function (s) { return (s.used.pull || 0) >= 1; },
        },
        {
          text: 'Uzaktaki dosya yerelde göründü',
          test: function (s) { return (s.files['KATKIDA_BULUNANLAR.md'] || '').includes('Ayşe'); },
        },
        {
          text: 'Commit geçmişine eklendi',
          test: function (s) { return (E.headTree(s)['KATKIDA_BULUNANLAR.md'] || '').includes('Ayşe'); },
        },
      ],
      hints: [
        'Tek komut yeter: git pull',
        'Takip bağlantısı yoksa: git pull origin main',
        'Önce sadece indirmek istersen: git fetch (birleştirmez)',
      ],
      tip: 'pull = fetch + merge. Önce indirir, sonra senin dalına birleştirir.',
    },
    {
      id: 'clone',
      chapter: 3,
      icon: '🧬',
      title: 'Klonla',
      xp: 80,
      story:
        'Yeni bir projeye katıldın. Sana sadece bir URL verildi: https://github.com/oyuncu/hesap-makinesi.git. Tüm geçmişiyle indirmek için tek komut yeter.',
      goal: 'Uzaktaki hesap-makinesi projesini klonla.',
      setup: function () {
        const s = E.createState();
        const t = E.buildRepo({
          history: [
            {
              message: 'Hesap makinesi',
              files: { 'uygulama.js': 'export const topla = (a, b) => a + b;\n' },
            },
            { message: 'Testler eklendi', files: { 'test.js': 'import { topla } from "./uygulama.js";\n' } },
          ],
        });
        s.server = {
          url: 'https://github.com/oyuncu/hesap-makinesi.git',
          commits: t.commits,
          branches: t.branches,
          refs: Object.assign({}, t.branches),
        };
        return s;
      },
      tasks: [
        { text: 'git clone çalıştırıldı', test: function (s) { return (s.used.clone || 0) >= 1; } },
        { text: 'Depo yerelde oluştu', test: function (s) { return s.initialized; } },
        {
          text: 'Proje dosyaları geldi',
          test: function (s) { return (s.files['uygulama.js'] || '').includes('topla'); },
        },
        {
          text: 'origin bağlantısı hazır',
          test: function (s) { return !!s.remotes.origin && /hesap-makinesi/.test(s.remotes.origin.url); },
        },
      ],
      hints: [
        'Klonla: git clone https://github.com/oyuncu/hesap-makinesi.git',
        'Klonlama; tüm commit geçmişini, dalları ve origin bağlantısını birlikte getirir.',
      ],
      tip: 'Klonlanan depoda origin otomatik gelir; ayrıca git remote add yapmana gerek yoktur.',
    },
    {
      id: 'pr',
      chapter: 3,
      icon: '🚀',
      title: 'Pull Request',
      xp: 120,
      story:
        'Bloguna ilk yazını ekledin. Doğrudan main\'e yazmak yerine takımın seni kontrol etsin: dalı gönder, PR aç, birleştir.',
      goal: 'Dalı GitHub\'a gönder, pull request aç, birleştir ve main\'i güncelle.',
      setup: function () {
        const s = E.buildRepo({
          history: [{ message: 'Ana dal', files: { 'README.md': '# Blog\n' } }],
          remote: { mirror: true },
          upstream: true,
        });
        E.createBranch(s, 'yazi-ekle');
        E.switchBranch(s, 'yazi-ekle');
        E.commitFiles(
          s,
          { 'yazilar/ilk-yazi.md': '# İlk Yazı\nMerhaba dünya! Bu benim ilk blog yazım.\n' },
          'İlk blog yazısını ekle'
        );
        return s;
      },
      tasks: [
        {
          text: 'yazi-ekle dalı GitHub\'a gönderildi',
          test: function (s) { return !!s.remotes.origin && !!s.remotes.origin.refs['yazi-ekle']; },
        },
        {
          text: 'Pull request açıldı',
          test: function (s) { return s.prs.some(function (p) { return p.status === 'open' || p.status === 'merged'; }); },
        },
        {
          text: 'Pull request birleştirildi',
          test: function (s) { return s.prs.some(function (p) { return p.status === 'merged'; }); },
        },
        {
          text: 'main dalı yerelde güncellendi',
          test: function (s) { return (E.treeAt(s, s.branches.main)['yazilar/ilk-yazi.md'] || '').includes('İlk Yazı'); },
        },
      ],
      hints: [
        'Dalı gönder: git push -u origin yazi-ekle',
        'PR aç: gh pr create --title "İlk yazı"',
        'Birleştir: gh pr merge',
        'Sonra main\'e geç ve indir: git checkout main && git pull',
      ],
      tip: 'PR (Pull Request) = "şu dalı main\'e katmadan önce bir bakın" demektir. Kod incelemesinin kalbi budur.',
    },

    /* ---------------- BÖLÜM 4 ---------------- */
    {
      id: 'stash',
      chapter: 4,
      icon: '🧳',
      title: 'Acil Durum',
      xp: 100,
      story:
        'main dalında yarım kalmış bir özellik üzerinde çalışıyorsun. Telefon çaldı: acil bir hata var, acil dalına geçmen gerek. Ama değişikliklerin kaybolmasın!',
      goal: 'Yarım işi kenara al, acil dalına geç, geri dön ve işine devam et.',
      setup: function () {
        const s = E.buildRepo({
          history: [
            {
              message: 'Ana sürüm',
              files: { 'app.js': 'const surum = 1;\n', 'acil.txt': 'Acil düzeltme bekliyor.\n' },
            },
          ],
        });
        E.createBranch(s, 'acil');
        E.switchBranch(s, 'acil');
        E.commitFiles(s, { 'acil.txt': 'Acil düzeltme yapıldı.\n' }, 'Acil hata düzeltmesi');
        E.switchBranch(s, 'main');
        s.files['app.js'] = 'const surum = 2; // yarım kalan özellik\n';
        return s;
      },
      tasks: [
        { text: 'Değişiklikler stash\'e alındı', test: function (s) { return (s.used.stash || 0) >= 1; } },
        { text: 'acil dalına geçildi', test: function (s) { return s.visited.indexOf('acil') >= 0; } },
        { text: 'main dalına geri dönüldü', test: function (s) { return s.head.branch === 'main' && !s.head.detachedAt; } },
        {
          text: 'Yarım iş geri yüklendi (stash pop)',
          test: function (s) { return (s.files['app.js'] || '').indexOf('yarım kalan') >= 0 && (s.used['stash-pop'] || 0) >= 1; },
        },
      ],
      hints: [
        'Kenara al: git stash',
        'Geç: git checkout acil',
        'Geri dön: git checkout main',
        'Geri yükle: git stash pop',
      ],
      tip: 'git stash, yarım işini geçici bir çekmeceye koyar. git stash list ile çekmecedekileri görebilirsin.',
    },
    {
      id: 'geri-al',
      chapter: 4,
      icon: '⏪',
      title: 'Yanlış Commit',
      xp: 110,
      story:
        'Uykulu bir anda bozuk.js dosyasını commit\'ledin. Şimdi bu hatayı düzeltmen gerek. İki yol var: geçmişi geri sarmak ya da hatayı yeni bir commit ile telafi etmek.',
      goal: 'Bozuk dosyayı commit geçmişinden temizle.',
      setup: function () {
        return E.buildRepo({
          history: [
            { message: 'Proje başlangıcı', files: { 'app.js': 'console.log("v1");\n' } },
            { message: 'README ekle', files: { 'README.md': '# Proje\n' } },
            { message: 'Yanlışlıkla bozuk dosya', files: { 'bozuk.js': 'BOZUK KOD (((\n' } },
          ],
        });
      },
      tasks: [
        {
          text: 'git reset veya git revert kullanıldı',
          test: function (s) { return (s.used.reset || 0) + (s.used.revert || 0) >= 1; },
        },
        {
          text: 'bozuk.js artık commit geçmişinde yok',
          test: function (s) { return E.headTree(s)['bozuk.js'] === undefined; },
        },
        {
          text: 'Çalışma klasöründe de dosya kalmadı',
          test: function (s) { return s.files['bozuk.js'] === undefined; },
        },
        {
          text: 'Projenin diğer dosyaları sağlam',
          test: function (s) { return E.headTree(s)['app.js'] !== undefined && E.headTree(s)['README.md'] !== undefined; },
        },
      ],
      hints: [
        'Son commit\'i tamamen sil: git reset --hard HEAD~1',
        'Daha güvenli yol (geçmişi korur): git revert HEAD',
        'İkisi de kabul edilir; --hard çalışma klasörünü de temizler.',
      ],
      tip: 'reset geçmişi değiştirir (paylaşılan dallarda tehlikeli). revert ise hatayı yeni bir commit ile telafi eder (güvenli).',
    },
    {
      id: 'rebase',
      chapter: 4,
      icon: '🧠',
      title: 'Rebase Ustalığı',
      xp: 120,
      story:
        'ozellik dalın main\'in gerisinde kaldı. Merge yerine daha temiz bir geçmiş istiyorsun: commit\'lerini main\'in en ucuna taşı.',
      goal: 'ozellik dalını main\'in üzerine rebase et.',
      setup: function () {
        const s = E.buildRepo({
          history: [{ message: 'Başlangıç', files: { 'app.js': 'const a = 1;\n' } }],
        });
        E.createBranch(s, 'ozellik');
        E.switchBranch(s, 'ozellik');
        E.commitFiles(s, { 'ozellik.js': 'export const ozellik = true;\n' }, 'Özellik ekle');
        E.switchBranch(s, 'main');
        E.commitFiles(s, { 'README.md': '# Sürüm 2\n' }, 'README güncelle');
        E.switchBranch(s, 'ozellik');
        return s;
      },
      tasks: [
        { text: 'ozellik dalındasın', test: function (s) { return s.head.branch === 'ozellik'; } },
        { text: 'git rebase kullanıldı', test: function (s) { return (s.used.rebase || 0) >= 1; } },
        {
          text: 'main\'in commit\'i artık ozellik\'in geçmişinde',
          test: function (s) { return E.isAncestor(s, s.branches.main, s.branches.ozellik); },
        },
        {
          text: 'Özellik dosyası korundu',
          test: function (s) { return (E.headTree(s)['ozellik.js'] || '').indexOf('ozellik') >= 0; },
        },
      ],
      hints: [
        'ozellik dalındayken: git rebase main',
        'Rebase, commit\'lerini tek tek alıp main\'in ucuna yeniden uygular.',
        'Sonuç: düz bir çizgi gibi okunan bir geçmiş.',
      ],
      tip: 'Rebase geçmişi yeniden yazar. Sadece kendi dallarında kullan; başkalarıyla paylaştığın dalda merge tercih et.',
    },
    {
      id: 'surum',
      chapter: 4,
      icon: '🏁',
      title: 'Sürümü Yayınla',
      xp: 150,
      story:
        'Son görev. Projen hazır, testler geçti, ekip mutlu. Şimdi bu anı ölümsüzleştir: sürüm etiketi koy ve herkesle paylaş.',
      goal: 'v1.0 etiketi oluştur ve projeyi GitHub\'a gönder.',
      setup: function () {
        return E.buildRepo({
          history: [
            { message: 'Proje iskeleti', files: { 'README.md': '# Git Quest Projesi\n' } },
            { message: 'Özellikler tamam', files: { 'app.js': 'export const surum = "1.0.0";\n' } },
            { message: 'Testler geçti', files: { 'test.js': 'import { surum } from "./app.js";\n' } },
          ],
        });
      },
      tasks: [
        { text: 'v1.0 etiketi oluşturuldu', test: function (s) { return s.tags['v1.0'] === E.headId(s); } },
        {
          text: 'origin uzak deposu eklendi',
          test: function (s) { return !!s.remotes.origin && /github\.com/.test(s.remotes.origin.url); },
        },
        {
          text: 'main dalı GitHub\'a gönderildi',
          test: function (s) { return !!s.remotes.origin && s.remotes.origin.refs.main === E.headId(s); },
        },
      ],
      hints: [
        'Etiket: git tag v1.0',
        'Uzak depo: git remote add origin https://github.com/oyuncu/proje.git',
        'Gönder: git push -u origin main',
      ],
      tip: 'Etiketler sürüm işaretleridir: v1.0, v2.3.1 gibi. GitHub\'da "Releases" bölümünde görünürler.',
    },
  ];

  LEVELS.forEach(function (l, i) {
    l.index = i;
    l.total = LEVELS.length;
  });

  global.GQ_LEVELS = LEVELS;
  global.GQ_CHAPTERS = CHAPTERS;
})(typeof window !== 'undefined' ? window : globalThis);
