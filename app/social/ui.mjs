// Arvela Social — sayfa iskeleti ve stiller (Arvela marka kılavuzu: Night/Paper, şampanya altını, Poppins/Inter).
import { esc } from './lib.mjs';
import { LANDING_CSS } from './landing-css.mjs';
import { GUIDES, FLOW, guideKey, flowNext, SETTINGS_PATHS } from './guide.mjs';

export const badge = (t, tone = '') => `<span class="badge ${tone}">${esc(t)}</span>`;
export const csrf = (ctx) => `<input type="hidden" name="csrf" value="${esc(ctx.session?.csrf || '')}">`;
export const opts = (map, sel) => Object.entries(map).map(([k, v]) => `<option value="${esc(k)}"${k === sel ? ' selected' : ''}>${esc(typeof v === 'string' ? v : v.name)}</option>`).join('');

// İkonlar: Tabler Icons (outline), MIT, Copyright (c) 2020-2026 Paweł Kuna — https://tabler.io/icons
const ICON = {
  yol: '<path d="M3 7l6 -3l6 3l6 -3v13l-6 3l-6 -3l-6 3v-13"/><path d="M9 4v13"/><path d="M15 7v13"/>',
  kur: '<path d="M4 7h3a1 1 0 0 0 1 -1v-1a2 2 0 0 1 4 0v1a1 1 0 0 0 1 1h3a1 1 0 0 1 1 1v3a1 1 0 0 0 1 1h1a2 2 0 0 1 0 4h-1a1 1 0 0 0 -1 1v3a1 1 0 0 1 -1 1h-3a1 1 0 0 1 -1 -1v-1a2 2 0 0 0 -4 0v1a1 1 0 0 1 -1 1h-3a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1h1a2 2 0 0 0 0 -4h-1a1 1 0 0 1 -1 -1v-3a1 1 0 0 1 1 -1"/>',
  sozluk: '<path d="M3 19a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6a9 9 0 0 1 9 0a9 9 0 0 1 9 0"/><path d="M3 6l0 13"/><path d="M12 6l0 13"/><path d="M21 6l0 13"/>',
  urun: '<path d="M6.331 8h11.339a2 2 0 0 1 1.977 2.304l-1.255 8.152a3 3 0 0 1 -2.966 2.544h-6.852a3 3 0 0 1 -2.965 -2.544l-1.255 -8.152a2 2 0 0 1 1.977 -2.304z"/><path d="M9 11v-5a3 3 0 0 1 6 0v5"/>',
  takvim: '<path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M4 11h16"/>',
  gonderi: '<path d="M8 9h8"/><path d="M8 13h6"/><path d="M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12"/>',
  marka: '<path d="M12 4l-8 4l8 4l8 -4l-8 -4"/><path d="M4 12l8 4l8 -4"/><path d="M4 16l8 4l8 -4"/>',
  medya: '<path d="M15 8h.01"/><path d="M3 6a3 3 0 0 1 3 -3h12a3 3 0 0 1 3 3v12a3 3 0 0 1 -3 3h-12a3 3 0 0 1 -3 -3v-12"/><path d="M3 16l5 -5c.928 -.893 2.072 -.893 3 0l5 5"/><path d="M14 14l1 -1c.928 -.893 2.072 -.893 3 0l3 3"/>',
  ekip: '<path d="M5 7a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 21v-2a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4v2"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/><path d="M21 21v-2a4 4 0 0 0 -3 -3.85"/>',
  paket: '<path d="M3 9a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v9a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2l0 -9"/><path d="M8 7v-2a2 2 0 0 1 2 -2h4a2 2 0 0 1 2 2v2"/><path d="M12 12l0 .01"/><path d="M3 13a20 20 0 0 0 18 0"/>',
  yonetim: '<path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3"/>',
  bugun: '<path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0"/><path d="M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7"/>',
  menu: '<path d="M4 6l16 0"/><path d="M4 12l16 0"/><path d="M4 18l16 0"/>',
  rapor: '<path d="M3 13a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -6"/><path d="M15 9a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v10a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -10"/><path d="M9 5a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1l0 -14"/><path d="M4 20h14"/>',
  kanal: '<path d="M3 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M15 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M15 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/><path d="M8.7 10.7l6.6 -3.4"/><path d="M8.7 13.3l6.6 3.4"/>',
  entegre: '<path d="M9 15l6 -6"/><path d="M11 6l.463 -.536a5 5 0 0 1 7.071 7.072l-.534 .464"/><path d="M13 18l-.397 .534a5.068 5.068 0 0 1 -7.127 0a4.972 4.972 0 0 1 0 -7.071l.524 -.463"/>',
  analitik: '<path d="M3 17l6 -6l4 4l8 -8"/><path d="M14 7l7 0l0 7"/>',
  ajans: '<path d="M5 4h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1"/><path d="M5 16h4a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1"/><path d="M15 12h4a1 1 0 0 1 1 1v6a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-6a1 1 0 0 1 1 -1"/><path d="M15 4h4a1 1 0 0 1 1 1v2a1 1 0 0 1 -1 1h-4a1 1 0 0 1 -1 -1v-2a1 1 0 0 1 1 -1"/>',
  dna: '<path d="M14.828 14.828a4 4 0 1 0 -5.656 -5.656a4 4 0 0 0 5.656 5.656"/><path d="M9.172 20.485a4 4 0 1 0 -5.657 -5.657"/><path d="M14.828 3.515a4 4 0 0 0 5.657 5.657"/>',
  hedef: '<path d="M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M7 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0"/><path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0"/>',
  palet: '<path d="M12 21a9 9 0 0 1 0 -18c4.97 0 9 3.582 9 8c0 1.06 -.474 2.078 -1.318 2.828c-.844 .75 -1.989 1.172 -3.182 1.172h-2.5a2 2 0 0 0 -1 3.75a1.3 1.3 0 0 1 -1 2.25"/><path d="M7.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M11.5 7.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/><path d="M15.5 10.5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0"/>',
  istem: '<path d="M6 21l15 -15l-3 -3l-15 15l3 3"/><path d="M15 6l3 3"/><path d="M9 3a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2"/><path d="M19 13a2 2 0 0 0 2 2a2 2 0 0 0 -2 2a2 2 0 0 0 -2 -2a2 2 0 0 0 2 -2"/>',
  ajan: '<path d="M6 6a2 2 0 0 1 2 -2h8a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-8a2 2 0 0 1 -2 -2l0 -4"/><path d="M12 2v2"/><path d="M9 12v9"/><path d="M15 12v9"/><path d="M5 16l4 -2"/><path d="M15 14l4 2"/><path d="M9 18h6"/><path d="M10 8v.01"/><path d="M14 8v.01"/>',
  bulut: '<path d="M6.657 18c-2.572 0 -4.657 -2.007 -4.657 -4.483c0 -2.475 2.085 -4.482 4.657 -4.482c.393 -1.762 1.794 -3.2 3.675 -3.773c1.88 -.572 3.956 -.193 5.444 1c1.488 1.19 2.162 3.007 1.77 4.769h.99c1.913 0 3.464 1.56 3.464 3.486c0 1.927 -1.551 3.487 -3.465 3.487h-11.878"/>',
  ayar: '<path d="M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z"/><path d="M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0"/>',
  yz: '<path d="M16 18a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m0 -12a2 2 0 0 1 2 2a2 2 0 0 1 2 -2a2 2 0 0 1 -2 -2a2 2 0 0 1 -2 2m-7 12a6 6 0 0 1 6 -6a6 6 0 0 1 -6 -6a6 6 0 0 1 -6 6a6 6 0 0 1 6 6"/>',
};
export const icon = (n) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n] || ''}</svg>`;

// Tabler katmanı (Arvela OS "Tabler" temasıyla aynı dil; tabler.io, MIT). Yalnız uygulama, onay ve giriş ekranlarını etkiler; tanıtım sayfası (LANDING_CSS) ayrı.
const TABLER_CSS = `.app,.pub,.auth .form{--line:#E6E1D6;--soft:#FBF9F5;--tb-acc:#7A5A1E;--tb-ring:#E9D9B4;font-size:14px}
.app h1,.pub h1{font-size:24px;line-height:1.25;font-weight:600}.app h2,.pub h2{font-size:16px;font-weight:600}.app h3{font-size:15px;font-weight:600}
.side{background:#141A22;padding:16px 12px}.side a.nav{border-radius:4px;padding:9px 12px;font-size:14px}.side a.nav.on{background:rgba(255,255,255,.08);box-shadow:inset 2px 0 0 var(--gold)}.side a.nav:hover{background:rgba(255,255,255,.05)}
.top{background:#fff;padding:10px 28px;min-height:56px}
.app .card,.pub .card,.tbl,.kpi>div,.cal,.wk,.media-grid figure,.pv,.chan-pick,.tpl-grid label{border-radius:6px;border-color:var(--line);box-shadow:0 1px 2px rgba(20,26,34,.04)}
.app .card>h2:first-child,.app .card>h3:first-child{margin:-20px -20px 4px;padding:14px 20px;border-bottom:1px solid var(--line)}
.app input,.app select,.app textarea,.pub input,.pub select,.pub textarea,.auth .form input,.auth .form select{font-size:14px;border-radius:4px;border-color:#DAD4C8;padding:8px 12px}
.app input:focus,.app select:focus,.app textarea:focus,.pub input:focus,.pub textarea:focus,.auth .form input:focus{outline:0;border-color:var(--tb-acc);box-shadow:0 0 0 3px var(--tb-ring)}
.app :where(button:not(.pv-tab):not(.menu-btn),.btn),.pub :where(button:not(.pv-tab),.btn),.auth .form :where(button){border-radius:4px;font-weight:500;padding:8px 14px}
.app button.gold,.app .btn.gold,.pub button.gold,.pub .btn.gold{background:var(--tb-acc);border-color:var(--tb-acc);color:#fff}.app .btn.gold:hover,.app button.gold:hover{filter:brightness(1.1)}
.app button.ghost,.app .btn.ghost,.pub button.ghost,.pub .btn.ghost{background:#fff;border-color:#DAD4C8}
.badge{border-radius:4px;font-weight:500;padding:2px 8px}.plat{border-radius:4px}
.app th,.pub th{font-size:11px;letter-spacing:.05em;color:var(--stone);background:var(--soft)}.app td,.pub td{font-size:14px}
.kpi>div{padding:16px 20px}.kpi span{font-size:11px;letter-spacing:.05em;text-transform:uppercase;font-weight:600}.kpi b{font-weight:600;font-variant-numeric:tabular-nums}
.cal .day.today .n{background:var(--tb-acc);border-radius:4px}.chipp,.thumbs img,.preview,.note,.err,.flash,.swatch{border-radius:4px}
.seg{border-radius:4px}.seg a.on{background:#141A22}.pv-tab,.tagp,.chan-chip{border-radius:4px}
@media (max-width:900px){.top{padding:10px 16px}.app h1{font-size:22px}}`;

// Ajans katmanı (0.5): Türev Performans panel dilinden esinli koyu gradyan kahraman kartlar, süreç hattı, ajan kartları, DNA görüşmesi, moodboard. Yalnız Arvela marka renkleri.
const AGENCY_CSS = `.side{overflow-y:auto}.side .nav-h{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#8A93A3;padding:14px 12px 4px;font-weight:600}
.hero{background:radial-gradient(120% 140% at 100% 0%,#3A2E17 0%,rgba(58,46,23,0) 45%),linear-gradient(135deg,#0B0D12 0%,#141A22 55%,#1C2130 100%);color:#fff;border-radius:10px;padding:24px;display:flex;flex-direction:column;gap:14px;box-shadow:0 10px 30px -12px rgba(11,13,18,.45)}
.app .hero h1{color:#fff;font-size:26px}.hero .sub{color:#C9CED8;margin:0;max-width:760px}.hero .eyebrow{margin:0;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--champ);font-weight:600}.hero b.on{color:#9BD3A6}
.hero-top{display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:flex-start}.hero a{color:var(--champ)}
.hero-kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px}.hero-kpi>div{background:rgba(255,255,255,.06);border:1px solid rgba(226,190,122,.18);border-radius:8px;padding:12px 14px}
.hero-kpi b{display:block;font-family:Poppins,sans-serif;font-size:24px;font-weight:600;color:var(--champ);font-variant-numeric:tabular-nums}.hero-kpi span{font-size:12px;color:#C9CED8}
.app .hero button.ghost-d{background:transparent;color:#fff;border:1px solid rgba(255,255,255,.35)}
.pipe{list-style:none;margin:0;padding:0 0 4px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.pipe li{scroll-snap-align:start;display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line);border-radius:8px;padding:10px;background:#fff;min-width:130px}
.pipe li small{display:block;font-size:12px;line-height:1.35}.pipe .pn{flex:none;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:#EEE9DF;color:#4A4538}
.pipe li.ok .pn{background:var(--ok-bg);color:var(--ok)}.pipe li.warn .pn{background:var(--warn-bg);color:var(--warn)}.pipe li.bad .pn{background:var(--bad-bg);color:var(--bad)}.pipe li.cur{border-color:var(--gold);box-shadow:0 0 0 2px var(--champ-l)}
.next{display:flex;gap:14px;align-items:center;flex-wrap:wrap;border:1px solid var(--line);border-left:4px solid var(--gold);border-radius:8px;padding:14px;background:var(--soft)}.next form{flex:none}
.ag-av{display:inline-grid;place-items:center;border-radius:50%;color:#fff;font-weight:700;font-size:12px;flex:none;letter-spacing:.02em;box-shadow:inset 0 0 0 2px rgba(255,255,255,.18)}
.agents{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}.agent{display:flex;gap:10px;align-items:center;padding:8px;border-radius:8px;text-decoration:none;color:var(--ink)}.agent:hover{background:var(--soft)}.agent>div{flex:1;min-width:0}.agent small{display:block;color:var(--stone);font-size:12px}
.hb{display:block;height:4px;background:#EEE9DF;border-radius:4px;overflow:hidden;margin-top:4px}.hb i{display:block;height:100%;background:linear-gradient(90deg,var(--gold),var(--champ))}.hb.big{height:8px}
.feed{display:flex;flex-direction:column}.feed-i{display:flex;gap:10px;align-items:center;padding:9px 0;border-top:1px solid #ECE6DA;text-decoration:none;color:var(--ink)}.feed-i:first-child{border-top:0}.feed-i small{display:block;color:var(--stone);font-size:12px}
.mini{border:1px solid var(--line);border-radius:8px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:6px}.mini p{margin:0}.tasks .mini form{margin-top:auto}
.agent-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}.agent-card{text-decoration:none;color:var(--ink)}.agent-card:hover{border-color:var(--gold)}
.kv{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:12px;color:var(--stone)}.kv b{display:block;font-size:16px;color:var(--ink);font-variant-numeric:tabular-nums}
.lessons{display:flex;flex-direction:column;gap:6px;max-height:420px;overflow:auto}.lesson{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;border-top:1px solid #ECE6DA;padding-top:6px;font-size:14px}.lesson.off{opacity:.5}
.note code,.err code{word-break:break-all}.note-d summary{cursor:pointer;color:#7A5A1E;font-size:13px;font-weight:500}.note-d textarea{margin-top:6px}.board-pal span{font-size:10.5px;text-overflow:ellipsis;white-space:nowrap}.linkbtn{background:none!important;border:0!important;color:#7A5A1E!important;padding:0!important;text-decoration:underline;font-weight:500;cursor:pointer}
.viz-donut{display:flex;gap:16px;align-items:center;flex-wrap:wrap}.viz-donut svg{flex:none;color:var(--ink)}.viz-donut ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px;font-size:13px;min-width:0;flex:1}
.viz-donut li{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:8px;align-items:center}.viz-donut li i{width:10px;height:10px;border-radius:3px}.viz-donut li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.viz-donut li b{font-variant-numeric:tabular-nums}
.viz-bars,.viz-spark,.viz-radar,.viz-ring{color:var(--ink);display:block;overflow:visible}.viz-ring{display:inline-block}.center{text-align:center}.center .viz-radar{margin:0 auto}
.viz-meters{display:flex;flex-direction:column;gap:8px}.vm{display:grid;grid-template-columns:minmax(90px,140px) 1fr 34px;gap:10px;align-items:center;font-size:13px}.vm-t{height:9px;background:#EEE9DF;border-radius:9px;overflow:hidden}.vm-t i{display:block;height:100%;border-radius:9px}.vm b{text-align:right;font-variant-numeric:tabular-nums}
.viz-heat{max-width:640px;display:grid;grid-template-columns:34px repeat(8,minmax(0,1fr));gap:3px;font-size:10.5px;color:var(--stone)}.viz-heat i{aspect-ratio:1.6;border-radius:4px;display:block}.vh-h{text-align:center}.vh-d{align-self:center}
.h-emo{margin-right:6px}.doc-sec h3{display:flex;align-items:center}
.dna-hero{display:flex;gap:18px;align-items:center;border-radius:12px;padding:20px;background:radial-gradient(120% 160% at 0% 0%,rgba(226,190,122,.35),rgba(226,190,122,0) 55%),linear-gradient(135deg,#FBF7EF,#F3EBDC);border:1px solid #EADFC9;margin-bottom:14px}
.dna-emo{flex:none;width:74px;height:74px;border-radius:22px;display:grid;place-items:center;font-size:40px;background:#fff;box-shadow:0 8px 24px -10px rgba(176,132,51,.55)}.dna-hero-b{min-width:0}.dna-hero h2{margin:2px 0 6px;font-size:21px;line-height:1.3}.dna-hero p{margin:0 0 8px}.dna-hero .eyebrow{margin:0;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#7A5A1E;font-weight:600}
.tagp.tag-d{background:#141A22;color:#F7F4EE;border-color:#141A22}.tagp.tag-bad{background:#FBE9E4;border-color:#F0C9BD;color:#8A2E17}.tagp.tag-warn{background:#FBF1DC;border-color:#EBD7A8;color:#6B4E12}
.pslider{display:grid;grid-template-columns:78px 1fr 78px;gap:10px;align-items:center;font-size:12.5px;margin:10px 0}.pslider span:last-child{text-align:right}.ps-t{position:relative;height:8px;border-radius:8px;background:linear-gradient(90deg,#E2BE7A,#EEE9DF 50%,#8C5A3C)}.ps-t i{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#141A22;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.25)}
.big-q{font-family:Poppins,sans-serif;font-size:18px;line-height:1.4;margin:4px 0 8px}.dos p{margin:0 0 6px;font-size:14px}.do,.dont{border-radius:8px;padding:10px;background:#F1F7F0}.dont{background:#FBEFEB}
.bubbles{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.bubble{background:#fff;border:1px solid var(--line);border-radius:14px 14px 14px 4px;padding:6px 10px;font-size:13px}
.persona p{font-size:13.5px}.p-emo{flex:none;width:42px;height:42px;border-radius:50%;display:grid;place-items:center;font-size:22px;background:var(--soft);border:1px solid var(--line)}
.pillars{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}.pillar{border-radius:10px;padding:14px 12px;background:#fff;border:1px solid var(--line);border-top:4px solid var(--c);display:flex;flex-direction:column;gap:6px}.pillar span{font-size:26px}.pillar b{font-size:14px}
.vs{display:flex;flex-direction:column;border-left:3px solid var(--champ);padding:2px 0 2px 10px}.goals{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}.goal{display:flex;gap:10px;align-items:center;border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:#fff}.goal>span{font-size:22px}.goal div{flex:1;min-width:0}.goal small{display:block;color:var(--stone)}.goal-v{font-family:Poppins,sans-serif;color:#7A5A1E;font-size:18px}
.score-hero{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:center;border:1px solid var(--line);border-radius:12px;padding:16px;background:#fff;margin-bottom:12px}.sh-ring{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px}.sh-ring small{color:var(--stone)}
.chan-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:8px}.chan-c{border-top:4px solid var(--c)}.split{display:grid;grid-template-columns:minmax(0,320px) minmax(0,1fr);gap:16px;align-items:start}
.kpi-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px}.kpi-c{border:1px solid var(--line);border-radius:10px;padding:12px;background:#fff;display:flex;flex-direction:column;gap:6px}.kpi-ft{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}.kpi-ft span{color:var(--stone)}.kpi-ft i{color:var(--gold);font-style:normal}.kpi-ft b{font-family:Poppins,sans-serif;font-size:20px;color:#7A5A1E}
.timeline{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:0}.timeline li{display:flex;gap:14px;position:relative;padding-bottom:16px}.timeline li:not(:last-child)::before{content:"";position:absolute;left:19px;top:40px;bottom:0;width:2px;background:linear-gradient(var(--champ),#EEE9DF)}
.tl-dot{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:19px;background:#FBF4E6;border:2px solid var(--champ)}.timeline li>div{min-width:0}.tl-f{display:block;color:#7A5A1E;font-weight:500}.timeline ul{margin:4px 0 0;padding-left:18px}
.exp{border-left:4px solid #5B3F8C}.lesson-c{display:flex;gap:10px;align-items:center}.rec{margin:0;padding:8px 10px;border-radius:8px;background:var(--soft)}
.topics{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 4px}.topic{display:inline-flex;flex-direction:column;align-items:center;gap:1px;min-width:54px;padding:5px 6px;border-radius:10px;border:1px solid var(--line);background:#fff;font-size:17px;opacity:.55;filter:grayscale(.7)}.topic small{font-size:10px;color:var(--stone)}.topic.done{opacity:1;filter:none;background:#F1F7F0;border-color:#CFE3CC}.topic.cur{opacity:1;filter:none;border-color:var(--gold);box-shadow:0 0 0 2px var(--champ-l);animation:pulse 1.6s ease-in-out infinite}
@keyframes pulse{50%{transform:translateY(-2px)}}@media (prefers-reduced-motion:reduce){.topic.cur{animation:none}}
.hero-side{display:flex;gap:14px;align-items:center;flex-wrap:wrap}.hero-rings{display:flex;gap:10px}.hero-rings>div{display:flex;flex-direction:column;align-items:center;color:#fff;gap:2px}.hero-rings small{font-size:11px;color:#C9CED8}.hero-rings .viz-ring{color:#fff}
.hero-kpi>div{position:relative}.hero-kpi i{position:absolute;right:12px;top:10px;font-style:normal;font-size:20px;opacity:.9}
.pipe li{position:relative}.pipe .pn{font-size:15px}.pst{position:absolute;top:6px;right:8px;color:var(--ok);font-weight:700;font-size:13px}
.viz-row .card{display:flex;flex-direction:column;gap:6px}.empty-v{display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;padding:14px 6px;color:var(--stone);font-size:13px}.empty-v span{font-size:34px}.empty-v p{margin:0}
.kpi-emo>div{position:relative}.kpi-emo i{position:absolute;right:14px;top:12px;font-style:normal;font-size:20px}.mini .badge{align-self:flex-start}.mini strong .badge{align-self:auto}.setups{display:flex;flex-direction:column;gap:10px}.setup{display:flex;gap:12px;border:1px solid var(--line);border-left:4px solid #D9A441;border-radius:10px;padding:12px;background:#fff}.setup.ok{border-left-color:#5E9E6A}.su-e{font-size:26px;flex:none}.su-b{min-width:0;flex:1}.su-b p{margin:4px 0 0;font-size:13.5px}.su-k{font-size:12.5px}.su-k code{word-break:break-all}.setup-l{font-size:13px;color:var(--champ)!important;text-align:center}.feed2{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));column-gap:20px}.mini-ag{grid-template-columns:1fr}.mini-ag .agent{padding:4px}.ag-health{display:flex;gap:14px;align-items:center}.ag-health .kv{flex:1}
.strip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;-webkit-overflow-scrolling:touch}.pcard{flex:none;width:176px;scroll-snap-align:start;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;text-decoration:none;color:var(--ink);display:flex;flex-direction:column}.pcard:hover{border-color:var(--gold)}
.pcard img,.pc-ph{width:100%;aspect-ratio:1;object-fit:cover;display:grid;place-items:center;font-size:44px}.pc-ph{background:radial-gradient(circle at 30% 20%,rgba(255,255,255,.55),rgba(255,255,255,0) 60%),linear-gradient(135deg,var(--c),#141A22)}
.pc-b{padding:8px 10px;display:flex;flex-direction:column;gap:2px;font-size:13px}.pc-b small{color:var(--stone);font-size:11.5px}.pc-b strong{font-size:13px;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.pc-m{font-size:11.5px;color:var(--stone)}
@media (max-width:900px){.score-hero{grid-template-columns:1fr}.split{grid-template-columns:1fr}}
@media (max-width:600px){.dna-hero{flex-direction:column;align-items:flex-start;padding:16px}.dna-emo{width:58px;height:58px;font-size:32px;border-radius:18px}.dna-hero h2{font-size:18px}.pslider{grid-template-columns:64px 1fr 64px;font-size:12px}
.hero-side{width:100%;justify-content:space-between}.hero-kpi i{font-size:16px}.vm{grid-template-columns:96px 1fr 30px}.topic{min-width:46px;font-size:15px}.pcard{width:150px}.viz-donut svg{width:120px;height:120px}}
.pb{white-space:pre-wrap;background:var(--soft);border:1px solid var(--line);border-radius:6px;padding:12px;font:13px/1.55 Inter,sans-serif;margin:0}
.working{display:flex;gap:14px;align-items:center}.working h2{margin:0}
.prog{height:8px;background:#EEE9DF;border-radius:99px;overflow:hidden}.prog span{display:block;height:100%;background:linear-gradient(90deg,var(--gold),var(--champ));transition:width .4s}
.dna-q{display:flex;flex-direction:column;gap:12px}.dna-q h2{font-size:20px;line-height:1.35}.dna-topic{margin:0;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#7A5A1E;font-weight:600}
.opts{display:flex;flex-wrap:wrap;gap:8px}.opt{flex-direction:row;align-items:center;gap:0;cursor:pointer;color:var(--ink);font-weight:500;font-size:14px}.opt input{position:absolute;opacity:0;width:1px;height:1px}
.opt span{display:inline-flex;align-items:center;min-height:44px;padding:8px 16px;border:1px solid var(--line);border-radius:999px;background:#fff}.opt input:checked+span{background:var(--ink);color:#fff;border-color:var(--ink)}.opt input:focus-visible+span{outline:2px solid var(--gold);outline-offset:2px}
.opts.scale .opt span{min-width:48px;justify-content:center}.sticky-act{display:flex;gap:10px;flex-wrap:wrap}
.qa{margin:10px 0 0;padding-left:20px;display:flex;flex-direction:column;gap:10px}.qa li span{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.06em}.qa p{margin:2px 0 0;white-space:pre-wrap}
.doc .lead{font-size:16px;line-height:1.6;margin:0}.doc-sec{display:flex;flex-direction:column;gap:6px;margin-top:6px}.doc-sec h3{font-size:15px;border-bottom:1px solid var(--line);padding-bottom:6px}.doc ul{margin:4px 0;padding-left:20px}.doc p{margin:0}
.swot{display:grid;grid-template-columns:1fr 1fr;gap:8px}.swot>div{border:1px solid var(--line);border-radius:8px;padding:10px;background:var(--soft)}.swot>div:nth-child(1){border-top:3px solid #5E9E6A}.swot>div:nth-child(2){border-top:3px solid #D9663A}.swot>div:nth-child(3){border-top:3px solid var(--gold)}.swot>div:nth-child(4){border-top:3px solid #7A2418}
.road{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px}.bar{display:grid;grid-template-columns:1fr 46px;gap:2px 8px;align-items:center;font-size:13px;margin:4px 0}.bar i{grid-column:1;height:8px;border-radius:4px;background:linear-gradient(90deg,var(--gold),var(--champ))}.bar b{grid-row:1/3;grid-column:2;text-align:right}
.doc-link{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border:1px solid var(--line);border-radius:8px;text-decoration:none;color:var(--ink);background:#fff;margin-top:6px}.doc-link:hover{border-color:var(--gold)}.doc-link span{font-size:12px;color:var(--stone)}
.boards{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}.board{border:1px solid var(--line);border-radius:10px;overflow:hidden;background:#fff;display:flex;flex-direction:column}
.board-pal{display:flex;height:120px}.board-pal>div{flex:1;display:flex;align-items:flex-end;padding:8px;min-width:0}.board-pal span{font-size:11px;line-height:1.3;overflow:hidden}.board-b{padding:14px;display:flex;flex-direction:column;gap:8px}.board-b p{margin:0}
.type-spec{border-radius:6px;padding:14px;display:flex;flex-direction:column;gap:4px}.ts-h{font-family:Poppins,sans-serif;font-size:28px;font-weight:600;line-height:1.1}.chips{display:flex;flex-wrap:wrap;gap:6px}
.prompt{display:flex;gap:8px;align-items:flex-start;margin-top:6px}.prompt code,.prompt-t{flex:1;display:block;white-space:pre-wrap;background:var(--soft);border:1px solid var(--line);border-radius:6px;padding:10px;font-size:13px;word-break:break-word}
.prompt-card{border:1px solid var(--line);border-radius:8px;padding:12px;display:flex;flex-direction:column;gap:8px;margin-top:10px}
.set-g{margin-bottom:18px}.set-g h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--stone);margin:0 0 8px}.set-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
.set-c{display:flex;gap:12px;align-items:flex-start;padding:14px;border:1px solid var(--line);border-radius:14px;background:#fff;text-decoration:none;color:var(--ink);min-width:0;transition:border-color .15s,transform .15s}.set-c:hover{border-color:var(--gold);transform:translateY(-1px)}.set-c b{display:block}.set-c small{display:block;color:var(--stone);font-size:12.5px;margin-top:2px}.set-e{font-size:24px;line-height:1}
.steps3{list-style:none;margin:0 0 12px;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px}.steps3 li{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:#FBF9F4}.steps3 b{display:block;font-size:14px}.steps3 small{color:var(--stone);font-size:12.5px}
.qc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}.qc-card{margin:0;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column;min-width:0}.qc-card img,.qc-ph{width:100%;aspect-ratio:4/5;object-fit:cover;display:block;background:#F3EFE6}.qc-ph{display:grid;place-items:center;font-size:32px}
.qc-card figcaption{padding:8px 10px;display:flex;flex-direction:column;gap:4px;font-size:13px}.qc-card figcaption small{color:var(--stone);font-size:12px}.qc-card .btn{align-self:flex-start;margin-top:2px}
details.card>summary{cursor:pointer;list-style:none}details.card>summary::-webkit-details-marker{display:none}details.card>summary::before{content:'▸ ';color:var(--gold)}details.card[open]>summary::before{content:'▾ '}
.qc-badge{display:block;font-size:11px;margin-top:4px}
.pick{display:flex;flex-direction:column;gap:6px;max-height:420px;overflow:auto}.pick-i{border:1px solid var(--line);border-radius:8px;padding:10px 12px;align-items:flex-start;background:#fff}.pick-i small{display:block;color:var(--stone);font-weight:400}.pick-i:has(input:checked){border-color:var(--gold);background:#FBF6EA}
.stars{display:inline-flex;flex-direction:row-reverse;justify-content:flex-end;gap:2px}.stars input{position:absolute;opacity:0;width:1px;height:1px}.stars label{font-size:30px;color:#D9D2C3;cursor:pointer;line-height:1;padding:2px}.stars input:checked~label,.stars label:hover,.stars label:hover~label{color:var(--gold)}.stars input:focus-visible+label{outline:2px solid var(--gold)}
@media (max-width:900px){.pipe{grid-template-columns:repeat(8,minmax(150px,1fr));overflow-x:auto;scroll-snap-type:x mandatory}}
@media (max-width:600px){.wrap{padding:14px;gap:14px}.hero{padding:18px;border-radius:8px}.app .hero h1{font-size:22px}.hero-kpi{grid-template-columns:repeat(2,1fr)}.hero-kpi>div:last-child:nth-child(odd){grid-column:span 2}
.grid2,.grid3,.boards,.agent-grid{grid-template-columns:minmax(0,1fr)}.swot{grid-template-columns:1fr}.card{padding:16px}.app .card>h2:first-child{margin:-16px -16px 4px;padding:12px 16px}
.sticky-act{position:sticky;bottom:0;z-index:4;background:linear-gradient(180deg,rgba(255,255,255,0),#fff 28%);margin:0 -16px -16px;padding:18px 16px 16px}.sticky-act button{flex:1;min-height:48px}
table.rs tr:first-child{display:none}table.rs,table.rs tbody,table.rs tr,table.rs td{display:block;width:100%}table.rs tr{border-bottom:1px solid var(--line);padding:8px 0}table.rs td{border:0;padding:3px 12px}
table.rs td[data-l]:not([data-l=""])::before{content:attr(data-l);display:block;font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--stone)}.page-head h1{font-size:22px}.next{padding:12px}.next form,.next .btn{width:100%}.next button{width:100%}
.kv{grid-template-columns:repeat(3,1fr)}.board-pal{height:96px}.hero-top form,.hero-top form button{width:100%}}`;

// Türev Performans panel dili (social 0.7): açık yan menü + altın vurgulu etkin öğe, buzlu üst çubuk, yumuşak gölgeli 14px kartlar,
// koyu gradyan 28px kahraman kartlar, segmentli sekmeler. Renkler Arvela marka kılavuzundan (Gold #B08433, Champagne, Night).
// Ayrıca yapay zekânın uzun metinleri için taşma/üst üste binme korumaları (kelime kırma, esnek ızgaralar).
const TUREV_CSS = `.prod-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin-top:12px}.prod{border:1px solid #EFEDE8;border-radius:14px;overflow:hidden;background:#fff;display:flex;flex-direction:column;min-width:0}
.prod-img{aspect-ratio:1/1;background:#F7F7F5;display:grid;place-items:center;font-size:34px}.prod-img img{width:100%;height:100%;object-fit:contain}
.prod-b{padding:10px 12px;display:flex;flex-direction:column;gap:4px;min-width:0;flex:1}.prod-b b{font-size:13px;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.prod-b small{font-size:11.5px;overflow-wrap:anywhere}
.prod-act{margin-top:auto;gap:6px;flex-wrap:wrap}.prod-act form{margin:0}.btn.sm,button.sm{min-height:32px;padding:5px 10px;font-size:12px}
.scan-form{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:end;margin-top:12px}.scan-form label{margin:0;min-width:0}.scan-form button{min-height:44px}.cat-form{display:grid;grid-template-columns:1fr minmax(160px,260px) auto;gap:8px}.cat-form input,.cat-form select{min-width:0}.cat-chips{margin-top:10px}.cat-chips a.tagp{text-decoration:none}.cat-chips a.tagp.on{background:var(--gold);color:#fff;border-color:var(--gold)}
.help-card summary{cursor:pointer;list-style:none}.help-card summary::-webkit-details-marker{display:none}.help-steps{margin:12px 0;padding-left:20px;display:grid;gap:8px}.help-steps li{line-height:1.5}.help-card code{overflow-wrap:anywhere}
.guide-box textarea{min-height:180px;font-size:13px}
@media (max-width:600px){.scan-form{grid-template-columns:1fr}.scan-form button{width:100%}.cat-form{grid-template-columns:1fr auto}.cat-form input{grid-column:1/-1}.cat-chips{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px}.cat-chips a{flex:none}.prod-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.prod-b{padding:8px}}
.app{--paper:#F7F7F5;--line:#ECEAE4;--soft:#FAFAF8;--stone:#6B6B6B;--ink:#1F1F1F;background:linear-gradient(90deg,#fff 247px,#F0F0ED 247px,#F0F0ED 248px,#F7F7F5 248px)}
@media (max-width:900px){.app{background:#F7F7F5}}
body:has(.app){background:#F7F7F5}
.side{background:#fff;color:#1F1F1F;border-right:1px solid #F0F0ED;padding:0 12px 12px;gap:2px}
.side .logo{color:#1F1F1F;margin:0 -12px 8px;padding:18px 22px 16px;border-bottom:1px solid #F0F0ED;font-size:19px}.side .logo span{color:var(--gold);font-weight:600}
.side .nav-h{color:#A3A39E;font-size:10px;letter-spacing:.1em;padding:14px 12px 4px;font-weight:600}
.side a.nav{color:#6B6B6B;border-radius:8px;padding:9px 12px;font-size:14px;font-weight:500;gap:12px;box-shadow:none}
.side a.nav .ic{width:18px;height:18px;color:#8F8F8A}.side a.nav:hover{background:#F7F7F5;color:#1F1F1F}
.side a.nav.on{background:rgba(176,132,51,.1);color:#6B4E12;box-shadow:none}.side a.nav.on .ic{color:var(--gold)}
.side .me{border-top:1px solid #F0F0ED;color:#6B6B6B;margin:6px -12px -12px;padding:12px 22px}.side .me a{font-weight:600;color:#1F1F1F!important}.side .me button{color:var(--gold)}
.top{background:rgba(255,255,255,.85);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-bottom:1px solid #F0F0ED;min-height:56px;padding:8px 32px}
.wrap{padding:24px 32px 56px;gap:20px;margin:0 auto}
.app h1{font-size:24px;font-weight:600;letter-spacing:-.4px;line-height:1.25}.app h2{font-size:16px;font-weight:600}
.page-head{align-items:flex-start;padding-bottom:16px;border-bottom:1px solid var(--line)}.page-head>div:first-child{min-width:0;flex:1 1 320px}.page-head p{font-size:14px}
.app .card,.app .tbl,.app .kpi>div,.app .cal,.app .media-grid figure{border:1px solid #EFEDE8;border-radius:14px;box-shadow:0 2px 8px rgba(0,0,0,.05)}
.app .card{padding:20px}.app .card>h2:first-child,.app .card>h3:first-child{margin:-20px -20px 4px;padding:14px 20px;border-bottom:1px solid #F0F0ED;font-size:15px}
.app :where(button:not(.pv-tab):not(.menu-btn):not(.linkbtn),.btn){border-radius:10px;font-weight:600;padding:9px 16px;min-height:40px}
.app button.gold,.app .btn.gold,.pub button.gold,.pub .btn.gold{background:var(--gold);border-color:var(--gold);color:#fff}
.app button.ghost,.app .btn.ghost{background:#fff;border-color:#E5E5E2;color:#1F1F1F}.app button.ghost:hover,.app .btn.ghost:hover{background:#F7F7F5}
.app input,.app select,.app textarea{border-radius:10px;border-color:#E5E5E2}
.badge{border-radius:999px}.app .kpi>div{padding:18px 20px}.kpi b{font-size:26px;font-weight:700;color:#1F1F1F}
.hero{border-radius:28px;padding:28px;background:radial-gradient(120% 140% at 100% 0%,#4A3812 0%,#141A22 55%,#0B0D12 100%);box-shadow:0 12px 32px -14px rgba(11,13,18,.55)}
.hero .eyebrow{display:inline-flex;align-self:flex-start;align-items:center;gap:6px;background:rgba(255,255,255,.1);border-radius:999px;padding:4px 10px;font-weight:700;letter-spacing:.14em}
.app .hero h1{font-size:28px;font-weight:800;letter-spacing:-.5px}.hero-kpi>div{border-radius:14px}
.seg{display:inline-flex;gap:4px;padding:4px;background:#fff;border:1px solid #E8E6E0;border-radius:16px}.seg a{border-radius:12px;padding:7px 14px;text-decoration:none;color:#6B6B6B;font-weight:600;font-size:13px}.seg a.on{background:var(--gold);color:#fff}
.app .note,.app .err,.app .flash{border-radius:12px}
/* uzun yapay zekâ metinleri: hiçbir kutu taşmasın ya da üst üste binmesin */
.app :where(.card,.mini,.goal,.pillar,.kpi-c,.swot>div,.timeline li,.doc-sec,.board-b,.setup,.feed-i,.pick-i,.agent){overflow-wrap:anywhere;min-width:0}
.app :where(h1,h2,h3,b,strong,p,li,small,span){overflow-wrap:anywhere}
.tagp{white-space:normal;line-height:1.35;text-align:left}
.goals{grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
.goal{display:grid;grid-template-columns:36px minmax(0,1fr);align-items:start;gap:4px 12px;padding:14px;border-radius:14px;border-color:#EFEDE8}
.goal>span{width:36px;height:36px;border-radius:10px;display:grid;place-items:center;background:rgba(176,132,51,.1);font-size:18px;grid-row:span 2}
.goal div b{display:block;font-size:14px;line-height:1.4;font-weight:600}.goal small{display:block;margin-top:4px;font-size:12.5px;line-height:1.45}
.goal-v{grid-column:2;display:block;font-size:13.5px!important;line-height:1.45;font-weight:600;color:#6B4E12;background:#FBF6EA;border-radius:8px;padding:6px 8px;margin-top:6px}
.pillar b,.kpi-c b,.pc-b strong{line-height:1.35}.kpi-ft b{font-size:18px}
.swot ul,.doc ul{padding-left:18px}.timeline li>div{flex:1}
@media (max-width:900px){.top{padding:8px 16px}.wrap{padding:16px 16px 40px}.side.open{box-shadow:0 0 0 100vmax rgba(20,20,20,.35)}}
@media (max-width:600px){.hero{border-radius:22px;padding:20px}.app .hero h1{font-size:22px}.goals{grid-template-columns:minmax(0,1fr)}.app .card{padding:16px}.app .card>h2:first-child{margin:-16px -16px 4px;padding:12px 16px}.page-head{padding-bottom:12px}.seg{display:flex;width:100%;overflow-x:auto}.seg a{flex:1 0 auto;text-align:center}}`;


// Sayfa rehberi, sıradaki adım çubuğu ve test turunda bulunan görünüm düzeltmeleri (social 0.9)
// 0.11: adım adım marka kurulumu, yol haritası, sözlük (yeni başlayan için; 360 px öncelikli)
const SETUP_CSS = `.su-head{display:flex;flex-direction:column;gap:10px;margin-bottom:14px}.su-head .eyebrow{margin:0}
.su-pills{list-style:none;margin:0;padding:2px 2px 6px;display:flex;gap:8px;overflow-x:auto;scrollbar-width:thin}.su-pills li{flex:0 0 auto}
.su-pills a{display:flex;align-items:center;gap:6px;padding:7px 12px 7px 8px;border:1px solid var(--line);border-radius:999px;background:#fff;color:var(--ink);text-decoration:none;font-size:13px;min-height:40px}
.su-pills a span{display:grid;place-items:center;width:26px;height:26px;border-radius:999px;background:#F3EFE6;font-size:14px}.su-pills li.done a span{background:var(--ok-bg);color:var(--ok);font-weight:700}
.su-pills li.cur a{border-color:var(--gold);box-shadow:0 0 0 2px var(--champ-l);font-weight:600}
.su-step{gap:16px!important;padding-bottom:0!important}.su-t{display:flex;gap:14px;align-items:flex-start}.su-t h1{font-size:24px;margin:0;line-height:1.2}.su-t h1 .badge{vertical-align:middle;font-size:11px}
.su-big{flex:none;display:grid;place-items:center;width:56px;height:56px;border-radius:16px;background:linear-gradient(135deg,#FBF3E1,#F1E2BF);font-size:28px}
.su-step label{font-weight:600}.su-step textarea,.su-step input:not([type=checkbox]):not([type=radio]):not([type=color]){font-size:16px}
.su-act{position:sticky;bottom:0;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:4px -20px 0;padding:12px 20px;background:rgba(255,255,255,.96);border-top:1px solid var(--line);border-radius:0 0 14px 14px;backdrop-filter:blur(6px);z-index:2}
.su-act .btn,.su-act button{min-height:46px}.su-act>.gold{margin-left:auto}.su-skip{color:var(--stone);font-weight:600;padding:10px 6px}
.su-logo{display:flex;gap:14px;align-items:center}.su-logo img{width:88px;height:88px;object-fit:contain;background:#EFEBE2;border-radius:14px;padding:8px}.su-ph{display:grid;place-items:center;width:88px;height:88px;border-radius:14px;border:2px dashed var(--line);font-size:34px}
.su-colors,.su-cards{border:0;padding:0;margin:0;min-width:0}.su-colors legend,.su-cards legend{font-weight:600;margin-bottom:8px;padding:0}.su-colors input[type=color]{width:100%;height:46px;padding:2px;border-radius:10px}
.su-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}
.su-card{position:relative;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px;border:1px solid var(--line);border-radius:14px;background:#fff;cursor:pointer;font-weight:500!important;text-align:center}
.su-card input{position:absolute;opacity:0;width:1px;height:1px}.su-card:has(input:checked){border-color:var(--gold);box-shadow:0 0 0 2px var(--champ-l);background:#FFFBF2}.su-card:has(input:focus-visible){outline:2px solid var(--gold);outline-offset:2px}
.su-tones{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}.su-tone{flex-direction:row;align-items:flex-start;text-align:left;gap:12px}.su-tone small{display:block;color:var(--stone);font-weight:400;font-style:italic;margin-top:2px}.su-e{font-size:26px;line-height:1}
.su-count{padding:12px 14px;border-radius:12px;background:var(--warn-bg,#FBF1DC);font-size:15px}.su-count b{font-size:22px}.su-count.ok{background:var(--ok-bg)}
.su-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}.su-thumbs figure{position:relative;margin:0}.su-thumbs img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px;display:block}
.su-del{position:absolute;top:4px;right:4px;width:32px;height:32px;min-height:0;padding:0;border-radius:999px;background:rgba(11,13,18,.7);color:#fff;border:0;font-size:14px}
.su-more summary{cursor:pointer;color:var(--stone);font-weight:600;padding:6px 0}.su-more[open]{display:flex;flex-direction:column;gap:12px}
.su-acc{list-style:none;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:8px}.su-acc li{padding:6px 12px;border-radius:999px;background:var(--ok-bg);font-size:14px}
.su-sum{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}.su-sum li{display:flex;align-items:center;gap:12px;padding:10px 12px;border:1px solid var(--line);border-radius:12px}.su-sum li>div{flex:1;min-width:0}.su-sum small{display:block;color:var(--stone)}.su-sum li.bad{border-color:#F0C9BD;background:#FFF7F4}
.journey{list-style:none;margin:0 0 16px;padding:0;display:flex;flex-direction:column;gap:0;position:relative}
.journey li{position:relative;display:flex;gap:14px;align-items:center;padding:14px 16px;margin-left:20px;border:1px solid var(--line);border-radius:16px;background:#fff;margin-bottom:12px}
.journey li::before{content:'';position:absolute;left:-21px;top:-13px;bottom:-13px;width:2px;background:var(--line)}.journey li:first-child::before{top:50%}.journey li:last-child::before{bottom:50%}
.j-n{flex:none;display:grid;place-items:center;width:46px;height:46px;border-radius:999px;background:#F3EFE6;font-size:22px;margin-left:-40px;border:3px solid #fff;box-shadow:0 0 0 1px var(--line)}
.journey li.j-ok .j-n{background:var(--ok-bg);color:var(--ok);font-weight:700}.journey li.cur{border-color:var(--gold);box-shadow:0 0 0 3px var(--champ-l)}.journey li.cur .j-n{background:linear-gradient(135deg,var(--champ),var(--gold));box-shadow:0 0 0 1px var(--gold)}
.journey li.j-no:not(.cur){opacity:.72}.j-b{flex:1;min-width:0}.j-b small{color:var(--stone);font-size:12px}.j-b b{display:block;font-family:Poppins,sans-serif;font-size:17px}.j-b p{margin:2px 0 4px;color:#4A4F57;font-size:14px}
.gloss{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px 20px}.gloss dt{font-weight:700;font-family:Poppins,sans-serif}.gloss dd{margin:2px 0 0;color:#4A4F57}
@media (max-width:600px){.su-t h1{font-size:20px}.su-big{width:46px;height:46px;font-size:24px}.su-act{margin:4px -16px 0;padding:10px 16px}.su-act>.gold{flex:1}.su-skip{order:3;flex-basis:100%;text-align:center;padding:2px}
.journey li{flex-wrap:wrap;padding:12px}.journey li .btn{width:100%;text-align:center}}`;
const GUIDE_CSS = `.as-admin{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;border-color:#B08433!important}.as-admin span{flex:1 1 260px}.as-admin form{margin-left:auto}
.help-btn{display:inline-flex;align-items:center;gap:8px;background:#fff!important;color:#6B4E12!important;border:1px solid #E8DCC2!important;border-radius:999px!important;padding:6px 12px 6px 6px!important;min-height:36px!important;font-weight:600;font-size:13px}
.help-btn>span:first-child{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--gold);color:#fff;font-weight:700}.help-btn:hover{background:#FBF6EA!important}
.nextbar{display:flex;align-items:center;gap:12px;padding:10px 12px 10px 14px;border-radius:14px;background:linear-gradient(90deg,#FBF4E4,#fff);border:1px solid #EADFC9;box-shadow:0 2px 8px rgba(176,132,51,.08)}
.nextbar .nb-e{font-size:22px;flex:none}.nextbar .nb-t{flex:1;min-width:0;font-size:14px;line-height:1.4}.nextbar .nb-t b{display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#7A5A1E}.nextbar .btn{flex:none;white-space:nowrap}
.nextbar.here{background:#F4F8F2;border-color:#D7E6D1}.nextbar.here .nb-t b{color:#2F6B3A}.nextbar.done{background:#F4F8F2;border-color:#D7E6D1}
dialog.guide{width:min(560px,calc(100vw - 24px));max-height:calc(100vh - 32px);overflow:auto;border:0;border-radius:22px;padding:22px 22px 18px;box-shadow:0 30px 80px -20px rgba(11,13,18,.5);color:var(--ink)}
dialog.guide::backdrop{background:rgba(11,13,18,.45);-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
.g-x{position:absolute;top:12px;right:14px}.g-x button{font-size:18px;text-decoration:none!important;color:var(--stone)!important}
.g-h{display:flex;gap:14px;align-items:center;padding-right:24px}.g-e{flex:none;width:52px;height:52px;border-radius:16px;display:grid;place-items:center;font-size:28px;background:linear-gradient(135deg,#FBF4E4,#F3E6CC)}
.g-k{margin:0;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7A5A1E;font-weight:700}.guide h2{font-size:20px;margin:2px 0 0;outline:0}.g-d{margin:12px 0 6px;color:var(--stone);font-size:14.5px;line-height:1.55}
.g-s{counter-reset:g;list-style:none;margin:10px 0;padding:0;display:flex;flex-direction:column;gap:8px}.g-s li{counter-increment:g;display:grid;grid-template-columns:28px 1fr;gap:10px;font-size:14px;line-height:1.5}
.g-s li::before{content:counter(g);width:26px;height:26px;border-radius:50%;display:grid;place-items:center;background:#141A22;color:#fff;font-size:12px;font-weight:700}
.g-tip{margin:6px 0 0;padding:10px 12px;border-radius:12px;background:#FAFAF8;border:1px solid var(--line);font-size:13.5px}
.g-flow{margin-top:10px;border:1px solid var(--line);border-radius:12px;padding:10px 12px}.g-flow summary{cursor:pointer;font-weight:600;font-size:14px}.g-flow ol{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:6px}
.g-flow li{display:grid;grid-template-columns:26px 1fr;gap:8px;align-items:start;font-size:13px}.g-flow li span{font-size:18px}.g-flow small{display:block;color:var(--stone)}.g-flow a{color:var(--ink);text-decoration:none}
.g-next{margin-top:14px;padding:12px 14px;border-radius:14px;background:linear-gradient(90deg,#FBF4E4,#fff);border:1px solid #EADFC9;display:flex;flex-direction:column;gap:6px;align-items:flex-start}.g-next small{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#7A5A1E;font-weight:700}.g-next p{margin:0;font-size:14px}
.g-f{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-top:14px}.g-f label{font-size:12.5px;color:var(--stone);font-weight:500}
input[type=color]{height:44px;padding:4px;cursor:pointer;min-width:64px}input[type=color]::-webkit-color-swatch-wrapper{padding:0}input[type=color]::-webkit-color-swatch{border:0;border-radius:6px}
.pipe li{padding-right:22px}.top .add-post{white-space:nowrap}.bulk{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#fff}.bulk select{width:auto}
.card>.badge{align-self:flex-start}.new-brand input{width:240px;max-width:100%}.danger-zone{border-color:#F0C9BD!important}@media (hover:none){.dnd-hint{display:none}}.danger-zone h2{color:var(--bad)}
@media (max-width:900px){.top .grow{display:none}.top select{min-width:0;flex:1 1 auto}.top form.row{flex:1 1 auto;min-width:0}.help-btn .help-t{display:none}.help-btn{padding:6px!important}}
@media (max-width:600px){.top{gap:8px}.top .add-post span{display:none}.top .add-post{min-width:40px;padding:8px 12px!important;font-size:18px}.nextbar{flex-wrap:wrap}.nextbar .btn{width:100%}dialog.guide{padding:18px 16px 14px;border-radius:18px}.g-f form,.g-f button{width:100%}}`;

export const CSS = `
:root{--night:#0B0D12;--ink:#141A22;--graphite:#2A2F38;--gold:#B08433;--champ:#E2BE7A;--champ-l:#F3E6CC;--stone:#6B6558;--paper:#F7F4EE;--line:#DDD7CA;--surf:#fff;--soft:#FBF9F5;--muted-d:#A3ABB8;--ok:#24502B;--ok-bg:#E3EFE4;--warn:#6B4A0F;--warn-bg:#F7E9CF;--bad:#7A2418;--bad-bg:#F6E1DE}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:Inter,system-ui,sans-serif;background:var(--paper);color:var(--ink);font-size:15px;line-height:1.5}
a{color:#7A5A1E}h1,h2,h3{font-family:Poppins,Inter,sans-serif;font-weight:500;margin:0;letter-spacing:-.2px}h1{font-size:30px;line-height:1.15}h2{font-size:20px}h3{font-size:16px}
.ic{width:20px;height:20px;flex:none}
.app{display:grid;grid-template-columns:248px 1fr;min-height:100vh}
.side{background:var(--night);color:#fff;padding:20px 14px;display:flex;flex-direction:column;gap:6px;position:sticky;top:0;height:100vh}
.side .logo{display:flex;align-items:baseline;gap:8px;padding:6px 10px 18px;color:#fff;text-decoration:none;font-family:Poppins,sans-serif;font-size:21px;font-weight:500}
.side .logo span{font-size:11px;letter-spacing:2px;color:var(--champ)}
.side a.nav{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:10px;color:#D8DCE3;text-decoration:none;font-weight:500}
.side a.nav:hover{background:#1A1E26;color:#fff}.side a.nav.on{background:var(--graphite);color:#fff;box-shadow:inset 3px 0 0 var(--champ)}
.side .grow{flex:1}.side .me{font-size:13px;color:var(--muted-d);padding:10px 12px;border-top:1px solid #20242C}
.side .me form{display:inline}.side .me button{background:none;border:0;color:var(--champ);padding:0;cursor:pointer;font:inherit}
.main{min-width:0;display:flex;flex-direction:column}
.top{display:flex;align-items:center;gap:12px;padding:14px 28px;border-bottom:1px solid var(--line);background:var(--paper);position:sticky;top:0;z-index:5}
.top .grow{flex:1}.top select{min-width:200px}
.menu-btn{display:none;background:none;border:0;padding:6px;color:var(--ink)}
.wrap{padding:28px;max-width:1280px;width:100%;display:flex;flex-direction:column;gap:20px}
.page-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap}
.page-head p{margin:4px 0 0;color:var(--stone)}
.card{background:var(--surf);border:1px solid var(--line);border-radius:16px;padding:20px;display:flex;flex-direction:column;gap:12px}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px}
.grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}.row>label{flex:1;min-width:180px}
.stack{display:flex;flex-direction:column;gap:12px}
label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600;color:var(--stone)}
label.chk{flex-direction:row;align-items:center;gap:8px;font-weight:500;color:var(--ink);font-size:14px}
input,select,textarea{font:inherit;font-size:15px;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:8px;padding:10px 12px;width:100%}
input[type=checkbox],input[type=radio]{width:auto}textarea{resize:vertical}
input:focus,select:focus,textarea:focus,button:focus-visible,a:focus-visible{outline:2px solid var(--gold);outline-offset:1px}
button,.btn{font:inherit;font-weight:600;font-size:14px;border-radius:8px;padding:10px 16px;border:1px solid var(--ink);background:var(--ink);color:#fff;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:8px;justify-content:center}
button.ghost,.btn.ghost{background:transparent;color:var(--ink);border-color:var(--line)}button.gold,.btn.gold{background:var(--champ);border-color:var(--champ);color:var(--night)}
button.danger{background:transparent;color:var(--bad);border-color:#E2B1A9}button:disabled{opacity:.5;cursor:not-allowed}
.badge{display:inline-block;font-size:12px;font-weight:600;padding:2px 10px;border-radius:999px;background:#EEE9DF;color:#4A4538;white-space:nowrap}
.badge.ok{background:var(--ok-bg);color:var(--ok)}.badge.warn{background:var(--warn-bg);color:var(--warn)}.badge.bad{background:var(--bad-bg);color:var(--bad)}.badge.gold{background:var(--champ-l);color:#6B4A0F}
.muted{color:var(--stone)}.err{background:var(--bad-bg);color:var(--bad);padding:12px 14px;border-radius:10px}.flash{background:var(--ok-bg);color:var(--ok);padding:12px 14px;border-radius:10px}
.note{background:var(--champ-l);padding:12px 14px;border-radius:10px;color:#4A3A16}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #ECE6DA;vertical-align:top}th{font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:var(--stone);font-weight:600}
.tbl{overflow-x:auto;background:#fff;border:1px solid var(--line);border-radius:16px}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}.kpi>div{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px}
.kpi b{display:block;font-family:Poppins,sans-serif;font-size:26px;font-weight:500}.kpi span{font-size:13px;color:var(--stone)}
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#fff}
.cal .dow{padding:8px 10px;font-size:12px;font-weight:600;color:var(--stone);background:var(--soft);border-bottom:1px solid var(--line)}
.cal .day{min-height:128px;padding:8px;border-right:1px solid #ECE6DA;border-bottom:1px solid #ECE6DA;display:flex;flex-direction:column;gap:6px}
.cal .day:nth-child(7n){border-right:0}.cal .day.out{background:#FAF8F3;color:#766F60}.cal .day.today .n{background:var(--ink);color:#fff;border-radius:999px;padding:0 7px}
.cal .n{font-size:13px;font-weight:600;align-self:flex-start}.cal .add{font-size:12px;color:var(--stone);text-decoration:none;margin-top:auto;opacity:.6}.cal .day:hover .add{opacity:1}
.chipp{display:block;font-size:12.5px;line-height:1.35;padding:6px 8px;border-radius:8px;background:var(--soft);border:1px solid #ECE6DA;color:var(--ink);text-decoration:none;border-left:3px solid #C9C1B0;overflow:hidden}
.chipp.onay{border-left-color:#D69A2D}.chipp.onaylandi{border-left-color:#5E9E6A}.chipp.paylasildi{border-left-color:#2F6B3A;background:#F1F7F1}.chipp.duzeltme{border-left-color:#D9663A}.chipp.fikir{border-style:dashed}
.chipp small{display:block;color:var(--stone)}
.plat{display:inline-block;font-size:11px;font-weight:600;padding:1px 6px;border-radius:6px;background:#EEE9DF;color:#4A4538;margin-right:3px}
.thumbs{display:flex;gap:8px;flex-wrap:wrap}.thumbs img{width:96px;height:96px;object-fit:cover;border-radius:10px;border:1px solid var(--line)}
.media-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}.media-grid figure{margin:0;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden}
.media-grid img{width:100%;aspect-ratio:1;object-fit:cover;display:block}.media-grid figcaption{padding:6px 8px;font-size:12px;color:var(--stone);display:flex;justify-content:space-between;gap:6px}
.tpl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}.tpl-grid label{flex-direction:row;align-items:center;gap:8px;border:1px solid var(--line);border-radius:12px;padding:12px;background:#fff;cursor:pointer;color:var(--ink);font-weight:500;font-size:14px}.tpl-grid input{margin:0}
.tpl-grid label:has(input:checked){border-color:var(--gold);box-shadow:0 0 0 2px var(--champ-l)}
.preview{background:#E9E4D8;border-radius:16px;padding:16px;display:flex;justify-content:center}.preview img{max-width:100%;max-height:560px}.preview svg{height:auto;max-width:100%}.preview img,.preview svg{border-radius:8px;box-shadow:0 1px 0 #0001}
.count{font-size:12px;color:var(--stone)}.count.over{color:var(--bad);font-weight:600}
.swatch{display:inline-block;width:18px;height:18px;border-radius:5px;border:1px solid #0002;vertical-align:middle}
@media print{.side,.top,.no-print,.menu-btn{display:none!important}.app{display:block}.wrap{padding:0}.card{break-inside:avoid;box-shadow:none}body{background:#fff}}
.av{border-radius:50%;object-fit:cover;flex:none;display:inline-grid;place-items:center;background:var(--graphite);color:#fff;font-size:11px;font-weight:600;vertical-align:middle}
.av-instagram{background:#C13584}.av-facebook{background:#1877F2}.av-linkedin{background:#0A66C2}.av-tiktok{background:#111}.av-x{background:#111}.av-youtube{background:#E00}.av-gbp{background:#34A853}.av-pinterest{background:#BD081C}
.chan-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}.chan{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}.chan-b{display:flex;flex-direction:column;gap:4px;flex:1;min-width:160px}
.chan-pick{display:flex;align-items:center;gap:12px;border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:#fff}
.chan-sel{border:0;padding:0;margin:0}.chan-sel legend{font-size:13px;font-weight:600;color:var(--stone);margin-bottom:6px}.chan-chips{display:flex;flex-wrap:wrap;gap:8px}
.chan-chip{display:flex;flex-direction:row;align-items:center;gap:8px;border:1px solid var(--line);border-radius:999px;padding:4px 12px 4px 4px;background:#fff;cursor:pointer;color:var(--ink);font-weight:500;font-size:14px;opacity:.55}
.chan-chip:has(input:checked){opacity:1;border-color:var(--gold);box-shadow:0 0 0 2px #B0843333}.chan-chip input{position:absolute;opacity:0;width:1px;height:1px}.chan-chip small{display:block;color:var(--stone);font-weight:400;font-size:11px}.chan-chip.manual{border-style:dashed}
.chip-av{display:inline-flex;gap:2px;margin-right:4px;vertical-align:middle}.chipp[draggable=true]{cursor:grab}.chipp.dragging{opacity:.4}.drop{outline:2px dashed var(--gold);outline-offset:-2px;background:#FBF6EA}
.tagp{display:inline-block;border:1px solid var(--gold);border-radius:999px;padding:1px 9px;font-size:12px;color:var(--ink);text-decoration:none;background:#fff}.tagp.on{background:var(--champ)}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:10px;overflow:hidden}.seg a{padding:8px 14px;text-decoration:none;color:var(--ink);font-weight:500;background:#fff}.seg a.on{background:var(--night);color:#fff}
.cal-filter{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 12px}.cal-filter>a:not(.tagp){display:inline-flex;align-items:center;border-radius:999px;padding:3px;border:2px solid transparent;text-decoration:none;color:var(--ink);font-size:13px}.cal-filter>a.on:not(.tagp){border-color:var(--gold)}.cal-filter>a:first-child{padding:4px 10px;background:#fff;border:1px solid var(--line)}.cal-filter>a:first-child.on{background:var(--night);color:#fff}.cal-filter .sep{width:1px;height:22px;background:var(--line);margin:0 4px}
.wk{display:grid;grid-template-columns:56px repeat(7,minmax(110px,1fr));border:1px solid var(--line);border-radius:14px;overflow:auto;background:#fff}.wk-h{position:sticky;top:0;background:#FBF9F4;padding:8px;font-weight:600;font-size:13px;border-bottom:1px solid var(--line);z-index:1}.wk-h.today{color:var(--gold)}
.wk-t{font-size:11px;color:var(--stone);padding:4px 6px;border-top:1px solid #F0EBE1}.wk-c{min-height:44px;border-top:1px solid #F0EBE1;border-left:1px solid #F0EBE1;padding:3px;display:flex;flex-direction:column;gap:3px}.wk-c .add{opacity:0;font-size:12px;color:var(--stone);text-decoration:none}.wk-c:hover .add{opacity:1}
.pv-tabs{display:flex;gap:6px;margin-bottom:10px}.pv-tab{border:1px solid var(--line);background:#fff;border-radius:999px;padding:4px 12px;font-size:13px;cursor:pointer;color:var(--ink)}.pv-tab.on{background:var(--night);color:#fff;border-color:var(--night)}
.pv{border:1px solid var(--line);border-radius:12px;background:#fff;overflow:hidden;max-width:420px}.pv-h{display:flex;gap:10px;align-items:center;padding:10px 12px}.pv-h small{display:block;color:var(--stone);font-size:12px}
.pv-img{display:block;width:100%;aspect-ratio:1/1;object-fit:cover;background:#EFE9DD}.pv-empty{display:grid;place-items:center;color:var(--stone);font-size:13px}.pv-t{margin:0;padding:10px 12px;white-space:pre-wrap;font-size:14px;line-height:1.5}
.pv-linkedin .pv-img,.pv-facebook .pv-img{aspect-ratio:auto;max-height:420px}
.pub-top{background:var(--night);color:#fff;padding:16px 24px;font-family:Poppins,sans-serif;font-size:20px}.pub-top small{font-size:11px;letter-spacing:2px;color:var(--champ)}.pub{max-width:760px;margin:0 auto;padding:28px 18px}
.auth{min-height:100vh;display:grid;grid-template-columns:1fr 1fr}.auth .art{background:var(--night);color:#fff;padding:56px;display:flex;flex-direction:column;justify-content:space-between}
.auth .art h1{font-size:44px;line-height:1.1;max-width:520px}.auth .art p{color:var(--muted-d);font-size:17px;max-width:480px}.auth .art .gold{color:var(--champ)}
.auth .form{display:flex;align-items:center;justify-content:center;padding:40px}.auth .form>div{width:100%;max-width:400px;display:flex;flex-direction:column;gap:16px}
.steps{display:flex;flex-direction:column;gap:10px;counter-reset:s}.steps>div{display:flex;gap:12px;align-items:flex-start}
.steps>div::before{counter-increment:s;content:counter(s);flex:none;width:26px;height:26px;border-radius:999px;background:var(--champ-l);color:#6B4A0F;font-weight:700;font-size:13px;display:grid;place-items:center}
.steps>div.done::before{content:'✓';background:var(--ok-bg);color:var(--ok)}
@media (max-width:900px){.app{grid-template-columns:1fr}.side{position:fixed;inset:0 auto 0 0;width:270px;transform:translateX(-100%);transition:transform .2s;z-index:30}
.side.open{transform:none}.menu-btn{display:inline-flex}.wrap{padding:18px}.top{padding:12px 16px}.auth{grid-template-columns:1fr}.auth .art{padding:32px}.auth .art h1{font-size:32px}
.cal{display:flex;flex-direction:column}.cal .dow{display:none}.cal .day{min-height:0;border-right:0}.cal .day.out{display:none}.cal .day:not(:has(.chipp)) .add{display:none}.cal .day:not(:has(.chipp)):not(.today){display:none}}
${TABLER_CSS}
${AGENCY_CSS}
${TUREV_CSS}
${GUIDE_CSS}
${SETUP_CSS}
${LANDING_CSS}`;

export function layout(ctx, title, body, active = '') {
  const u = ctx.user; const ws = ctx.ws;
  // 0.13: menü sadeleşti (24 → en çok 15 öğe); seyrek kullanılan sayfalar "Ayarlar" merkezinde (her sayfa yerinde, adresler değişmedi)
  const ag = ctx.admin && u.role !== 'approver';
  const nav = [['/baslangic', 'yol', 'Yol haritası'], ['/', 'bugun', 'Bugün'],
    [null, 'Markam'], ...(u.role !== 'approver' ? [['/marka-kurulum', 'kur', 'Marka kurulumu']] : []), ...(ag ? [['/dna', 'dna', 'Marka DNA']] : []), ['/medya', 'medya', 'Logo ve görseller'], ...(ag ? [['/urunler', 'urun', 'Ürünler']] : []),
    [null, 'İçerik'], ...(ag ? [['/ajans', 'ajans', 'Ajans merkezi']] : []), ['/takvim', 'takvim', 'Takvim'], ['/gonderiler', 'gonderi', 'Gönderiler'], ...(ag ? [['/istem', 'istem', 'Görsel stüdyosu']] : []), ...(!ag && u.role !== 'approver' ? [['/planla', 'yz', 'Aylık plan']] : []),
    [null, 'Yayın ve sonuçlar'], ['/kanallar', 'kanal', 'Sosyal hesaplar'], ['/analitik', 'analitik', 'Sonuçlar'],
    [null, 'Diğer'], ['/ayarlar', 'ayar', 'Ayarlar'], ...(ctx.admin ? [['/yonetim', 'yonetim', 'Yönetim']] : [])];
  const on = SETTINGS_PATHS.has(active) ? '/ayarlar' : active;
  const brands = ctx.brands || [];
  const sw = brands.length > 1 ? `<form method="post" action="/marka-sec" class="row" style="align-items:center">${csrf(ctx)}<select name="brand_id" aria-label="Marka" data-autosubmit>${brands.map(b => `<option value="${b.id}"${b.id === ctx.brand?.id ? ' selected' : ''}>${esc(b.name)}</option>`).join('')}</select><noscript><button class="ghost">Seç</button></noscript></form>`
    : ctx.brand ? `<strong>${esc(ctx.brand.name)}</strong>` : '';
  const banner = ctx.home ? `<div class="note as-admin"><span>🔁 <strong>${esc(ws.name)}</strong> çalışma alanını yönetici olarak yönetiyorsunuz. Yaptığınız her değişiklik bu müşterinin hesabına işlenir.</span><form method="post" action="/yonetim/don">${csrf(ctx)}<button class="ghost">Kendi alanıma dön</button></form></div>`
    : ctx.admin ? '' : ws && !ctx.lim?.usable ? `<div class="err">Hesabınız salt okunur durumda (${ws.status === 'askida' ? 'askıya alındı' : 'deneme süresi bitti'}). Devam etmek için <a href="/paket">paketinizi seçin</a>.</div>`
    : ws?.status === 'deneme' ? `<div class="note">Deneme sürümü: ${esc(String(Math.max(0, Math.ceil((new Date(ws.trial_ends) - new Date()) / 864e5) + 1)))} gün kaldı. <a href="/paket">Paket seç</a></div>` : '';
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Arvela Social</title>
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><script src="/app.js" defer></script></head><body>
<div class="app"><nav class="side" id="side" aria-label="Ana menü"><a class="logo" href="/">Arvela <span>SOCIAL</span></a>
${nav.map(([href, ic, label]) => href === null ? `<div class="nav-h">${esc(ic)}</div>` : `<a class="nav${on === href ? ' on' : ''}" href="${href}">${icon(ic)}${label}</a>`).join('')}
<div class="grow"></div><div class="me"><a href="/hesabim" style="color:inherit">${esc(u.name)}</a><br>${esc(ws?.name || '')} · <form method="post" action="/cikis">${csrf(ctx)}<button>Çıkış</button></form></div></nav>
<div class="main"><header class="top"><button class="menu-btn" data-menu aria-label="Menüyü aç">${icon('menu')}</button>${sw}<span class="grow"></span>
${guideBtn(ctx)}${u.role !== 'approver' ? '<a class="btn gold add-post" href="/gonderi/yeni" aria-label="Yeni gönderi">+<span> Gönderi</span></a>' : ''}</header><main class="wrap">${banner}${nextBar(ctx)}${body}</main></div></div>${guideDialog(ctx)}</body></html>`;
}

// ---------- Sayfa rehberi (0.9) ----------
const pathOf = (ctx) => ctx.url?.pathname || '/';
const guideOf = (ctx) => { const k = guideKey(pathOf(ctx)); const g = k && GUIDES[k]; return g && (!g.agency || ctx.admin) ? { k, g } : null; };
const guideBtn = (ctx) => guideOf(ctx) ? '<button type="button" class="help-btn" data-guide-open aria-haspopup="dialog" aria-controls="guide" title="Bu sayfa nasıl kullanılır"><span aria-hidden="true">?</span><span class="help-t">Nasıl kullanılır</span></button>' : '';
const samePage = (ctx, href) => { const [p, qs] = String(href).split('#')[0].split('?'); return p === pathOf(ctx) && (!qs || (ctx.url?.search || '').includes(qs)); };
// Sürekli yönlendirme: seçili markanın sıradaki işi (marka durumu ctx.flow'da; sunucu GET sayfalarında doldurur)
function nextBar(ctx) {
  if (!ctx.flow || ctx.user?.role === 'approver' || pathOf(ctx) === '/marka-kurulum') return ''; // kurulum kendi adımlarıyla yönlendirir
  const n = flowNext(ctx.flow, { admin: ctx.admin }); if (samePage(ctx, n.href) && !n.done) return `<div class="nextbar here"><span class="nb-e" aria-hidden="true">${n.e}</span><span class="nb-t"><b>Şu an buradasınız</b> ${esc(n.text)}</span></div>`;
  return `<div class="nextbar${n.done ? ' done' : ''}"><span class="nb-e" aria-hidden="true">${n.e}</span><span class="nb-t"><b>Sıradaki adım</b> ${esc(n.text)}</span><a class="btn gold sm" href="${esc(n.href)}">${esc(n.label)} →</a></div>`;
}
function guideDialog(ctx) {
  const x = guideOf(ctx); if (!x) return ''; const { k, g } = x;
  const n = ctx.flow && ctx.user?.role !== 'approver' ? flowNext(ctx.flow, { admin: ctx.admin }) : null;
  const nx = n && !n.done && !samePage(ctx, n.href) ? [n.href, n.label, n.text] : g.n && !samePage(ctx, g.n[0]) ? [g.n[0], g.n[1], ''] : null;
  const flow = g.flow && ctx.admin ? `<details class="g-flow"${k === 'ajans' ? ' open' : ''}><summary>🗺️ Büyük resim: ajans süreci 8 adım</summary><ol>${FLOW.map(([e, t, d, h]) => `<li><span aria-hidden="true">${e}</span><div><a href="${h}"><b>${esc(t)}</b></a><small>${esc(d)}</small></div></li>`).join('')}</ol></details>` : '';
  return `<dialog class="guide" id="guide" data-guide="${esc(k)}" aria-labelledby="guide-t"><form method="dialog" class="g-x"><button class="linkbtn" aria-label="Kapat">✕</button></form>
<div class="g-h"><span class="g-e" aria-hidden="true">${g.e}</span><div><p class="g-k">Bu sayfa nasıl kullanılır</p><h2 id="guide-t" tabindex="-1" autofocus>${esc(g.t)}</h2></div></div><p class="g-d">${esc(g.d)}</p>
<ol class="g-s">${g.s.map(t => `<li>${esc(t)}</li>`).join('')}</ol>${g.tip ? `<p class="g-tip">💡 ${esc(g.tip)}</p>` : ''}${flow}
${nx ? `<div class="g-next"><small>Sıradaki adım</small>${nx[2] ? `<p>${esc(nx[2])}</p>` : ''}<a class="btn gold" href="${esc(nx[0])}">${esc(nx[1])} →</a></div>` : ''}
<div class="g-f"><label class="chk"><input type="checkbox" data-guide-off> Yeni sayfalarda rehberi kendiliğinden açma</label><form method="dialog"><button class="ghost">Anladım</button></form></div></dialog>`;
}

// Oturumsuz geniş sayfa (müşteri onay bağlantısı)
export function publicPage(title, body) {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · Arvela Social</title>
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><script src="/app.js" defer></script></head><body><header class="pub-top"><span>Arvela <small>SOCIAL</small></span></header><main class="pub stack">${body}</main>
<p class="muted" style="text-align:center;font-size:12px;padding:24px">Arvela Digital &amp; AI · Ek. Büyüt. Yelken aç.</p></body></html>`;
}
export function authPage(title, body, side = '') {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} · Arvela Social</title>
<link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><script src="/app.js" defer></script></head><body><div class="auth">
<div class="art"><a href="/" style="color:#fff;text-decoration:none;font-family:Poppins,sans-serif;font-size:24px">Arvela <span style="font-size:12px;letter-spacing:2px;color:#E2BE7A">SOCIAL</span></a>
${side || `<div><h1>Sosyal medyanız, <span class="gold">markanızın sesiyle</span> kendiliğinden planlansın.</h1><p style="margin-top:16px">Yapay zekâ aylık takviminizi ve metinlerinizi hazırlar, marka şablonlarınızla görselleri üretir; siz onaylar, paylaşırsınız.</p></div>`}
<p style="font-size:13px">Arvela Digital &amp; AI · Ek. Büyüt. Yelken aç.</p></div><div class="form"><div>${body}</div></div></div></body></html>`;
}
