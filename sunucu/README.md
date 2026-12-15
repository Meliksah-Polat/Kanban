# Sunucu

FastAPI + SQLAlchemy 2 + SQLite tabanlı Kanban API'si.

## Yerel çalıştırma

1. `conda activate harita_odev` (Python 3.12 ortamı)
2. Depo kökünde `.env.example` dosyasını `.env` olarak kopyalayın ve `SECRET_KEY` değerini kendiniz belirleyin (en az 32 karakter).
3. `python -m pip install -r sunucu/requirements.txt`
4. Depo kökünden örnek kullanıcılar ve pano oluşturmak için `python -m sunucu.app.tohum` çalıştırın. Yeni hesap şifreleri ilk oluşturulduklarında terminalde bir kez gösterilir.
5. API'yi başlatın: `python -m uvicorn sunucu.app.main:app --reload`

API; kayıt/giriş, pano erişimi, pano üyeliği, sütun, kart, atananlar ve yönetici özet uç noktalarını içerir.
