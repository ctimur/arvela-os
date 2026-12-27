// Arvela Social — tarayıcı betiği (CSP: yalnız bu dosya). Menü, sayaçlar, kopyala, şablonu PNG'ye çevirip kaydet.
export const CLIENT_JS = String.raw`
(function(){
var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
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
      d.addEventListener('cancel',function(ev){ev.preventDefault();close()});d.addEventListener('close',function(){document.documentElement.style.overflow=''})}
    var close=function(){var t=$$('textarea,input[type=datetime-local]',d).some(function(x){return x.value!==x.defaultValue});if(t&&!confirm('Kaydedilmemiş değişiklik var. Kapatılsın mı?'))return;d.close()};
    d.innerHTML=h;d.scrollTop=0;document.documentElement.style.overflow='hidden';if(!d.open)d.showModal();var t=$('#pan-h');if(t)t.focus()}).catch(function(){location.href=a.href})});
document.addEventListener('click',function(e){
  var m=e.target.closest('[data-menu]'); if(m){drawer(!$('#side').classList.contains('open'));return}
  if($('#side')&&$('#side').classList.contains('open')&&!e.target.closest('#side')){e.preventDefault();drawer(false);return}
  var c=e.target.closest('[data-copy]'); if(c){var t=$(c.getAttribute('data-copy'));var v=t?(t.value||t.textContent):'';
    (navigator.clipboard?navigator.clipboard.writeText(v):Promise.reject()).then(function(){var o=c.textContent;c.textContent='Kopyalandı';setTimeout(function(){c.textContent=o},1500)},function(){if(t&&t.select){t.select();document.execCommand('copy')}});e.preventDefault()}
});
document.addEventListener('submit',function(e){var f=e.target;var q=f.getAttribute('data-confirm')||(e.submitter&&e.submitter.getAttribute('data-confirm'));if(q&&!confirm(q))e.preventDefault()});
// uzun süren işlemler: gönderim sırasında düğmeyi kilitle ve durum yaz (data-busy); çalışan işlerde sayfayı yenile (data-reload="sn")
document.addEventListener('submit',function(e){var f=e.target;if(e.defaultPrevented||!f.hasAttribute('data-busy'))return;var b=e.submitter||f.querySelector('button');if(!b)return;if(f.__busy){e.preventDefault();return}f.__busy=1;
  if(b.name){var h=document.createElement('input');h.type='hidden';h.name=b.name;h.value=b.value;f.appendChild(h)}b.setAttribute('aria-busy','true');b.textContent=f.getAttribute('data-busy');setTimeout(function(){b.disabled=true},0)});
$$('[data-reload]').forEach(function(el){setTimeout(function(){location.reload()},(+el.getAttribute('data-reload')||5)*1000)});
// sayfa rehberi: ilk ziyarette kendiliğinden açılır (her sayfa bir kez); "?" düğmesi her zaman açar
var gd=$('#guide');
if(gd&&gd.showModal){var gk='asg:'+gd.getAttribute('data-guide');var ls=function(k,v){try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch(e){return null}};
  var off=$('[data-guide-off]',gd);if(off){off.checked=ls('asg:off')==='1';off.addEventListener('change',function(){ls('asg:off',off.checked?'1':'0')})}
  gd.addEventListener('close',function(){ls(gk,'1')});
  gd.addEventListener('click',function(e){if(e.target!==gd)return;var r=gd.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)gd.close()});
  document.addEventListener('click',function(e){if(e.target.closest('[data-guide-open]')){e.preventDefault();if(!gd.open)gd.showModal()}});
  if(ls(gk)!=='1'&&ls('asg:off')!=='1'&&!location.hash)setTimeout(function(){if(!gd.open)gd.showModal()},350)}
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
          if(j.redirect)location.href=j.redirect;else{save.disabled=false;save.textContent='Görseli kaydet';alert(j.error||'Kaydedilemedi')}})},'image/jpeg',0.92)};
    img.onerror=function(){save.disabled=false;save.textContent='Görseli kaydet';alert('Görsel oluşturulamadı')};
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
          if(!r.ok)alert(j.error||'Taşınamadı');location.reload()})})})})}
  // müşteri onay sayfası: ad bir kez yazılır, bu cihazda hatırlanır
  $$('input[data-remember]').forEach(function(i){var k='as:'+i.getAttribute('data-remember');try{if(!i.value)i.value=localStorage.getItem(k)||'';i.addEventListener('change',function(){localStorage.setItem(k,i.value)})}catch(e){}});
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
})();
`;
