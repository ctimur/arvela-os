// Arvela OS — kişiye özel yazı ve boşluk seçimi (0.42): Kompakt, Normal, Geniş.
// Tercih users.boyut'ta durur; seçilmemişse Ufuk'ta Kompakt, diğer temalarda Normal açılır.
// Dokunma hedefleri telefonda küçülmez, hiçbir metin 13 pikselin altına inmez.
export const BOYUT = { kompakt: 'Kompakt', normal: 'Normal', genis: 'Geniş' };
export const boyutOf = (u, tema) => BOYUT[u?.boyut] ? u.boyut : tema === 'ufuk' ? 'kompakt' : 'normal';
const K = 'html[data-boyut=kompakt]', G = 'html[data-boyut=genis]';
export const BOYUT_CSS = `
.boyut button{padding:4px 10px!important}
${K} body{font-size:14.5px}${K} .page-main{gap:14px}${K} .page-main>h1,${K} .page-head h1{font-size:28px;line-height:1.2}${K} h2{font-size:17px}
${K} .card{padding:16px 18px;gap:10px}${K} td{padding-top:9px;padding-bottom:9px}${K} th{padding-top:8px;padding-bottom:8px}${K} .r{padding-top:9px;padding-bottom:9px;min-height:50px}
${K} .kpi>div{padding:11px 16px}${K} .act{padding:16px 18px;gap:8px}${K} .insp{gap:14px}${K} .muted,${K} .r .rs{font-size:13.5px}${K} .stat,${K} .kpi b{font-size:22px}
${G} body{font-size:17px}${G} .page-main{gap:28px}${G} .card{padding:30px}${G} td{padding-top:18px;padding-bottom:18px}${G} .r{padding-top:18px;padding-bottom:18px}${G} .muted,${G} .r .rs{font-size:15.5px}
${K} .grid:has(> .card > .stat)>.card{padding:14px 18px}${K} .grid:has(> .card > .stat) .stat{font-size:23px}
${K} .insp>section,${K} .summary{padding:16px 18px}${K} .insp .flowbar{padding:18px}${K} .insp .flowbar h2{font-size:18px}${K} .insp h2,${K} .sechead h2,${K} .summary h2{font-size:16px}
${K} .u-grid,${K} .u-kol{gap:14px}${K} .u-p{padding:18px 20px}${K} .u-p>h2{font-size:17px}${K} .u-p>h2+p{font-size:13.5px}${K} .u-n{font-size:30px}${K} .u-key{font-size:13.5px;margin-top:8px}
${K} .u-is{padding:10px 0;gap:12px}${K} .u-is .em,${K} .u-em{font-size:20px}${K} .u-is span.m{font-size:13.5px}${K} .u-ilk{margin:12px 0 14px;gap:16px}${K} .u-ilk h3{font-size:17px}${K} .u-ilk p{margin-bottom:10px}
${K} .u-hero h1{font-size:38px}${K} .u-hero p{font-size:16px;margin-top:8px}${K} .u-karsila h1{font-size:38px}${K} .u-karsila>div>p{font-size:16px;margin:10px 0 18px}${K} .u-say dd{font-size:26px}${K} .u-karar{padding:18px}${K} .u-karar .decision h3{font-size:19px}
${K} .u-yaris li{padding:8px 0;min-height:60px}${K} .u-yaris{margin-top:8px}${K} .u-filo{gap:14px 12px;margin-top:12px}${K} .u-huni{margin-top:12px;gap:5px}${K} .u-akis a{padding:7px 0}${K} .u-ekip{margin-top:12px}${K} .kcard{padding:11px 13px}
${K} .later{padding:16px 20px}${K} .later-row{padding:10px 0}
@media (min-width:901px){${K} button,${K} .btn{font-size:14px}${K} .u-top{height:72px}${K} .u-nav a{font-size:14.5px}${K} .u-sub a,${K} .u-sub .info-btn{min-height:36px;font-size:14px;padding:0 14px}${K} .page-main{padding-bottom:48px}${K} .u-ilk{grid-template-columns:118px minmax(0,1fr)}${K} .u-ilk img{width:118px;height:100px}${K} .u-deniz{min-height:330px}${K} .u-sky{height:400px}${K} .u-sky.genis{height:620px}${K} .u-uc{grid-template-rows:92px 92px}}
@media (max-width:900px){${K} body{font-size:15px}${K} .page-main>h1,${K} .page-head h1,${K} .page-main>.row h1{font-size:25px}${K} .u-hero h1,${K} .u-karsila h1{font-size:28px}${K} .card,${K} .u-p{padding:15px 16px}${K} .page-main{gap:14px;padding-bottom:28px}${K} .r{padding-left:14px;padding-right:14px}${G} .card{padding:22px}}
`;
