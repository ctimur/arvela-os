// Arvela OS — Ufuk temasının stilleri (0.41). Yalnız Ufuk seçiliyken sayfaya girer; themes.js çağırır.
// Koyu, sinematik: Boğaz fotoğrafı, yelkenliler, üstte altı başlıklı menü, mobilde soldan çekmece.
export const UFUK_AZALT = `*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}@view-transition{navigation:none}`;
export const UFUK_CSS = `
html[data-mode=koyu]:root{--night:#0B0D12;--paper:#0B0D12;--surf:#141A22;--soft:#1A212B;--sand:#1D242E;--chip:#262E39;--line:#262D37;--line2:#222933;--line3:#3A424E;--ink:#F3F1EC;--ink2:#D3D8DE;--stone:#A9B0BA;--stone2:#A9B0BA;--acc-t:#E2BE7A;--btn:#E2BE7A;--btn-t:#141A22;--btn-h:#EDD09A;--track:#262D37;--gold-soft:#231F17;--gold-line:#4A3E22;--ok:#8FD0AC;--ok-t:#8FD0AC;--bad:#F08A70;--bad-t:#F5A692;--r-card:18px;--insp-w:384px}
@view-transition{navigation:auto}
::view-transition-old(root),::view-transition-new(root){animation-duration:.22s}
body{font-size:15.5px;background:#0B0D12;overflow-x:hidden}h1,h2,h3{letter-spacing:-.015em}h1{font-size:42px;line-height:1.1}h2{font-size:20px}
.shell{margin-left:0;position:relative;isolation:isolate}
/* fotoğraf */
.u-sky{position:absolute;left:0;right:0;top:0;height:460px;overflow:hidden;z-index:-1;background:#0B0D12}
.u-sky img{width:100%;height:100%;object-fit:cover;object-position:50% 40%;display:block;animation:u-drift 26s ease-in-out infinite alternate}
.u-sky::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,13,18,.66) 0,rgba(11,13,18,.44) 34%,rgba(11,13,18,.62) 66%,#0B0D12 100%)}
.u-sky.genis{height:760px}.u-sky.genis img{object-position:50% 0}
.u-sky.genis::after{background:linear-gradient(90deg,rgba(11,13,18,.5),rgba(11,13,18,0) 58%),linear-gradient(180deg,rgba(11,13,18,.72) 0,rgba(11,13,18,.34) 26%,rgba(11,13,18,.04) 48%,rgba(11,13,18,.42) 74%,#0B0D12 100%)}
.u-sky.portal::after{background:linear-gradient(90deg,rgba(11,13,18,.78),rgba(11,13,18,.2) 62%),linear-gradient(180deg,rgba(11,13,18,.7) 0,rgba(11,13,18,.2) 45%,rgba(11,13,18,.4) 70%,#0B0D12 100%)}
@keyframes u-drift{from{transform:scale(1)}to{transform:scale(1.06)}}
/* üst menü */
.u-top{position:relative;z-index:20;display:flex;align-items:center;gap:30px;height:88px;padding:0 48px;max-width:1536px;margin:0 auto}
.u-logo{display:block;flex:none;padding:8px 0}.u-logo img{display:block;width:112px;height:auto}
.u-nav{display:flex;gap:30px;min-width:0}.u-nav a{display:inline-flex;align-items:center;min-height:44px;color:#E4E7EB;text-decoration:none;font-weight:500;font-size:15px;border-bottom:2px solid transparent;white-space:nowrap;transition:border-color .2s,color .2s}
.u-nav a:hover{color:#fff;border-color:rgba(226,190,122,.45)}.u-nav a.on{color:#fff;border-color:#E2BE7A}
.u-sp{flex:1}.u-tools{display:flex;align-items:center;gap:10px}
.u-top .icon-btn{width:44px;height:44px;border-radius:22px;border:1px solid rgba(255,255,255,.28);background:rgba(11,13,18,.42);color:#fff}.u-top .icon-btn:hover{border-color:#E2BE7A;background:rgba(11,13,18,.7);color:#fff}
.u-top .bell .bdg{background:#E2BE7A;color:#141A22}
.u-top .menu-btn{display:none}
.u-top .tb-new>summary{border-radius:22px;min-height:44px;padding:0 18px}.u-top .tb-menu{top:52px;border-color:#3A424E;min-width:220px}
.u-top .u-me>summary{width:44px;height:44px;min-height:44px;padding:0;border-radius:22px;background:#E2BE7A;color:#141A22;font-weight:600;display:grid;place-items:center;cursor:pointer}
.u-me .tb-menu{padding:14px;gap:10px;min-width:240px}.u-me .tb-menu form{margin:0}.u-me .u-who{display:flex;flex-direction:column;padding:0 2px 6px;border-bottom:1px solid var(--line)}.u-me .u-who span{color:var(--stone);font-size:13.5px}
.u-me .tb-menu a{padding:0 4px}.btn-out{min-height:44px;color:var(--ink);border-color:var(--line3)}.lang button{min-height:44px;padding:4px 14px}
.u-sub{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0}
.u-sub a,.u-sub .info-btn{display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:20px;text-decoration:none;font-size:14.5px;font-weight:500;color:#E4E7EB;background:rgba(11,13,18,.5);border:1px solid rgba(255,255,255,.2)}
.u-sub a:hover{border-color:#E2BE7A;color:#fff}.u-sub a.on{background:#F3F1EC;color:#141A22;border-color:#F3F1EC}
.u-sub .info-btn{margin-left:auto}.info-on .u-sub .info-btn{background:#E2BE7A;color:#141A22;border-color:#E2BE7A}
.u-crumb{font-size:14.5px;display:flex;flex-wrap:wrap;gap:6px;color:#DDE1E6;margin-bottom:-14px}.u-crumb a{color:#F3F1EC;text-decoration:underline;text-decoration-color:rgba(243,241,236,.4);text-underline-offset:4px}.u-crumb a:hover{text-decoration-color:#E2BE7A}
/* gövde */
.page-main{max-width:1440px;padding:10px 48px 72px;gap:22px}
main.has-insp{max-width:1440px;margin:0 auto;padding:0;grid-template-columns:minmax(0,1fr) var(--insp-w)}
.has-insp .page-main{max-width:none;padding-right:20px}
.insp{position:static;max-height:none;min-height:0;overflow:visible;background:transparent;border:0;padding:10px 48px 72px 0;gap:20px}
.insp>section{background:var(--surf);border-radius:18px;padding:24px}
.insp h2,.sechead h2{font:500 18px/1.3 Poppins,Inter,sans-serif;letter-spacing:-.01em;text-transform:none;color:var(--ink)}
.eyebrow{text-transform:none;letter-spacing:0;font-size:14px;font-weight:500;color:var(--acc-t)}
.page-head{min-height:0}.page-head h1,.page-main>h1{font-size:42px;color:#fff}.page-main>h1,.page-main>.page-head{padding-top:6px}.page-main>.page-head .lead,.page-main>.page-head .muted,.page-main>h1+p.muted{color:#DDE1E6;font-size:16px;max-width:74ch}
.ph-meta{color:#DDE1E6}
.card,.rows,.kpi,.stepper,.act,.summary,.flowbar,.brief,.kcol{border-radius:18px}.card{border-color:transparent;padding:26px}
.rows,.kpi,.stepper,.tbl table,.grid:has(> .card > .stat){border-color:transparent}
.muted{font-size:14px}th{font-size:13.5px;text-transform:none;letter-spacing:0;color:var(--stone);background:#1A212B;font-weight:500}td{padding:15px 16px}th{padding:13px 16px}th:first-child,td:first-child{padding-left:22px}
table{border-radius:18px}.tbl{border-radius:18px}td a strong,td a{text-decoration:none}tr:hover td{background:#171E27}
.badge{text-transform:none;letter-spacing:0;font-size:13px;font-weight:500;padding:4px 11px}.badge.warn{background:#3A3123;color:#F0D096}.badge.ok{background:#1C3027;color:#9BDCB6}.badge.bad{background:#3B221D;color:#FFB5A3}
button,.btn{border-radius:22px;padding:0 20px;font-size:14.5px;transition:background .18s,border-color .18s,transform .12s}button:active,.btn:active{transform:translateY(1px)}
button.ghost,.btn.ghost,.btn.sec{background:transparent;color:var(--ink);border:1px solid var(--line3)}button.ghost:hover,.btn.ghost:hover,.btn.sec:hover{background:transparent;border-color:#E2BE7A;color:#fff}
.icon-btn,.chkbox{padding:0}button.textbtn{border-radius:0;padding:0}.ng-h{border-radius:10px}th button.sort{border-radius:4px}
.r .ra .btn,.act-btns .btn,.insp .flowbar .btn{border-radius:22px;min-height:44px;font-size:14.5px;padding:0 18px}
input,select,textarea{background:#0F141B;border-color:var(--line3);border-radius:12px}input:focus,select:focus,textarea:focus{border-color:#E2BE7A}
.inline-status select,.inline-status button,.seg button,.viewseg a,.fseg button{min-height:40px}
.viewseg,.seg,.fseg{background:rgba(20,26,34,.82);border:1px solid var(--line);border-radius:22px}.viewseg a,.seg button,.fseg button,.seg .btn{border-radius:18px!important}:root[data-mode=koyu] .viewseg a.on,:root[data-mode=koyu] .seg button.on,.fseg button[aria-pressed=true]{background:#F3F1EC;color:#141A22;box-shadow:none}
.kcol{background:#11161E}.kcard{background:#1A212B;border-radius:14px;padding:15px}.kcard.is-late{border-left:0;box-shadow:inset 3px 0 0 var(--bad)}.kmeta{font-size:13.5px}
.rows .rh{font-size:14px;font-weight:500}.r .rs{font-size:14px}.r{padding:16px 22px}
.jump a{background:rgba(20,26,34,.8);border-color:rgba(255,255,255,.18);min-height:44px;display:inline-flex;align-items:center}
.grid:has(> .card > .stat) .stat{font-size:30px;color:#fff}.grid:has(> .card > .stat)>.card{padding:22px 24px}
.summary{background:var(--surf);border:0;padding:24px 26px}.summary h2{font:500 18px/1.3 Poppins,Inter,sans-serif;color:var(--ink)}
.insp .flowbar{background:#E2BE7A;color:#141A22;border:0;border-radius:18px;padding:26px}.insp .flowbar h2{color:#141A22;font:500 21px/1.3 Poppins,Inter,sans-serif}.insp .flowbar p,.insp .flowbar .muted,.insp .flowbar .eyebrow{color:#33280F}.insp .flowbar a:not(.btn),.insp .flowbar summary{color:#141A22}
:root[data-mode=koyu] .insp .flowbar .btn,:root[data-mode=koyu] .insp .flowbar button{background:#141A22;color:#fff;flex:1 1 100%;min-height:46px}:root[data-mode=koyu] .insp .flowbar .btn:hover,:root[data-mode=koyu] .insp .flowbar button:hover{background:#2A2F38}.insp .flowbar form{flex:1 1 100%;display:flex}:root[data-mode=koyu] .insp .flowbar .btn.ghost,:root[data-mode=koyu] .insp .flowbar button.ghost{background:transparent;color:#141A22;border:1.5px solid #141A22}:root[data-mode=koyu] .insp .flowbar .btn.ghost:hover,:root[data-mode=koyu] .insp .flowbar button.ghost:hover{background:rgba(20,26,34,.1);color:#141A22;border-color:#141A22}
.insp .flowbar .badge{background:#141A22;color:#F3E6CC}.insp .flowbar .flow-warn{background:rgba(20,26,34,.1);flex-wrap:wrap}
:focus-visible{outline:3px solid #E2BE7A;outline-offset:3px}.insp .flowbar :focus-visible,.u-altin :focus-visible{outline-color:#141A22}
/* yan panelde açılan formlar */
details.card[id^=yeni-][open]{position:fixed;inset:0 0 0 auto;width:min(560px,100vw);z-index:60;border-radius:0;overflow:auto;overscroll-behavior:contain;padding:28px 30px 40px;background:#141A22;box-shadow:0 0 0 200vmax rgba(5,7,10,.72);animation:u-slide .28s cubic-bezier(.2,.8,.2,1)}
details.card[id^=yeni-]>summary{list-style:none;display:flex;align-items:center;gap:10px;min-height:44px}details.card[id^=yeni-]>summary::-webkit-details-marker{display:none}
details.card[id^=yeni-]:not([open]){gap:0;padding:14px 24px;background:transparent;border:1px dashed var(--line3)}details.card[id^=yeni-]:not([open])>summary::before{content:"+";font:500 20px Poppins,sans-serif;color:#E2BE7A;background:none;width:auto;height:auto}
details.card[id^=yeni-][open]>summary{font:500 24px/1.25 Poppins,Inter,sans-serif;justify-content:space-between;margin-bottom:12px}details.card[id^=yeni-][open]>summary::before{content:none}details.card[id^=yeni-][open]>summary::after{content:"×";font:400 26px/1 Inter,sans-serif;width:44px;height:44px;border-radius:22px;border:1px solid var(--line3);display:grid;place-items:center}
details.card[id^=yeni-][open] form.row{flex-direction:column;align-items:stretch}details.card[id^=yeni-][open] .row>label{flex:1 1 200px}
@keyframes u-slide{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}
/* ızgara ve kartlar */
.u-grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:20px;align-items:stretch}
.u-p{background:#141A22;border-radius:18px;padding:28px;min-width:0;display:flex;flex-direction:column}.u-p>h2{font-size:20px}.u-p>h2+p{margin:3px 0 0;color:var(--stone);font-size:14.5px}
.u-p .u-ph{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap}.u-ph span{color:var(--stone);font-size:14px}

.u-kol{display:flex;flex-direction:column;gap:20px;min-width:0}.u-kol>.u-p:last-child{flex:1}
.s7{grid-column:span 7}.s5{grid-column:span 5}.s4{grid-column:span 4}.s6{grid-column:span 6}.s8{grid-column:span 8}.s12{grid-column:1/-1}
.u-altin{background:#E2BE7A;color:#141A22}.u-altin>h2+p,.u-altin p{color:#33280F}
.u-n{font:500 40px/1.15 Poppins,Inter,sans-serif;color:#E2BE7A;letter-spacing:-.02em}
.u-is{display:grid;grid-template-columns:36px minmax(0,1fr) auto;gap:14px;align-items:center;padding:16px 0;border-top:1px solid var(--line)}.u-is[hidden]{display:none}.u-is form{margin:0}
.u-is .em,.u-em{font-size:23px;line-height:1}.u-is b{font-weight:600;display:block}.u-is b a,.u-ilk h3 a{color:inherit;text-decoration:none}.u-is b a:hover,.u-ilk h3 a:hover{color:#E2BE7A}.u-is span.m{color:var(--stone);font-size:14px;display:block}
.u-ilk{display:grid;grid-template-columns:148px minmax(0,1fr);gap:22px;align-items:center;margin:20px 0 22px}.u-ilk img{width:148px;height:128px;object-fit:cover;border-radius:12px;display:block}.u-ilk h3{font-size:20px;line-height:1.3}.u-ilk p{margin:5px 0 14px;color:var(--stone)}
.u-more>summary{min-height:44px;display:flex;align-items:center;color:#E2BE7A;border-top:1px solid var(--line);padding-top:8px;font-weight:500}
.u-bar{display:flex;height:12px;border-radius:6px;overflow:hidden;gap:3px;margin-top:16px}.u-bar span{display:block;min-width:4px;transform-origin:0 50%;animation:u-grow .8s cubic-bezier(.2,.8,.2,1) both}
.u-key{display:flex;flex-wrap:wrap;gap:6px 18px;margin:12px 0 0;padding:0;list-style:none;color:var(--stone);font-size:14px}.u-key i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:7px}.u-key b{color:var(--ink);font-weight:600}
@keyframes u-grow{from{transform:scaleX(0)}to{transform:none}}@keyframes u-rise{from{transform:scaleY(0)}to{transform:none}}@keyframes u-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes u-in{from{opacity:0}to{opacity:1}}
.u-svg{width:100%;height:auto;display:block;margin-top:14px}.u-svg text{font-family:Inter,sans-serif}.u-svg .cz{stroke-dasharray:1;animation:u-draw 1.4s ease-out both}.u-svg .al{animation:u-in .9s .7s both}
.u-sutun{display:flex;align-items:flex-end;gap:10px;margin-top:10px}.u-sutun span{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:13px;color:var(--stone);text-align:center}.u-sutun b{color:var(--ink);font-weight:600;font-size:14px}.u-sutun i{display:block;width:72%;max-width:84px;border-radius:7px;background:#465163;transform-origin:50% 100%;animation:u-rise .7s cubic-bezier(.2,.8,.2,1) both}.u-sutun i.v{background:#E2BE7A}
.u-kasa{display:grid;gap:0 48px}.u-band .u-kasa{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);align-items:center}
.u-huni{display:flex;flex-direction:column;gap:7px;margin-top:18px}.u-huni a{display:grid;grid-template-columns:var(--w) minmax(0,1fr);align-items:center;gap:12px;color:inherit;text-decoration:none;min-height:44px}.u-huni a>span:first-child{border-radius:10px;padding:0 14px;min-height:44px;display:flex;justify-content:space-between;align-items:center;gap:8px;font-weight:600;white-space:nowrap;background:var(--c);animation:u-grow .7s cubic-bezier(.2,.8,.2,1) both;transform-origin:0 50%}.u-huni a>span:last-child{color:var(--stone);font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.u-huni a:hover>span:last-child{color:#fff}
.u-ekip{display:flex;flex-wrap:wrap;gap:18px 10px;justify-content:space-around;margin-top:18px}.u-ekip div{text-align:center;min-width:92px}.u-ekip b{display:block;font-weight:600;margin-top:4px}.u-ekip span{color:var(--stone);font-size:13.5px}
.u-nokta{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));gap:7px;margin:18px 0 14px}.u-nokta i{aspect-ratio:1;border-radius:50%;border:2px solid #141A22}.u-nokta i.d{background:#141A22}
.u-akis{display:flex;flex-direction:column;margin-top:14px}.u-akis a{display:grid;grid-template-columns:64px minmax(0,1fr);gap:14px;padding:11px 0;color:inherit;text-decoration:none}.u-akis time{font:500 15px Poppins,sans-serif;color:#E2BE7A;padding-top:1px}.u-akis a>span{border-left:2px solid #3A424E;padding-left:16px}.u-akis a.cur>span{border-color:#E2BE7A}.u-akis b{display:block;font-weight:600}.u-akis span span{color:var(--stone);font-size:14px}
.u-bos{color:var(--stone);margin:16px 0 0}
/* yelkenliler */
.u-hero h1{font-size:54px;line-height:1.07;max-width:24ch;color:#fff;text-wrap:balance}.u-hero p{margin:12px 0 0;font-size:18px;color:#EEF0F2;max-width:60ch}
.u-deniz{list-style:none;margin:0;padding:0 0 14px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;min-height:420px;position:relative}
.u-deniz::before{content:"";position:absolute;left:0;right:0;bottom:69px;height:2px;background:repeating-linear-gradient(90deg,rgba(226,190,122,.8) 0 10px,transparent 10px 20px)}
.u-deniz>li{display:flex;flex-direction:column;justify-content:flex-end;position:relative;min-width:0}
.u-deniz .dr{display:flex;flex-direction:column;gap:8px;position:relative;padding-top:24px;height:70px;font:500 17px Poppins,Inter,sans-serif;color:#F3F1EC}.u-deniz .dr::before{content:"";position:absolute;top:7px;left:0;width:14px;height:14px;border-radius:50%;box-sizing:border-box;background:#0B0D12;border:2px solid #E2BE7A}.u-deniz .on .dr{color:#E2BE7A}.u-deniz .on .dr::before{background:#E2BE7A;box-shadow:0 0 0 7px rgba(226,190,122,.25)}.u-deniz .dr a{position:absolute;right:8px;top:24px;font:500 14px Inter,sans-serif;color:#E4E7EB}
.u-tek{display:block;color:inherit;text-decoration:none;position:relative;padding:0 6px 20px 0}.u-tek:hover{color:#fff}
.u-tek .bt{display:block;width:var(--s);animation:u-bob 6s ease-in-out infinite;animation-delay:var(--d)}
.u-yel{display:block;width:100%;aspect-ratio:1/1.12;overflow:hidden;clip-path:polygon(16% 0,100% 100%,16% 100%)}.u-yel img{width:100%;height:100%;object-fit:cover;display:block;filter:brightness(1.2)}
.u-gov{display:block;height:calc(var(--s)*.1);min-height:6px;margin-top:4px;background:#F3F1EC;clip-path:polygon(0 0,100% 0,84% 100%,14% 100%);transition:background .2s}.on .u-gov,.u-tek:hover .u-gov{background:#E2BE7A}
.u-tek b{display:block;margin-top:14px;font-weight:600;font-size:15.5px;color:#fff;text-shadow:0 1px 10px #0B0D12;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.u-tek>span:last-child{font-size:14px;color:#E4E7EB;text-shadow:0 1px 8px #0B0D12;display:block}
.u-deniz .on::after{content:"";position:absolute;left:-40px;bottom:150px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgba(226,190,122,.45),rgba(226,190,122,0) 68%);z-index:-1;animation:u-ray 5s ease-in-out infinite}
@keyframes u-bob{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-6px) rotate(1.2deg)}}@keyframes u-ray{0%,100%{opacity:.35}50%{opacity:.85}}
/* yarış: proje başına bir kulvar */
.u-yaris{list-style:none;margin:16px 0 0;padding:0;display:flex;flex-direction:column}.u-yaris li{display:grid;grid-template-columns:minmax(0,270px) minmax(0,1fr) minmax(0,190px);gap:22px;align-items:center;padding:14px 0;border-top:1px solid var(--line);min-height:76px}.u-yaris li:first-child{border-top:0}
.u-yaris b{font-weight:600;display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.u-yaris a{color:inherit;text-decoration:none}.u-yaris a:hover b{color:#E2BE7A}.u-yaris .m{color:var(--stone);font-size:14px;display:block}
.u-kul{position:relative;height:48px;margin-right:34px}.u-kul::before{content:"";position:absolute;left:0;right:0;bottom:9px;height:2px;background:repeating-linear-gradient(90deg,#4A5260 0 5px,transparent 5px 12px)}.u-kul::after{content:"🏁";position:absolute;right:-32px;bottom:0;font-size:18px}
.u-kul i{position:absolute;left:0;bottom:9px;height:2px;width:var(--p);background:#E2BE7A;animation:u-grow 1.1s cubic-bezier(.2,.8,.2,1) both;transform-origin:0 50%}.u-kul .bt{position:absolute;left:calc(var(--p)*.92);bottom:4px;--s:34px;width:34px;animation:u-bob 6s ease-in-out infinite;animation-delay:var(--d)}
/* filo */
.u-filo{list-style:none;margin:20px 0 0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:22px 12px}.u-filo a{display:block;color:inherit;text-decoration:none;font-size:14px}.u-filo .bt{display:block;--s:46px;width:46px;animation:u-bob 6s ease-in-out infinite;animation-delay:var(--d)}.u-filo .u-yel{background:var(--c)}.u-filo .u-gov{background:var(--c)}.u-filo b{display:block;font-weight:500;margin-top:8px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.u-filo span.m{color:var(--stone);font-size:13px}.u-filo a:hover b{color:#E2BE7A}
/* rota */
.u-rota{overflow-x:auto;scrollbar-width:thin;scrollbar-color:#3A424E transparent;margin:10px 0 6px}.u-rota ol{list-style:none;margin:0;padding:0;position:relative;height:272px;min-width:calc(var(--n)*122px)}.u-rota svg{position:absolute;inset:0;width:100%;height:190px;overflow:visible}
.u-rota li{position:absolute;left:var(--x);top:var(--y);width:calc(92%/var(--n));padding-right:8px}.u-rota li>a{display:block;color:inherit;text-decoration:none;transform:translateY(-14px)}.u-rota i{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;box-sizing:border-box;background:#141A22;border:2px solid #7C8592;font:700 14px Inter,sans-serif;color:#141A22}.u-rota .done i{background:#E2BE7A;border-color:#E2BE7A}.u-rota .cur i{background:#fff;border-color:#E2BE7A;box-shadow:0 0 0 9px rgba(226,190,122,.32)}
.u-rota b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-top:14px;font-weight:600;font-size:14.5px;line-height:1.35}.u-rota .cur b{color:#E2BE7A}.u-rota span{font-size:13.5px;color:#C5CBD3}.u-rota a:hover b{color:#EDD09A}
.u-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:8px;margin-top:16px}.u-cal span.g{color:var(--stone);font-size:13.5px}.u-cal>a,.u-cal>div{aspect-ratio:1.5;border-radius:10px;background:#1A212B;padding:8px 10px;font-size:13.5px;color:#8B94A1;position:relative;text-decoration:none;overflow:hidden}.u-cal>a{background:#3A3123;color:#F3F1EC;font-weight:600;transition:background .2s}.u-cal>a:hover{background:#5C4A2A}.u-cal>a.ok{background:#1C3027}.u-cal>a em{font-style:normal;position:absolute;right:8px;bottom:6px;font-size:18px}.u-cal .bugun{box-shadow:inset 0 0 0 2px #E2BE7A}
/* portal */
.u-karsila{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,600px);gap:48px;align-items:start;padding-top:24px}.u-karsila h1{font-size:52px;line-height:1.08;color:#fff;text-wrap:balance}.u-karsila>div>p{font-size:18.5px;margin:16px 0 26px;color:#EEF0F2;max-width:46ch}
.u-say{display:flex;flex-wrap:wrap;gap:14px 36px;margin:0}.u-say div{display:flex;flex-direction:column-reverse}.u-say dd{margin:0;font:500 32px/1.2 Poppins,Inter,sans-serif;color:#E2BE7A}.u-say dt{color:#EEF0F2}
.u-uc{display:grid;grid-template-columns:1.5fr 1fr;grid-template-rows:118px 118px;gap:8px;margin-bottom:18px}.u-uc img{width:100%;height:100%;object-fit:cover;border-radius:12px;display:block}.u-uc img:first-child{grid-row:span 2}
.u-karar{background:#141A22;border-radius:18px;padding:22px}.u-karar .decision{background:transparent;border:0;padding:0}.u-karar .decision h3{font-size:22px}.u-karar .row button{flex:1 1 180px;min-height:48px}.decision{background:#1A212B}
.later{gap:0;background:#141A22;border-radius:18px;padding:24px 28px}.later .eyebrow{font:500 20px Poppins,Inter,sans-serif;color:var(--ink);margin-bottom:8px}.later-row{background:transparent;border-radius:0;border:0;border-top:1px solid var(--line);padding:15px 0}
/* giriş */
.u-giris{min-height:100vh;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,520px);position:relative;isolation:isolate;padding:48px;gap:48px;align-items:center}.u-giris .u-sky{height:100%}.u-giris .u-sky::after{background:linear-gradient(90deg,rgba(11,13,18,.3),rgba(11,13,18,.72)),linear-gradient(180deg,rgba(11,13,18,.4),transparent 40%,rgba(11,13,18,.7))}
.u-giris .u-soz{align-self:end}.u-giris .u-soz p{font:500 50px/1.1 Poppins,Inter,sans-serif;letter-spacing:-.02em;color:#fff;margin:0;max-width:12ch}.u-giris .card{padding:36px;border-radius:22px;background:rgba(20,26,34,.94)}.u-giris .card .card{background:#1A212B;padding:20px}.u-giris h1{font-size:30px}.u-giris img.lg{width:132px;display:block}
main details:not([class])>summary{padding:6px 0}
.cmdk{border-radius:22px;border:1px solid var(--line3)}
@media (min-width:901px){.side,.scrim{display:none}}
@media (max-width:1240px){.u-top{gap:20px;padding:0 28px}.u-nav{gap:18px}.page-main{padding-left:28px;padding-right:28px}.insp{padding-right:28px}.s4{grid-column:span 6}.s4:last-child:nth-child(3n+2){grid-column:1/-1}.s7,.s5{grid-column:1/-1}.u-karsila{grid-template-columns:1fr}.u-hero h1{font-size:46px}}
@media (max-width:1100px){main.has-insp{display:block}.has-insp .page-main{padding-right:28px;padding-bottom:20px}.insp{padding:0 28px 60px;max-width:none}}
@media (max-width:900px){
body{font-size:16px}.u-top{height:72px;padding:env(safe-area-inset-top) 14px 0;gap:10px;height:calc(72px + env(safe-area-inset-top))}.u-nav,.u-me,.u-top .tb-new>summary span{display:none}.u-top .menu-btn{display:inline-flex}.u-logo img{width:92px}.u-top .tb-new>summary{width:44px;padding:0}.u-tools{gap:8px}
.page-main,.has-insp .page-main{padding:4px 16px 36px;gap:18px}.insp{padding:0 16px 48px}
.page-head h1,.page-main>h1,.page-main>.row h1{font-size:31px}.u-hero h1{font-size:33px}.u-hero p{font-size:16.5px}
.u-sky{height:380px}.u-sky.genis{height:700px}
.u-sub{flex-wrap:nowrap;overflow-x:auto;margin:0 -16px;padding:0 16px 2px;scrollbar-width:none}.u-sub a,.u-sub .info-btn{flex:none;min-height:44px}.u-sub:has(> .info-btn:only-child){margin:0 0 -62px;pointer-events:none;position:relative;z-index:2}.u-sub>.info-btn:only-child{width:44px;padding:0;justify-content:center;pointer-events:auto}.u-sub>.info-btn:only-child b{position:absolute;opacity:0}
.u-sutun{gap:4px}.u-band .u-kasa{grid-template-columns:1fr}.u-sky.portal::after{background:linear-gradient(180deg,rgba(11,13,18,.72) 0,rgba(11,13,18,.62) 60%,#0B0D12 100%)}.grid:has(> .card > .stat){grid-template-columns:1fr 1fr}.grid:has(> .card > .stat)>.card{padding:16px 18px}.grid:has(> .card > .stat) .stat{font-size:23px}.u-p{padding:20px}.u-grid{gap:14px}.u-grid>*{grid-column:1/-1!important}
.side{background:#11161E;width:min(88vw,340px)}.side .u-logo img{width:104px}
.u-cek{display:flex;flex-direction:column}.side .u-cek a{min-height:44px;color:#C9CED6}.side .u-cek a.bas{font:500 19px Poppins,Inter,sans-serif;color:#fff;min-height:48px}.side .u-cek a.alt{padding-left:26px;font-size:15.5px}.side .side-nav a.on{background:#1F2630;box-shadow:inset 3px 0 0 #E2BE7A}
.u-deniz{grid-template-columns:1fr;min-height:0;gap:0;padding:6px 0 0}.u-deniz::before{display:none}.u-deniz>li{display:grid;grid-template-columns:minmax(0,1fr) 74px;align-items:center;border-left:2px dashed rgba(226,190,122,.6);margin-left:6px;padding-left:20px;min-height:52px}.u-deniz>li.bosluk{min-height:46px}.u-deniz .dr{order:2;height:auto;padding:0;font-size:14.5px;text-align:right;text-shadow:0 1px 8px #0B0D12}.u-deniz .dr::before{left:auto;right:calc(100% + 0px);display:none}.u-deniz>li::before{content:"";position:absolute;left:-8px;top:50%;margin-top:-7px;width:14px;height:14px;border-radius:50%;box-sizing:border-box;background:#0B0D12;border:2px solid #E2BE7A}.u-deniz>li.on::before{background:#E2BE7A}.u-deniz .dr a{position:static;display:block;font-size:13px}
.u-deniz .on::after{display:none}.u-tek{display:grid;grid-template-columns:var(--sm) minmax(0,1fr);column-gap:14px;padding:9px 0;align-items:center}.u-tek .bt{--s:var(--sm);grid-row:1/3}.u-tek b{margin:0;align-self:end}.u-tek>span:last-child{align-self:start}.u-deniz>li.bosluk>.dr{grid-column:1/-1}
.u-is{grid-template-columns:30px minmax(0,1fr)}.u-is .btn,.u-is form{grid-column:1/-1}.u-is .btn{width:100%;min-height:46px}
.u-ilk{grid-template-columns:1fr;gap:14px}.u-ilk img{width:100%;height:150px}.u-ilk .btn{width:100%;min-height:48px}
.u-yaris li{grid-template-columns:1fr;gap:4px;padding:16px 0}.u-n{font-size:34px}.u-svg text{font-size:18px}
.u-rota{margin:-8px -16px -30px;padding:0 16px}.u-cal{gap:5px}.u-cal>a,.u-cal>div{padding:5px 6px;font-size:12.5px;border-radius:8px}.u-cal>a em{font-size:13px;right:4px;bottom:3px}
.u-karsila{gap:22px;padding-top:6px}.u-karsila h1{font-size:34px}.u-karsila>div>p{font-size:17px;margin:10px 0 18px}.u-uc{grid-template-rows:84px 84px}.u-karar{padding:18px}
.u-giris{grid-template-columns:1fr;padding:16px;gap:20px;align-content:end}.u-giris .u-soz p{font-size:33px;max-width:none}.u-giris .card{padding:24px 20px}
.later{padding:20px}.card{padding:20px}details.card[id^=yeni-][open]{padding:20px 18px 40px}.r{padding:14px 18px}
th:first-child,td:first-child{padding-left:0}table.rs td:first-child{padding-left:0}.two>*,.row>label,.stack>*{min-width:0}label.wide{flex-basis:100%}select{max-width:100%}
.jump{flex-wrap:nowrap;overflow-x:auto;max-width:100%;margin:0 -16px;padding:0 16px;scrollbar-width:none}.jump a{flex:none}
}
@media (prefers-reduced-motion:reduce){${UFUK_AZALT}}
`;
