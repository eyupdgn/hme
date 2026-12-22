// ============================================================
//  Hediye mi, Emek mi? — Ayarlar
//  Eyüp Buğra Doğan (254410043) · Berke Doğaner (254410047)
// ============================================================

// Firebase projesinin bağlantı bilgileri (gizli değildir; güvenliği
// Realtime Database kuralları sağlar).
export const firebaseConfig = {
  apiKey: "AIzaSyD6fpaXYz1zRLMJDXhEvupm26Fub2za5RA",
  authDomain: "dilencilik-uygulamasi.firebaseapp.com",
  databaseURL: "https://dilencilik-uygulamasi-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "dilencilik-uygulamasi",
  storageBucket: "dilencilik-uygulamasi.firebasestorage.app",
  messagingSenderId: "152193406960",
  appId: "1:152193406960:web:7356ac9e11d41d28386f35",
  measurementId: "G-T2BB22ZJ0B",
};

// Oyunun kuralları — buradan kolayca değiştirilebilir.
export const OYUN = {
  baslangicJeton: 1000,       // herkes bu kadar jetonla başlar
  komisyon: 0.30,             // platformun her kazançtan kestiği gizli pay
  hizBonusuMaks: 60,          // en hızlı doğru cevaba eklenen bonus jeton
  yuklemeMiktari: 500,        // "Jeton Yükle" ile gelen jeton
  yuklemeTL: 119.99,          // 500 jetonun temsili gerçek para karşılığı (₺)
  hazirlanSuresi: 3500,       // soru ekrana gelmeden önceki "hazırlan" süresi (ms)
  minBahis: 10,
  cevapGosterim: 6000,        // doğru cevap ekranı kaç ms görünsün (sonra sıralamaya geçer)
  siralamaGosterim: 4000,     // sıralama kaç ms görünsün (sonra sonraki soru gelir)
  kanalAdi: "@dijitalfarkindalik",
  // Yönetici paneli şifresinin özeti (şifre: README'de). Değiştirmek için README'ye bakın.
  yoneticiSifreOzeti: "2b0jqq5apvr",
  yayinBasligi: "Hediye mi, Emek mi?",
};
