# Sunucu

Makit API'si FastAPI, SQLAlchemy ve SQLite kullanır. REST uç noktaları pano, sütun, kart, yorum, dosya eki ve bildirim işlemlerini sunar. Canlı pano bağlantıları WebSocket üzerinden kurulur.

## Yerel çalıştırma

Komutları depo kök dizininden çalıştırın. Önce `.env.example` dosyasını `.env` olarak kopyalayın ve `SECRET_KEY` değerini belirleyin. Sanal ortam kurulumu için [kök README](../README.md) dosyasına bakın.

```powershell
python -m pip install -r sunucu/requirements.txt
python -m sunucu.app.tohum
python -m uvicorn sunucu.app.main:app --reload
```

API belgeleri [localhost:8000/docs](http://localhost:8000/docs) adresindedir. Sağlık kontrolü için `GET /saglik` kullanılabilir.

## Testler

Şu anda çalıştırılabilir pytest testi bulunmuyor. Testler eklendiğinde aşağıdaki komut kullanılabilir.

```powershell
python -m pytest sunucu/tests
```

## Dosyalar

- `app/main.py` REST ve WebSocket uç noktaları
- `app/models.py` SQLAlchemy modelleri
- `app/schemas.py` İstek ve yanıt şemaları
- `app/database.py` Veritabanı oturumları
- `app/tohum.py` Örnek veri oluşturma
- `tests/` Pytest testleri
