import { useEffect, useState } from "react";
import { panoDenetimIziGetir } from "../api/panolar";
import { tarihSaatYaz } from "../tarih";
import type { DenetimIziSayfasi } from "../types";
import { HataMesaji } from "./HataMesaji";
import { IslemPenceresi } from "./IslemPenceresi";
import { Yukleniyor } from "./Yukleniyor";

const SAYFA_LIMITI = 30;

interface DenetimIziPaneliProps {
  panoId: number;
  token: string | null;
  acik: boolean;
  yenilemeAnahtari: number;
  onKapat: () => void;
}

export function DenetimIziPaneli({
  panoId,
  token,
  acik,
  yenilemeAnahtari,
  onKapat,
}: DenetimIziPaneliProps) {
  const [sayfa, setSayfa] = useState(1);
  const [veri, setVeri] = useState<DenetimIziSayfasi | null>(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");
  const [elleYenile, setElleYenile] = useState(0);

  useEffect(() => {
    setSayfa(1);
    setVeri(null);
  }, [panoId]);

  useEffect(() => {
    if (!acik || !token) return;
    const kontrol = new AbortController();
    setYukleniyor(true);
    setHata("");

    panoDenetimIziGetir(panoId, sayfa, SAYFA_LIMITI, { token, signal: kontrol.signal })
      .then((sonuc) => {
        if (!kontrol.signal.aborted) {
          setVeri(sonuc);
        }
      })
      .catch((error: unknown) => {
        if (!kontrol.signal.aborted) {
          setHata(error instanceof Error ? error.message : "Denetim izi yüklenemedi.");
        }
      })
      .finally(() => {
        if (!kontrol.signal.aborted) {
          setYukleniyor(false);
        }
      });

    return () => kontrol.abort();
  }, [acik, panoId, token, sayfa, yenilemeAnahtari, elleYenile]);

  if (!acik) return null;

  const toplamSayfa = Math.max(1, Math.ceil((veri?.toplam ?? 0) / (veri?.sayfaBoyutu ?? SAYFA_LIMITI)));

  return (
    <IslemPenceresi
      baslik="Denetim İzi"
      altBaslik={veri ? `${veri.toplam} kayıt` : undefined}
      sinifAdi="denetim-izi-penceresi"
      onKapat={onKapat}
      ustSagEk={
        <button
          type="button"
          className="denetim-izi-kucuk-dugme"
          disabled={yukleniyor}
          title="Denetim izini yenile"
          aria-label="Denetim izini yenile"
          onClick={() => setElleYenile((n) => n + 1)}
        >
          ↻
        </button>
      }
    >
      <div className="denetim-izi-govde">
        <HataMesaji mesaj={hata} onTekrar={() => setElleYenile((n) => n + 1)} />

        {yukleniyor && !veri ? (
          <Yukleniyor />
        ) : veri && veri.items.length === 0 ? (
          <p className="denetim-izi-bos">Bu panoda henüz kayıtlı bir işlem bulunmuyor.</p>
        ) : (
          veri && (
            <>
              <ul className={yukleniyor ? "denetim-izi-listesi tablo-guncelleniyor" : "denetim-izi-listesi"}>
                {veri.items.map((kayit) => (
                  <li key={kayit.id} className="denetim-izi-oge">
                    <span className="profil-avatar denetim-izi-avatar" aria-hidden="true">
                      {(kayit.kullaniciAdi || "?").slice(0, 1).toLocaleUpperCase("tr-TR")}
                    </span>
                    <div className="denetim-izi-icerik">
                      <div className="denetim-izi-satir">
                        <strong>{kayit.kullaniciAdi}</strong>
                        <time dateTime={kayit.olusturmaZamani}>{tarihSaatYaz(kayit.olusturmaZamani)}</time>
                      </div>
                      <p>{kayit.aciklama}</p>
                    </div>
                  </li>
                ))}
              </ul>
              {toplamSayfa > 1 && (
                <div className="denetim-izi-sayfalama">
                  <button
                    type="button"
                    disabled={sayfa <= 1 || yukleniyor}
                    onClick={() => setSayfa((s) => Math.max(1, s - 1))}
                  >
                    Önceki
                  </button>
                  <span>
                    {sayfa} / {toplamSayfa}
                  </span>
                  <button
                    type="button"
                    disabled={sayfa >= toplamSayfa || yukleniyor}
                    onClick={() => setSayfa((s) => Math.min(toplamSayfa, s + 1))}
                  >
                    Sonraki
                  </button>
                </div>
              )}
            </>
          )
        )}
      </div>
    </IslemPenceresi>
  );
}
