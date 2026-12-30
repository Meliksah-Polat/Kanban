import { useState } from "react";
import { kullaniciSil, kullanicilariGetir } from "../api/yonetim";
import { useOturum } from "../hooks/useoturum";
import { useSayfaliListe } from "../hooks/useSayfaliListe";
import type { Kullanici } from "../types";
import { HataMesaji } from "./HataMesaji";
import { Yukleniyor } from "./Yukleniyor";
import { kisiAdi } from "../kisiAdi";

const SAYFA_BOYUTU = 20;

export function KullaniciYonetimi() {
  const { token, kullanici } = useOturum();
  const [arama, setArama] = useState("");
  const [sirket, setSirket] = useState("");
  const [silinen, setSilinen] = useState<number | null>(null);
  const {
    veri,
    sayfa,
    setSayfa,
    yukleniyor,
    hata,
    setHata,
    yenile,
    silmeSonrasiYenile,
  } = useSayfaliListe<Kullanici>({
    token,
    sayfaBoyutu: SAYFA_BOYUTU,
    filtreAnahtari: JSON.stringify([arama.trim(), sirket.trim()]),
    hataVarsayilan: "Kullanıcılar yüklenemedi.",
    getir: (istenenSayfa, signal) =>
      kullanicilariGetir(istenenSayfa, arama.trim(), sirket.trim(), { token, signal }),
  });

  async function sil(hedef: Kullanici) {
    if (!window.confirm(`${kisiAdi(hedef)} hesabı silinsin mi?`)) return;
    const silinenSayfa = sayfa;
    setSilinen(hedef.id);
    setHata("");
    try {
      await kullaniciSil(hedef.id, { token });
      silmeSonrasiYenile(silinenSayfa);
    } catch (error) {
      setHata(error instanceof Error ? error.message : "İşlem tamamlanamadı.");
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
      <HataMesaji mesaj={hata} onTekrar={yenile} />
      {!veri && yukleniyor ? <Yukleniyor /> : veri && (
        <div className={yukleniyor ? "tablo-kutusu tablo-guncelleniyor" : "tablo-kutusu"} aria-busy={yukleniyor}>
          <table>
            <thead><tr><th>Kullanıcı</th><th>E-posta</th><th>Şirket</th><th>Rol</th><th>İşlem</th></tr></thead>
            <tbody>{veri.items.map((k) => <tr key={k.id}>
              <td>{kisiAdi(k)}</td><td>{k.eposta ?? "—"}</td><td>{k.sirket ?? "—"}</td><td>{k.rol}</td>
              <td><button type="button" disabled={k.id === kullanici?.id || silinen !== null}
                onClick={() => void sil(k)}>Sil</button></td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
      {veri && <div className="islemler">
        <button disabled={sayfa <= 1 || yukleniyor} onClick={() => setSayfa((n) => n - 1)}>Önceki</button>
        <span>{sayfa} / {Math.max(1, Math.ceil(veri.toplam / SAYFA_BOYUTU))} · {veri.toplam} kullanıcı</span>
        <button disabled={sayfa * SAYFA_BOYUTU >= veri.toplam || yukleniyor} onClick={() => setSayfa((n) => n + 1)}>Sonraki</button>
        {yukleniyor && <small role="status">Güncelleniyor…</small>}
      </div>}
    </section>
  );
}
