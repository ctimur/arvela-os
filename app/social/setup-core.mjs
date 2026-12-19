// Arvela Social 0.11 — yeni başlayanlar için marka kurulumu ve "Yol haritası". Saf modül (veritabanısız). Test: tests/social_setup.test.mjs
// Logo ve en az MIN_VISUALS marka görseli zorunludur: yapay zekâ planı, ajan işleri ve otomatik pilot kurulum tamamlanmadan çalışmaz.

export const MIN_VISUALS = 3;

// k: adım anahtarı, e: emoji, t: başlık (sade dil), d: neden gerekli, req: zorunlu mu
export const SETUP_STEPS = [
  { k: 'isletme', e: '🏪', t: 'İşletmeniz', d: 'Ne iş yaptığınızı ve ne sattığınızı bilmeden doğru paylaşım yazılamaz.', req: true },
  { k: 'kitle', e: '👥', t: 'Müşterileriniz', d: 'Kime konuştuğumuzu bilirsek dili ve konuları ona göre seçeriz.', req: true },
  { k: 'logo', e: '🔰', t: 'Logo ve renkler', d: 'Her görselde logonuz ve renkleriniz olur; marka hemen tanınır.', req: true },
  { k: 'gorseller', e: '📸', t: 'Marka görselleri', d: `Ürün, mekân ve ekip fotoğraflarınız (en az ${MIN_VISUALS}). Gerçek fotoğraflar hazır görsellerden çok daha fazla ilgi çeker.`, req: true },
  { k: 'ses', e: '🗣️', t: 'Konuşma tarzı', d: 'Paylaşımlar sizin ağzınızdan çıkmış gibi olsun diye.', req: false },
  { k: 'hesaplar', e: '📱', t: 'Sosyal hesaplar', d: 'Paylaşımların nereye gideceğini seçin. Sonra da ekleyebilirsiniz.', req: false },
];

// Konuşma tarzı: açılır liste yerine örnek cümleli kartlar (marka kartındaki TONES anahtarlarıyla aynı)
export const TONE_CARDS = {
  samimi: ['😊', 'Samimi ve sıcak', 'Bugün kahveniz bizden olsun, sizi görmek çok güzel!'],
  profesyonel: ['🤝', 'Profesyonel ve güven veren', '15 yıllık deneyimimizle doğru çözümü birlikte bulalım.'],
  eglenceli: ['🎉', 'Eğlenceli ve enerjik', 'Pazartesi sendromuna karşı tek ilaç: yeni sezon geldi!'],
  sade: ['📘', 'Sade ve bilgilendirici', 'Kış aylarında bitkilerinizi haftada bir sulamanız yeterli.'],
  premium: ['✨', 'Premium ve zarif', 'Her parça, yalnız sizin için özenle seçildi.'],
};
export const SECTORS = ['Kafe / restoran', 'Giyim / moda', 'Sağlık / klinik', 'Güzellik / kuaför', 'Emlak', 'E-ticaret mağazası', 'Eğitim / kurs', 'Spor / fitness', 'Otel / turizm', 'Hizmet / danışmanlık'];

// Kurulum durumu. b: marka satırı; n: { visuals: yüklenen fotoğraf sayısı, accounts: hesap sayısı }
export function setupStatus(b, n = {}) {
  const has = (v) => !!String(v || '').trim();
  const done = {
    isletme: has(b?.name) && has(b?.sector) && has(b?.offer),
    kitle: has(b?.audience),
    logo: !!b?.logo_id,
    gorseller: Number(n.visuals || 0) >= MIN_VISUALS,
    ses: has(b?.tone),
    hesaplar: Number(n.accounts || 0) > 0,
  };
  const steps = SETUP_STEPS.map(s => ({ ...s, done: done[s.k] }));
  const missing = steps.filter(s => s.req && !s.done);
  const pct = Math.round(steps.filter(s => s.done).length / steps.length * 100);
  // Sihirbazda ilk eksik adım (zorunlular önce); hepsi tamamsa özet
  const first = missing[0] || steps.find(s => !s.done) || null;
  return { steps, missing, ready: !missing.length, pct, first: first ? first.k : 'ozet', visuals: Number(n.visuals || 0) };
}
export const missingText = (st) => st.missing.map(s => s.k === 'gorseller' ? `en az ${MIN_VISUALS} marka görseli (${st.visuals}/${MIN_VISUALS})` : s.t.toLocaleLowerCase('tr-TR')).join(', ');

