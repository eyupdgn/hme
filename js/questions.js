// ============================================================
//  Soru seti — sunumdaki içerikle uyumlu
//  tur: "klasik" | "dogruyanlis" | "senaryo"
//  pk: true → PK turu (takım puanı 2 kat sayılır)
//  dogru: doğru seçeneğin sırası (0'dan başlar)
//  sure: saniye
// ============================================================
const SENARYO = ["Gerçek yardım", "Dijital dilencilik", "Dolandırıcılık"];
const DY = ["Doğru", "Yanlış"];

export const SORULAR = [
  {
    tur: "klasik", sure: 20,
    metin: "Dijital dilencilik en doğru nasıl tanımlanır?",
    secenekler: [
      "Emek ya da ürün olmadan acındırma veya gösteriyle sanal hediye istemek",
      "Sosyal medyada bir markanın ürününü tanıtıp para kazanmak",
      "Resmî bir derneğin sitesinden online bağış yapmak",
      "Oyun yayınında izleyicilere abonelik satmak",
    ],
    dogru: 0,
    aciklama: "Karşılığında emek ya da ürün olmadan, izleyicinin acıma duygusu veya merakı kullanılarak hediye istenir.",
  },
  {
    tur: "klasik", sure: 20,
    metin: "BBC araştırmasına göre kamplardaki bazı aileler TikTok canlı yayınında bir saatte ne kadara varan hediye toplayabiliyordu?",
    secenekler: ["10 $", "100 $", "1.000 $", "100.000 $"],
    dogru: 2,
    aciklama: "Bir saatte 1.000 dolara varan hediye toplanabiliyordu.",
  },
  {
    tur: "klasik", sure: 20,
    metin: "Aynı araştırmaya göre bu hediyelerin ne kadarı platformda kalabiliyordu?",
    secenekler: ["%5", "%20", "%50", "%70’e kadar"],
    dogru: 3,
    aciklama: "Bağışların %70’e varan kısmı platformun kasasına giriyordu. Bu oyunda da bir “platform” var… 👀",
  },
  {
    tur: "senaryo", sure: 25, pk: true,
    metin: "Bir yayıncı ekrana yazıyor: “100 gül gelirse yüzüme slime dökeceğim!” Yorumlar “yap yap yap” diye akıyor.",
    secenekler: SENARYO, dogru: 1,
    aciklama: "Emek yok, ürün yok; hediye karşılığı gösteri var: “slime dilenciliği”.",
  },
  {
    tur: "klasik", sure: 20,
    metin: "Bağımlılık döngüsündeki “değişken ödül” ne demektir?",
    secenekler: [
      "Hediyenin ne zaman geleceğinin belirsiz olması ve beyni kumardaki gibi bekletmesi",
      "Her yayında her zaman aynı miktarda hediye gelmesi",
      "Hediyelerin değerinin döviz kuruna göre değişmesi",
      "Yayın saatinin her gün değişmesi",
    ],
    dogru: 0,
    aciklama: "Belirsiz ödül, dopamin döngüsünü besler; hem yayıncı hem izleyici “bir tane daha” der.",
  },
  {
    tur: "senaryo", sure: 25,
    metin: "Bir hesap deprem bölgesinden olduğunu söyleyip IBAN paylaşarak bağış topluyor. Sonradan fotoğrafların internetten alındığı ortaya çıkıyor.",
    secenekler: SENARYO, dogru: 2,
    aciklama: "Sahte kimlik ve sahte hikâye ile para toplamak doğrudan dolandırıcılıktır.",
  },
  {
    tur: "klasik", sure: 20,
    metin: "Hangisi yayın açan kişide görülen bir belirti DEĞİLDİR?",
    secenekler: [
      "Hediye gelmeyince huzursuzluk ve öfke",
      "Daha çok hediye için giderek uç davranışlar",
      "Okulun, uykunun ve ailenin ihmal edilmesi",
      "Düzenli çalışıp birikim yapmak",
    ],
    dogru: 3,
    aciklama: "Emek ve birikim, dijital dilenciliğin tam tersidir.",
  },
  {
    tur: "dogruyanlis", sure: 15, pk: true,
    metin: "Canlı yayın için 18 yaş şartı olduğundan çocukların yer aldığı dilencilik yayınları yapılamaz.",
    secenekler: DY, dogru: 1,
    aciklama: "Çocuklar bir yetişkinin hesabından yayına çıkarılarak bu kural kolayca aşılıyor.",
  },
  {
    tur: "klasik", sure: 20,
    metin: "Bağımlılık ilerlediğinde ücretsiz destek alınabilecek Yeşilay danışma hattı hangisidir?",
    secenekler: ["112", "115", "155", "183"],
    dogru: 1,
    aciklama: "Yeşilay Danışmanlık Merkezi (YEDAM) 115 hattı üzerinden ücretsiz destek verir.",
  },
  {
    tur: "klasik", sure: 20, pk: true,
    metin: "İzleyici olarak dijital dilenciliği beslememek için yapılabilecek en etkili şey hangisidir?",
    secenekler: [
      "Hediye göndermemek ve yayını şikâyet etmek",
      "Daha çok hediye gönderip yayıncıyı kazandırmak",
      "Yayını arkadaşlarla paylaşıp büyütmek",
      "Yorumlarda yayıncıyla tartışmaya girmek",
    ],
    dogru: 0,
    aciklama: "Hediye gelmeyen yayın, bu düzeni ayakta tutamaz.",
  },
];

export const TUR_ETIKET = {
  klasik: "Bilgi Sorusu",
  dogruyanlis: "Doğru mu, Yanlış mı?",
  senaryo: "Gerçek mi, Dilencilik mi?",
};
