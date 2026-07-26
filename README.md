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

| Metot | Endpoint | Açıklama |
| --- | --- | --- |
| `POST` | `/users/register` | Demo kullanıcı kaydı |
| `POST` | `/users/login` | JWT üreten giriş akışı |
| `GET` | `/users` | Kullanıcıları listeler |
| `GET` | `/products` | Ürünleri ve görsellerini listeler |
| `GET` | `/products/:id` | Ürün detayını getirir |
| `POST` | `/products` | Ürün oluşturur |
| `PUT` | `/products/:id` | Ürünü günceller |
| `DELETE` | `/products/:id` | Ürünü pasif duruma alır |
| `GET` | `/categories` | Kategorileri listeler |
| `GET` | `/categories/:id` | Kategori ve ürünlerini getirir |
| `POST` | `/categories` | Kategori oluşturur |
| `PUT` | `/categories/:id` | Kategoriyi günceller |
| `DELETE` | `/categories/:id` | Ürünleri “Diğer” kategorisine taşıyarak kategoriyi siler |
| `GET` | `/orders` | Siparişleri listeler |
| `GET` | `/orders/:id` | Sipariş detayını getirir |
| `POST` | `/orders` | Sipariş oluşturur |
| `PUT` | `/orders/:id` | Sipariş durumunu günceller |

## Mevcut sınırlamalar

- Canlı frontend ile veri sözleşmesi eşitlenmemiştir.
- JWT doğrulama ve rol bazlı yetkilendirme middleware'i tamamlanmamıştır.
- Sipariş toplamı sunucu tarafından yeniden hesaplanmamaktadır.
- Stok ve sipariş işlemleri henüz tek bir transaction içinde yürütülmemektedir.
- CORS ve port ayarları mevcut sürümde yerel geliştirme adreslerine sabittir.
- Otomatik API testleri ve OpenAPI/Swagger dokümantasyonu bulunmamaktadır.

Bu maddeler, backend'in üretim ortamına alınmasından önce tamamlanması gereken
geliştirme alanlarıdır.

## Doğrulama

```bash
npx tsc --noEmit
npx prisma validate
npx prisma migrate status
```

