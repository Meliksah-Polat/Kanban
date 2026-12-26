import { useState } from "react";
import { PanoFormu } from "../bilesenler/PanoFormu";
import { PanoKarti } from "../bilesenler/PanoKarti";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { usePanolar } from "../hooks/usePanolar";

export function PanolarimSayfasi() {
  const { panolar, yukleniyor, hata, yukle, ekle } = usePanolar();
  const [formAcik, setFormAcik] = useState(false);

  return (
    <section>
      <header className="sayfa-baslik">
        <h1>Panolarım</h1>
        <button type="button" onClick={() => setFormAcik(!formAcik)}>
          {formAcik ? "Vazgeç" : "Yeni pano"}
        </button>
      </header>
      {formAcik && <div className="form-kutusu"><PanoFormu onVazgec={() => setFormAcik(false)} onKaydet={async (ad) => {
        await ekle(ad);
        setFormAcik(false);
      }} /></div>}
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
