// Arvela OS — temalar. Her tema temel CSS'in üstüne eklenen bir katmandır; ayarları Yönetici seçer.
// Yeni tema eklemek: THEMES'e bir kayıt ekleyin (ad, açıklama, örnek renkler, ayarlar, css(ayarlar)).
// Ayar türleri: 'select' (seçenekler) ve 'color' (seçenekler + renk değeri). Değerler kayıtlı seçeneklerin dışına çıkamaz.

import { UFUK_CSS, UFUK_AZALT } from './ufuk-css.js';

const ACCENTS = {
  altin: { label: 'Altın', fill: '#B08433', text: '#7A5A1E', soft: '#FBF6EA', line: '#E9D9B4' },
  murekkep: { label: 'Mürekkep', fill: '#141A22', text: '#141A22', soft: '#F1F2F4', line: '#D5D9DF' },
  lacivert: { label: 'Lacivert', fill: '#2F4A6B', text: '#2F4A6B', soft: '#EEF3F8', line: '#C9D7E6' },
  zeytin: { label: 'Zeytin', fill: '#4F6B3A', text: '#3F5A2E', soft: '#F1F5EC', line: '#CFDCC3' },
  bordo: { label: 'Bordo', fill: '#8A2F3B', text: '#7A2633', soft: '#F8EEF0', line: '#E6C7CC' },
  turkuaz: { label: 'Turkuaz', fill: '#1F6F72', text: '#185C5F', soft: '#ECF5F5', line: '#C2DDDE' },
  mor: { label: 'Mor', fill: '#5B4B8A', text: '#4C3E78', soft: '#F2F0F8', line: '#D3CDE6' },
};
// Yalnız açık modda geçerli kurallar (koyu modda değişkenler ve koyu menü korunur)
const lightOnly = (css) => { const rules = css.trim().split('}').filter(r => r.includes('{')).map(r => { const [sel, body] = r.split('{'); return [sel.split(',').map(x => x.trim()), body]; });
  const w = (pre) => rules.map(([sels, body]) => sels.map(x => `${pre} ${x}`).join(',') + '{' + body + '}').join('');
  return w('html[data-mode=acik]') + `@media (prefers-color-scheme:light){${w('html[data-mode=sistem]')}}`; };
const sel = (label, values, def) => ({ label, type: 'select', values, default: def });
// Atlas ve Tabler'ın ortak yerleşim kuralları
const SERIT_CSS = `@media (min-width:901px){.side{width:76px;padding:16px 10px}.shell{margin-left:76px}.side .brand{font-size:0;padding:0;display:grid;place-items:center;height:40px}
.side .brand::before{content:"A";font:600 18px Poppins,sans-serif;width:40px;height:40px;border-radius:10px;background:var(--champ);color:#0B0D12;display:grid;place-items:center}.side .brand span{display:none}
.ng-h{display:none}.side .side-nav{margin-right:0;padding-right:0;gap:6px}.ng{border-top:1px solid #1F242C;padding-top:6px}.ng:first-child{border-top:0;padding-top:0}.ng.shut .ng-b{grid-template-rows:1fr;opacity:1}.ng.shut .ng-i a{visibility:visible}
.side .side-nav a{justify-content:center;padding:0;min-height:44px}.side .side-nav a span{display:none}.side .side-nav a svg{width:20px;height:20px}.side .who{flex-direction:column;align-items:center;padding:10px 0 0}.side .who>span,.side .who .lang{display:none}.side .btn-out{font-size:11px;padding:6px 8px}}`;
const PANEL_ALT_CSS = `main.has-insp{display:block}.insp{position:static;max-height:none;min-height:0;border-left:0;border-top:1px solid var(--line);margin:0 auto;max-width:1240px;padding:24px 40px 56px;background:transparent}.has-insp .page-main{margin:0 auto}`;
const KAYAN_CSS = `.topbar{position:static}.insp{top:0}`;
const AZALT_CSS = `*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}`;