// Yol haritası: sistemi hiç bilmeyen biri için büyük resim. s: flowFor çıktısı (+ setup), admin: ajans süreci görünür
export function journey(s, { admin = false } = {}) {
  const doc = (d) => !d ? 0 : d.status === 'onaylandi' ? 2 : 1; const n = (x) => Number(x || 0);
  const setupOk = s.setup ? s.setup.ready : s.voiceOk !== false;
  const planDocs = admin ? [doc(s.rapor), doc(s.strateji), doc(s.moodboard)] : [];
  const rows = [
    { k: 'kurulum', e: '🧩', t: 'Markanızı tanıtın', d: 'İşletmeniz, müşterileriniz, logonuz ve marka fotoğraflarınız. Birkaç dakika sürer.', st: setupOk ? 2 : 1, href: '/marka-kurulum', label: setupOk ? 'Düzenle' : 'Kuruluma devam' },
    ...(admin ? [{ k: 'dna', e: '🧬', t: 'Markayı yakından tanıyalım', d: 'Kısa bir sohbet: değerleriniz, rakipleriniz, hedefleriniz. İsterseniz bağlantıyı müşteriye gönderin, o cevaplasın.', st: s.dna === 'tamam' ? 2 : s.dna === 'devam' ? 1 : 0, href: '/dna', label: 'Görüşme' },
      { k: 'plan', e: '🎯', t: 'Yol haritası ve görsel tarz', d: 'Yapay zekâ ekibi durum raporu, strateji ve üç görsel tarz hazırlar; siz onaylar ya da düzeltme istersiniz.', st: planDocs.every(x => x === 2) ? 2 : planDocs.some(x => x) ? 1 : 0, href: '/strateji', label: 'Belgeler' }] : []),
    { k: 'icerik', e: '🗓️', t: 'Aylık paylaşımlar hazırlanır', d: 'Ayın takvimi, metinleri ve görselleri taslak olarak gelir. Beğenmediğinizi değiştirirsiniz.', st: n(s.monthPosts) || n(s.posts) ? (n(s.needMedia) ? 1 : 2) : 0, href: admin ? '/ajans#isler' : '/planla', label: 'Plan' },
    { k: 'onay', e: '👍', t: 'Onaylayın', d: 'Taslakları okuyup onaylarsınız. Müşteri isterse hesap açmadan, telefondan gelen bağlantıyla onaylar.', st: n(s.drafts) || n(s.approvedWaiting) ? 1 : n(s.approvedUpcoming) || n(s.published30) ? 2 : 0, href: n(s.drafts) || !n(s.approvedWaiting) ? '/gonderiler?durum=hazirlik' : '/gonderiler?durum=onay', label: n(s.drafts) || !n(s.approvedWaiting) ? 'Taslaklar' : 'Onay bekleyenler' },
    { k: 'yayin', e: '📣', t: 'Paylaşılır', d: 'Hesaplarınız bağlıysa zamanı gelince kendiliğinden paylaşılır; değilse o gün hatırlatırız, tek dokunuşla paylaşırsınız.', st: n(s.published30) ? 2 : n(s.connected) || n(s.accounts) ? 1 : 0, href: '/kanallar', label: 'Hesaplar' },
    { k: 'olcum', e: '📈', t: 'Sonuçları görün', d: 'Kaç kişiye ulaştık, ne beğenildi? Öğrenilenler bir sonraki aya yansır.', st: n(s.metricsCount) ? 2 : 0, href: '/analitik', label: 'Sonuçlar' },
  ];
  const cur = rows.find(r => r.st !== 2); if (cur) cur.cur = true;
  return rows;
}

// Sade sözlük: ekranlarda geçen terimler
export const GLOSSARY = [
  ['Gönderi', 'Sosyal medyada paylaşılan tek bir içerik: görsel + metin.'],
  ['Taslak', 'Hazırlanmış ama henüz onaylanmamış gönderi. Değiştirebilirsiniz.'],
  ['Onay', 'Gönderinin paylaşılmaya hazır olduğunu söylemeniz. Onaylanmayan gönderi paylaşılmaz.'],
  ['Takvim', 'Hangi gün, hangi saatte ne paylaşılacağını gösteren plan.'],
  ['Kanal / sosyal hesap', 'Instagram, Facebook, LinkedIn, TikTok, Pinterest gibi paylaşım yapılan hesaplarınız.'],
  ['Marka DNA', 'Markanızın kişiliği: ne sattığı, kime konuştuğu, nasıl konuştuğu ve neden farklı olduğu. Kısa bir sohbetle çıkarılır.'],
  ['Strateji', 'Hedefleriniz ve bu hedeflere ulaşmak için ne sıklıkta, hangi konularda paylaşım yapılacağı.'],
  ['İçerik başlıkları (sütunlar)', 'Paylaşımların döneceği ana konular. Örn. ürünler, ekibimiz, ipuçları, kampanyalar.'],
  ['Görsel tarz (tema / moodboard)', 'Görsellerin renk, yazı ve fotoğraf dili. Üç seçenekten birini seçersiniz.'],
  ['İstem (prompt)', 'Yapay zekâya ya da Canva gibi araçlara verilen görsel tarifi. Sistem sizin için yazar.'],
  ['Hashtag (#etiket)', 'Gönderinin daha çok kişiye ulaşması için eklenen # ile başlayan kelimeler.'],
  ['Reels / hikâye', 'Kısa dikey video (Reels) ve 24 saat sonra kaybolan paylaşım (hikâye).'],
  ['Erişim', 'Gönderinizi gören farklı kişi sayısı.'],
  ['Etkileşim', 'Beğeni, yorum, paylaşım ve kaydetme toplamı. İçeriğin ne kadar ilgi gördüğünü gösterir.'],
  ['Etkileşim oranı', 'Etkileşimin erişime oranı. %2–5 arası iyi kabul edilir.'],
  ['KPI', 'Başarıyı ölçtüğümüz sayı. Örn. aylık takipçi artışı ya da mesaj sayısı.'],
  ['SWOT', 'Güçlü yanlar, zayıf yanlar, fırsatlar ve tehditler tablosu.'],
  ['Persona', 'Hedef müşterinizin canlandırılmış hali. Örn. "30 yaşında, kahvesini işe giderken alan Ayşe".'],
  ['Otomatik pilot', 'Yapay zekâ ekibinin sırayı kendisi ilerletmesi; yalnız onayınız gereken yerde durur.'],
  ['Onay bağlantısı', 'Müşterinin hesap açmadan, telefonundan gönderileri görüp onaylayabildiği özel bağlantı.'],
];
