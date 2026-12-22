# 🎁 Hediye mi, Emek mi? — Canlı Yayın Yarışması

Teknoloji Bağımlılığı dersi · **Dijital Dilencilik** değerlendirme etkinliği
Eyüp Buğra Doğan (254410043) · Berke Doğaner (254410047)

Kahoot benzeri, canlı yayın görünümlü bir tarayıcı yarışması. Projeksiyonda "yayın" açılır, öğrenciler telefonlarından QR kodu okutup katılır. Her soruda jeton yatırırlar, doğru bilen kazanır. Final sahnesinde asıl kazananın **platform** olduğu ortaya çıkar: oyun boyunca her kazançtan gizlice %30 komisyon kesilmiştir.

---

## 📁 Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | Giriş sayfası (yayını başlat / koda göre katıl) |
| `host.html` | **Projeksiyon ekranı**: QR, sorular, sıralama, PK, final |
| `play.html` | **Öğrencinin telefonu**: katılma, jeton yatırma, cevap, tepkiler |
| `js/config.js` | Firebase bağlantısı + oyun kuralları (jeton, komisyon…) |
| `js/questions.js` | **Soru seti** (eklemek/değiştirmek için burası) |
| `js/host.js` | Oyunun yöneticisi: puanlar, komisyon, akış |
| `js/play.js` | Telefon tarafı |
| `js/db.js` | Firebase veya demo (yerel) veri katmanı |
| `js/sound.js`, `js/util.js` | Ses efektleri ve yardımcılar |
| `css/` | Tasarım (base, host, play) |
| `database.rules.json` | Realtime Database güvenlik kuralları |

---

## 🚀 Yayına alma (GitHub Pages)

1. GitHub'da yeni bir **public** repo açın (ör. `hediye-mi-emek-mi`).
2. **Add file → Upload files** ile bu klasörün **içindeki** tüm dosya ve klasörleri sürükleyip bırakın (`index.html` repo kökünde olmalı) → **Commit changes**.
3. Repo'da **Settings → Pages** bölümüne gidin. **Source: Deploy from a branch**, **Branch: `main` / `(root)`** seçin → **Save**.
4. 1–2 dakika sonra adresiniz hazır olur:
   `https://eyupdgn.github.io/hme/`
5. Firebase'de **Kimlik Doğrulama → Ayarlar → Yetkili alanlar** listesinde `eyupdgn.github.io` olduğundan emin olun.

> Firebase tarafı (Realtime Database + Anonim giriş + kurallar) zaten kuruldu. Kurallar değişirse `database.rules.json` içeriğini konsoldaki **Kurallar** sekmesine yapıştırın.

---

## 🔗 Adresler

- **Yönetici paneli (akıllı tahta):** https://eyupdgn.github.io/hme/host.html
- **Öğrenciler:** QR kodu okutur ya da **eyupdgn.github.io/hme** adresine girip tahtadaki 4 haneli kodu yazar. Oyun sırasında sağ üstte "Geç mi kaldın? Katıl!" kartı hep görünür.

## 🎮 Sınıfta oynatma

1. Akıllı tahtada `…/host.html` sayfasını açın. **Yönetici şifresi: `eybudoveberke`** (sekme kapanana kadar tekrar sorulmaz). → **Yeni yayın başlat**. **F** ya da ⛶ ile tam ekran yapın.
2. Öğrenciler QR kodu okutur, takma adını yazar. Katılanlar ekrana düşer, kırmızı/mavi takımlara otomatik ayrılır.
3. **▶ Yayını başlat** (ya da **Boşluk** tuşu).
4. Her soru **kendiliğinden** akar: *Hazırlan → Soru (süre) → Cevap (6 sn) → Sıralama (4 sn) → sonraki soru*. Süre dolunca ya da herkes cevaplayınca cevap açılır. Sıralama tahtada ve herkesin telefonunda görünür.
   - **Sonraki** düğmesi beklemeden ilerletir (düğmede geri sayım görünür).
   - Bir açıklamayı konuşmak isterseniz **⏸ Otomatik akışı durdur** (ya da **P**) ile akışı durdurun; tekrar basınca devam eder.
5. Son sorudan sonra: **Final (kürsü + PK kazananı)** → **"Ama asıl kazanan…" → PLATFORM** sahnesi.