export const THEMES = {
  ufuk: {
    name: 'Ufuk',
    desc: 'Sinematik: Boğaz fotoğrafı, yelkenliye dönüşen işler, grafikler ve altı başlıklı üst menü. Koyu (gece) ve aydınlık (gündüz) görünüm; müşteri portalı ve giriş sayfası da aynı dili konuşur.',
    swatch: ['#0B0D12', '#141A22', '#E2BE7A', '#F7F4EE'], dark: true,
    options: {
      gorunum: sel('Açılış görünümü (herkes kendi menüsünden değiştirebilir)', { koyu: 'Koyu (gece)', acik: 'Aydınlık (gündüz)', sistem: 'Cihazın ayarına göre' }, 'koyu'),
      yazi: sel('Yazı boyutu', { normal: 'Normal', buyuk: 'Büyük' }, 'normal'),
      hareket: sel('Animasyonlar', { normal: 'Normal', azalt: 'Azaltılmış' }, 'normal'),
    },
    css: (o) => UFUK_CSS + (o.yazi === 'buyuk' ? 'body{font-size:17px}.muted,.u-is span.m{font-size:15.5px}' : '') + (o.hareket === 'azalt' ? UFUK_AZALT : ''),
  },
  atlas: {
    name: 'Atlas',
    desc: 'Varsayılan: sakin açık zemin, koyu ve gruplu (akordiyon) menü, üstte arama çubuğu. Açık ve koyu mod; mobilde soldan açılan menü.',
    swatch: ['#F6F5F2', '#0B0D12', '#E2BE7A', '#FFFFFF'], dark: true,
    options: {
      vurgu: { label: 'Vurgu rengi (bağlantılar, başlık üstleri)', type: 'color', values: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v.label])), colors: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v.fill])), default: 'altin' },
      buton: sel('Ana düğme rengi', { murekkep: 'Mürekkep (koyu)', vurgu: 'Vurgu rengi' }, 'murekkep'),
      zemin: sel('Zemin tonu', { sicak: 'Sıcak (kâğıt)', notr: 'Nötr (gri)', beyaz: 'Beyaz' }, 'sicak'),
      menu: sel('Menü görünümü', { koyu: 'Koyu', acik: 'Açık', serit: 'İnce ikon şeridi' }, 'koyu'),
      menuGrup: sel('Menü grupları', { akordiyon: 'Açılır kapanır (akordiyon)', acik: 'Hep açık' }, 'akordiyon'),
      kose: sel('Köşeler', { keskin: 'Keskin', yumusak: 'Yumuşak', yuvarlak: 'Yuvarlak' }, 'yumusak'),
      kart: sel('Kart stili', { cizgi: 'İnce çizgili', golge: 'Gölgeli', duz: 'Düz (çizgisiz)' }, 'cizgi'),
      yogunluk: sel('Yoğunluk', { rahat: 'Rahat', sik: 'Sıkı' }, 'rahat'),
      yazi: sel('Yazı boyutu', { kucuk: 'Küçük', normal: 'Normal', buyuk: 'Büyük' }, 'normal'),
      baslik: sel('Başlık yazı tipi', { poppins: 'Poppins (yuvarlak)', inter: 'Inter (sade)', serif: 'Serif (klasik)' }, 'poppins'),
      tablo: sel('Tablolar', { cizgi: 'Satır çizgili', zebra: 'Zebra (açık-koyu satır)' }, 'cizgi'),
      panel: sel('Sağ bilgi paneli', { sag: 'Sağda sabit', alt: 'İçeriğin altında' }, 'sag'),
      panelGen: sel('Sağ panel genişliği', { dar: 'Dar', normal: 'Normal', genis: 'Geniş' }, 'normal'),
      ustcubuk: sel('Üst çubuk', { sabit: 'Kaydırırken sabit', kayan: 'Sayfayla kayar' }, 'sabit'),
      hareket: sel('Animasyonlar', { normal: 'Normal', azalt: 'Azaltılmış' }, 'normal'),
      bugun: sel('Bugün sayfası', { liste: 'Tek liste (önerilen)', kartlar: 'Öne çıkan kartlar' }, 'liste'),
      kpi: sel('Bugün: rakam şeridi', { goster: 'Göster', gizle: 'Gizle' }, 'goster'),
      ozet: sel('Bugün: günün özeti satırı', { goster: 'Göster', gizle: 'Gizle' }, 'gizle'),
      proje: sel('Proje sayfası varsayılan görünüm', { liste: 'Liste', pano: 'Pano', tablo: 'Tablo' }, 'liste'),
    },
    css: (o) => {
      const a = ACCENTS[o.vurgu] || ACCENTS.altin;
      const Z = { sicak: ['#F6F5F2', '#F0EEE9', '#E7E3DA', '#EFECE6', '#FAF9F6'], notr: ['#F4F5F7', '#ECEEF1', '#E2E5EA', '#ECEEF1', '#F8F9FA'], beyaz: ['#FFFFFF', '#F3F2EF', '#E7E3DA', '#EFECE6', '#FAF9F6'] }[o.zemin] || [];
      const R = { keskin: [6, 6], yumusak: [14, 10], yuvarlak: [20, 14] }[o.kose] || [14, 10];
      let css = `:root{--paper:${Z[0]};--sand:${Z[1]};--line:${Z[2]};--line2:${Z[3]};--soft:${Z[4]};--acc-t:${a.text};--r-card:${R[0]}px;--insp-w:${{ dar: 320, genis: 420 }[o.panelGen] || 360}px${o.buton === 'vurgu' ? `;--btn:${a.fill};--btn-h:${a.text}` : ''}}
a{color:var(--acc-t)}.card,.rows,.kpi,.stepper,table,.tbl,.kcol,.flowbar,.brief,.summary,.callout,.act{border-radius:${R[0]}px}.later-row,.pulse{border-radius:${R[0]}px}
button,.btn,input,select,textarea,.tb-search,.info-btn,.seg,.viewseg,.fseg{border-radius:${R[1]}px}.act{box-shadow:0 1px 0 var(--line)}
th{text-transform:none;letter-spacing:0;font-size:12.5px}.badge{text-transform:none;letter-spacing:0;font-size:12px}
:focus-visible{outline-color:${a.fill}}`;
      if (o.zemin === 'beyaz') css += `.insp{background:var(--soft)}`;
      if (o.kart === 'golge') css += `.card,.rows,.kpi,.stepper,.tbl table,.act,.kcard,.later-row{border-color:transparent;box-shadow:0 1px 2px rgba(20,26,34,.06),0 8px 24px rgba(20,26,34,.06)}`;
      if (o.kart === 'duz') css += `.card,.rows,.kpi,.stepper,.tbl table,.act,.kcard{border-color:transparent;box-shadow:none}`;
      if (o.yogunluk === 'sik') css += `.page-main{gap:16px}.card{padding:16px;gap:8px}th,td{padding:8px 12px}.act{padding:18px;gap:8px}.r{padding:10px 16px;min-height:52px}.kpi>div{padding:12px 16px}.insp{gap:16px;padding:18px}`;
      if (o.yazi === 'kucuk') css += `body{font-size:14px}`; if (o.yazi === 'buyuk') css += `body{font-size:16.5px}.r .rs,.muted{font-size:14px}`;
      if (o.baslik === 'inter') css += `h1,h2,h3,.kpi b,.stat{font-family:Inter,sans-serif;font-weight:600;letter-spacing:-.3px}`;
      if (o.baslik === 'serif') css += `h1,h2,h3,.kpi b,.stat{font-family:Georgia,'Times New Roman',serif;font-weight:500;letter-spacing:0}`;
      if (o.tablo === 'zebra') css += `tr:nth-child(even) td{background:var(--soft)}`;
      if (o.panel === 'alt') css += PANEL_ALT_CSS;
      if (o.ustcubuk === 'kayan') css += KAYAN_CSS;
      if (o.hareket === 'azalt') css += AZALT_CSS;
      if (o.menuGrup === 'acik') css += `.ng-h{pointer-events:none}.ng-h svg{display:none}.ng.shut .ng-b{grid-template-rows:1fr;opacity:1}.ng.shut .ng-i a{visibility:visible}`;
      if (o.menu === 'acik') css += lightOnly(`.side{background:#FBFAF7;color:var(--ink);border-right:1px solid var(--line)}.side .brand{color:var(--ink)}.side .brand span{color:${a.text}}
.side .side-nav a{color:#3C3A33}.side .side-nav a:hover{background:#F1EEE7;color:var(--ink)}.side .side-nav a.on{background:#fff;color:var(--ink);box-shadow:0 0 0 1px var(--line),inset 3px 0 0 ${a.fill}}.side .side-nav a.on svg{color:${a.fill}}
.ng-h{color:#5E5849}.ng-h:hover{background:#F1EEE7;color:var(--ink)}.side .who{border-top-color:var(--line);color:var(--stone)}.side .who strong{color:var(--ink)}
.side .btn-out{color:var(--ink);border-color:var(--line)}.side .lang.dark{border-color:var(--line)}.side .lang.dark button{color:#5E5849}.side .lang.dark button.on{color:#0B0D12}.side .side-x{border-color:var(--line);color:var(--ink)}.side .side-nav{scrollbar-color:#D8D1C3 transparent}`);
      if (o.menu === 'serit') css += SERIT_CSS;
      return css;
    },
  },
  klasik: {
    name: 'Klasik',
    desc: 'İlk tasarım: koyu kenar çubuğu, sıcak kâğıt zemin, yumuşak gölgeli kartlar.',
    swatch: ['#0B0D12', '#F7F4EE', '#E2BE7A', '#FFFFFF'], dark: true,
    options: {},
    css: () => '',
  },
  defter: {
    name: 'Defter',
    desc: 'Yalnız açık mod. İlişki öncelikli, sade: beyaz zemin, açık kenar çubuğu, ince çizgili kartlar, tablolar ve kayıt sayfaları ön planda.',
    swatch: ['#FFFFFF', '#FAF8F3', '#B08433', '#141A22'], dark: false,
    options: {
      kenar: { label: 'Kenar çubuğu', type: 'select', values: { acik: 'Açık renkli', koyu: 'Koyu renkli' }, default: 'acik' },
      zemin: { label: 'Zemin', type: 'select', values: { beyaz: 'Beyaz', kagit: 'Kâğıt' }, default: 'beyaz' },
      vurgu: { label: 'Vurgu rengi', type: 'color', values: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v.label])), colors: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v.fill])), default: 'altin' },
      kose: { label: 'Köşeler', type: 'select', values: { yumusak: 'Yumuşak', keskin: 'Keskin' }, default: 'yumusak' },
      yogunluk: { label: 'Yoğunluk', type: 'select', values: { rahat: 'Rahat', sik: 'Sıkı' }, default: 'rahat' },
      kayit: { label: 'Müşteri ve aday sayfası', type: 'select', values: { yan: 'Yan yana (bilgiler solda, akış sağda)', klasik: 'Klasik (alt alta)' }, default: 'yan' },
    },
    css: (o) => {
      const a = ACCENTS[o.vurgu] || ACCENTS.altin; const r = o.kose === 'keskin' ? 6 : 12; const rb = o.kose === 'keskin' ? 6 : 8;
      const bg = o.zemin === 'kagit' ? '#F7F4EE' : '#FFFFFF'; const sideBg = o.zemin === 'kagit' ? '#F2EEE5' : '#FAF8F3';
      const light = o.kenar !== 'koyu';
      let css = `:root{--paper:${bg};--sand:#FAF8F3;--line:#ECE6DA;--line2:#F1ECE2;--acc:${a.fill};--acc-t:${a.text}}
body{background:var(--paper)}a{color:${a.text}}.eyebrow{color:${a.text}}
.card{border-radius:${r}px;box-shadow:none}table{border-radius:${r}px}.tbl{border-radius:${r}px}
th{background:#FAF8F3;text-transform:none;letter-spacing:0;font-size:12px}
button,.btn{border-radius:${rb}px}input,select,textarea{border-radius:${rb}px;border-color:#E2DCCF}
input:focus,select:focus,textarea:focus{border-color:${a.fill};box-shadow:0 0 0 3px ${a.soft}}
.badge{text-transform:none;letter-spacing:0;font-size:12px;font-weight:600}
.act{border-radius:${r + 2}px;box-shadow:none;border:1px solid var(--line)}.act.hero{border:0}
.brief{border-radius:${r}px;background:${a.soft};border-color:${a.line}}.brief b{color:${a.text}}
.summary{border-radius:${r}px;background:${a.soft};border-color:${a.line}}.summary h2{color:${a.text}}
.kcol{border-radius:${r}px;background:#FAF8F3;border:1px solid var(--line)}
.flash{border-radius:${r}px}.err{border-radius:${r}px}
.side .side-nav a.on{box-shadow:inset 3px 0 0 ${a.fill}}
:focus-visible{outline-color:${a.fill}}input[type=radio],input[type=checkbox]{accent-color:${a.fill}}`;
      if (light) css += `
.side{background:${sideBg};color:var(--ink);border-right:1px solid var(--line)}.side .brand{color:var(--ink)}.side .brand span{color:${a.text}}
.side .side-nav a{color:#3C3A33;font-size:14px;font-weight:500;border-radius:8px}.side .side-nav a:hover{background:#fff;color:var(--ink)}
.side .side-nav a.on{background:#fff;color:var(--ink);box-shadow:0 0 0 1px var(--line),inset 3px 0 0 ${a.fill}}
.side .who{border-top-color:var(--line);color:var(--stone)}.who strong{color:var(--ink)}.side .btn-out{color:var(--ink);border-color:var(--line)}
.ng-h{color:#5E5849}.ng-h:hover{background:#fff;color:var(--ink)}.side .side-x{border-color:var(--line);color:var(--ink)}.side .side-nav{scrollbar-color:#D8D1C3 transparent}.side .lang.dark{border-color:var(--line)}.side .lang.dark button{color:#5E5849}.side .lang.dark button.on{color:#0B0D12}`;
      if (o.yogunluk === 'sik') css += `
.page-main{gap:16px;padding-top:24px}.card{padding:16px;gap:8px}th,td{padding:8px 12px}.act{padding:18px;gap:8px}.side .side-nav a{padding:8px 12px}`;
      return css;
    },
  },
  kunye: {
    name: 'Künye',
    desc: 'Editoryal: yıllık rapor gibi okunur. Kutular yerine mürekkep çizgileri, büyük başlıklar, numaralı dizin menüsü, keskin köşeler. Açık ve koyu mod; mobilde soldan açılan menü.',
    swatch: ['#F7F4EE', '#141A22', '#B08433', '#E2BE7A'], dark: true,
    options: {
      vurgu: { label: 'Vurgu rengi (etkin öğe, alt çizgiler)', type: 'color', values: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v.label])), colors: Object.fromEntries(Object.entries(ACCENTS).map(([k, v]) => [k, v.fill])), default: 'altin' },
      cizgi: sel('Bölüm çizgileri', { kalin: 'Kalın (2 px)', ince: 'İnce (1 px)' }, 'kalin'),
      numara: sel('Menü grup numaraları', { goster: 'Göster (01, 02…)', gizle: 'Gizle' }, 'goster'),
      yogunluk: sel('Yoğunluk', { rahat: 'Rahat', sik: 'Sıkı' }, 'rahat'),
    },
    css: (o) => {
      const a = ACCENTS[o.vurgu] || ACCENTS.altin; const w = o.cizgi === 'ince' ? 1 : 2;
      // --rule: bölüm çizgisi rengi (açıkta Ink, koyuda Champagne). Koyu kurallar DARK_CSS'ten sonra da geçerli kalsın diye :root ile güçlendirilir.
      const darkVars = `--paper:#0B0D12;--rule:#E2BE7A;--acc-k:#E2BE7A`;
      let css = `:root{--rule:#141A22;--acc-k:${a.text};--r-card:0px}
html[data-mode=koyu]:root{${darkVars}}@media (prefers-color-scheme:dark){html[data-mode=sistem]:root{${darkVars}}}
body{background:var(--paper)}
h1{font-size:40px;line-height:1.1;letter-spacing:-.6px}.page-head h1{font-size:40px}
.eyebrow,.insp h2,.sechead h2,th{font:600 11px/1.3 Inter,sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--stone)}
.sechead{border-bottom:${w}px solid var(--rule);padding-bottom:8px;margin-bottom:0}.sechead+.rows,.sechead+.card,.sechead+.tbl table{border-top:0}
.card,.act{background:transparent;border:0;border-top:${w}px solid var(--rule);border-radius:0;box-shadow:none;padding:18px 0}.act.hero{border:0;border-top:${w}px solid var(--rule);background:transparent}
.card .card{border-top-width:1px;border-top-color:var(--line3)}
.rows{background:transparent;border:0;border-top:${w}px solid var(--rule);border-radius:0}.rows .rh{background:transparent;padding-left:0;padding-right:0}
.r{background:transparent;padding-left:4px;padding-right:4px}.r.nt:hover,.r:hover{background:var(--soft)}
.kpi{background:transparent;border:0;border-top:${w}px solid var(--rule);border-bottom:1px solid var(--line3);border-radius:0}.kpi>div{padding:16px 18px 16px 0;border-left:0;margin-left:0}.kpi>div+div{padding-left:18px;border-left:1px solid var(--line3)}
.kpi b,.stat{font:500 32px/1.1 Poppins,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.5px}
table,.tbl{background:transparent;border:0;border-radius:0}table{border-top:${w}px solid var(--rule)}th{background:transparent;border-bottom:1px solid var(--rule)}td{font-variant-numeric:tabular-nums}
.stepper{background:transparent;border:0;border-top:${w}px solid var(--rule);border-radius:0;padding:18px 0 12px}.stepper i{border-radius:2px}.stepper li.done::before{background:var(--rule)}
.insp{background:transparent;border-left:1px solid var(--line3)}
button,.btn,input,select,textarea,.tb-search,.info-btn,.seg,.viewseg,.fseg,.badge,.tb-menu,.cmdk,.flash,.err,.callout,.brief,.summary,.kcol,.kcard,.later-row,.pulse{border-radius:2px}
.seg button,.viewseg a,.fseg button{border-radius:0}.seg,.viewseg,.fseg{background:transparent;padding:0;gap:0;border:0;border-bottom:1px solid var(--line3)}.fseg button[aria-pressed=true]{background:transparent;box-shadow:inset 0 -2px 0 var(--acc-k);color:var(--ink)}.seg button.on,.viewseg a.on{background:transparent;box-shadow:inset 0 -2px 0 var(--acc-k);color:var(--ink)}
.badge{text-transform:none;letter-spacing:0;font-size:12px}
.topbar{background:var(--paper);border-bottom:1px solid var(--rule)}.tb-search{background:transparent}
a{text-underline-offset:3px}:focus-visible{outline:2px solid var(--acc-k);outline-offset:2px}input[type=radio],input[type=checkbox]{accent-color:${a.fill}}
.ng-h{letter-spacing:.14em}.side .side-nav a.on{box-shadow:inset 2px 0 0 var(--acc-k)}
.grid:has(> .card > .stat){background:transparent;border:0;border-top:${w}px solid var(--rule);border-bottom:1px solid var(--line3);border-radius:0}.grid:has(> .card > .stat)>.card{border-top:0;padding:16px 18px}
.flowbar,.guide.in-insp>div,.insp .flowbar{border-radius:2px}
@media (max-width:900px){h1,.page-head h1{font-size:30px}}@media (max-width:520px){.kpi b,.stat{font-size:24px}}`;
      if (o.numara !== 'gizle') css += `.side-nav{counter-reset:ng}.ng-h{justify-content:flex-start}.ng-h svg{margin-left:auto}.ng-h::before{counter-increment:ng;content:counter(ng,decimal-leading-zero);font:500 12px Poppins,sans-serif;letter-spacing:0;color:var(--acc-k)}`;
      css += lightOnly(`.side{background:#F2EEE5;color:var(--ink);border-right:1px solid var(--line3)}.side .brand{color:var(--ink)}.side .brand span{color:${a.text}}
.side .side-nav a{color:#3C3A33;border-radius:0}.side .side-nav a:hover{background:#EAE5DA;color:var(--ink)}.side .side-nav a.on{background:transparent;color:var(--ink);font-weight:600;box-shadow:inset 2px 0 0 ${a.fill}}.side .side-nav a.on svg{color:${a.text}}
.ng-h{color:#5E5849}.ng-h:hover{background:#EAE5DA;color:var(--ink)}.side .who{border-top-color:var(--line3);color:var(--stone)}.side .who strong{color:var(--ink)}
.side .btn-out{color:var(--ink);border-color:var(--line3)}.side .lang.dark{border-color:var(--line3)}.side .lang.dark button{color:#5E5849}.side .lang.dark button.on{color:#0B0D12}.side .side-x{border-color:var(--line3);color:var(--ink)}.side .side-nav{scrollbar-color:#D8D1C3 transparent}
button.gold,.btn.gold{background:var(--ink);color:#E2BE7A;border-color:var(--ink)}button.gold:hover,.btn.gold:hover{background:#2A2F38;color:#F3E6CC}`);
      if (o.yogunluk === 'sik') css += `.page-main{gap:16px}.card,.act{padding:12px 0}th,td{padding:8px 12px}.r{padding-top:10px;padding-bottom:10px;min-height:52px}.kpi>div{padding-top:12px;padding-bottom:12px}.insp{gap:16px;padding:18px}`;
      return css;
    },
  },
  tabler: {
    name: 'Tabler',
    desc: 'Tabler panel dilinde (MIT, tabler.io): beyaz kartlar, ince çizgiler, küçük köşeler, sıkı ve düzenli tablolar, koyu dikey menü. Renkler yalnız Arvela Tasarım Kitabı\'ndan. Açık ve koyu mod; mobilde soldan açılan menü.',
    swatch: ['#F7F4EE', '#FFFFFF', '#141A22', '#B08433'], dark: true,
    groups: [
      ['renk', 'Renk', 'Yalnız Arvela Tasarım Kitabı renkleri: Gold, Champagne, Ink, Night, Paper. Küçük yazıda altın, okunurluk için koyu altın tonuyla (#7A5A1E) kullanılır.'],
      ['yerlesim', 'Yerleşim (Layout)', 'Menü, içerik genişliği, üst çubuk, sağ panel, kayıt sayfaları, zemin ve yoğunluk.'],
      ['arayuz', 'Arayüz (Interface)', 'Kartlar, köşeler, rozetler, tablolar, sekmeler ve başlık yazısı.'],
      ['formlar', 'Formlar (Forms)', 'Alan boyutu ve stili, odak göstergesi, etiketler.'],
      ['ekstra', 'Ekstra (Extra)', 'Bugün sayfası, proje görünümü, sayfa başlıkları ve animasyonlar.'],
      ['eklentiler', 'Eklentiler (Plugins)', 'Pano (kanban), komut paleti, bildirimler ve ilerleme çubukları.'],
      ['ikonlar', 'İkonlar (Icons)', 'Tabler Icons çizgi dili: kalınlık, boyut, menü ikonları ve renkleri.'],
    ],
    options: {
      vurgu: { group: 'renk', label: 'Açık modda vurgu (ana düğme, etkin öğe, bağlantı)', type: 'color', values: { altin: 'Gold', murekkep: 'Ink' }, colors: { altin: '#B08433', murekkep: '#141A22' }, default: 'altin' },
      koyuVurgu: { group: 'renk', label: 'Koyu modda vurgu', type: 'color', values: { sampanya: 'Champagne', altin: 'Gold' }, colors: { sampanya: '#E2BE7A', altin: '#B08433' }, default: 'sampanya' },
      zemin: { group: 'renk', ...sel('Sağ bilgi paneli zemini', { kagit: 'Beyaz', beyaz: 'Açık Paper tonu' }, 'kagit') },
      menu: { group: 'yerlesim', ...sel('Menü', { koyu: 'Koyu dikey (Ink)', acik: 'Açık dikey (beyaz)', serit: 'İnce ikon şeridi' }, 'koyu') },
      genislik: { group: 'yerlesim', ...sel('İçerik genişliği', { akiskan: 'Akışkan (tam genişlik)', kutulu: 'Kutulu (ortalanmış)' }, 'akiskan') },
      ustcubuk: { group: 'yerlesim', ...sel('Üst çubuk', { sabit: 'Kaydırırken sabit', kayan: 'Sayfayla kayar' }, 'sabit') },
      panel: { group: 'yerlesim', ...sel('Sağ bilgi paneli', { sag: 'Sağda sabit', alt: 'İçeriğin altında' }, 'sag') },
      kayit: { group: 'yerlesim', ...sel('Müşteri ve aday sayfaları', { yan: 'Bilgiler sağ panelde', tek: 'Tek sütun' }, 'yan') },
      yogunluk: { group: 'yerlesim', ...sel('Yoğunluk', { normal: 'Normal', sik: 'Sıkı' }, 'normal') },
      kart: { group: 'arayuz', ...sel('Kart stili', { cizgi: 'İnce çizgili (Tabler)', golge: 'Gölgeli', duz: 'Düz (çizgisiz)' }, 'cizgi') },
      kose: { group: 'arayuz', ...sel('Köşeler', { keskin: 'Keskin (2 px)', tabler: 'Tabler (6/4 px)', yumusak: 'Yumuşak (10/8 px)' }, 'tabler') },
      rozet: { group: 'arayuz', ...sel('Rozetler', { yumusak: 'Yumuşak zemin', cerceve: 'Çerçeveli', dolu: 'Dolu' }, 'yumusak') },
      tablo: { group: 'arayuz', ...sel('Tablolar', { cizgi: 'Satır çizgili', zebra: 'Zebra', cerceve: 'Hücre çerçeveli' }, 'cizgi') },
      sekme: { group: 'arayuz', ...sel('Sekmeler ve görünüm seçici', { kutu: 'Kutu (segment)', alticizgi: 'Alt çizgi' }, 'kutu') },
      baslik: { group: 'arayuz', ...sel('Başlık yazı tipi', { poppins: 'Poppins', inter: 'Inter' }, 'poppins') },
      alanBoyut: { group: 'formlar', ...sel('Alan yüksekliği', { kucuk: 'Küçük (32 px; mobilde 44)', normal: 'Normal (38 px; mobilde 44)', buyuk: 'Büyük (44 px)' }, 'normal') },
      alanStil: { group: 'formlar', ...sel('Alan stili', { cerceve: 'Çerçeveli', dolgu: 'Dolgulu', alticizgi: 'Alt çizgili' }, 'cerceve') },
      odak: { group: 'formlar', ...sel('Odak göstergesi', { halka: 'Halka (Tabler)', cizgi: 'Kalın kenar' }, 'halka') },
      etiket: { group: 'formlar', ...sel('Alan etiketleri', { normal: 'Normal', buyukharf: 'Küçük büyük harf' }, 'normal') },
      bugun: { group: 'ekstra', ...sel('Bugün sayfası', { liste: 'Tek liste', kartlar: 'Öne çıkan kartlar' }, 'liste') },
      kpi: { group: 'ekstra', ...sel('Bugün: rakam şeridi', { goster: 'Göster', gizle: 'Gizle' }, 'goster') },
      ozet: { group: 'ekstra', ...sel('Bugün: günün özeti satırı', { goster: 'Göster', gizle: 'Gizle' }, 'goster') },
      proje: { group: 'ekstra', ...sel('Proje sayfası varsayılan görünüm', { liste: 'Liste', pano: 'Pano', tablo: 'Tablo' }, 'liste') },
      onbaslik: { group: 'ekstra', ...sel('Sayfa ön başlıkları (küçük üst satır)', { goster: 'Göster', gizle: 'Gizle' }, 'goster') },
      hareket: { group: 'ekstra', ...sel('Animasyonlar', { normal: 'Normal', azalt: 'Azaltılmış' }, 'normal') },
      pano: { group: 'eklentiler', ...sel('Pano (kanban) kartları', { cizgi: 'Çizgili', golge: 'Gölgeli' }, 'cizgi') },
      komut: { group: 'eklentiler', ...sel('Komut paleti (Ctrl/⌘ K)', { orta: 'Ortada', ust: 'Üstte' }, 'orta') },
      bildirim: { group: 'eklentiler', ...sel('Bildirim kutuları', { dolgu: 'Dolgulu', serit: 'Sol şeritli' }, 'dolgu') },
      ilerleme: { group: 'eklentiler', ...sel('İlerleme çubukları', { ince: 'İnce (4 px)', kalin: 'Kalın (8 px)' }, 'ince') },
      ikonKalinlik: { group: 'ikonlar', ...sel('Çizgi kalınlığı', { ince: 'İnce (1.5)', normal: 'Normal (1.75)', kalin: 'Tabler (2)' }, 'kalin') },
      ikonBoyut: { group: 'ikonlar', ...sel('Menü ikon boyutu', { kucuk: '18 px', normal: '20 px', buyuk: '22 px' }, 'normal') },
      menuIkon: { group: 'ikonlar', ...sel('Menüde ikonlar', { goster: 'Göster', gizle: 'Gizle (yalnız yazı)' }, 'goster') },
      ikonRenk: { group: 'ikonlar', ...sel('Menü ikon rengi', { notr: 'Nötr', vurgu: 'Etkin öğede vurgu' }, 'vurgu') },
    },
    css: (o) => {
      const a = o.vurgu === 'murekkep' ? ACCENTS.murekkep : ACCENTS.altin;
      const dk = o.koyuVurgu === 'altin' ? '#B08433' : '#E2BE7A';
      const Z = ['#F7F4EE', '#F0ECE3', '#E6E1D6', '#ECE7DD', '#FBF9F5'];
      const R = { keskin: [2, 2], tabler: [6, 4], yumusak: [10, 8] }[o.kose] || [6, 4];
      const H = { kucuk: 32, normal: 38, buyuk: 44 }[o.alanBoyut] || 38;
      const SW = { ince: 1.5, normal: 1.75, kalin: 2 }[o.ikonKalinlik] || 2; const IS = { kucuk: 18, normal: 20, buyuk: 22 }[o.ikonBoyut] || 20;
      // Koyu mod: Night zemin, Ink kart; DARK_CSS'ten sonra da geçerli kalsın diye :root ile güçlendirilir.
      const darkVars = `--paper:#0B0D12;--surf:#141A22;--soft:#181F28;--sand:#161C24;--line:#242B35;--line2:#1E252E;--line3:#323A46;--tb-acc:${dk};--tb-acc-t:#0B0D12;--tb-ring:rgba(226,190,122,.28);--acc-t:${dk};--btn:${dk};--btn-t:#0B0D12;--btn-h:${dk}`;
      let css = `:root{--paper:${Z[0]};--sand:${Z[1]};--line:${Z[2]};--line2:${Z[3]};--soft:${Z[4]};--acc-t:${a.text};--r-card:${R[0]}px;--tb-acc:${a.text};--tb-acc-t:#fff;--tb-ring:${a.line};--btn:${a.text};--btn-t:#fff;--btn-h:color-mix(in srgb,${a.text} 82%,#000)}
html[data-mode=koyu]:root{${darkVars}}@media (prefers-color-scheme:dark){html[data-mode=sistem]:root{${darkVars}}}
body{font-size:14px}h1,.page-head h1{font-size:24px;line-height:1.25;font-weight:600;letter-spacing:-.2px}h2{font-size:16px;font-weight:600;letter-spacing:0}
.eyebrow{font-size:11px;letter-spacing:.06em;color:var(--stone2);font-weight:600}.page-head{gap:8px 16px;padding-bottom:4px}
.card,.rows,.kpi,.stepper,table,.tbl,.kcol,.flowbar,.brief,.summary,.callout,.act,.later-row,.pulse,.kcard,table.rs tr,.guide,.guide.in-insp>div,.cmdk,.flash{border-radius:${R[0]}px}
.card,.rows,.kpi,.stepper,.tbl table,.act,.kcard,.later-row{background:var(--surf);border:1px solid var(--line);box-shadow:0 1px 2px rgba(20,26,34,.04)}
.card{padding:20px;gap:12px}.card>h2:first-child{margin:-20px -20px 4px;padding:14px 20px;border-bottom:1px solid var(--line);font-size:15px}
.act.hero{background:var(--surf);border-color:var(--line)}
button,.btn,input,select,textarea,.tb-search,.info-btn,.seg,.viewseg,.fseg,.badge,.tb-menu,.err,.chip{border-radius:${R[1]}px}
input:not([type=checkbox]):not([type=radio]),select{min-height:${H}px}input,select,textarea{border-color:var(--line3);font-size:14px}
button.gold,.btn.gold{background:var(--tb-acc);color:var(--tb-acc-t);border-color:var(--tb-acc);font-weight:500}button.gold:hover,.btn.gold:hover{filter:brightness(1.08)}
.btn,button{font-weight:500}
th{font-size:11px;letter-spacing:.05em;text-transform:uppercase;font-weight:600;color:var(--stone2);background:var(--soft);border-bottom:1px solid var(--line)}td{font-size:14px}
.badge{text-transform:none;letter-spacing:0;font-size:12px;font-weight:500;padding:3px 8px}
.kpi{overflow:hidden}.kpi>div{padding:16px 20px}.kpi span,.kpi small{font-size:11px;letter-spacing:.05em;text-transform:uppercase;font-weight:600;color:var(--stone2)}
.kpi b,.stat{font:600 26px/1.2 Poppins,sans-serif;letter-spacing:-.3px;font-variant-numeric:tabular-nums}
.r{background:transparent}.r:hover,.r.nt:hover{background:var(--soft)}
.topbar{background:var(--surf);border-bottom:1px solid var(--line)}.tb-search{background:var(--paper)}
.insp{background:var(--surf);border-left:1px solid var(--line)}
a{color:var(--acc-t)}input[type=radio],input[type=checkbox]{accent-color:${a.fill}}
.theme-opts fieldset,.theme-grp,.theme-grp-nav .chip{border-radius:${R[0]}px}.cmdk{box-shadow:0 16px 48px rgba(11,13,18,.28);border:1px solid var(--line)}.prog span{background:var(--tb-acc)}
.side{background:#141A22}html[data-mode=koyu] .side{background:#10151C;border-right:1px solid #1E252E}@media (prefers-color-scheme:dark){html[data-mode=sistem] .side{background:#10151C;border-right:1px solid #1E252E}}
.side .side-nav a{border-radius:${R[1]}px;font-size:14px}.side .side-nav a.on{background:rgba(255,255,255,.08);color:#fff;box-shadow:inset 2px 0 0 ${o.vurgu === 'murekkep' ? '#E2BE7A' : a.fill}}
.ng-h{font-size:11px;letter-spacing:.06em}
svg{stroke-width:${SW}}.side .side-nav a svg{width:${IS}px;height:${IS}px}
@media (max-width:900px){input:not([type=checkbox]):not([type=radio]),select{min-height:44px}}
@media (max-width:520px){.kpi b,.stat{font-size:22px}h1,.page-head h1{font-size:22px}}`;
      // Yerleşim
      if (o.zemin === 'beyaz') css += `.insp{background:var(--soft)}`;
      if (o.menu === 'acik') css += lightOnly(`.side{background:#FFFFFF;color:var(--ink);border-right:1px solid var(--line)}.side .brand{color:var(--ink)}.side .brand span{color:${a.text}}
.side .side-nav a{color:#3C3A33}.side .side-nav a:hover{background:var(--soft);color:var(--ink)}.side .side-nav a.on{background:var(--soft);color:var(--ink);font-weight:600;box-shadow:inset 2px 0 0 ${a.fill}}.side .side-nav a.on svg{color:${a.text}}
.ng-h{color:#5E5849}.ng-h:hover{background:var(--soft);color:var(--ink)}.side .who{border-top-color:var(--line);color:var(--stone)}.side .who strong{color:var(--ink)}
.side .btn-out{color:var(--ink);border-color:var(--line)}.side .lang.dark{border-color:var(--line)}.side .lang.dark button{color:#5E5849}.side .lang.dark button.on{color:#0B0D12}.side .side-x{border-color:var(--line);color:var(--ink)}.side .side-nav{scrollbar-color:#D8D1C3 transparent}`);
      if (o.menu === 'serit') css += SERIT_CSS;
      if (o.genislik === 'kutulu') css += `@media (min-width:1200px){.page-main{max-width:1180px;margin-left:auto;margin-right:auto;width:100%}}`;
      if (o.ustcubuk === 'kayan') css += KAYAN_CSS;
      if (o.panel === 'alt') css += PANEL_ALT_CSS;
      if (o.yogunluk === 'sik') css += `.page-main{gap:14px}.card{padding:14px 16px;gap:8px}.card>h2:first-child{margin:-14px -16px 2px;padding:10px 16px}th,td{padding:7px 12px}.r{padding-top:8px;padding-bottom:8px;min-height:48px}.kpi>div{padding:12px 16px}.insp{gap:14px;padding:18px}`;
      // Arayüz
      if (o.kart === 'golge') css += `.card,.rows,.kpi,.stepper,.tbl table,.act,.kcard,.later-row{border-color:transparent;box-shadow:0 1px 2px rgba(20,26,34,.06),0 8px 24px rgba(20,26,34,.07)}`;
      if (o.kart === 'duz') css += `.card,.rows,.kpi,.stepper,.tbl table,.act,.kcard,.later-row{border-color:transparent;box-shadow:none}`;
      if (o.rozet === 'cerceve') css += `.badge{background:transparent;box-shadow:inset 0 0 0 1px currentColor}`;
      if (o.rozet === 'dolu') css += `.badge{background:var(--ink2);color:var(--surf)}.badge.ok{background:var(--ok-t);color:var(--surf)}.badge.bad{background:var(--bad-t);color:var(--surf)}.badge.warn{background:var(--warn-t);color:var(--surf)}`;
      if (o.tablo === 'zebra') css += `tr:nth-child(even) td{background:var(--soft)}`;
      if (o.tablo === 'cerceve') css += `th,td{border:1px solid var(--line)}`;
      if (o.sekme === 'alticizgi') css += `.seg,.viewseg,.fseg{background:transparent;border:0;border-bottom:1px solid var(--line3);border-radius:0;padding:0;gap:0}.seg button,.viewseg a,.fseg button{border-radius:0}.seg button.on,.viewseg a.on,.fseg button[aria-pressed=true]{background:transparent;color:var(--ink);box-shadow:inset 0 -2px 0 var(--tb-acc)}`;
      else css += `.seg,.viewseg,.fseg{background:var(--surf);border:1px solid var(--line3);padding:2px;gap:2px}.seg button.on,.viewseg a.on,.fseg button[aria-pressed=true]{background:var(--soft);color:var(--ink);box-shadow:inset 0 0 0 1px var(--line3)}`;
      if (o.baslik === 'inter') css += `h1,h2,h3,.kpi b,.stat{font-family:Inter,sans-serif;letter-spacing:-.3px}`;
      // Formlar
      if (o.alanStil === 'dolgu') css += `input:not([type=checkbox]):not([type=radio]):not([type=search]),select,textarea{background:var(--soft);border-color:transparent}`;
      if (o.alanStil === 'alticizgi') css += `input:not([type=checkbox]):not([type=radio]):not([type=search]),select,textarea{background:transparent;border-width:0 0 1.5px;border-color:var(--line3);border-radius:0;padding-left:2px}`;
      css += o.odak === 'cizgi' ? `input:focus,select:focus,textarea:focus{border-color:var(--tb-acc);border-width:2px;outline:0}:focus-visible{outline:2px solid var(--tb-acc);outline-offset:2px}`
        : `input:focus,select:focus,textarea:focus{border-color:var(--tb-acc);box-shadow:0 0 0 3px var(--tb-ring);outline:0}:focus-visible{outline:2px solid var(--tb-acc);outline-offset:2px}`;
      if (o.etiket === 'buyukharf') css += `form label,fieldset legend,.lbl{font-size:11px;letter-spacing:.05em;text-transform:uppercase;font-weight:600;color:var(--stone2)}`;
      // Ekstra
      if (o.onbaslik === 'gizle') css += `.page-head .eyebrow{display:none}`;
      if (o.hareket === 'azalt') css += AZALT_CSS;
      // Eklentiler
      if (o.pano === 'golge') css += `.kcol{background:transparent}.kcard{border-color:transparent;box-shadow:0 1px 2px rgba(20,26,34,.06),0 6px 16px rgba(20,26,34,.08)}`;
      else css += `.kcol{background:var(--soft);border:1px solid var(--line)}.kcard{border:1px solid var(--line)}`;
      if (o.komut === 'ust') css += `.cmdk{margin-top:10vh}`;
      css += o.bildirim === 'serit' ? `.flash{background:var(--surf);border:1px solid var(--line);border-left:3px solid var(--tb-acc)}.err{border-left:3px solid var(--bad)}` : `.flash{border-color:var(--gold-line)}`;
      css += `.prog{height:${o.ilerleme === 'kalin' ? 8 : 4}px;border-radius:${R[1]}px}.prog span{border-radius:${R[1]}px}`;
      // İkonlar
      if (o.menuIkon === 'gizle') css += `@media (min-width:901px){.side .side-nav a svg{display:none}}`;
      if (o.ikonRenk === 'notr') css += `.side .side-nav a.on svg{color:inherit}`;
      else css += `.side .side-nav a.on svg{color:${o.vurgu === 'murekkep' ? '#E2BE7A' : a.fill}}`;
      return css;
    },
  },
};

export const DEFAULT_THEME = 'atlas';

// Kayıtlı değerleri doğrular; bilinmeyen tema ya da seçenek varsayılana döner.
export function resolveTheme(id, raw = {}) {
  const key = THEMES[id] ? id : DEFAULT_THEME; const th = THEMES[key]; const opts = {};
  for (const [k, def] of Object.entries(th.options)) opts[k] = Object.hasOwn(def.values, raw?.[k]) ? raw[k] : def.default;
  return { id: key, theme: th, opts };
}
export const themeCss = (id, raw) => { const r = resolveTheme(id, raw); return r.theme.css(r.opts); };
