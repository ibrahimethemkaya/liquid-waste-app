# Durum ve yol haritası

## Ne yapıldı

| Alan | Durum |
|---|---|
| Veritabanı şeması | 15 tablo, 5 enum, soft delete, multi-tenant |
| RLS | Her tabloda açık, elle yazılmış politikalar `supabase/migrations/002_rls.sql` |
| Ticket numaralandırma | `allocate_ticket_no()` — atomik, boşluksuz, bölge saat dilimine göre yıl |
| JWT hook | `custom_access_token_hook` — rol/org/user id claim'e yazılıyor |
| Auth | E-posta + şifre, rol bazlı yönlendirme, pasif kullanıcı kilidi |
| Kullanıcı yönetimi | `/admin/users` — oluştur, rol değiştir, aç/kapa, şifre sıfırla |
| Harita | Tek bileşen, admin düzenler / saha salt okur |
| Gün panosu | `/admin/day` — sürükle-bırak, satır içi not, katlanabilir harita |
| Saha rotası | `/field/today`, `/field/job/[id]`, `/field/map` |
| Servis kaydı | Arrive (GPS), galon girişi (keypad + gauge), notlar, skip |
| Taslak koruma | Saha formları `localStorage`'a yazıyor, yeniden yüklemede geri geliyor |
| Tasarım sistemi | `globals.css` — tokenlar, `.strip`, `.gauge`, `.hazard` |
| Testler | 31 birim testi geçiyor, 7 DB testi (bağlantı varsa), 7 Playwright senaryosu |

## Ne yapılmadı

**Ticket + imza + PDF.** Bilinçli olarak ertelendi. Altyapısı hazır:
`service_tickets` tablosu, `allocate_ticket_no()`, RLS politikaları duruyor ve
test edildi. O faz ekran ekliyor, temel atmıyor.

Başlamadan önce müşteriden **şu an kestiği kâğıt formu** iste. PDF şablonu ona
göre çizilecek.

---

## Mimari kararlar ve gerekçeleri

### Yetkilendirme iki katmanlı

`requireRole()` her sayfada ve her route handler'da ilk satır. RLS ise
tarayıcıya giden anon key ile doğrudan Supabase REST'e yapılan isteği
karşılıyor. İkisi bağımsız: uygulama hatalı olsa bile veritabanı reddediyor.

Uygulama sorguları `DATABASE_URL` ile (owner olarak) bağlanıyor, yani RLS
onları bypass ediyor. Bu bilinçli: karmaşık join'ler RLS-scoped client ile
yazılamaz. Yetki kararı `requireRole()`'da veriliyor, RLS ikinci savunma.

### Ticket numarası sequence değil, counter tablosu

Postgres sequence rollback'te numara sızdırır ve seride boşluk bırakır.
Boşluklu bir ticket serisi, denetçinin sormaya hakkı olan bir soru.
`ticket_counters` tablosunda `INSERT ... ON CONFLICT DO UPDATE` satır kilidi
alıyor; eşzamanlı çağrılar sıraya giriyor. Günde yüzlerce ticket ölçeğinde
maliyeti sıfır.

### Kapı kodları kolon bazlı korunmuyor — çünkü Postgres'te öyle bir şey yok

`src/db/queries/sites.ts` içinde çözüldü: saha kullanıcısı kapı kodunu yalnızca
**o gün kendi rotasında olan** sahalar için alıyor. Diğerlerinde `null`
dönüyor ve arayüz "kendi duraklarında görünür" diyor.

Saha kullanıcısı tüm aktif sahaları görebiliyor — harita çalışan bir alet ve
şoför plan dışı bir sahaya yönlendirilebiliyor. Rotalar ve iş emirleri ise
tamamen kendisine kısıtlı.

### Sequence numaraları yoğun tamsayı, kesirli sıralama anahtarı değil

Şoför "9 durağın 4'ü" diye okuyor. Bu yüzden her yeniden sıralamada 1..n
yeniden yazılıyor, tek transaction içinde. Unique index çakışmasını önlemek
için ara adımda negatife park ediliyor.

### Offline yok, taslak var

Uygulama online. Ama şoför yağmurda tek elle galon yazıyor; kopan bağlantı
yazdığını silmemeli. Form durumu her değişiklikte `localStorage`'a yazılıyor,
başarılı gönderimde temizleniyor. Kuyruk yok, replay yok, service worker yok.
`tests/unit/guardrails.test.ts` bunu bir kural olarak zorluyor: `localStorage`
tek bir dosyada geçebilir.

### Tasarım kararları

Yön: **dispatch board / kontrol odası**. Konu dünyasından geliyor — filo
panoları, DOT levhaları, güvenlik yeleği, tank göstergesi.

- **Amber = eylem.** Ekran başına bir tane. Üstünde siyah metin: şoförün
  düşünmeden okuduğu tehlike şeridi eşleşmesi, ve güneş parlamasında ayakta
  kalan tek renk.
- **Renk asla tek başına anlam taşımıyor.** Tank tipleri `GT`/`ST`/`LS` kodu
  ile, durumlar kelimesiyle geliyor. Üç tank rengi mavi–sarı ekseninde ayrık,
  kırmızı–yeşil renk körlüğünde çökmüyor.
- **İki tip ölçeği.** Masaüstü 13px'ten başlıyor, saha 17px'in altına hiç
  inmiyor. Archivo metin için, IBM Plex Mono `.data` sınıfıyla aletin
  bildirdiği her şey için — galon, koordinat, ticket no, sıra, saat.
- **İmza öğesi `.strip`.** Numaralı sekme, içerik, durum. Aynı şekil hem
  dispatcher panosunda hem şoförün rotasında, iki ölçekte. İki yarıyı tek ürün
  yapan şey bu.
- **Pin bir tank kapağı**, damla değil. Şoförün otoparkta aradığı şey yuvarlak
  çelik bir kapak; işaretçi de üzerine kod basılmış bir disk.
- **`.hazard`** (çapraz şerit) yalnızca yıkıcı onaylarda ve giriş ekranının
  üst kenarında. Yayılırsa çalışmayı bırakıyor.

---

## Doğrulanmamış olanlar

Bunlar gerçek Supabase bağlantısı olmadan test edilemedi ve `pnpm db:setup`
sonrası ilk kontrol edilecekler:

- `001_functions.sql` ve `002_rls.sql` gerçek Supabase'de sorunsuz uygulanıyor mu
- JWT hook claim'leri doğru şekilde yazıyor mu
- `db:push` ile kısmi (`where` şartlı) unique index'ler doğru oluşuyor mu
- Seed'in Supabase auth kullanıcı oluşturması
- Mapbox reverse geocoding gerçek adres dönüyor mu

`pnpm test` içindeki 7 veritabanı testi bağlantı kurulduğunda otomatik
çalışmaya başlıyor ve bunların çoğunu kapsıyor.
