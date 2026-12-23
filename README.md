# NOVA Commerce API Prototype

Node.js, Express, TypeScript ve Prisma ile geliştirilmiş bağımsız bir e-ticaret
API prototipidir. Kullanıcı, kategori, ürün, görsel ve sipariş modelleri için
temel REST işlemlerini gösterir.

> Bu repository bir öğrenme ve backend modelleme çalışmasıdır. Canlı
> [NOVA mağaza arayüzü](https://alisverissitem.dnzilkay.com/) mock katalogla
> çalışır ve bu API'ye bağlı değildir. API mevcut haliyle üretim ortamında
> kullanılmak üzere hazırlanmış değildir.

## Kapsam

- Kullanıcı kaydı ve JWT tabanlı giriş akışı
- Kullanıcı, kategori ve ürün CRUD işlemleri
- Ürün görselleri ve aktif/pasif ürün durumu
- Sipariş oluşturma ve sipariş durumunu güncelleme
- Prisma ORM ve SQLite veritabanı
- Migration geçmişiyle yeniden oluşturulabilir veri modeli

## Teknik yapı

- Node.js
- Express
- TypeScript
- Prisma ORM
- SQLite
- JSON Web Token
- bcrypt
- express-validator

## Veri modeli

API aşağıdaki temel ilişkileri içerir:

- Kullanıcıların birden fazla siparişi olabilir.
- Ürünler bir kategoriye ve birden fazla görsele bağlanabilir.
- Siparişler, ürün ve adet bilgisini `OrderItem` kayıtlarında saklar.
- Ürünler silinmek yerine pasif duruma alınabilir.

Repository'deki `prisma/database.sqlite` yalnızca sentetik/demo kayıtları
içerir.

## Kurulum

```bash
git clone https://github.com/dnzilkay/Alisveris-Sitem-Backend.git
cd Alisveris-Sitem-Backend
npm install
npx prisma generate
cp .env.example .env
```

`.env` içindeki `JWT_SECRET` için en az 32 karakterlik rastgele bir değer üretin.
Değer eksik veya kısaysa sunucu başlamaz:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Migrationları yerel SQLite veritabanına uygulamak için:

```bash
npx prisma migrate dev
```

Geliştirme sunucusunu başlatmak için:

```bash
npm run dev
```

API mevcut sürümde `http://localhost:3000` adresinde çalışır.

## Endpoint özeti

Korumalı endpoint'ler `Authorization: Bearer <token>` başlığı ister. Token yoksa
veya geçersizse 401, yetki yetersizse 403 döner.

| Metot | Endpoint | Erişim | Açıklama |
| --- | --- | --- | --- |
| `POST` | `/users/register` | Herkes | Demo kullanıcı kaydı |
| `POST` | `/users/login` | Herkes | JWT üreten giriş akışı |
| `GET` | `/users` | Admin | Kullanıcıları listeler |
| `PUT` | `/users/:id` | Kendisi, admin | Kullanıcıyı günceller; rolü yalnızca admin değiştirir |
| `DELETE` | `/users/:id` | Kendisi, admin | Kullanıcıyı ve siparişlerini siler |
| `GET` | `/products` | Herkes | Ürünleri ve görsellerini listeler |
| `GET` | `/products/:id` | Herkes | Ürün detayını getirir |
| `POST` | `/products` | Admin | Ürün oluşturur |
| `PUT` | `/products/:id` | Admin | Ürünü günceller |
| `DELETE` | `/products/:id` | Admin | Ürünü pasif duruma alır |
| `GET` | `/categories` | Herkes | Kategorileri listeler |
| `GET` | `/categories/:id` | Herkes | Kategori ve ürünlerini getirir |
| `POST` | `/categories` | Admin | Kategori oluşturur |
| `PUT` | `/categories/:id` | Admin | Kategoriyi günceller |
| `DELETE` | `/categories/:id` | Admin | Ürünleri “Diğer” kategorisine taşıyarak kategoriyi siler |
| `GET` | `/orders` | Giriş | Admin için tüm, diğerleri için kendi siparişlerini listeler |
| `GET` | `/orders/:id` | Sahibi, admin | Sipariş detayını getirir |
| `POST` | `/orders` | Giriş | Sipariş oluşturur |
| `PUT` | `/orders/:id` | Admin; sahibi yalnızca iptal | Sipariş durumunu günceller |

Herkese açık kayıtlar her zaman `user` rolüyle açılır. İlk admini `npx prisma studio` ile
kullanıcının `role` alanını `admin` yaparak tanımlayın.

## Mevcut sınırlamalar

- Canlı frontend ile veri sözleşmesi eşitlenmemiştir.
- Sipariş toplamı sunucu tarafından yeniden hesaplanmamaktadır.
- CORS ve port ayarları mevcut sürümde yerel geliştirme adreslerine sabittir.
- Giriş denemeleri için hız sınırı yoktur.
- OpenAPI/Swagger dokümantasyonu bulunmamaktadır.

Bu maddeler, backend'in üretim ortamına alınmasından önce tamamlanması gereken
geliştirme alanlarıdır.

## Doğrulama

```bash
npm test
npx tsc --noEmit
npx prisma validate
npx prisma migrate status
```

