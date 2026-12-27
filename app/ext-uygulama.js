// Arvela OS — telefona kurulum ve anlık bildirim (0.46).
// Bildirim aboneliği o cihazdaki oturuma bağlıdır: çıkış yapılınca ya da erişim kapatılınca kendiliğinden silinir.
import fs from 'node:fs';
import { anahtarUret, aboneMi, gonder } from './web-push.js';
import { t } from './i18n.js';

const CIHAZ_SINIRI = 10;
export async function migrateUygulama({ q }) {
  await q('CREATE TABLE IF NOT EXISTS push_anahtar (id INT PRIMARY KEY CHECK (id=1), genel TEXT NOT NULL, ozel JSONB NOT NULL)');
  await q(`CREATE TABLE IF NOT EXISTS push_abone (id SERIAL PRIMARY KEY, agency_id INT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE, p256dh TEXT NOT NULL, auth TEXT NOT NULL, cihaz TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await q('CREATE TABLE IF NOT EXISTS push_iptal (endpoint TEXT NOT NULL, user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (user_id, endpoint))'); // listeden kapatılan cihaz kendiliğinden yeniden açılmasın
  await q('CREATE INDEX IF NOT EXISTS push_abone_kisi ON push_abone(user_id)');
}
export function cihazAdi(ua = '') {
  const s = /iPhone|iPad/.exec(ua)?.[0] || (/Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'Cihaz');
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ''; return b ? `${s} · ${b}` : s;
}

export const SW_JS = `
self.addEventListener('install',function(){self.skipWaiting();});self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim());});
self.addEventListener('push',function(e){var d={};try{d=e.data.json();}catch(x){}e.waitUntil(self.registration.showNotification(d.baslik||'Arvela OS',{body:d.metin||'',tag:d.tag||undefined,icon:'/simge/192.png',data:{yol:d.yol||'/bildirimler'}}));});
self.addEventListener('notificationclick',function(e){e.notification.close();var u=new URL(e.notification.data&&e.notification.data.yol||'/',self.location.origin);if(u.origin!==self.location.origin)return;
e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(function(l){for(var i=0;i<l.length;i++)if(l[i].visibilityState==='visible'&&'navigate' in l[i])return l[i].focus().then(function(c){return c.navigate(u.href);}).catch(function(){return self.clients.openWindow(u.href);});return self.clients.openWindow(u.href);}));});
`;
// Kurulum düğmesi, bildirim izni ve oturum yenilenince aboneliğin sessizce yeniden bağlanması.
export const UYGULAMA_JS = `
(function(){var D=document,EN=D.documentElement.lang==='en',K='bildirimKisi';function L(a,b){return EN?b:a;}var S=null;try{S=window.localStorage;}catch(e){}
var destek='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;var csrf=D.querySelector('input[name=csrf]');
function post(yol,o){var b=new URLSearchParams(o);b.set('csrf',csrf?csrf.value:'');return fetch(yol,{method:'POST',body:b,credentials:'same-origin'}).then(function(r){if(!r.ok||r.redirected)throw r.status;return r.json();});}
function yaz(s,uid,oto){var j=s.toJSON();return post('/uygulama/abone',{endpoint:j.endpoint,p256dh:j.keys.p256dh,auth:j.keys.auth,uid:uid,oto:oto?'1':''});}
var kisi=S&&S.getItem(K);
if(destek&&kisi&&csrf&&Notification.permission==='granted'&&sessionStorage.getItem(K)!==csrf.value){navigator.serviceWorker.getRegistration('/').then(function(r){return r&&r.pushManager.getSubscription();}).then(function(s){if(s)return yaz(s,kisi,true);}).then(function(){sessionStorage.setItem(K,csrf.value);}).catch(function(e){if(e===409)S.removeItem(K);});}
var kur=D.getElementById('kur');if(kur){var ol=null;var tek=matchMedia('(display-mode: standalone)').matches||navigator.standalone;if(tek){D.getElementById('kurulu').hidden=false;}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();ol=e;kur.hidden=false;});kur.addEventListener('click',function(){if(ol){ol.prompt();ol=null;kur.hidden=true;}});window.addEventListener('appinstalled',function(){D.getElementById('kurulu').hidden=false;});
var ios=/iPhone|iPad/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);var y=D.querySelector('[data-kur="'+(ios?'ios':/Android/.test(navigator.userAgent)?'android':'pc')+'"]');if(y)y.open=true;}
var ac=D.getElementById('bildirim-ac');if(ac){var m=D.getElementById('bildirim-durum');function de(x){m.textContent=x;}
if(!destek){ac.disabled=true;de(L('Bu tarayıcı anlık bildirimi desteklemiyor. iPhone’da önce uygulamayı ana ekrana ekleyip oradan açın.','This browser does not support push notifications. On iPhone, add the app to the Home Screen first and open it from there.'));}
else if(Notification.permission==='denied'){ac.disabled=true;de(L('Bildirim izni kapalı. Tarayıcının site ayarlarından izin verip sayfayı yenileyin.','Notifications are blocked. Allow them in the browser’s site settings and reload.'));}
ac.addEventListener('click',function(){ac.disabled=true;de(L('Açılıyor…','Turning on…'));Notification.requestPermission().then(function(p){if(p!=='granted')throw new Error('izin');return navigator.serviceWorker.register('/sw.js');}).then(function(){return navigator.serviceWorker.ready;}).then(function(r){
var h=atob(ac.dataset.anahtar.replace(/-/g,'+').replace(/_/g,'/')),a=new Uint8Array(h.length);for(var i=0;i<h.length;i++)a[i]=h.charCodeAt(i);return r.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:a});}).then(function(s){return yaz(s,ac.dataset.kisi);}).then(function(){if(S)S.setItem(K,ac.dataset.kisi);location.reload();})
.catch(function(e){ac.disabled=false;de(e&&e.message==='izin'?L('İzin verilmedi. Tarayıcı sorduğunda “İzin ver” deyin.','Permission was not given. Choose “Allow” when the browser asks.'):L('Bildirim açılamadı. Sayfayı yenileyip yeniden deneyin.','Could not turn on notifications. Reload and try again.'));});});}
D.addEventListener('submit',function(e){if(e.target.matches&&e.target.matches('form[data-bildirim-kapat]')&&S)S.removeItem(K);});
})();`;

export function registerUygulama(d) {
  const { route, all, one, q, need, layout, h, csrfField, HttpError, int, redirect, send, audit, fmtDate, APP_URL } = d; const EKIP = ['admin', 'staff', 'freelancer'];
  const sahip = (APP_URL || 'https://os.arveladigital.com').replace(/\/$/, ''); let bellek = null;
  async function anahtar() {
    if (bellek) return bellek; let r = await one('SELECT genel, ozel FROM push_anahtar WHERE id=1');
    if (!r) { const y = anahtarUret(); await q('INSERT INTO push_anahtar (id, genel, ozel) VALUES (1,$1,$2::jsonb) ON CONFLICT (id) DO NOTHING', [y.genel, JSON.stringify(y.ozel)]); r = await one('SELECT genel, ozel FROM push_anahtar WHERE id=1'); }
    return (bellek = r);
  }
  for (const ad of ['192', '512', 'maske-512']) { const g = fs.readFileSync(new URL(`./simge/${ad}.png`, import.meta.url)); route('GET', `/simge/${ad}.png`, async (ctx, res) => { res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=604800' }); res.end(g); }); }
  route('GET', '/sw.js', async (ctx, res) => { res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(SW_JS); });

  // Bir kişinin bütün cihazlarına. Hata bildirimi ya da işlemi durdurmaz; kapanan abonelik silinir.
  async function kisiye(uid, icerik) {
    const l = await all('SELECT a.* FROM push_abone a JOIN sessions s ON s.id=a.session_id AND s.expires_at>now() WHERE a.user_id=$1 LIMIT 20', [uid]); if (!l.length) return 0; const k = await anahtar(); let n = 0;
    await Promise.all(l.map(async (a) => { try { const st = await (d.gonder || gonder)(a, icerik, k, sahip); if (st === 404 || st === 410) await q('DELETE FROM push_abone WHERE id=$1', [a.id]); else if (st >= 200 && st < 300) n++; else console.error('anlık bildirim:', st); } catch (e) { console.error('anlık bildirim:', e.message); } }));
    return n;
  }

  route('GET', '/uygulama', async (ctx, res) => {
    need(ctx, ...EKIP, 'client'); const f = csrfField(ctx); const ekip = EKIP.includes(ctx.user.role);
    const l = ekip ? await all('SELECT id, cihaz, created_at, session_id=$2 bu FROM push_abone WHERE user_id=$1 ORDER BY id DESC', [ctx.user.id, ctx.session.id]) : []; const acik = l.some(x => x.bu);
    const adim = (id, ad, x) => `<details class="add" data-kur="${id}"><summary>${ad}</summary><ol style="margin:8px 0 0;padding-left:20px;line-height:1.7">${x.map(y => `<li>${y}</li>`).join('')}</ol></details>`;
    send(res, 200, layout(ctx, 'Uygulama ve bildirim', `<div class="page-head"><div><h1>Uygulama ve bildirim</h1><p class="muted lead">Arvela OS’i telefonunuza uygulama gibi kurun.</p></div></div>
