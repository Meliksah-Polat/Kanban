# Makit

Makit, ekiplerin görevleri Kanban panolarında takip edebildiği bir web uygulamasıdır. Kartlar sütunlar arasında taşınabilir, ekip üyelerine atanabilir ve yorumlarla güncellenebilir. Pano değişiklikleri bağlı kullanıcılara WebSocket üzerinden iletilir.

## Özellikler

- Pano, sütun ve kart yönetimi
- Pano üyeliği ve görev atama
- Sürükle-bırak ve yön düğmeleriyle kart taşıma
- Kart yorumları ve dosya ekleri
- Canlı pano güncellemeleri, bildirimler ve denetim izi
- Kullanıcı profili ve yönetici paneli

## Teknolojiler

| Katman | Teknolojiler |
| --- | --- |
| İstemci | React, TypeScript, Vite, React Router, CSS |
| Sunucu | Python, FastAPI, SQLAlchemy, Pydantic |
| Veritabanı | SQLite |

## Kurulum

Python 3.12, Node.js 22 veya üzeri ve npm gerekir. Komutları, aksi belirtilmedikçe depo kök dizininden çalıştırın.

### Ortam değişkenleri

`.env.example` dosyasını `.env` olarak kopyalayın.

```powershell
Copy-Item .env.example .env
```

macOS ve Linux üzerinde `cp .env.example .env` kullanabilirsiniz. `.env` içindeki `SECRET_KEY` değerini en az 32 karakterlik rastgele bir değerle değiştirin.

| Değişken | Varsayılan | Açıklama |
| --- | --- | --- |
| `SECRET_KEY` | Örnek değer | Oturum anahtarı |
| `DATABASE_URL` | `sqlite:///./kanban.db` | Veritabanı bağlantısı |
| `UPLOAD_DIR` | `./yuklemeler` | Dosya eklerinin dizini |
| `CLIENT_ORIGIN` | `http://localhost:5173` | İstemci adresi |

### Sunucu

Windows üzerinde sanal ortamı oluşturup bağımlılıkları yükleyin.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r sunucu/requirements.txt
```

macOS ve Linux üzerinde etkinleştirme komutu `source .venv/bin/activate` şeklindedir. Sanal ortamı oluşturmak için gerekirse `python3 -m venv .venv` kullanın.

Örnek pano ve hesapları oluşturmak için

```powershell
python -m sunucu.app.tohum
```

API'yi başlatmak için

```powershell
python -m uvicorn sunucu.app.main:app --reload
```

API `http://localhost:8000` adresinde çalışır. OpenAPI arayüzü için [localhost:8000/docs](http://localhost:8000/docs) adresini açın.

### İstemci

Ayrı bir terminalde

```powershell
cd istemci
npm ci
npm run dev
```

Uygulamayı [localhost:5173](http://localhost:5173) adresinden açın. API farklı bir adreste çalışıyorsa `istemci/.env` dosyasında `VITE_API_URL` tanımlayın.

## Örnek hesaplar

Tohumlama sonrasında aşağıdaki hesaplarla giriş yapabilirsiniz.

| Kullanıcı | Parola | Rol |
| --- | --- | --- |
| `yonetici` | `Yonetici123!` | Sistem yöneticisi |
| `ayse` | `Ayse1234!` | Örnek pano sahibi |
| `mehmet` | `Mehmet1234!` | Örnek pano üyesi |

Bu hesaplar yerel geliştirme içindir. Mevcut tohum hesaplarının parolalarını varsayılan değerlere döndürmek için `python -m sunucu.app.tohum --sifirla` çalıştırın. Parolaları `TOHUM_YONETICI_SIFRE`, `TOHUM_AYSE_SIFRE` ve `TOHUM_MEHMET_SIFRE` ortam değişkenleriyle değiştirebilirsiniz.

Canlı güncellemeleri denemek için Ayşe ve Mehmet hesaplarıyla ayrı tarayıcı oturumlarında Örnek Ekip Panosu'nu açın. Bir oturumda kartı taşıdığınızda diğerinde pano güncellenir.

## Test ve derleme

Sunucu testleri eklendiğinde depo kök dizininden çalıştırılabilir. Şu anda çalıştırılabilir pytest testi bulunmuyor.

```powershell
python -m pytest sunucu/tests
```

İstemcide tip kontrolü ve üretim derlemesi için

```powershell
cd istemci
npm run typecheck
npm run build
```

## Dizinler

```text
istemci/           React uygulaması
  src/api/         API istemcileri
  src/bilesenler/  Ortak arayüz bileşenleri
  src/sayfalar/    Sayfalar
sunucu/
  app/             API, modeller ve veritabanı işlemleri
  tests/           Sunucu testleri
```

İstemci ve sunucuya özgü bilgiler için [istemci README](istemci/README.md) ve [sunucu README](sunucu/README.md) dosyalarına bakın.
