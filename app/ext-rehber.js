// Arvela OS — "Bu sayfada ne yapabilirsin?" bölümü (0.42): her sayfanın üstünde, o sayfada yapılabilecekler.
// Giriş cümlesi ve "Sonra ne olur" ext-guide.js'teki PAGES'ten gelir; buradaki satırlar yapılacakları sıralar.
// Satır: [emoji, ne yapılır (TR), kısa açıklama (TR), EN, EN açıklama]. role verilirse yalnız o rol görür.
const S = (e, tb, ta, eb, ea, role) => ({ e, b: [tb, eb], a: [ta, ea], role });
export const YAP = [
  [/^\/panel$/, [
    S('🥇', 'En üstteki işten başlayın', 'Sıralama aciliyete göredir; düğme sizi doğrudan o kayda götürür.', 'Start with the top item', 'Items are sorted by urgency; the button takes you straight to the record.'),
    S('⛵', 'İşlerin nerede olduğuna bakın', 'Hangi işin hangi aşamada durduğunu ve müşteride bekleyenleri görürsünüz.', 'See where work stands', 'Check which job is at which stage and what is waiting on clients.'),
    S('📅', 'Günün saatli işlerini izleyin', 'Görüşme, hatırlatma ve bugün biten görevler tek akışta durur.', 'Follow today\'s schedule', 'Calls, reminders and tasks due today sit in one timeline.'),
    S('✅', 'Aklınıza geleni göreve çevirin', 'Ctrl + G her sayfada görev penceresini açar.', 'Turn a thought into a task', 'Ctrl + G opens the task window on every page.')]],
  [/^\/gorevler$/, [
    S('✅', 'Görev ekleyin', 'Ctrl + G ya da “Görev ekle”. Kişiyi ve zamanı seçin; projesiz de olabilir.', 'Add a task', 'Press Ctrl + G or “Add task”. Pick a person and a time; no project needed.', 'ekip'),
    S('☑️', 'Biten işi işaretleyin', 'Satırın başındaki kutuya dokunun. Akıştaysa sıradaki aşama açılır.', 'Tick off finished work', 'Tap the box at the start of the row. If it is a stage, the next one opens.'),
    S('⏰', 'Yetişmeyeni erteleyin', '1 saatten 1 haftaya kadar; erteleme görevin geçmişine yazılır.', 'Snooze what will not make it', 'From 1 hour to 1 week; it is kept in the task history.', 'ekip'),
    S('🗂️', 'Görünümü seçin', 'Liste sırayı, Pano aşamaları, Takvim günleri gösterir. Panoda kartı sürükleyin.', 'Pick a view', 'List shows order, Board shows stages, Calendar shows days. Drag cards on the board.'),
    S('👥', 'Ekibin yükünü görün', '“Tüm ekip” sekmesinde kimde kaç açık ve geciken iş olduğu yazar.', 'See the team\'s load', 'The “Whole team” tab shows open and late work per person.', 'ekip')]],
  [/^\/gorevler\/yeni$/, [
    S('✍️', 'İşi bir cümleyle yazın', 'Fiille bitirin: “Ana sayfa görselini yenile”.', 'Write the job in one line', 'Start with a verb: “Refresh the home page image”.'),
    S('👤', 'Kimin yapacağını seçin', 'Birden çok kişi seçebilirsiniz; hepsine bildirim gider.', 'Choose who does it', 'You can pick several people; all are notified.'),
    S('🔁', 'Düzenli işse tekrarlatın', '“Tekrarla” alanından aralığı seçin; sonrakiler kendiliğinden açılır.', 'Repeat regular work', 'Pick an interval under “Repeat”; the next ones open by themselves.'),
    S('📎', 'Gerekirse ayrıntı ekleyin', 'Kontrol listesi, dosya, izleyen ve hatırlatma isteğe bağlıdır.', 'Add detail if needed', 'Checklist, files, watchers and a reminder are optional.')]],
  [/^\/gorev\/\d+$/, [
    S('🔄', 'Durumu değiştirin', '“Bitti” dediğinizde akış ilerler, işi verene haber gider.', 'Change the status', '“Done” moves the flow on and tells the person who asked for it.'),
    S('⏳', 'Neyi beklediğinizi yazın', 'Ekip işin neden durduğunu listede görür.', 'Say what you are waiting for', 'The team sees in the list why it is on hold.'),
    S('💬', 'Not ve dosya ekleyin', 'İlgili herkes bildirim alır; müşteri görmez.', 'Add notes and files', 'Everyone involved is notified; the client does not see them.'),
    S('☑️', 'Küçük adımlara bölün', 'Kontrol listesinde işaretledikçe ilerleme görünür.', 'Split it into small steps', 'Progress shows as you tick the checklist.'),
    S('👥', 'Kişi ekleyin', 'Birden çok sorumlu ve izleyen olabilir.', 'Add people', 'A task can have several owners and watchers.', 'ekip')]],
  [/^\/gorevler\/tekrar$/, [
    S('🔁', 'Düzenli işleri bir kez kurun', 'Yeni görev formunda “Tekrarla” alanını seçin: her gün, her hafta, her ay…', 'Set up regular work once', 'Choose “Repeat” in the new-task form: daily, weekly, monthly…'),
    S('⏸️', 'Ara verin, sonra sürdürün', 'Durdurulan işte yeni görev açılmaz; ayarları kaybolmaz.', 'Pause and resume', 'A paused item opens no new tasks and keeps its settings.'),
    S('✏️', 'Ada dokunup değiştirin', 'Kişi, gün, saat, kontrol listesi ve bitiş tarihi oradadır.', 'Open one to change it', 'People, day, time, checklist and end date are there.')]],
  [/^\/gorevler\/tekrar\/\d+$/, [
    S('🗓️', 'Aralığı ya da günü değiştirin', 'Sayım yeni seçtiğiniz günden başlar.', 'Change the interval or day', 'Counting restarts from the day you pick.'),
    S('👤', 'Yapacak kişiyi değiştirin', 'Sıradaki görev yeni kişiye açılır, ona bildirim gider.', 'Change who does it', 'The next task goes to the new person, who is notified.'),
    S('🏁', 'Bitiş tarihi koyun', 'O günden sonra görev açılmaz.', 'Set an end date', 'No tasks are created after that day.')]],
  [/^\/toplanti$/, [
    S('🗒️', 'Notu yapıştırın', 'Düzgün cümle gerekmez; kim, ne, ne zaman yeter.', 'Paste the note', 'No tidy sentences needed; who, what and when are enough.'),
    S('🔗', 'Müşteriyi ya da projeyi seçin', 'Görevler oraya bağlanır.', 'Pick the client or project', 'Tasks are linked there.'),
    S('🛡️', 'Adları merak etmeyin', 'Müşteri ve ekip adları gizlenip gönderilir, cevapta yerine konur.', 'Names are protected', 'Client and team names are hidden when sent and restored in the answer.')]],
  [/^\/toplanti\/\d+$/, [
    S('🔍', 'Özeti okuyun', 'Yanlış anlaşılan varsa görevi düzeltin.', 'Read the summary', 'Fix a task if something was misread.'),
    S('👤', 'Kişi ve tarihi tamamlayın', 'Notta yazmayanlar boş gelir.', 'Fill in people and dates', 'What the note did not say is left empty.'),
    S('✅', 'İşaretli görevleri ekleyin', 'İstemediğinizin işaretini kaldırın.', 'Add the ticked tasks', 'Untick the ones you do not want.')]],
  [/^\/takvim$/, [
    S('🔗', 'Google hesabınızı bağlayın', 'Açılan Google ekranında takvim iznini işaretleyin.', 'Connect your Google account', 'Tick the calendar permission on the Google screen.'),
    S('📱', 'Telefonunuzda bakın', 'Google Takvim uygulamasında “Arvela OS” takvimi görünür olmalı.', 'Check on your phone', 'Make sure the “Arvela OS” calendar is visible in the Google Calendar app.'),
    S('🔄', 'Hemen görmek isterseniz', '“Şimdi eşitle” beş dakikayı beklemeden günceller.', 'To see it right away', '“Sync now” updates without waiting five minutes.')]],
  [/^\/ozetler$/, [
    S('🗓️', 'Ayı seçin', 'Geçen ayın taslakları ayın ilk günlerinde kendiliğinden gelir.', 'Pick the month', 'Drafts for last month arrive in the first days of the month.'),
    S('✍️', 'Eksik olanı hazırlayın', 'Müşterinin yanındaki “Taslak hazırla” o ayın biten işlerinden taslak yapar.', 'Prepare a missing one', '“Prepare draft” next to a client builds a draft from that month’s finished work.'),
    S('🔍', 'Kontrol bekleyeni açın', 'Portala koymadan müşteri hiçbir şey görmez.', 'Open one awaiting review', 'The client sees nothing until you put it on the portal.')]],
  [/^\/ozetler\/\d+$/, [
    S('🔍', 'Metni okuyun', 'İç işler ya da yanlış anlaşılan bir satır varsa silin.', 'Read the text', 'Delete any internal or misread line.'),
    S('📈', 'Sonuçları ekleyin', 'Başvuru, satış, ziyaret gibi rakamları siz yazın.', 'Add the results', 'Type in figures such as leads, sales or visits yourself.'),
    S('📬', 'Portala koyun ve haber verin', 'Hazır mesajı kendi WhatsApp’ınızdan tek dokunuşla gönderirsiniz.', 'Publish and let them know', 'Send the ready message from your own WhatsApp in one tap.')]],
  [/^\/portal\/ozet\/\d+$/, [
    S('📬', 'Bu ayı okuyun', 'Ne yaptık, ne sonuç aldık, sırada ne var.', 'Read this month', 'What we did, what came of it, what is next.'),
    S('🗂️', 'Diğer aylara bakın', 'Eski özetler sayfanın altındadır.', 'See other months', 'Earlier summaries are at the bottom of the page.')]],
  [/^\/gorevler\/sablonlar$/, [
    S('📋', 'Hazır bir liste seçin', 'Yeni müşteri karşılama, site yayını, reklam açılışı gibi listeler hazır gelir.', 'Pick a ready-made list', 'Client onboarding, website launch, ad campaign and more are included.'),
    S('✍️', 'Kendi listenizi yapın', 'Sık yaptığınız işi alttaki “Yeni şablon” ile bir kez yazın.', 'Make your own', 'Write down work you repeat once, with “New template” below.')]],
  [/^\/gorevler\/sablonlar\/\d+$/, [
    S('🚀', 'Listeyi bir işe ekleyin', 'Müşteri ya da projeyi ve başlangıç gününü seçin; tarihler kendiliğinden dolar.', 'Add the list to a job', 'Pick the client or project and the start day; dates fill in by themselves.'),
    S('☑️', 'Gereksiz adımı çıkarın', 'İşaretini kaldırdığınız adım bu sefer eklenmez.', 'Skip a step', 'Steps you untick are left out this time.'),
    S('✏️', 'Şablonu düzenleyin', 'Adım, gün, kişi ve kontrol listesi. Eklenmiş görevler değişmez.', 'Edit the template', 'Steps, days, people and checklists. Tasks already added stay as they are.')]],
  [/^\/onaylar$/, [
    S('👀', 'Bekleyen kararları görün', 'Üstteki seçimle onaylanan ve düzeltme istenenlere geçin.', 'See pending decisions', 'Use the filter for approved ones and change requests.'),
    S('📞', 'Telefonda alınan kararı işleyin', 'Kararı açıp müşteri adına kaydedin; bağlı iş ilerler.', 'Record a decision made by phone', 'Open it and save the decision for the client; the linked job moves on.')]],
  [/^\/onaylar\/\d+$/, [
    S('✏️', 'İsteği düzeltin', 'Karar gelene kadar konu, açıklama ve seçenekler değişebilir.', 'Edit the request', 'Subject, text and options can change until a decision comes in.'),
    S('🔗', 'Müşteriye bağlantı gönderin', 'Müşteri giriş yapmadan, e-posta koduyla karar verir.', 'Send the client a link', 'The client decides with an email code, no sign-in needed.'),
    S('✅', 'Kararı müşteri adına kaydedin', 'Kayıtta “Ekip işledi” olarak görünür.', 'Record the decision yourself', 'It is marked as entered by the team.')]],
  [/^\/satis$/, [
    S('🔥', 'Sıcak adaya hemen dönün', 'Skoru yüksek olan üstte durur; mesai içinde 15 dakikada aramayı hedefleyin.', 'Call hot leads right away', 'The highest scores are on top; aim to call within 15 minutes in working hours.'),
    S('➕', 'Aday ekleyin', 'Telefonla ya da yüz yüze gelen kişiyi elle kaydedin.', 'Add a lead', 'Save people who came by phone or in person.'),
    S('➡️', 'Aşamayı ilerletin', 'Her adayın sonraki adımı ve tarihi olsun; o gün Bugün\'e düşer.', 'Move the stage', 'Give each lead a next step and date; it shows up on Today that day.')]],
  [/^\/satis\/\d+$/, [
    S('📞', 'Görüşme notu yazın', 'Konuşulanlar tarih sırasıyla birikir.', 'Write a call note', 'Conversations collect in date order.'),
    S('📅', 'Sonraki adımı belirleyin', 'Tarih verirseniz o gün size hatırlatılır.', 'Set the next step', 'Add a date and you are reminded that day.'),
    S('🎉', 'Kazanıldı olarak işaretleyin', 'Aday müşteriye dönüşür; teklif ve proje açabilirsiniz.', 'Mark as won', 'The lead becomes a client; then open a quote and project.')]],
  [/^\/randevular$/, [
    S('🗓️', 'Yaklaşan görüşmeleri görün', 'Kişi, saat ve konu tek satırdadır.', 'See upcoming calls', 'Person, time and topic are on one line.'),
    S('📝', 'Görüşmeden önce bakın', 'Formda yazdıkları ihtiyaç burada durur; en az 15 dakika ayırın.', 'Prepare before the call', 'What they wrote in the form is here; set aside at least 15 minutes.')]],
  [/^\/musteriler$/, [
    S('🔎', 'Müşteriyi bulun', 'Satıra dokununca bütün geçmişi açılır.', 'Find a client', 'Open a row to see the full history.'),
    S('➕', 'Yeni müşteri ekleyin', 'Firma adı yeter; kalanını sonra tamamlayın.', 'Add a client', 'The company name is enough; fill in the rest later.'),
    S('⛵', 'Filonun durumuna bakın', 'İlgi bekleyen ve takip isteyen müşteriler ayrı renkte durur.', 'Check the fleet', 'Clients that need attention stand out in colour.')]],
  [/^\/musteriler\/\d+$/, [
    S('🧩', 'Hizmet ekleyin', 'Hizmet kitabı müşteriye kopyalanır, ona özel düzenlenir.', 'Add a service', 'The playbook is copied to the client and can be tailored.'),
    S('📁', 'Proje açın', 'Aşamalar görev olarak kendiliğinden kurulur.', 'Open a project', 'Its stages are set up as tasks.'),
    S('🔑', 'Portala davet edin', 'Müşteri işlerini kendi ekranından izler.', 'Invite to the portal', 'The client follows the work on their own screen.'),
    S('✅', 'Bu müşteri için görev ekleyin', 'Ctrl + G ile eklenen görev bu sayfaya bağlanır.', 'Add a task for this client', 'Tasks added with Ctrl + G are linked to this page.')]],
  [/^\/musteriler\/\d+\/siteler$/, [
    S('🌐', 'Site ekleyin', 'Alan adını yazın; sağlık bilgisi eşitlemeyle dolar.', 'Add a site', 'Type the domain; health data fills in with the sync.'),
    S('🛡️', 'Riskleri görün', 'SSL, sürüm ve bilinen açıklar her sitenin yanındadır.', 'See the risks', 'SSL, version and known vulnerabilities are next to each site.')]],
  [/^\/musteriler\/\d+\/gorunum$/, [
    S('🎨', 'Müşterinin logosunu yükleyin', 'Müşteri portala ilk girdiğinde kendi markasını görür.', 'Upload the client\'s logo', 'The client sees their own brand on first sign-in.'),
    S('🌅', 'Kapak fotoğrafı ekleyin', 'Müşterinin iş yerinden yatay bir fotoğraf seçin.', 'Add a cover photo', 'Pick a landscape photo of the client\'s business.')]],
  [/^\/musteriler\/\d+\/karar$/, [
    S('📧', 'Bağlantıyı e-postayla gönderin', 'Müşteri 6 haneli kodla doğrulayıp karar verir.', 'Email the link', 'The client verifies with a 6-digit code and decides.'),
    S('💬', 'WhatsApp\'tan paylaşın', 'Bağlantıyı oluşturup kopyalayın; bir kez gösterilir.', 'Share it on WhatsApp', 'Create and copy the link; it is shown once.'),
    S('🚫', 'Eski bağlantıyı iptal edin', 'Yanlış kişiye gittiyse hemen kapatın.', 'Revoke an old link', 'Close it at once if it reached the wrong person.')]],
  [/^\/teklifler$/, [
    S('📄', 'Teklif hazırlayın', 'Müşteriyi seçin, kalemleri katalogdan ekleyin.', 'Prepare a quote', 'Pick the client and add items from the catalogue.'),
    S('📬', 'Bekleyenleri takip edin', 'Müşterideki teklifleri üstteki şeritte görürsünüz.', 'Follow up pending quotes', 'The bar on top shows quotes that are with clients.')]],
  [/^\/teklifler\/\d+$/, [
    S('🧮', 'Kalemleri düzenleyin', 'Toplam ve KDV kendiliğinden hesaplanır.', 'Edit the items', 'Total and VAT are calculated for you.'),
    S('📤', 'Müşteriye gönderin', 'Portalına düşer; gönderdikten sonra kalemler kilitlenir.', 'Send it to the client', 'It lands in their portal; items lock once sent.'),
    S('💸', 'Onaydan sonra faturaya çevirin', 'Kalemler ve anlaşılan fiyatlar taşınır.', 'Turn it into an invoice', 'Items and agreed prices carry over.')]],
  [/^\/projeler$/, [
    S('📁', 'Proje açın', 'Müşteriyi ve teslim tarihini seçin.', 'Open a project', 'Pick the client and the due date.'),
    S('🏁', 'Yarışı izleyin', 'Yelkenli ne kadar ilerideyse iş o kadar bitmiştir.', 'Watch the race', 'The further the sailboat, the more is done.'),
    S('🚨', 'Gecikenleri ayıklayın', 'Adının yanında geciken adım sayısı yazar.', 'Spot late projects', 'The number of late steps is next to the name.')]],
  [/^\/projeler\/\d+$/, [
    S('▶️', 'Sıradaki adımı tamamlayın', 'Altın renkli kart şimdi kimin ne yapacağını söyler.', 'Finish the next step', 'The gold card says who does what now.'),
    S('🧩', 'Hizmetten başlatın', 'Aşamalar, sorumlular ve tarihler tek seferde kurulur.', 'Start from a service', 'Stages, owners and dates are set up at once.'),
    S('🗂️', 'Görünümü değiştirin', 'Liste, Pano ya da Tablo; hangisi kolaysa.', 'Switch the view', 'List, Board or Table, whichever suits you.'),
    S('🙋', 'Müşteriden karar isteyin', 'Onay, seçim ya da bilgi; portalına ve e-postasına gider.', 'Ask the client to decide', 'Approval, choice or information; it goes to their portal and email.')]],
  [/^\/(projeler|hizmet)\/\d+\/kitap$/, [
    S('✏️', 'Aşamaları uyarlayın', 'Ad, süre ve sorumlu rolünü bu işe göre değiştirin.', 'Adapt the stages', 'Change names, durations and roles for this job.'),
    S('↩️', 'Asıl haline dönün', 'Beğenmezseniz özelleştirmeyi kaldırın.', 'Go back to the original', 'Remove the changes if you do not like them.')]],
  [/^\/paketler$/, [
    S('📦', 'İş paketi verin', 'Kapsamı, ücreti ve teslim tarihini yazın.', 'Hand out a package', 'Write the scope, pay and due date.', 'ekip'),
    S('📬', 'Size gelen işlere bakın', 'Kapsamı okuyup kabul edin.', 'See work offered to you', 'Read the scope and accept it.', 'freelancer'),
    S('👀', 'Teslimleri kontrol edin', 'İncelemedekileri kabul edince ücret bakiyeye geçer.', 'Review deliveries', 'Once accepted, the pay is added to the balance.', 'ekip')]],
  [/^\/paketler\/\d+$/, [
    S('⏱️', 'Süre girin', 'Saatlik işlerde ücret buradan hesaplanır.', 'Log time', 'Hourly pay is worked out from this.'),
    S('🔄', 'Durumu ilerletin', 'Bitince incelemeye gönderin; karşı tarafa haber gider.', 'Move the status', 'Send it for review when done; the other side is notified.')]],
  [/^\/siteler$/, [
    S('🚨', 'Acil olandan başlayın', 'Kırmızı siteler müdahale ister.', 'Start with the urgent ones', 'Red sites need action.'),
    S('🔗', 'Siteyi müşteriye bağlayın', 'Bağlı site müşterinin portalında görünür.', 'Link a site to a client', 'Linked sites show in the client portal.')]],
  [/^\/faturalar$/, [
    S('🗓️', 'Aylık faturaları açın', 'Aktif aylık hizmetlerden taslaklar tek tuşla hazırlanır.', 'Create monthly invoices', 'Drafts come from active monthly services in one click.'),
    S('💰', 'Kasaya geleni izleyin', 'Tahsil edilen, bekleyen ve geciken tutar üstte durur.', 'Watch the cash', 'Collected, pending and late amounts are on top.'),
    S('📞', 'Gecikeni hatırlatın', 'Vadesi geçen faturayı açıp müşteriye yazın.', 'Remind late payers', 'Open the overdue invoice and write to the client.')]],
  [/^\/faturalar\/ayarlar$/, [
    S('🏦', 'Banka bilgilerini girin', 'Müşteri ödeme yaparken bunları görür.', 'Enter bank details', 'Clients see these when they pay.'),
    S('🔢', 'Numara biçimini seçin', 'Yeni faturalar bu sırayla ilerler.', 'Choose the numbering', 'New invoices follow this order.')]],
  [/^\/faturalar\/\d+$/, [
    S('📤', 'Gönderin', 'Müşterinin portalına düşer ve vade başlar.', 'Send it', 'It lands in the client portal and the due date starts.'),
    S('✅', 'Ödemeyi kaydedin', 'Tarih, tutar ve dekont numarasını yazın.', 'Record the payment', 'Enter the date, amount and reference.'),
    S('🖨️', 'Yazdırın ya da PDF alın', 'Tarayıcının yazdır menüsü yeterlidir.', 'Print or save as PDF', 'Use your browser\'s print menu.')]],
  [/^\/odemeler$/, [
    S('💼', 'Bakiyeleri görün', 'Kabul edilen işlerin ücreti burada toplanır.', 'See balances', 'Pay for accepted work adds up here.'),
    S('💸', 'Ödeme kaydedin', 'Yaptığınız havaleyi girince bakiye düşer.', 'Record a payment', 'Enter the transfer and the balance drops.')]],
  [/^\/katalog$/, [
    S('🔎', 'Hizmeti bulun', 'Kategoriye göre dizilidir; ada dokununca kitabı açılır.', 'Find a service', 'Sorted by category; open one to see its playbook.'),
    S('🏷️', 'Fiyatlara bakın', 'Teklif ve faturalar bu listeden beslenir.', 'Check prices', 'Quotes and invoices use this list.', 'admin')]],
  [/^\/katalog\/\d+$/, [
    S('📚', 'İşin nasıl yürüdüğünü okuyun', 'Aşama, sorumlu, süre ve kabul ölçütü yazılıdır.', 'Read how the job runs', 'Stages, owners, time and acceptance criteria.'),
    S('✏️', 'Kitabı güncelleyin', 'Sonraki müşteri ve projeler yeni haliyle başlar.', 'Update the playbook', 'Future clients and projects start with the new version.')]],
  [/^\/otomasyonlar$/, [
    S('🔌', 'n8n\'i bağlayın', 'Adımlar sayfada; kurulum bir kez yapılır.', 'Connect n8n', 'The steps are on the page; you set it up once.'),
    S('🧾', 'Gönderimleri kontrol edin', 'Başarısız olan satır nedeniyle birlikte görünür.', 'Check deliveries', 'Failed rows show the reason.')]],
  [/^\/uygulama$/, [
    S('📱', 'Ana ekrana ekleyin', 'Telefonunuzun adımları açık gelir; mağazadan indirme yok.', 'Add it to your home screen', 'The steps for your phone are already open; no app store needed.'),
    S('🔔', 'Bildirimi açın', 'Yeni görev ve müşteri kararı uygulama kapalıyken de gelir.', 'Turn on notifications', 'New tasks and client decisions reach you even when the app is closed.', 'ekip')]],
  [/^\/karlilik$/, [
    S('📅', 'Ayı seçin', 'Gelir ve maliyet o ayın kayıtlarından hesaplanır.', 'Pick a month', 'Income and cost come from that month\'s records.'),
    S('👥', 'Saat maliyetini girin', 'Ekip sayfasında kişi başına bir kez yazılır; yalnız Yönetici görür.', 'Enter hourly costs', 'Set once per person on the Team page; only admins see it.'),
    S('🔎', 'Düşük marjı inceleyin', 'Müşteriye dokunup işlerine ve süresine bakın.', 'Look into low margins', 'Open the client to see its work and time.')]],
  [/^\/bildirimler$/, [
    S('🔔', 'Size gelenleri okuyun', 'Satıra dokununca ilgili kayda gider ve okundu olur.', 'Read what came in', 'Open a row to go to the record; it is marked as read.'),
    S('🧹', 'Türüne göre süzün', 'Görev, karar, para ve satış ayrı ayrı görünür.', 'Filter by type', 'See tasks, decisions, money and sales separately.')]],
  [/^\/ara$/, [
    S('🔎', 'Tek kutudan arayın', 'Müşteri, proje, görev, site, karar ve belge birlikte aranır.', 'Search from one box', 'Clients, projects, tasks, sites, decisions and documents at once.'),
    S('⌨️', 'Kısayolu kullanın', '⌘K ya da / her sayfada aramayı açar.', 'Use the shortcut', '⌘K or / opens search on every page.')]],
  [/^\/ekip$/, [
    S('💬', 'Telefonu yazın', 'Geciken işi tek dokunuşla WhatsApp\'tan hatırlatırsınız; mesajı siz gönderirsiniz.', 'Add a phone number', 'Remind them about overdue work on WhatsApp in one tap; you send the message.'),
    S('➕', 'Kişi ekleyin', 'Rolü siz seçersiniz; herkes yalnız yetkisi olanı görür.', 'Add people', 'You pick the role; everyone sees only what they may.'),
    S('🔒', 'Erişimi kapatın', 'Ayrılan kişinin hesabını pasif yapın; geçmişi kalır.', 'Close access', 'Deactivate people who leave; their history stays.')]],
  [/^\/kayitlar$/, [
    S('🕵️', 'Kim ne yaptı, görün', 'Her işlem kişi ve saatiyle kayıtlıdır.', 'See who did what', 'Every action is stored with person and time.')]],
  [/^\/veri-saklama$/, [
    S('⏳', 'Süreleri belirleyin', 'Eski adayların ve kayıtların ne kadar kalacağını seçin.', 'Set the periods', 'Choose how long old leads and records stay.'),
    S('🧹', 'Hemen uygulayın', 'Süresi dolanlar temizlenir; geri alınamaz.', 'Apply now', 'Expired data is removed; this cannot be undone.')]],
  [/^\/ayarlar$/, [
    S('🎨', 'Görünümü değiştirin', 'Temayı seçip yalnız kendinize önizleyebilirsiniz.', 'Change the look', 'Pick a theme and preview it just for yourself.'),
    S('👥', 'Ekibi yönetin', 'Kişi ekleyin, rol verin.', 'Manage the team', 'Add people and give roles.'),
    S('🤖', 'Yapay zekâyı ayarlayın', 'Hangi işte devreye gireceğine siz karar verirsiniz.', 'Set up AI', 'You decide where it steps in.')]],
  [/^\/ayarlar\/tema$/, [
    S('👁️', 'Önizleyin', 'Seçtiğiniz tema yalnız sizin ekranınızda açılır.', 'Preview', 'The theme opens on your screen only.'),
    S('✅', 'Etkinleştirin', 'Tüm ekip ve müşteri portalı yeni görünüme geçer.', 'Activate', 'The whole team and the client portal switch over.'),
    S('↔️', 'Yazı ve boşluğu seçin', 'Kompakt, Normal ve Geniş yalnız sizin için geçerlidir; hesap menüsündedir.', 'Choose the size', 'Compact, Normal and Wide apply only to you; find them in the account menu.')]],
  [/^\/ayarlar\/yapay-zeka$/, [
    S('🔛', 'Açın ya da kapatın', 'Kapalıyken hiçbir metin dışarı gönderilmez.', 'Turn it on or off', 'When off, no text is sent out.'),
    S('🛡️', 'Kişisel veriyi koruyun', 'Kutu işaretli değilken ad ve iletişim bilgisi gizlenir.', 'Protect personal data', 'Names and contact details are masked unless you tick the box.'),
    S('💵', 'Harcamayı sınırlayın', 'Aylık üst sınır dolunca yeni iş başlamaz; bu ay ne harcandığı üstte yazar.', 'Limit the spending', 'No new job starts once the monthly limit is reached; this month’s total is at the top.')]],
  [/^\/yapay-zeka\/\d+$/, [
    S('🔍', 'Taslağı okuyun', 'Gönderilen metin ve gelen sonuç yan yana durur.', 'Read the draft', 'See what was sent and what came back.')]],
  [/^\/ayarlar\/yedek$/, [
    S('💾', 'Son yedeğe bakın', 'Ne zaman alındığı ve geri yükleme testi burada.', 'Check the last backup', 'See when it ran and the restore test.')]],
  [/^\/ayarlar\/kararlar$/, [
    S('📧', 'Otomatik e-postayı seçin', 'Açıkken her onay isteğinde müşteriye bağlantı gider.', 'Choose automatic email', 'When on, each approval request sends the client a link.')]],
  [/^\/ayarlar\/randevu$/, [
    S('🗓️', 'Bağlantıyı kontrol edin', 'Siteden gelen görüşmeler bu ayarla buraya düşer.', 'Check the connection', 'Calls booked on the site arrive through this setting.')]],
  [/^\/ayarlar\/meta-form$/, [
    S('🔗', 'Facebook’a bir kez bağlanın', 'Sonra her başvuru kendiliğinden satış hattına düşer.', 'Connect to Facebook once', 'After that every submission lands in the sales pipeline by itself.'),
    S('📞', 'Başvuranı aynı gün arayın', 'E-postadaki düğme telefonu doğrudan açar.', 'Call the person the same day', 'The button in the email opens the phone call directly.')]],
  [/^\/ayarlar\/demo$/, [
    S('🧪', 'Örnek veriyle deneyin', 'Demo kayıtlar kimseye e-posta ya da mesaj göndermez.', 'Try with sample data', 'Demo records never send emails or messages.')]],
  [/^\/portal$/, [
    S('✅', 'Sizi bekleyen kararı verin', 'Onaylayın ya da ne değişsin istediğinizi yazın.', 'Make the pending decision', 'Approve it or write what should change.'),
    S('⛵', 'İşinizin nerede olduğunu görün', 'Her aşama ve sıradaki adım ekrandadır.', 'See where your work is', 'Every stage and the next step are on screen.'),
    S('💳', 'Ödemelerinize bakın', 'Fatura ve banka bilgileri Ödemeler başlığındadır.', 'Check your payments', 'Invoices and bank details are under Payments.')]],
  [/^\/portal\/onaylar$/, [
    S('👍', 'Onaylayın', 'Ekibimiz hemen sıradaki aşamaya geçer.', 'Approve', 'Our team moves to the next stage right away.'),
    S('✍️', 'Düzeltme isteyin', 'Notunuz ilgili kişiye gider; düzelince yeniden size gelir.', 'Ask for changes', 'Your note goes to the right person and comes back to you once fixed.')]],
  [/^\/portal\/gorunum$/, [
    S('🎨', 'Logonuzu yükleyin', 'Zemini saydam bir PNG en iyi sonucu verir.', 'Upload your logo', 'A PNG with a transparent background works best.'),
    S('🌅', 'Kapak fotoğrafı seçin', 'İş yerinizin yatay bir fotoğrafı portalınızın arka planı olur.', 'Pick a cover photo', 'A landscape photo of your business becomes the portal background.')]],
  [/^\/portal\/siteler$/, [
    S('🌐', 'Sitenizin sağlığını görün', 'Güvenlik ve bakım durumu renkle gösterilir.', 'See your site\'s health', 'Security and maintenance are shown in colour.')]],
  [/^\/portal\/teklifler(\/\d+)?$/, [
    S('📄', 'Teklifi inceleyin', 'Kapsam, fiyat ve geçerlilik tarihi yazılıdır.', 'Read the quote', 'Scope, price and validity date are listed.'),
    S('🤝', 'Kabul edin ya da değişiklik isteyin', 'Kararınız anında ekibimize ulaşır.', 'Accept or ask for changes', 'Your answer reaches our team at once.')]],
  [/^\/portal\/faturalar(\/\d+)?$/, [
    S('💳', 'Ödeme bilgilerini alın', 'IBAN ve açıklama metni faturadadır.', 'Get payment details', 'The IBAN and reference are on the invoice.'),
    S('✅', '“Ödedim” deyin', 'Havaleden sonra bildirin; kontrol edip kapatalım.', 'Press “I have paid”', 'Tell us after the transfer; we check and close it.')]],
];
export const yapilacaklar = (yol, rol) => (YAP.find(([re]) => re.test(yol))?.[1] || []).filter(s => !s.role || s.role === rol || (s.role === 'ekip' && ['admin', 'staff'].includes(rol)));
// Kapalı tutulan sayfalar "ney" çerezinde durur; '*' her sayfada kapalı demektir.
export const neyAnahtar = (yol) => yol.replace(/\d+/g, 'n').replace(/^\//, '').replace(/\//g, '-');
export const neyKapali = (cerez, yol) => { const l = String(cerez || '').split('.'); return l.includes('*') || l.includes(neyAnahtar(yol)); };

export const REHBER_CSS = `
.ney{border:1px solid var(--gold-line);background:var(--gold-soft);border-radius:16px;padding:0 18px}.ney>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:46px;font:600 15px/1.3 Inter,sans-serif;color:var(--ink)}.ney>summary::-webkit-details-marker{display:none}.ney>summary::after{content:"";margin-left:auto;width:8px;height:8px;border:solid var(--stone);border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s;flex:none}.ney[open]>summary::after{transform:rotate(-135deg)}
.ney p{margin:0 0 12px;font-size:14px;line-height:1.55;color:var(--ink2);max-width:100ch}.ney ul{list-style:none;margin:0 0 14px;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px 22px}.ney li{display:grid;grid-template-columns:24px minmax(0,1fr);gap:9px;font-size:14px;line-height:1.45}.ney li i{font-style:normal;font-size:18px;line-height:1.2}.ney li b{display:block;font-weight:600}.ney li span{color:var(--stone)}
.ney-alt{display:flex;align-items:center;justify-content:space-between;gap:4px 20px;border-top:1px solid var(--gold-line);padding:8px 0}.ney .ney-alt p{margin:0}.ney-alt button{flex:none;background:none;border:0;padding:0 4px;min-height:36px;color:var(--stone);font-size:13px;font-weight:500;text-decoration:underline}.ney-alt button:hover{background:none;color:var(--ink)}
@media (max-width:700px){.ney{padding:0 14px}.ney ul{display:flex;overflow-x:auto;scroll-snap-type:x proximity;gap:10px;margin:0 -14px 12px;padding:0 14px 4px;scrollbar-width:thin;scrollbar-color:var(--gold-line) transparent}.ney li{flex:0 0 min(76%,270px);scroll-snap-align:center;border:1px solid var(--gold-line);border-radius:12px;padding:10px 12px}.ney-alt{flex-direction:column;align-items:flex-start;padding-bottom:0}.ney-alt button{min-height:44px}}
`;
export const REHBER_JS = `
(function(){var d=document.querySelector('details.ney');if(!d)return;var k=d.getAttribute('data-ney');
function oku(){var m=document.cookie.match(/(?:^|; )ney=([^;]*)/);return m&&m[1]?decodeURIComponent(m[1]).split('.').filter(Boolean):[];}function yaz(l){document.cookie='ney='+encodeURIComponent(l.join('.'))+';path=/;max-age=31536000;samesite=lax';}
var b=d.querySelector('[data-ney-hep]');function ad(){b.textContent=oku().indexOf('*')>-1?b.getAttribute('data-ac'):b.getAttribute('data-kapa');}
d.addEventListener('toggle',function(){var l=oku();if(l.indexOf('*')>-1)return;l=l.filter(function(x){return x!==k;});if(!d.open)l.push(k);yaz(l);});
b.addEventListener('click',function(){var hep=oku().indexOf('*')>-1;yaz(hep?[]:['*']);if(!hep)d.open=false;ad();});ad();})();`;
