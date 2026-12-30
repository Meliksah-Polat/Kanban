# İstemci

Makit'in React ve TypeScript ile geliştirilen arayüzü. Vite geliştirme sunucusu ve derleme için kullanılır. Sayfalar React Router ile tanımlanır.

## Çalıştırma

```powershell
npm ci
npm run dev
```

Geliştirme sunucusu `http://localhost:5173` adresinde açılır. API varsayılan olarak `http://localhost:8000` adresinde beklenir. Adresi değiştirmek için bu dizinde bir `.env` dosyası oluşturun.

```env
VITE_API_URL=http://localhost:8000
```

## Komutlar

| Komut | İşlem |
| --- | --- |
| `npm run dev` | Geliştirme sunucusunu başlatır |
| `npm run typecheck` | TypeScript tiplerini kontrol eder |
| `npm run build` | Tip kontrolü yapar ve üretim çıktısını `dist/` dizinine yazar |

## Kaynak dizini

- `src/api/` API istekleri
- `src/bilesenler/` Ortak bileşenler
- `src/context/` Oturum ve pano bağlamları
- `src/hooks/` Veri yükleme ve canlı pano bağlantısı
- `src/sayfalar/` Sayfa bileşenleri

Kart taşıma HTML sürükle-bırak olaylarını ve yön düğmelerini kullanır. Pano güncellemeleri WebSocket bağlantısından alınır.

Sunucu kurulumu ve örnek hesaplar için [kök README](../README.md) dosyasına bakın.
