# Kurulum — adım adım

Kod hazır ve derleniyor. Kalan tek şey: Supabase ve Mapbox hesaplarını bağlamak.
Aşağıdaki 8 adımı sırayla yap. Toplam 30–40 dakika.

Terminalde çalıştırılacak komutlar için Claude Code'da satır başına `!` koyup
yazabilirsin, çıktı doğrudan sohbete gelir.

---

## 1. Supabase projesi aç

1. `supabase.com` → **Start your project** → GitHub ile giriş
2. **New project**
   - Name: `waste-ops`
   - Database Password: güçlü bir şifre üret ve **bir yere kaydet** — bir daha
     gösterilmiyor
   - Region: **East US (North Virginia)** — Maryland'e en yakın
3. Proje kurulumu ~2 dakika sürüyor.

## 2. Supabase ayarlarını yap

Sırayla, hepsi tek seferlik:

| Nereye | Ne yap |
|---|---|
| **Authentication → Providers** | Email dışındaki her sağlayıcıyı kapat |
| **Authentication → Providers → Email** | "Confirm email" seçeneğini **kapat** — kullanıcıları admin elle oluşturuyor |
| **Storage → New bucket** | Ad: `tickets`, "Public bucket" **kapalı** (ticket fazında kullanılacak) |

## 3. Mapbox token'ı al

1. `mapbox.com` → Sign up
2. **Account → Tokens** → hazır "Default public token"ı kopyala (`pk.` ile başlar)

Kredi kartı istemiyor. Ayda 50.000 harita yüklemesi ücretsiz.

## 4. `.env.local` dosyasını doldur

Projede şu an yer tutucu değerlerle bir `.env.local` var. Gerçek değerlerle
değiştir:

```bash
# Supabase → Settings → API
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbG...          # "anon public"
SUPABASE_SERVICE_ROLE_KEY=eyJhbG...              # "service_role" — gizli

# Supabase → Settings → Database → Connection string → URI
# [YOUR-PASSWORD] yerine 1. adımdaki şifreyi yaz.
# Migration için 5432 portlu (session pooler) adresi kullan, 6543 değil.
DATABASE_URL=postgresql://postgres.xxxx:SIFRE@aws-0-us-east-1.pooler.supabase.com:5432/postgres

# Mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=pk.eyJ1...

# Şirket adı — başlıkta ve ticket'ta görünür
NEXT_PUBLIC_COMPANY_NAME=Chesapeake Liquid Waste

# Seed hesapları — kendi e-postalarını yaz, şifreleri 12+ karakter yap
SEED_ADMIN_EMAIL=admin@sirketin.com
SEED_ADMIN_PASSWORD=<güçlü bir şifre>
SEED_FIELD_EMAIL_1=surucu1@sirketin.com
SEED_FIELD_EMAIL_2=surucu2@sirketin.com
SEED_FIELD_PASSWORD=<güçlü bir şifre>
```

`.env.local` `.gitignore`'da — repoya girmiyor.

## 5. Veritabanını kur

```bash
pnpm db:setup
```

Bu üç şeyi sırayla yapar:

1. `db:push` — tabloları, enum'ları, indeksleri oluşturur (Drizzle)
2. `db:sql` — `supabase/migrations/` altındaki elle yazılmış SQL'i uygular:
   RLS politikaları, `allocate_ticket_no()`, JWT hook fonksiyonu
3. `db:seed` — bir organizasyon, bir Maryland bölgesi, 5 servis tipi, 2 kamyon,
   3 kullanıcı (Supabase auth kayıtlarıyla birlikte), 10 müşteri, 14 saha,
   20 tank ve bugüne 2 rota oluşturur

`db:push` "apply changes?" diye sorarsa **yes** de.

Seed idempotent — kaç kez çalıştırırsan aynı sonucu verir.

## 6. ⚠️ JWT hook'unu elle aç — bu adım atlanamaz

Supabase panelinde:

**Authentication → Hooks → Customize Access Token (JWT) Claims**

- Enable
- Type: **Postgres**
- Schema: `public`
- Function: `custom_access_token_hook`
- Save

**Bu adım atlanırsa** RLS politikalarının hepsi rolü `null` görür ve her şeyi
reddeder. Uygulama çalışır (sunucu tarafı `requireRole()` ile) ama ikinci
savunma katmanı devre dışı kalır ve tarayıcıdan doğrudan gelen istekler
beklenmedik şekilde davranır.

Doğrulaması: 7. adımda giriş yaptıktan sonra tarayıcı konsolunda:

```js
JSON.parse(atob(JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.includes('auth-token')))).access_token.split('.')[1])).app_metadata
```

`{ role: "admin", organization_id: "...", app_user_id: "..." }` görmen lazım.

## 7. Çalıştır

```bash
pnpm dev
```

`http://localhost:3000` → login ekranı. `SEED_ADMIN_EMAIL` ile gir.

Göreceklerin:

- **`/admin/day`** — bugünün panosu, 2 sürücü kolonu, sürükle-bırak
- **`/admin/map`** — 14 saha pin'i, boş alana tıkla → yeni kayıt formu açılır,
  adres otomatik dolar
- **`/admin/users`** — 3 kullanıcı, yeni kullanıcı oluşturma
- **`/field/today`** — sürücü ekranı (admin olarak da görebilirsin)

Sürücü ekranlarını gerçekten test etmek için `SEED_FIELD_EMAIL_1` ile ayrı bir
tarayıcı profilinden gir.

## 8. iPad'de test et

`navigator.geolocation` sadece HTTPS'te çalışır. Yerel IP ile bağlanırsan
"Arrive" konum alamaz (uygulama yine çalışır, konumsuz kaydeder — ama gerçek
davranışı görmek için HTTPS gerekli).

İki seçenek:

```bash
# a) yerelde HTTPS
pnpm dev --experimental-https
# sonra iPad'den https://<mac-ip>:3000 — sertifika uyarısını kabul et

# b) Vercel preview (tavsiye edilen)
# GitHub'a push et, vercel.com'da projeyi bağla, 4. adımdaki 6 değişkeni gir
```

Sonra `docs/03-kontrol-listesi.md`'yi gerçek iPad'de baştan sona geç.

---

## Sorun giderme

| Belirti | Sebep |
|---|---|
| `Invalid public environment` | `.env.local` eksik veya `NEXT_PUBLIC_MAPBOX_TOKEN` `pk.` ile başlamıyor |
| `No region configured` | `pnpm db:seed` çalışmamış |
| Harita gri | Mapbox token yanlış veya kotası bitmiş |
| Giriş yapılıyor ama sayfa boş | JWT hook açılmamış (6. adım) |
| `db:push` "connection refused" | `DATABASE_URL` içindeki şifre değiştirilmemiş, veya 6543 portu kullanılmış — 5432 kullan |
| Tarih yanlış görünüyor | Doğru: her tarih `regions.timezone`'a göre render ediliyor, tarayıcının saatine göre değil |

## Sırada ne var

Ticket + imza + PDF fazı. Altyapısı hazır: `service_tickets` tablosu,
`allocate_ticket_no()` ve RLS politikaları duruyor ve test edildi. Bu faz
ekranlar ekliyor, temel atmıyor.

Başlamadan önce **müşterinin şu anda kestiği kâğıt formu iste** — PDF şablonu
ona göre çizilecek. Maryland'de MDE manifest zorunluluğu varsa ticket'a
manifest numarası ve bertaraf tesisi alanları eklenmeli;
`regions.compliance_profile` JSONB alanı tam bunun için duruyor.
