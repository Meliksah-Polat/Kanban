import { useEffect, useState } from "react";
import { kullaniciSil, kullanicilariGetir } from "../api/yonetim";
import { ApiHatasi } from "../api/istemci";
import { useOturum } from "../hooks/useoturum";
import type { Kullanici, KullaniciSayfasi } from "../types";
import { HataMesaji } from "./HataMesaji";
import { Yukleniyor } from "./Yukleniyor";

function hataMetni(error: unknown) {
  if (error instanceof ApiHatasi && typeof error.detail === "object" && error.detail !== null
    && "detail" in error.detail && typeof error.detail.detail === "string") {
    return error.detail.detail;
  }
  return error instanceof Error ? error.message : "İşlem tamamlanamadı.";
}

export function KullaniciYonetimi() {
  const { token, kullanici } = useOturum();
  const [veri, setVeri] = useState<KullaniciSayfasi | null>(null);
  const [sayfa, setSayfa] = useState(1);
  const [arama, setArama] = useState("");
  const [sirket, setSirket] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [silinen, setSilinen] = useState<number | null>(null);
  const [hata, setHata] = useState("");
  const [yenileme, setYenileme] = useState(0);

  useEffect(() => {
    const kontrol = new AbortController();
    setYukleniyor(true);
    setHata("");
    const zamanlayici = window.setTimeout(() => {
    kullanicilariGetir(sayfa, arama.trim(), sirket.trim(), { token, signal: kontrol.signal })
      .then((sonuc) => { if (!kontrol.signal.aborted) setVeri(sonuc); })
      .catch((error: unknown) => { if (!kontrol.signal.aborted) setHata(hataMetni(error)); })
      .finally(() => { if (!kontrol.signal.aborted) setYukleniyor(false); });
    }, 300);
    return () => { kontrol.abort(); window.clearTimeout(zamanlayici); };
  }, [token, yenileme, sayfa, arama, sirket]);

  async function sil(hedef: Kullanici) {
    if (!window.confirm(`${hedef.kullaniciAdi} hesabı silinsin mi?`)) return;
    setSilinen(hedef.id);
    setHata("");
    try {
      await kullaniciSil(hedef.id, { token });
      if (veri?.items.length === 1 && sayfa > 1) setSayfa(sayfa - 1);
      else setYenileme((n) => n + 1);
    } catch (error) {
      setHata(hataMetni(error));
    } finally {
      setSilinen(null);
    }
  }

  return (
    <section>
      <h2>Kullanıcı yönetimi</h2>
      <div className="yonetim-filtreleri">
        <label>Kullanıcı veya e-posta <input value={arama} maxLength={120} onChange={(e) => { setArama(e.target.value); setSayfa(1); }} /></label>
        <label>Şirket adı <input value={sirket} maxLength={120} onChange={(e) => { setSirket(e.target.value); setSayfa(1); }} /></label>
      </div>
      <HataMesaji mesaj={hata} onTekrar={() => setYenileme((n) => n + 1)} />
      {yukleniyor ? <Yukleniyor /> : <div className="tablo-kutusu"><table>
        <thead><tr><th>Kullanıcı</th><th>E-posta</th><th>Şirket</th><th>Rol</th><th>İşlem</th></tr></thead>
        <tbody>{veri?.items.map((k) => <tr key={k.id}>
          <td>{k.kullaniciAdi}</td><td>{k.eposta ?? "—"}</td><td>{k.sirket ?? "—"}</td><td>{k.rol}</td>
          <td><button type="button" disabled={k.id === kullanici?.id || silinen !== null}
            onClick={() => void sil(k)}>Sil</button></td>
        </tr>)}</tbody>
      </table></div>}
      {!yukleniyor && veri && <div className="islemler">
        <button disabled={sayfa <= 1} onClick={() => setSayfa((n) => n - 1)}>Önceki</button>
        <span>{sayfa} / {Math.max(1, Math.ceil(veri.toplam / 20))} · {veri.toplam} kullanıcı</span>
        <button disabled={sayfa * 20 >= veri.toplam} onClick={() => setSayfa((n) => n + 1)}>Sonraki</button>
      </div>}
    </section>
  );
}
