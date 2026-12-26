import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { yoneticiPanoGetir } from "../api/yonetim";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { useOturum } from "../hooks/useoturum";
import type { Pano } from "../types";
import { tarihYaz } from "../tarih";
import { kisiAdi } from "../kisiAdi";

export function YoneticiPanoSayfasi() {
  const { panoId } = useParams();
  const { token } = useOturum();
  const id = Number(panoId);
  const [pano, setPano] = useState<Pano | null>(null);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [yenileme, setYenileme] = useState(0);

  useEffect(() => {
    const kontrol = new AbortController();
    if (!Number.isSafeInteger(id) || id < 1) {
      setHata("Geçersiz pano adresi.");
      setYukleniyor(false);
      return () => kontrol.abort();
    }
    setYukleniyor(true);
    setHata("");
    setPano(null);
    yoneticiPanoGetir(id, { token, signal: kontrol.signal })
      .then((veri) => { if (!kontrol.signal.aborted) setPano(veri); })
      .catch((error: unknown) => {
        if (!kontrol.signal.aborted) setHata(error instanceof Error ? error.message : "Pano yüklenemedi.");
      })
      .finally(() => { if (!kontrol.signal.aborted) setYukleniyor(false); });
    return () => kontrol.abort();
  }, [id, token, yenileme]);

  return (
    <section>
      <Link to="/yonetici" className="alink geri-bag">← Yönetici paneli</Link>
      {yukleniyor ? <Yukleniyor /> : hata ? <HataMesaji mesaj={hata} onTekrar={() => setYenileme((n) => n + 1)} /> : pano && <>
        <h1>{pano.ad}</h1>
        <h2>Üyeler</h2>
        {pano.uyeler.length ? <ul>{pano.uyeler.map((uye) =>
          <li key={uye.kullaniciId}>{kisiAdi(uye)}{uye.kullaniciId === pano.sahipId ? " (sahip)" : ""}</li>
        )}</ul> : <p>Üye bulunamadı.</p>}
        <div className="pano-tahtasi">{pano.sutunlar.map((sutun) =>
          <section className="sutun" key={sutun.id}>
            <h2>{sutun.ad}</h2>
            {sutun.kartlar.map((kart) => <article className="kart" key={kart.id}>
              <h3>{kart.baslik}</h3>
              {kart.aciklama && <p>{kart.aciklama}</p>}
              {kart.sonTarih && <p className="kart-tarih">Son tarih · {tarihYaz(kart.sonTarih)}</p>}
              <p className="kart-atama">Atanan · {kart.herkeseAtandi ? "Herkes" : kart.atananId == null ? "Atanmamış" :
                (() => { const uye = pano.uyeler.find((u) => u.kullaniciId === kart.atananId); return uye ? kisiAdi(uye) : `Kullanıcı #${kart.atananId}`; })()}</p>
            </article>)}
          </section>
        )}</div>
      </>}
    </section>
  );
}
