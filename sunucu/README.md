# Sunucu

FastAPI + SQLAlchemy 2 + SQLite tabanlı Kanban API'si.

## Yerel çalıştırma

1. `conda activate harita_odev` (Python 3.12 ortamı)
2. Depo kökünde `.env.example` dosyasını `.env` olarak kopyalayın ve `SECRET_KEY` değerini kendiniz belirleyin (en az 32 karakter).
3. `python -m pip install -r sunucu/requirements.txt`
4. Örnek kullanıcılar, pano ve denetim izi verilerini oluşturmak için depo kökünden `python -m sunucu.app.tohum` (veya `sunucu/` dizininden `python -m app.tohum`) çalıştırın.
   - Varsayılan geliştirme hesapları (ilk oluşturmada veya `--sifirla` ile):
     - `yonetici` / `Yonetici123!` (`yonetici` rolü)
     - `ayse` / `Ayse1234!` (`kullanici` rolü)
     - `mehmet` / `Mehmet1234!` (`kullanici` rolü)
5. API'yi başlatın: `python -m uvicorn sunucu.app.main:app --reload`

API; kayıt/giriş, pano erişimi, pano üyeliği, sütun, kart, yorum/ek, denetim izi (`/panolar/{pano_id}/denetim-izi`), canlı pano WebSocket (`/ws/panolar/{pano_id}`), bildirimler ve yönetici özet uç noktalarını içerir.
