# Kontrol listesi

`pnpm db:setup` sonrası elle doğrula. Testlerin geçmesi bu listenin yerini
tutmaz — buradakilerin çoğu ancak gerçek cihazda anlaşılır.

## Kurulum

- [ ] `pnpm db:setup` üç adımı da hatasız bitiriyor
- [ ] JWT hook Supabase panelinden açıldı (SETUP.md 6. adım)
- [ ] Giriş sonrası JWT'de `app_metadata.role` görünüyor
- [ ] `pnpm test` → veritabanı testleri artık atlanmıyor, 38 test geçiyor

## Yetki ve rol

- [ ] Admin ile giriş → `/admin/day` açılıyor
- [ ] `/admin/users` → yeni kullanıcı oluştur, şifre bir kez gösteriliyor,
      o kullanıcıyla giriş yapılıyor
- [ ] Sürücü ile giriş → `/admin/day` adresini elle yaz → `/field/today`'e
      yönleniyor
- [ ] Sürücünün haritasında ekleme/sürükleme/düzenleme kontrolleri **DOM'da yok**
      (devtools ile ara — gizli değil, hiç yok)
- [ ] Sürücü oturumundan konsolda:
      `await fetch('/api/sites',{method:'POST',headers:{'content-type':'application/json'},body:'{}'})`
      → **403**
- [ ] Bir kullanıcıyı kapat → o kullanıcı anında çıkış yapıyor ve giriş yapamıyor
- [ ] Admin kendi hesabını kapatamıyor, kendi rolünü değiştiremiyor

## Harita

- [ ] Boş alana tıkla → yeni konum formu açılıyor, adres otomatik doluyor
- [ ] Pin'i sürükle → onay soruyor → onaylayınca konum güncelleniyor,
      iptal edince eski yerine dönüyor
- [ ] Adres arama kutusu doğru yere zıplıyor
- [ ] GT / ST / LS kodları pin üzerinde okunuyor, üç renk ayırt ediliyor
- [ ] Bir sahayı arşivle → haritadan kalkıyor, iş ekleme listesinden çıkıyor
- [ ] Açık iş emri olan sahayı arşivlemeye çalış → net bir hata mesajı veriyor
- [ ] Sürücünün haritasında kendi durakları numaralı ve çizgiyle bağlı,
      diğer sahalar soluk

> Bilinen sınır: birbirine yakın sahaların pinleri düşük zoom'da üst üste
> biniyor; alttaki pine tıklamak için yaklaşmak gerekiyor. Kümeleme (clustering)
> yapılmadı — pinleri GeoJSON kaynağına taşımak gerekirdi ve tank kodunu taşıyan
> DOM pinleri kaybolurdu. 15 sahalık katalogda kabul edilebilir; saha sayısı
> birkaç yüze çıkarsa yeniden değerlendirilmeli.

## Gün panosu

- [ ] Kartı kolonlar arası sürükle → kaydediliyor, sıra numaraları 1..n kalıyor
- [ ] Aynı kolon içinde sırayı değiştir → kaydediliyor
- [ ] Ağ bağlantısını kes, kart sürükle → pano eski haline dönüyor ve hata
      mesajı çıkıyor (sessizce geri kaymıyor)
- [ ] Karta not yaz, başka yere tıkla → kaydediliyor
- [ ] Tarih ileri/geri okları çalışıyor, tarih URL'de
- [ ] Tamamlanmış işte sürükleme tutamacı ve silme yok
- [ ] "Add job" → müşteri → saha → tank → servis → sürücü zinciri daralıyor

## Saha akışı — **gerçek iPad'de, Safari'de**

- [ ] Doğrudan güneş altında ekranı okuyabiliyorsun
- [ ] Eldivenle tüm butonlara isabet ediyorsun
- [ ] "Getting in" bloğu ve kapı kodu ekranın en üstünde, tek bakışta
- [ ] Kapı koduna dokun → görünüyor, 30 saniye sonra tekrar gizleniyor
- [ ] "Navigate" Apple Maps'i açıyor ve doğru adrese gidiyor
- [ ] "Arrive" → konum izni reddedildiğinde yine çalışıyor, uyarı gösteriyor
- [ ] Galon keypad'i ve hızlı-dolgu çipleri çalışıyor
- [ ] Kapasitenin üstünde galon gir → gauge kırmızıya dönüyor, uyarı çıkıyor
- [ ] Galon ve not gir, sayfayı yenile → veri geri geliyor, "picked up where you
      left off" mesajı çıkıyor
- [ ] Uçak moduna al, "Close out" → hata mesajı net, girdiğin veri kaybolmuyor
- [ ] İşi tamamla → `/field/today`'de sayaç ilerliyor, pano admin tarafında
      güncelleniyor
- [ ] "Can't do it" → sebep zorunlu, durum "Skipped" oluyor

## Dil

- [ ] Sağ üstteki **TR** tuşuna bas → tüm ekran Türkçeye geçiyor
- [ ] Tarih de Türkçeleşiyor ("17 Ağustos Pazartesi")
- [ ] Sayfayı yenile → Türkçe kalıyor (çerezde saklanıyor)
- [ ] Başka bir ekrana geç → hâlâ Türkçe
- [ ] Çıkış yapıp tekrar gir → hâlâ Türkçe
- [ ] Türkçedeyken bir hata tetikle (ör. açık işi olan sahayı arşivle) →
      hata mesajı da Türkçe
- [ ] Türkçedeyken hiçbir buton 44pt altına düşmüyor (Türkçe kelimeler daha uzun)
- [ ] Müşteri adları, adresler, servis tipi adları **çevrilmiyor** — bunlar veri,
      arayüz değil. Servis tiplerini Türkçe istersen veritabanında Türkçe yaz.

## Telefon — **gerçek telefonda**

- [ ] Admin ile telefondan gir → sekmeler altta, başparmakla ulaşılıyor
- [ ] Gün panosu: kolonlar alt alta, yatay kaydırma yok
- [ ] Karttaki "Şoför" seçicisiyle işi başka şoföre ata → kaydediliyor
- [ ] Sürükleme tutamacı telefonda **görünmüyor** (masaüstünde görünüyor)
- [ ] Kullanıcılar ekranı: tablo değil kart listesi
- [ ] Haritada pine dokun → detay alttan sheet olarak açılıyor
- [ ] Yeni konum formu telefonda tam ekran
- [ ] Hiçbir ekranda yatay kaydırma yok
- [ ] Tüm butonlar/seçiciler başparmakla rahat basılıyor (44pt)
- [ ] Saha ekranları telefonda da çalışıyor — "Yol tarifi" ve "İşi aç" alt alta
- [ ] Türkçedeyken de aynı kontroller geçerli

## Bölge ve zaman

- [ ] Saha başlığındaki tarih Maryland saatine göre (Mac saatini değiştirip
      dene — değişmemesi lazım)
- [ ] Gece yarısına yakın giriş yap → "bugün" doğru operasyonel gün

## Genel

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e` geçiyor
- [ ] `pnpm db:seed` iki kez çalıştır → veritabanı aynı, iş emirleri
      çoğalmıyor
- [ ] `grep -rn "Maryland\|America/New_York" src/` → sadece seed dosyaları
- [ ] Vercel production deploy'unda tüm listeyi bir kez daha geç
