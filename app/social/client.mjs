// Arvela Social — tarayıcı betiği (CSP: yalnız bu dosya). Menü, sayaçlar, kopyala, şablonu PNG'ye çevirip kaydet.
export const CLIENT_JS = String.raw`
(function(){
var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
// yazılı onay penceresi ve kısa bildirim: tarayıcının kendi kutuları yerine
var top_=function(){var o=$$('dialog[open]');return o[o.length-1]||$('.app')||$('.pub')||document.body};
function say(m){var t=document.createElement('div');t.className='toast bad';t.setAttribute('role','alert');t.textContent=m;top_().appendChild(t);setTimeout(function(){t.remove()},8500)}
function ask(q,label,bad,yes){if(!window.HTMLDialogElement){if(confirm(q))yes();return}
  var d=document.createElement('dialog');d.className='ask';d.innerHTML='<p id="ask-q"></p><div><button type="button" class="ghost">Vazgeç</button><button type="button" class="'+(bad?'bad':'gold')+'"></button></div>';d.setAttribute('aria-labelledby','ask-q');$('p',d).textContent=q;var b=$$('button',d);b[1].textContent=label;
  b[0].onclick=function(){d.close()};b[1].onclick=function(){d.__ok=1;d.close()};d.addEventListener('close',function(e){e.stopPropagation();d.remove();if(d.__ok)yes()});d.addEventListener('cancel',function(e){e.stopPropagation()});d.addEventListener('click',function(e){e.stopPropagation();if(e.target===d)d.close()});($('.app')||$('.pub')||document.body).appendChild(d);d.showModal();b[bad?0:1].focus()}
var chg=function(x){return x.type==='file'?x.files.length>0:/^(checkbox|radio)$/.test(x.type)?x.checked!==x.defaultChecked:x.tagName==='SELECT'?x.selectedIndex!==Math.max(0,$$('option',x).findIndex(function(o){return o.defaultSelected})):x.value!==x.defaultValue};
var csrf=function(){var i=$('input[name=csrf]');return i?i.value:''};
// telefonda menü çekmecesi: soldan açılır; dışına dokununca ya da Esc ile kapanır, odak menü düğmesine döner
function drawer(on){var s=$('#side'),b=$('[data-menu]');if(!s||!b)return;s.classList.toggle('open',on);b.setAttribute('aria-expanded',on?'true':'false');document.documentElement.style.overflow=on?'hidden':'';if(on){var a=$('a.rail-n',s);if(a)a.focus()}else b.focus()}
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('#side')&&$('#side').classList.contains('open'))drawer(false)});
// "yapıldı" bildirimi bir kez gösterilir: adresteki kod silinir, sayfa yenilenince tekrar çıkmaz
if(/[?&]tamam=/.test(location.search)){var lu=new URL(location.href);lu.searchParams.delete('tamam');history.replaceState(null,'',lu.pathname+lu.search+lu.hash)}
// gönderi yandan panelde açılır; panel gelmezse gönderi sayfasına gidilir
document.addEventListener('click',function(e){var a=e.target.closest('a[data-panel]');if(!a||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||!window.HTMLDialogElement)return;e.preventDefault();
  fetch(a.getAttribute('href')+'/panel?back='+encodeURIComponent(location.pathname+location.search),{credentials:'same-origin'}).then(function(r){if(!r.ok||r.headers.get('X-Panel')!=='1')throw 0;return r.text()}).then(function(h){
    var d=$('#pan');if(!d){d=document.createElement('dialog');d.id='pan';d.className='pan';d.setAttribute('aria-labelledby','pan-h');$('.app').appendChild(d);
      d.addEventListener('click',function(ev){if(ev.target===d||ev.target.closest('[data-pan-close]'))close()});
      d.addEventListener('cancel',function(ev){ev.preventDefault();close()});d.addEventListener('close',function(){document.documentElement.style.overflow='';if(d.__dirty)location.reload()})}
    var close=function(){var t=$$('textarea,input[type=datetime-local]',d).some(function(x){return x.value!==x.defaultValue});if(t)return ask('Kaydedilmemiş değişiklik var. Kapatılsın mı?','Kaydetmeden kapat',1,function(){d.close()});d.close()};
    d.innerHTML=h;d.scrollTop=0;document.documentElement.style.overflow='hidden';if(!d.open)d.showModal();var t=$('#pan-h');if(t)t.focus()}).catch(function(){location.href=a.href})});
// görev panelindeki küçük işlemler (durum, adım, yorum) paneli kapatmadan kaydeder; panel kapanınca sayfa yenilenir
document.addEventListener('submit',function(e){var f=e.target,d=f.closest('#pan');if(e.defaultPrevented||!d||!f.hasAttribute('data-live')||!window.fetch)return;
  e.preventDefault();if(f.__busy)return;f.__busy=1;var fd=new FormData(f);if(e.submitter&&e.submitter.name)fd.append(e.submitter.name,e.submitter.value);
  // gönderilen form dışındaki kaydedilmemiş alanlar (yorum, dosya, atananlar, marka…) panel yenilenince geri konur
  var keep=$$('form [name]',d).filter(function(x){return x.form!==f&&x.type!=='hidden'&&x.tagName!=='BUTTON'&&chg(x)});
  fetch(f.getAttribute('action'),{method:'POST',body:fd,credentials:'same-origin',headers:{'X-Panel':'1','x-csrf':csrf()}}).then(function(r){return r.text().then(function(h){if(!r.ok||r.headers.get('X-Panel')!=='1')throw new Error(($('.err',new DOMParser().parseFromString(h,'text/html'))||{}).textContent||'');return h})}).then(function(h){
    var y=d.scrollTop;d.innerHTML=h;d.scrollTop=y;d.__dirty=1;keep.forEach(function(x){var tick=/^(checkbox|radio)$/.test(x.type),i=$$('form [name]',d).filter(function(z){return z.name===x.name&&z.type===x.type&&z.form.getAttribute('action')===x.form.getAttribute('action')&&(!tick||z.value===x.value)})[0];
      if(!i)return;if(x.type==='file')i.files=x.files;else if(tick)i.checked=x.checked;else i.value=x.value;var o=i.closest('details');if(o)o.open=true});var t=$('#pan-h');if(t)t.focus({preventScroll:true})}).catch(function(x){f.__busy=0;say(x.message||'Kaydedilemedi. Bağlantınızı kontrol edip yeniden deneyin.')})});
// Ctrl+G: her sayfada yeni görev; Ctrl+Enter: açık formu kaydeder
document.addEventListener('keydown',function(e){if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey)return;
  if(e.key.toLowerCase()==='g'){var a=$('[data-task-new]');if(a&&!$('dialog[open]')){e.preventDefault();a.click()}}
  if(e.key==='Enter'&&e.target.form&&e.target.form.hasAttribute('data-ctrl-enter')){e.preventDefault();e.target.form.requestSubmit()}});
// hazır son tarihler (İstanbul saati)
document.addEventListener('click',function(e){var b=e.target.closest('[data-due]');if(!b)return;var i=b.form.elements.due_at,H=3600e3,n=new Date(Date.now()+3*H),k=b.getAttribute('data-due');
  var at=function(d,h){return new Date(Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate()+d,h))};
  var v=k==='2h'?new Date(+n+2*H):k==='eod'?at(n.getUTCHours()>=18?1:0,18):k==='tom'?at(1,10):k==='3d'?at(3,10):at((8-n.getUTCDay())%7||7,10);i.value=v.toISOString().slice(0,16)});
document.addEventListener('click',function(e){
  var m=e.target.closest('[data-menu]'); if(m){drawer(!$('#side').classList.contains('open'));return}
  if($('#side')&&$('#side').classList.contains('open')&&!e.target.closest('#side')){e.preventDefault();drawer(false);return}
  var c=e.target.closest('[data-copy]'); if(c){var t=$(c.getAttribute('data-copy'));var v=t?(t.value||t.textContent):'';
    (navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(function(){var o=c.textContent;c.textContent='Kopyalandı';setTimeout(function(){c.textContent=o},1500)},function(){if(t&&t.select){t.select();document.execCommand('copy')}});e.preventDefault()}
});
document.addEventListener('submit',function(e){var f=e.target;var q=f.getAttribute('data-confirm')||(e.submitter&&e.submitter.getAttribute('data-confirm'));if(!q||e.defaultPrevented)return;if(f.__ok){f.__ok=0;return}e.preventDefault();var b=e.submitter;ask(q,b&&b.textContent.trim().length>2?b.textContent.trim():'Evet',b&&b.classList.contains('danger'),function(){f.__ok=1;f.requestSubmit(b||undefined)})});
// uzun süren işlemler: gönderim sırasında düğmeyi kilitle ve durum yaz (data-busy); çalışan işlerde sayfayı yenile (data-reload="sn")
document.addEventListener('submit',function(e){var f=e.target;if(e.defaultPrevented||!f.hasAttribute('data-busy'))return;var b=e.submitter||f.querySelector('button');if(!b)return;if(f.__busy){e.preventDefault();return}f.__busy=1;
  if(b.name){var h=document.createElement('input');h.type='hidden';h.name=b.name;h.value=b.value;f.appendChild(h)}b.setAttribute('aria-busy','true');b.textContent=f.getAttribute('data-busy');setTimeout(function(){b.disabled=true},0)});
$$('[data-reload]').forEach(function(el){setTimeout(function(){location.reload()},(+el.getAttribute('data-reload')||5)*1000)});
// "Bu sayfada ne yapabilirsiniz?": kapatılan sayfalar "ho" çerezinde tutulur; "?" düğmesi yeniden açar
var gd=$('#guide'),gb=$('[data-guide-open]');
if(gd){var gk=gd.getAttribute('data-guide'),off=$('[data-guide-off]',gd);
  var shut=function(){var m=/(?:^|; )ho=([^;]*)/.exec(document.cookie);return m&&m[1]?decodeURIComponent(m[1]).split('.'):[]};
  var keep=function(k,on){var v=shut().filter(function(x){return x&&x!==k});if(on)v.push(k);document.cookie='ho='+encodeURIComponent(v.join('.'))+'; Path=/; SameSite=Lax; Max-Age='+(v.length?31536000:0)+(location.protocol==='https:'?'; Secure':'')};
  if(!gd.hidden)keep(gk,1); // ilk girişte açık gelir, sonraki girişte kapalıdır
  var show=function(on){gd.hidden=!on;if(gb)gb.setAttribute('aria-expanded',on?'true':'false');if(on){$('#guide-t').focus();gd.scrollIntoView({block:'nearest'})}else if(gb)gb.focus()};
  if(gb)gb.addEventListener('click',function(){show(gd.hidden)});$('[data-guide-close]',gd).addEventListener('click',function(){show(false)});
  if(off)off.addEventListener('change',function(){keep('*',off.checked);if(off.checked)show(false)})}
// toplu seçim: başlıktaki kutu tüm satırları işaretler
$$('[data-check-all]').forEach(function(a){a.addEventListener('change',function(){$$(a.getAttribute('data-check-all')).forEach(function(x){x.checked=a.checked})})});
$$('[data-autosubmit]').forEach(function(s){s.addEventListener('change',function(){s.form.submit()})});
// karakter sayacı: data-count="#hedef" data-max="2200"
$$('[data-count]').forEach(function(el){var out=$(el.getAttribute('data-count'));var max=+el.getAttribute('data-max')||0;
  var u=function(){var n=el.value.length;if(out){out.textContent=n+(max?' / '+max:'');out.classList.toggle('over',max&&n>max)}};el.addEventListener('input',u);u()});
// platform seçimine göre sayaç sınırı
$$('input[name=platforms],input[name=account_ids]').forEach(function(cb){cb.addEventListener('change',function(){var cap=$('#caption');if(!cap)return;var mx=0;
  $$('input[name=platforms]:checked,input[name=account_ids]:checked').forEach(function(x){var v=+x.getAttribute('data-max');if(!mx||v<mx)mx=v});cap.setAttribute('data-max',mx||2200);cap.dispatchEvent(new Event('input'))})});
// şablon önizleme ve PNG kaydı
var pv=$('[data-render]');
if(pv){var form=pv.closest('form')||document;var timer;
  var refresh=function(){clearTimeout(timer);timer=setTimeout(function(){var fd=new FormData($('#tpl-form'));var p=new URLSearchParams(fd);p.delete('csrf');
    fetch(pv.getAttribute('data-render')+'?'+p.toString(),{credentials:'same-origin'}).then(function(r){return r.text()}).then(function(s){pv.innerHTML=s;var g=pv.querySelector('svg');if(g){var vb=(g.getAttribute('viewBox')||'0 0 1 1').split(' ');g.style.width=Math.min(pv.clientWidth-32,560*vb[2]/vb[3])+'px';g.style.height='auto'}})},250)};
  $$('#tpl-form input, #tpl-form select, #tpl-form textarea').forEach(function(i){i.addEventListener('input',refresh);i.addEventListener('change',refresh)});refresh();
  var save=$('[data-save-png]');
  if(save)save.addEventListener('click',function(){var svg=pv.querySelector('svg');if(!svg)return;save.disabled=true;save.textContent='Kaydediliyor…';
    var w=+svg.getAttribute('width'),h=+svg.getAttribute('height');var xml=new XMLSerializer().serializeToString(svg);
    var img=new Image();img.onload=function(){var cv=document.createElement('canvas');cv.width=w;cv.height=h;var g=cv.getContext('2d');g.fillStyle='#ffffff';g.fillRect(0,0,w,h);g.drawImage(img,0,0,w,h);
      cv.toBlob(function(b){var fd=new FormData();fd.append('csrf',csrf());fd.append('file',b,'gorsel.jpg');
        fetch(save.getAttribute('data-save-png'),{method:'POST',body:fd,credentials:'same-origin',headers:{'Accept':'application/json'}}).then(function(r){return r.json()}).then(function(j){
          if(j.redirect)location.href=j.redirect;else{save.disabled=false;save.textContent='Görseli kaydet';say(j.error||'Kaydedilemedi')}})},'image/jpeg',0.92)};
    img.onerror=function(){save.disabled=false;save.textContent='Görseli kaydet';say('Görsel oluşturulamadı')};
    img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml)})}
  document.addEventListener('click',function(e){var b=e.target.closest('[data-print]');if(b){e.preventDefault();window.print()}});
  // gönderi önizlemesi: metin + hashtag canlı; sekmeler
  var cap=$('#caption'),tags=$('#hashtags');
  function pvUpd(){var t=(cap?cap.value:'').trim();var h=(tags?tags.value:'').trim();var full=[t,h].filter(Boolean).join('\n\n');
    $$('[data-pv-text]').forEach(function(el){var lim=el.closest('.pv-instagram')?125:el.closest('.pv-linkedin')?210:240;
      el.textContent=full.length>lim?full.slice(0,lim)+'… daha fazla':full||'Metin burada görünecek.'})}
  if(cap){cap.addEventListener('input',pvUpd);if(tags)tags.addEventListener('input',pvUpd);pvUpd()}
  $$('[data-pv-tab]').forEach(function(b){b.addEventListener('click',function(){var k=b.getAttribute('data-pv-tab');
    $$('[data-pv-tab]').forEach(function(x){x.classList.toggle('on',x===b)});$$('[data-pv]').forEach(function(p){p.hidden=p.getAttribute('data-pv')!==k})})});
  // imza ekle
  $$('[data-sig]').forEach(function(b){b.addEventListener('click',function(){var src=$(b.getAttribute('data-sig')),dst=$(b.getAttribute('data-target'));if(!src||!dst)return;
    var v=src.value;if(dst.value.indexOf(v)<0){dst.value=dst.value.replace(/\s+$/,'')+(dst.value.trim()?'\n\n':'')+v;dst.dispatchEvent(new Event('input'))}})});
  // takvimde sürükle-bırak
  var dnd=$('[data-dnd="1"]');
  if(dnd){var drag=null;
    document.addEventListener('dragstart',function(e){var c=e.target.closest&&e.target.closest('[data-post]');if(!c)return;drag=c;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',c.getAttribute('data-post'));c.classList.add('dragging')});
    document.addEventListener('dragend',function(){if(drag)drag.classList.remove('dragging');$$('.drop').forEach(function(x){x.classList.remove('drop')})});
    $$('[data-day]').forEach(function(cell){
      cell.addEventListener('dragover',function(e){if(!drag)return;e.preventDefault();cell.classList.add('drop')});
      cell.addEventListener('dragleave',function(){cell.classList.remove('drop')});
      cell.addEventListener('drop',function(e){e.preventDefault();cell.classList.remove('drop');if(!drag)return;var id=drag.getAttribute('data-post');var fd=new URLSearchParams();
        fd.append('csrf',csrf());fd.append('gun',cell.getAttribute('data-day'));if(cell.getAttribute('data-time'))fd.append('saat',cell.getAttribute('data-time'));
        fetch('/gonderi/'+id+'/zaman',{method:'POST',body:fd,headers:{'x-csrf':csrf()},credentials:'same-origin'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){
          if(!r.ok)return say(j.error||'Taşınamadı');location.reload()})})})})}
  // görev panosu ve takvimi: kart bırakılan sütunun durumunu ya da günün tarihini alır
  if($('[data-drop]')){var tk=null;
    document.addEventListener('dragstart',function(e){var x=e.target.closest&&e.target.closest('[data-task]');if(!x)return;tk=x;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',x.getAttribute('data-task'));x.classList.add('dragging')});
    document.addEventListener('dragend',function(){if(tk)tk.classList.remove('dragging');tk=null;$$('.drop').forEach(function(x){x.classList.remove('drop')})});
    $$('[data-drop]').forEach(function(z){z.addEventListener('dragover',function(e){if(!tk)return;e.preventDefault();z.classList.add('drop')});z.addEventListener('dragleave',function(e){if(!z.contains(e.relatedTarget))z.classList.remove('drop')});
      z.addEventListener('drop',function(e){if(!tk)return;e.preventDefault();if(z.contains(tk))return;var fd=new URLSearchParams();fd.append('csrf',csrf());fd.append(z.getAttribute('data-drop'),z.getAttribute('data-value'));
        fetch('/gorev/'+tk.getAttribute('data-task')+'/tasi',{method:'POST',body:fd,headers:{'x-csrf':csrf(),'Accept':'application/json'},credentials:'same-origin'}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)return say(j.error||'Taşınamadı');location.reload()})})})})}
  // görev uyarısı: süresi dolan ya da hatırlatma zamanı gelen görev; kapatılan uyarı o tarih için bir daha çıkmaz
  if($('[data-tasks]')&&!/^\/gorev/.test(location.pathname)){var AK='as:gorev-uyari';var shutA=function(v){try{if(v)localStorage.setItem(AK,JSON.stringify(v.slice(-40)));return JSON.parse(localStorage.getItem(AK)||'[]')}catch(e){return[]}};
    var look=function(){if(document.hidden||$('dialog[open]'))return;fetch('/gorevler/uyari?kapali='+encodeURIComponent(shutA().join(',')),{credentials:'same-origin'}).then(function(r){return r.ok&&!r.redirected?r.text():''}).then(function(h){var o=$('.tk-al');if(o)o.remove();if(h)$('.app').insertAdjacentHTML('beforeend',h)}).catch(function(){})};
    setTimeout(look,1500);setInterval(look,120000);
    document.addEventListener('click',function(e){var a=e.target.closest('.tk-al');if(!a||!e.target.closest('[data-alert-x],a[data-panel]'))return;shutA(shutA().concat(a.getAttribute('data-alert')));if(e.target.closest('[data-alert-x]')){a.remove();look()}else setTimeout(function(){a.remove()},0)})}
  // müşteri onay sayfası: ad bir kez yazılır, bu cihazda hatırlanır
  $$('input[data-remember]').forEach(function(i){var k='as:'+i.getAttribute('data-remember');try{if(!i.value)i.value=localStorage.getItem(k)||'';i.addEventListener('change',function(){localStorage.setItem(k,i.value)})}catch(e){}});
  // etkin sekme görünür olsun (telefonda sekmeler yana kayar)
  var ta=$('.tabs a.on');if(ta)ta.parentNode.scrollLeft=ta.offsetLeft-ta.parentNode.offsetLeft-40;
  // arama: menüdeki "Ara" ya da Ctrl+K; betik yoksa /ara sayfası açılır
  var ara=function(){var d=$('#ara');if(!d){d=document.createElement('dialog');d.id='ara';d.className='ara';d.setAttribute('aria-label','Ara');d.innerHTML='<div class="ara-in"><div class="ara-t"><input type="search" maxlength="80" placeholder="Gönderi, marka ya da sayfa" aria-label="Ara" autocomplete="off"><button type="button">Kapat</button></div><div class="ar-r" aria-live="polite"></div></div>';$('.app').appendChild(d);
      var i=$('input',d),o=$('.ar-r',d),tm,no=0;var run=function(){var k=++no;fetch('/ara?parca=1&q='+encodeURIComponent(i.value),{credentials:'same-origin'}).then(function(r){if(!r.ok||r.headers.get('X-Panel')!=='1')throw 0;return r.text()}).then(function(h){if(k===no)o.innerHTML=h}).catch(function(){if(k===no)o.innerHTML='<p class="ar-n">Arama yapılamadı. Bağlantınızı kontrol edin.</p>'})};d.__run=run;
      i.addEventListener('input',function(){clearTimeout(tm);tm=setTimeout(run,180)});$('button',d).onclick=function(){d.close()};d.addEventListener('click',function(e){if(e.target===d||e.target.closest('a[data-panel]'))d.close()});
      d.addEventListener('keydown',function(e){var l=$$('.ar-r a,.ar-r button',d),n=l.indexOf(document.activeElement);if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();var t=n+(e.key==='ArrowDown'?1:-1);(t<0?i:l[Math.min(t,l.length-1)]||i).focus()}else if(e.key==='Enter'&&e.target===i&&l[0]&&i.value.trim()){e.preventDefault();l[0].click()}})}
    d.showModal();$('input',d).select();d.__run()};
  document.addEventListener('click',function(e){if(!window.HTMLDialogElement||e.ctrlKey||e.metaKey||e.shiftKey||!e.target.closest('[data-ara]'))return;e.preventDefault();if($('#side').classList.contains('open'))drawer(false);ara()});
  document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='k'&&$('[data-ara]')&&!$('dialog[open]')){e.preventDefault();ara()}});
  // kaydedilmemiş değişiklik: uzun formlardan kaydetmeden çıkarken tarayıcı uyarır
  $$('form[data-guard]').forEach(function(f){var d=function(){return $$('input,textarea,select',f).some(function(x){return x.name&&x.type!=='hidden'&&chg(x)})};var out=0;var mark=function(){f.classList.toggle('dirty',d())};f.addEventListener('input',mark);f.addEventListener('change',mark);
    f.addEventListener('submit',function(e){if(!e.defaultPrevented)out=1});addEventListener('pageshow',function(e){if(e.persisted)out=0});addEventListener('beforeunload',function(e){if(!out&&d()){e.preventDefault();e.returnValue=''}})});
  var cur=$('.su-pills li.cur');if(cur&&cur.scrollIntoView)cur.scrollIntoView({block:'nearest',inline:'center'});
  // marka kurulumu: logo seçilince önizleme ve renk önerisi (en sık görülen iki belirgin renk ana/vurgu, en açık zemin, en koyu yazı)
  $$('input[data-logo-colors]').forEach(function(inp){inp.addEventListener('change',function(){var x=inp.files&&inp.files[0];if(!x)return;var u=URL.createObjectURL(x);var im=new Image();
    im.onload=function(){var box=$('.su-logo');if(box){var ph=box.querySelector('img,.su-ph');var ni=document.createElement('img');ni.src=u;ni.alt='Seçilen logo';if(ph)ph.replaceWith(ni)}
      var c=document.createElement('canvas');c.width=c.height=64;var g=c.getContext('2d');g.drawImage(im,0,0,64,64);var d;try{d=g.getImageData(0,0,64,64).data}catch(e){return}
      var cnt={};for(var i=0;i<d.length;i+=4){if(d[i+3]<128)continue;var k=(d[i]>>4)+','+(d[i+1]>>4)+','+(d[i+2]>>4);cnt[k]=(cnt[k]||0)+1}
      var hex=function(k){return '#'+k.split(',').map(function(v){var n=(+v<<4)+8;return ('0'+n.toString(16)).slice(-2)}).join('')};
      var lum=function(k){var p=k.split(',').map(Number);return .2126*p[0]+.7152*p[1]+.0722*p[2]};var sat=function(k){var p=k.split(',').map(Number);return Math.max.apply(0,p)-Math.min.apply(0,p)};
      var ks=Object.keys(cnt).sort(function(a,b){return cnt[b]-cnt[a]});if(!ks.length)return;
      var far=function(a,b){var p=a.split(',').map(Number),q=b.split(',').map(Number);return Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])+Math.abs(p[2]-q[2])>6};
      var mid=ks.filter(function(k){return lum(k)>1.5&&lum(k)<14||sat(k)>4});var pr=mid[0]||ks[0];var ac=mid.filter(function(k){return far(k,pr)})[0];
      var set=function(r,v){var el=$('input[data-role='+r+']');if(el&&v)el.value=v};set('primary',hex(pr));if(ac)set('accent',hex(ac));
      var light=ks.filter(function(k){return lum(k)>=13})[0];var dark=ks.filter(function(k){return lum(k)<=3})[0];if(light)set('bg',hex(light));if(dark)set('text',hex(dark))};
    im.src=u})});
  // fotoğraf yüklerken JPEG'e çevir (Instagram yalnız JPEG kabul eder)
  $$('form[data-jpeg]').forEach(function(f){f.addEventListener('submit',function(e){var inp=f.querySelector('input[type=file]');if(!inp||!inp.files.length||f.__done)return;
    var need=[].some.call(inp.files,function(x){return x.type!=='image/jpeg'&&/^image\/(png|webp)$/.test(x.type)});if(!need||!window.DataTransfer)return;e.preventDefault();
    var dt=new DataTransfer();var files=[].slice.call(inp.files);var i=0;
    (function next(){if(i>=files.length){inp.files=dt.files;f.__done=true;f.submit();return}var x=files[i++];
      if(x.type==='image/jpeg'||!/^image\/(png|webp)$/.test(x.type)){dt.items.add(x);return next()}
      var u=URL.createObjectURL(x);var im=new Image();im.onload=function(){var c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0);
        c.toBlob(function(b){dt.items.add(new File([b],x.name.replace(/\.\w+$/,'')+'.jpg',{type:'image/jpeg'}));URL.revokeObjectURL(u);next()},'image/jpeg',0.92)};im.onerror=function(){dt.items.add(x);next()};im.src=u})()})});
// küçük önizleme: asıl görsel geldiyse 640 piksellik JPEG'i burada üretilip sunucuya bir kez yazılır; sonraki açılış hafif olur
  var tq=[],tb=0,ts={};var small=function(im){var m=/^\/medya\/(\d+)\?k=1$/.exec(im.getAttribute('src')||'');if(!m||ts[m[1]]||Math.max(im.naturalWidth,im.naturalHeight)<=720)return;ts[m[1]]=1;tq.push([m[1],im]);if(!tb){tb=1;setTimeout(tn,600)}};
  var tn=function(){var x=tq.shift();if(!x||!csrf()){tb=0;return}var im=x[1],k=640/Math.max(im.naturalWidth,im.naturalHeight),c=document.createElement('canvas');c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));var g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';
    try{g.drawImage(im,0,0,c.width,c.height)}catch(e){return tn()}
    c.toBlob(function(b){if(!b)return tn();var fd=new FormData();fd.append('csrf',csrf());fd.append('file',b,'k.jpg');fetch('/medya/'+x[0]+'/kucuk',{method:'POST',body:fd,credentials:'same-origin',headers:{Accept:'application/json'}}).then(function(r){if(r.status===403){tq=[]}setTimeout(tn,120)}).catch(function(){tq=[];tb=0})},'image/jpeg',0.82)};
  document.addEventListener('load',function(e){if(e.target.tagName==='IMG')small(e.target)},true);$$('img[src*="?k=1"]').forEach(function(i){if(i.complete&&i.naturalWidth)small(i)});
})();
`;
