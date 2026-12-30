import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { atananKartlariGetir } from "../api/kartlar";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { useOturum } from "../hooks/useoturum";
import { gecikmisMi, tarihYaz } from "../tarih";
import type { AtananKart } from "../types";

export function BanaAtananlarSayfasi() {
  const { token } = useOturum();
  const navigate = useNavigate();
  const [kartlar, setKartlar] = useState<AtananKart[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [yenileme, setYenileme] = useState(0);

  const yenidenDene = useCallback(() => {
    setYenileme((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!token) {
      setKartlar([]);
      setYukleniyor(false);
      return;
    }
    const kontrol = new AbortController();
    setYukleniyor(true);
    setHata("");

    atananKartlariGetir({ token, signal: kontrol.signal })
      .then((veri) => {
        if (!kontrol.signal.aborted) {
          setKartlar(veri);
        }
      })
      .catch((error: unknown) => {
        if (!kontrol.signal.aborted) {
          setHata(error instanceof Error ? error.message : "Atanan kartlar yüklenemedi.");
        }
      })
      .finally(() => {
        if (!kontrol.signal.aborted) {
          setYukleniyor(false);
        }
      });

    return () => kontrol.abort();
  }, [token, yenileme]);

  const gecikmisSayisi = kartlar.filter((k) => gecikmisMi(k.sonTarih)).length;

  return (
    <section className="bana-atananlar-sayfasi">
      <header className="sayfa-baslik">
        <div>
          <h1>Bana Atananlar</h1>
          {!yukleniyor && !hata && kartlar.length > 0 && (
            <p className="sayfa-alt-bilgi">
              Toplam {kartlar.length} görev kartı
              {gecikmisSayisi > 0 ? ` · ${gecikmisSayisi} gecikmiş` : ""}
            </p>
          )}
        </div>
      </header>

      <HataMesaji mesaj={hata} onTekrar={yenidenDene} />

      {yukleniyor ? (
        <Yukleniyor />
      ) : !hata && kartlar.length === 0 ? (
        <div className="bos-durum-kutusu">
          <p>Şu anda sana atanmış bir görev kartı bulunmuyor.</p>
          <Link to="/panolarim" className="alink geri-bag">
            Panolarıma git
          </Link>
        </div>
      ) : (
        <div className="atananlar-listesi">
          {kartlar.map((kart) => {
            const gecikmis = gecikmisMi(kart.sonTarih);
            const kartAdresi = `/panolar/${kart.panoId}/kartlar/${kart.id}`;
            const panoAdresi = `/panolar/${kart.panoId}`;

            return (
              <article
                key={kart.id}
                className={gecikmis ? "kart atanan-kart kart-gecikmis" : "kart atanan-kart"}
                onClick={(event) => {
                  if (event.target instanceof Element && !event.target.closest("a, button")) {
                    navigate(kartAdresi);
                  }
                }}
              >
                <div className="atanan-kart-baglam">
                  <Link to={panoAdresi} className="alink atanan-pano-bag">
                    {kart.panoAdi}
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span className="atanan-sutun-etiketi">{kart.sutunAdi}</span>
                  {kart.herkeseAtandi && <span className="atanan-herkes-etiketi">Herkese atandı</span>}
                </div>

                <div className="kart-ust-satir">
                  <h2>
                    <Link to={kartAdresi} className="alink kart-baslik-bag">
                      {kart.baslik}
                    </Link>
                  </h2>
                  {gecikmis && <span className="gecikmis-rozet">Gecikmiş</span>}
                </div>

                {kart.aciklama && <p className="kart-ozet-aciklama">{kart.aciklama}</p>}

                <div className="atanan-kart-alt">
                  <span className={gecikmis ? "kart-tarih kart-tarih-gecikmis" : "kart-tarih"}>
                    {kart.sonTarih ? `Son tarih · ${tarihYaz(kart.sonTarih)}` : "Son tarih belirtilmedi"}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