<section class="card" id="kurulum"><h2>📱 Telefona ya da bilgisayara kurun</h2><p class="flash" id="kurulu" hidden>Uygulama bu cihazda kurulu.</p><p class="muted" style="margin:0">Mağazadan indirme yok; simge ana ekrana gelir, tam ekran açılır.</p><div><button type="button" class="gold" id="kur" hidden>Şimdi kur</button></div>
${adim('ios', 'iPhone ve iPad (Safari)', ['Alttaki <b>Paylaş</b> simgesine dokunun.', '<b>Ana Ekrana Ekle</b> satırını seçin.', '<b>Ekle</b> deyin ve uygulamayı ana ekrandan açın.'])}${adim('android', 'Android (Chrome)', ['Sağ üstteki <b>⋮</b> menüsünü açın.', '<b>Ana ekrana ekle</b> / <b>Uygulamayı yükle</b> satırını seçin.', 'Onaylayın; simge ana ekrana gelir.'])}${adim('pc', 'Bilgisayar (Chrome, Edge)', ['Adres çubuğunun sağındaki kurulum simgesine tıklayın.', 'Onaylayın; Arvela OS ayrı pencerede açılır.'])}</section>
${ekip ? `<section class="card" id="bildirim"><h2>🔔 Anlık bildirim</h2><p class="muted" style="margin:0">Size görev atanınca, sıra size gelince ya da müşteri karar verince uygulama kapalıyken de haber gelir. Bu cihazdan çıkış yaparsanız bildirim de kapanır.</p>
${acik ? `<p style="margin:0">✅ Bu cihazda açık.</p><form method="post" action="/uygulama/dene">${f}<button class="gold">Deneme bildirimi gönder</button></form>` : `<div><button type="button" class="gold" id="bildirim-ac" data-anahtar="${h((await anahtar()).genel)}" data-kisi="${ctx.user.id}">Bu cihazda bildirimi aç</button></div>`}<p class="muted" id="bildirim-durum" role="status" style="margin:0">${{ gitti: 'Deneme gönderildi; birkaç saniye içinde görünür.', gitmedi: 'Deneme gönderilemedi. Bildirimi kapatıp yeniden açın.' }[ctx.url.searchParams.get('d')] || ''}</p>
${l.length ? `<h3>Bildirim açık cihazlar</h3>${l.map(x => `<div class="line"><span class="grow"><strong>${h(x.cihaz || 'Cihaz')}</strong><span class="muted">${fmtDate(x.created_at)}${x.bu ? ' · bu cihaz' : ''}</span></span><form method="post" action="/uygulama/abone/${x.id}/sil"${x.bu ? ' data-bildirim-kapat' : ''}>${f}<button class="ghost" aria-label="${h(t`Bildirimi kapat: ${x.cihaz || ''}`)}">Bildirimi kapat</button></form></div>`).join('')}` : ''}</section>` : f}`, ekip ? '/bildirimler' : '/portal'));
  });
  route('POST', '/uygulama/abone', async (ctx, res) => {
    need(ctx, ...EKIP); const b = ctx.body; if (int(b.uid) !== ctx.user.id) throw new HttpError(409, 'Bu cihazdaki abonelik başka bir kişiye ait.');
    const a = { endpoint: String(b.endpoint || ''), p256dh: String(b.p256dh || ''), auth: String(b.auth || '') }; if (!aboneMi(a)) throw new HttpError(400, 'Bildirim aboneliği geçersiz.');
    if (b.oto === '1') { if (await one('SELECT 1 FROM push_iptal WHERE user_id=$1 AND endpoint=$2', [ctx.user.id, a.endpoint])) throw new HttpError(409, 'Bu cihazda bildirim kapatılmış.'); }
    else await q('DELETE FROM push_iptal WHERE user_id=$1 AND endpoint=$2', [ctx.user.id, a.endpoint]);
    const r = await one(`INSERT INTO push_abone (agency_id, user_id, session_id, endpoint, p256dh, auth, cihaz) VALUES ($1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (endpoint) DO UPDATE SET agency_id=EXCLUDED.agency_id, user_id=EXCLUDED.user_id, session_id=EXCLUDED.session_id, p256dh=EXCLUDED.p256dh, auth=EXCLUDED.auth, cihaz=EXCLUDED.cihaz RETURNING id, (xmax=0) yeni`, [ctx.user.agency_id, ctx.user.id, ctx.session.id, a.endpoint, a.p256dh, a.auth, cihazAdi(ctx.req.headers['user-agent'])]);
    await q('DELETE FROM push_abone WHERE user_id=$1 AND id NOT IN (SELECT id FROM push_abone WHERE user_id=$1 ORDER BY id DESC LIMIT $2)', [ctx.user.id, CIHAZ_SINIRI]);
    if (r?.yeni) await audit(ctx, 'push.on', {}); res.writeHead(200, { 'Content-Type': 'application/json' }); res.end('{"ok":true}');
  });
  route('POST', '/uygulama/abone/:id/sil', async (ctx, res, p) => { need(ctx, ...EKIP); await q('WITH s AS (DELETE FROM push_abone WHERE id=$1 AND user_id=$2 RETURNING endpoint, user_id) INSERT INTO push_iptal (endpoint, user_id) SELECT endpoint, user_id FROM s ON CONFLICT DO NOTHING', [int(p.id), ctx.user.id]); await audit(ctx, 'push.off', {}); redirect(res, '/uygulama'); });
  route('POST', '/uygulama/dene', async (ctx, res) => {
    need(ctx, ...EKIP); const n = await kisiye(ctx.user.id, { baslik: 'Arvela OS', metin: 'Bildirimler bu cihazda çalışıyor ⛵', yol: '/bildirimler', tag: 'deneme' }); redirect(res, `/uygulama?d=${n ? 'gitti' : 'gitmedi'}#bildirim`);
  });
  return { kisiye };
}
