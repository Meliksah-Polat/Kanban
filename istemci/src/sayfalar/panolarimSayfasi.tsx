import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { PanoFormu } from "../bilesenler/PanoFormu";
import { PanoKarti } from "../bilesenler/PanoKarti";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { usePanolar } from "../hooks/usePanolar";

export function PanolarimSayfasi() {
  const { panolar, yukleniyor, hata, yukle, ekle } = usePanolar();
  const [formAcik, setFormAcik] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const gelenUyari =
    typeof location.state === "object" &&
    location.state !== null &&
    "canliUyari" in location.state &&
    typeof location.state.canliUyari === "string"
      ? location.state.canliUyari
      : "";
  const [canliUyari, setCanliUyari] = useState(gelenUyari);

  useEffect(() => {
    if (gelenUyari) {
      setCanliUyari(gelenUyari);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [gelenUyari, location.pathname, navigate]);

  return (
    <section>
      <header className="sayfa-baslik">
        <h1>Panolarım</h1>
        <button type="button" onClick={() => setFormAcik(!formAcik)}>
          {formAcik ? "Vazgeç" : "Yeni pano"}
        </button>
      </header>
      {canliUyari && (
        <div role="alert" className="bilgi-uyarisi">
          <p>{canliUyari}</p>
          <button type="button" onClick={() => setCanliUyari("")}>
            Kapat
          </button>
        </div>
      )}
      {formAcik && (
        <div className="form-kutusu">
          <PanoFormu
            onVazgec={() => setFormAcik(false)}
            onKaydet={async (ad) => {
              await ekle(ad);
              setFormAcik(false);
            }}
          />
        </div>
      )}
      <HataMesaji mesaj={hata} onTekrar={() => void yukle()} />
      {yukleniyor ? <Yukleniyor /> : panolar.length === 0 && !hata ? <p>Henüz üyesi olduğun bir pano yok.</p> : null}
      <div className="pano-listesi">
        {panolar.map((pano) => (
          <PanoKarti key={pano.id} pano={pano} />
        ))}
      </div>
    </section>
  );
}
