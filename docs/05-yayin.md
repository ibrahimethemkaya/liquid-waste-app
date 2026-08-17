# Yayına alma — Vercel

Kod GitHub'da: `ibrahimethemkaya/liquid-waste-app`. Kalan iş Vercel'e bağlamak
ve iki servisin ayarını canlı adrese göre güncellemek.

---

## 1. Vercel'e bağla

1. `vercel.com` → GitHub ile giriş
2. **Add New → Project** → `liquid-waste-app` reposunu seç
3. Framework: Next.js (otomatik algılanır). Build ayarlarına dokunma.
4. **Deploy'a basmadan önce** aşağıdaki 6 değişkeni gir.

## 2. Ortam değişkenleri

`.env.local` dosyandaki değerlerin aynısı. Vercel'de **Production, Preview ve
Development** üçünü de işaretle.

| Değişken | Not |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Aynı |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Aynı |
| `SUPABASE_SERVICE_ROLE_KEY` | Aynı — gizli, sadece sunucuda kullanılıyor |
| `DATABASE_URL` | **Portu 6543 yap** (aşağıya bak) |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Kısıtlı yeni bir token üret (aşağıya bak) |
| `NEXT_PUBLIC_COMPANY_NAME` | Müşterinin gerçek adı |

### DATABASE_URL portu 5432 değil 6543

Yerelde **session pooler** (5432) kullanıyorsun; migration'lar onu ister.
Vercel'de her istek ayrı bir sunucu örneğinde çalışıyor ve 5432 üzerinden
bağlantı havuzu birkaç dakikada doluyor. Canlıda **transaction pooler** (6543)
kullan:

```
postgresql://postgres.xxxx:SIFRE@aws-0-us-east-1.pooler.supabase.com:6543/postgres
```

Kod bunun için zaten hazır (`prepare: false`, `src/db/client.ts`).

`pnpm db:push` ve `pnpm db:sql` komutlarını **yerelden, 5432 ile** çalıştırmaya
devam et. Vercel veritabanı şemasına dokunmuyor.

## 3. Mapbox token'ını kısıtla

Şu anki token kısıtsız. `NEXT_PUBLIC_` önekli olduğu için tarayıcıya gidiyor —
yani canlıya çıktığında herkes görebilir. Kısıtlamazsan başkası senin kotanı
harcayabilir.

1. `mapbox.com` → **Account → Tokens → Create a token**
2. Scopes: `styles:read`, `fonts:read`, `datasets:read`, `geocoding`
3. **URL restrictions**: Vercel adresini ekle, örn.
   `https://liquid-waste-app.vercel.app/*` — sonra kendi alan adını da ekle
4. Yeni token'ı Vercel'deki `NEXT_PUBLIC_MAPBOX_TOKEN` değerine yaz
5. Eski token'ı sil

## 4. Supabase'i canlı adrese göre ayarla

**Authentication → URL Configuration**

- Site URL: `https://<vercel-adresin>`
- Redirect URLs: `https://<vercel-adresin>/**`

**Authentication → Hooks** — JWT hook'unun hâlâ açık olduğunu doğrula. Aynı
veritabanı olduğu için değişmedi, ama kontrol et.

## 5. Deploy et ve doğrula

Deploy bittikten sonra sırayla:

- [ ] Giriş yapabiliyorsun
- [ ] Harita yükleniyor (yüklenmiyorsa token kısıtlaması yanlış)
- [ ] `/admin/day` açılıyor, gün panosu dolu geliyor
- [ ] Bir kart sürükle → kaydediliyor (kaydedilmiyorsa DATABASE_URL portu)
- [ ] Sürücü hesabıyla `/admin/day` → `/field/today`'e yönleniyor
- [ ] Telefondan aç, `docs/03-kontrol-listesi.md` içindeki "Telefon" bölümünü geç
- [ ] **Gerçek iPad'de** saha akışını baştan sona çalıştır — konum izni artık
      HTTPS üzerinden çalışacak

## 6. Uçtan uca testleri canlıya karşı çalıştır

```bash
E2E_BASE_URL=https://<vercel-adresin> pnpm test:e2e
```

Bu testler gerçek veri yazar (varış kaydı, servis raporu). Demo ortamında
sorun değil; müşteri gerçek veriyle çalışmaya başladıktan sonra canlıya karşı
çalıştırma.

---

## Bilmen gereken iki şey

**Repo şu anda public.** İçinde gizli değer yok — `.env.local` gönderilmedi,
`.env.example` sadece yer tutucu. Ama iş mantığı, veritabanı şeması ve RLS
politikaları herkese açık. Müşteri işi olduğu için repoyu **private** yapmak
isteyebilirsin: GitHub → Settings → General → en altta "Change repository
visibility".

**Vercel Hobby planı ticari kullanıma uygun değil.** Demo ve müşteri gösterimi
için sorun yok. Müşteri gerçekten kullanmaya başladığında Pro'ya (aylık $20)
geçmen gerekiyor.