**Kısayollar:** `Boşluk`, `→`, `Enter` ilerler · `P` otomatik akışı durdur/başlat · `F` tam ekran · `M` ses aç/kapa
**Sayfa yanlışlıkla yenilenirse:** host.html açılışında "↩ … kodlu yayına devam et" düğmesi çıkar. Öğrenciler sayfayı yenilerse kaldıkları yerden devam ederler.
**Geç gelenler** her an katılabilir (1.000 jetonla başlarlar). Oda kodu sağ üstte hep görünür.

---

## 🧮 Kurallar (js/config.js'den değiştirilebilir)

- Herkes **1.000 jetonla** başlar. Her soruda %10 / %25 / %50 / HEPSİ yatırılır.
- **Doğru:** yatırılanın **%70'i** + hız bonusu (en fazla 60) kazanılır. Kalan %30'u gizlice platforma gider.
- **Yanlış:** yatırılanın tamamı kaybedilir ve platforma gider.
- **Cevap yok:** jeton yerinde kalır.
- **Jeton Yükle:** bakiyesi biten (ya da isteyen) öğrenci 500 jeton "satın alır" (temsili ₺119,99). Gerçek ödeme yoktur ama her yükleme platformun hanesine yazılır ve finalde gösterilir.
- **PK:** Takımlar doğru cevaplarla puan toplar. ⚔️ işaretli sorularda takım puanı 2 kat sayılır.
- Doğru bilenler, kazandıklarına göre yayına **🌹 Gül → 💖 Kalp → 👑 Taç → 🦁 Aslan → 🌌 Galaksi** "gönderir". Sohbette "Emre 🌹 Gül gönderdi ×3" gibi görünür.
- Süreler: `cevapGosterim` (6000 ms) ve `siralamaGosterim` (4000 ms) `js/config.js` içinden değiştirilebilir.

## 🔒 Yönetici şifresi

Şifre: **`eybudoveberke`**. Kodda yalnızca özeti (`yoneticiSifreOzeti`, `js/config.js`) durur. Değiştirmek için host sayfasında tarayıcı konsolunu açın (F12), `sifreOzeti("yenisifre")` yazın ve çıkan değeri `yoneticiSifreOzeti` satırına yapıştırın.
> Bu şifre öğrencilerin paneli yanlışlıkla açmasını engeller. Site statik olduğu için kodu inceleyen biri için gerçek bir güvenlik duvarı değildir.

## 📱 Mobil

Telefon ekranı küçük (360 px) ve büyük telefonlarda, dik ve yatay modda test edildi. Oyun sırasında ekranın kararması engellenir (destekleyen tarayıcılarda).

---

## 🧪 Demo modu (prova için, internet gerekmez)

`index.html?demo=1` (ya da `host.html?demo=1`). Firebase kullanılmaz. **Aynı tarayıcıdaki** sekmeler birbirini görür: bir sekmede host, diğer sekmelerde `play.html?oda=KOD&demo=1` açın. Lobideki **🤖 +10 test oyuncusu** düğmesi sahte oyuncular ekler, onlar da kendiliğinden cevap verir ve tepki gönderir. Bu düğme gerçek modda da çalışır, 40 kişilik yükü önceden görmek için kullanılabilir.

## 💻 Bilgisayarda yerel çalıştırma

ES modülleri `file://` ile çalışmaz. Klasörde bir terminal açıp:
```
npx serve .        # ya da: python -m http.server 8000
```
VS Code kullanıyorsanız **Live Server** eklentisi de olur.

---

## ✍️ Soru eklemek

`js/questions.js` içindeki diziye yeni bir nesne ekleyin:
```js
{ tur: "klasik", sure: 20, pk: false,
  metin: "Soru metni?",
  secenekler: ["A", "B", "C", "D"],
  dogru: 0,               // doğru seçeneğin sırası (0'dan başlar)
  aciklama: "Cevaptan sonra ekranda görünen kısa açıklama." }
```
`tur`: `klasik` (4 şık), `dogruyanlis` (`["Doğru","Yanlış"]`), `senaryo` (Gerçek yardım / Dijital dilencilik / Dolandırıcılık).

---

## 🛟 Sorun giderme

- **"Firebase'e bağlanılamadı"**: Realtime Database kuralları yayınlandı mı, Anonim giriş açık mı? Okul ağı Google servislerini engelliyorsa telefonlar mobil veriye geçebilir.
- **QR farklı bir adres gösteriyor**: QR, host sayfasının açıldığı adresten üretilir. Host'u mutlaka GitHub Pages adresinden açın (localhost'tan değil).
- **Yedek plan**: Aynı sorularla bir Kahoot hazır bulundurun.
