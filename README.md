# 🌿 Git Quest

**Git ve GitHub komutlarını oynayarak öğren.** Tarayıcıda çalışan, kurulum gerektirmeyen, tamamen Türkçe bir macera oyunu.

> 🎮 **Hemen oyna:** https://yigitcelik.github.io/git-quest/

Bir terminalin karşısındasın. 15 görev, 4 bölüm: `git init`'ten `git rebase`'e, `git push`'tan pull request açmaya kadar her şeyi **gerçek komutları yazarak** öğreniyorsun. Oyunun içindeki sanal Git motoru her komutunu işler; depo durumu, dallar ve commit grafiği anlık olarak sağ panelde güncellenir.

## ✨ Özellikler

- 🖥️ **Gerçek terminal hissi** — komut geçmişi (↑/↓), Tab ile tamamlama, renkli çıktılar
- 🌿 **Sanal Git motoru** — `init`, `add`, `commit`, `log`, `diff`, `branch`, `checkout`, `switch`, `restore`, `merge`, `remote`, `push`, `pull`, `fetch`, `clone`, `stash`, `reset`, `revert`, `rebase`, `tag` ve `gh pr` komutları
- 💥 **Gerçek çakışma (conflict) simülasyonu** — `<<<<<<<` işaretlerini kendin çözüyorsun
- 📊 **Canlı depo paneli** — dosya durumları, sahne (index), dallar ve SVG commit grafiği
- 🎯 **Canlı görev takibi** — hedefler her komuttan sonra otomatik kontrol edilir
- ⭐ **XP, seviye ve yıldız sistemi** — ipucu kullanmadan bitiren 3 yıldız alır
- 💾 **Otomatik kayıt** — ilerlemen `localStorage`'a kaydedilir
- 🗺️ **Görev haritası ve kopya kağıdı** — istediğin göreve atlayabilir, komut listesine bakabilirsin
- 📱 **Duyarlı tasarım** — masaüstü ve mobilde çalışır
- 🪶 **Sıfır bağımlılık** — saf HTML + CSS + JavaScript, derleme adımı yok

## 🚀 Nasıl çalıştırılır?

### En kolay yol
`index.html` dosyasına çift tıkla. Hepsi bu! (İnternet bile gerekmez.)

### Sunucu ile
```bash
npm start
# → http://localhost:8080
```

Ya da herhangi bir statik sunucu:
```bash
python3 -m http.server 8080
```

## 🎮 Nasıl oynanır?

1. Sol paneldeki hikâyeyi ve hedefi oku.
2. Ortadaki terminale git komutlarını yaz (`git init`, `git add .`, `git commit -m "mesaj"` ...).
3. Sağ panelde deponun nasıl değiştiğini izle.
4. Tüm hedefler tamamlanınca görev biter, XP ve yıldız kazanırsın.

Takıldığında terminale şunları yazabilirsin:

| Komut | Ne yapar? |
| --- | --- |
| `help` | Tüm komutların listesi |
| `ipucu` | Görev ipucu (yıldızını etkiler) |
| `kontrol` | Görevi elle kontrol et |
| `görevler` | Görev haritasını aç |
| `atla` | Görevi atla (XP verilmez) |
| `temizle` | Terminali temizle |
| `sıfırla` | Görevi baştan başlat |

## 🗺️ Görevler

### Bölüm 1 · Temeller 🌱
1. **🚀 Depoyu Başlat** — `git init`
2. **📦 İlk Commit** — `git add` + `git commit`
3. **🎯 Seçici Sahne** — sadece istediğin dosyayı sahneye al
4. **↩️ Zamanda Geri** — `git restore` / `git checkout -- dosya`

### Bölüm 2 · Dallar 🌿
5. **🌿 Yeni Dal** — `git checkout -b` / `git switch -c`
6. **🔀 Birleştir** — `git merge` (fast-forward)
7. **💥 Çakışma!** — merge conflict çözme

### Bölüm 3 · GitHub ☁️
8. **🔗 Uzağa Bağlan** — `git remote add` + `git push -u`
9. **🤝 İşbirliği** — `git pull`
10. **🧬 Klonla** — `git clone`
11. **🚀 Pull Request** — `git push` + `gh pr create` + `gh pr merge` + `git pull`

### Bölüm 4 · İleri Seviye 🔥
12. **🧳 Acil Durum** — `git stash` / `git stash pop`
13. **⏪ Yanlış Commit** — `git reset --hard` / `git revert`
14. **🧠 Rebase Ustalığı** — `git rebase`
15. **🏁 Sürümü Yayınla** — `git tag` + `git push`

## 🧰 Desteklenen komutlar

**Git:** `init` `status` `add` `commit` `log` `diff` `branch` `checkout` `switch` `restore` `merge` `remote` `push` `pull` `fetch` `clone` `stash` `reset` `revert` `rebase` `tag` `config` `rm` `help`

**GitHub (simülasyon):** `gh auth status` `gh repo create` `gh pr create` `gh pr list` `gh pr merge`

**Dosya işlemleri:** `ls` `cat` `echo "metin" > dosya` `echo "metin" >> dosya` `touch` `rm` `pwd`

> Not: Bu bir öğrenme simülasyonudur; komutlar gerçek `git` ikilisine değil, tarayıcıdaki sanal depoya uygulanır. Böylece hiçbir şeyi bozma korkusu olmadan deneyebilirsin.

## 🧪 Testler

Her görevin gerçekten tamamlanabildiğini doğrulayan bir oynanış testi var:

```bash
npm test
# veya
node tests/playthrough.js
```

## 📁 Proje yapısı

```
git-quest/
├── index.html            # Arayüz iskeleti
├── assets/
│   └── style.css         # Tema ve stiller
├── js/
│   ├── engine.js         # Sanal Git motoru (komut yorumlayıcı + depo durumu)
│   ├── levels.js         # 15 görev, hikâyeler ve hedef kontrolleri
│   └── game.js           # Arayüz, terminal, grafik ve oyun akışı
├── tests/
│   └── playthrough.js    # Görev çözüm testleri
├── server.js             # Bağımlılıksız statik sunucu
└── package.json
```

## 🤝 Katkı

Yeni bir görev eklemek çok kolay: `js/levels.js` dosyasına yeni bir nesne ekle (`id`, `chapter`, `title`, `story`, `goal`, `setup`, `tasks`, `hints`, `tip`). `tasks` içindeki `test(state)` fonksiyonu `true` döndüğünde hedef tamamlanmış sayılır. `tests/playthrough.js` dosyasına da bir çözüm eklemeyi unutma.

## 📄 Lisans

MIT — dilediğin gibi kullan, değiştir, paylaş.
