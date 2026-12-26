import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { PanoProvider } from "../context/PanoContext";
import { usePano } from "../hooks/usePano";
import { useKartlar } from "../hooks/useKartlar";
import { useOturum } from "../hooks/useoturum";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { IslemPenceresi } from "../bilesenler/IslemPenceresi";
import { KartFormu } from "../bilesenler/KartFormu";
import { KartYorumlari } from "../bilesenler/KartYorumlari";
import { KartEkleri } from "../bilesenler/KartEkleri";
import { tarihYaz } from "../tarih";
import { kisiAdi } from "../kisiAdi";

export function KartDetaySayfasi() {
  const { panoId, kartId } = useParams();
  const panoNo = Number(panoId), kartNo = Number(kartId);
  if (!Number.isSafeInteger(panoNo) || panoNo < 1 || !Number.isSafeInteger(kartNo) || kartNo < 1)
    return <p>Geçersiz kart adresi.</p>;
  return <PanoProvider key={panoNo} panoId={panoNo}><KartIcerigi kartId={kartNo} /></PanoProvider>;
}

function KartIcerigi({ kartId }: { kartId: number }) {
  const { pano, yukleniyor, hata, yenidenYukle } = usePano();
  const kartlar = useKartlar();
  const { token, kullanici } = useOturum();
  const { hash } = useLocation();
  const [duzenle, setDuzenle] = useState(false);
  const sutun = pano?.sutunlar.find((s) => s.kartlar.some((k) => k.id === kartId));
  const kart = sutun?.kartlar.find((k) => k.id === kartId);
  useEffect(() => {
    if (kart && hash === "#yorumlar") document.getElementById("yorumlar")?.scrollIntoView({ block: "start" });
  }, [kart, hash]);
  if (yukleniyor && !pano) return <Yukleniyor />;
  if (!pano || !sutun || !kart) return <><HataMesaji mesaj={hata || "Kart bulunamadı."} onTekrar={() => void yenidenYukle()} /><Link to="/panolarim" className="alink geri-bag">← Panolarım</Link></>;
  const atananUye = pano.uyeler.find((uye) => uye.kullaniciId === kart.atananId);
  const atanan = atananUye ? kisiAdi(atananUye) : undefined;
  return <article className="kart-detay">
    <Link to={`/panolar/${pano.id}`} className="alink geri-bag">← {pano.ad}</Link>
    <header className="sayfa-baslik">
      <div><p>{sutun.ad}</p><h1>{kart.baslik}</h1></div>
      <button type="button" onClick={() => setDuzenle(true)}>Kartı düzenle</button>
    </header>
    <div className="kart-detay-izgara">
      <div>
        <section className="kart-aciklama"><h2>Açıklama</h2><p>{kart.aciklama || "Açıklama eklenmedi."}</p></section>
        <section id="yorumlar" className="kart-sohbet"><h2>Yorumlar</h2><KartYorumlari key={kart.id} kartId={kart.id} token={token}
          sahipMi={kullanici?.id === pano.sahipId} kullaniciId={kullanici?.id} /></section>
      </div>
      <aside>
        <section className="kart-bilgileri"><h2>Kart bilgileri</h2>
          <p>Atanan · {kart.herkeseAtandi ? "Herkes" : kart.atananId == null ? "Atanmamış" : atanan ?? `Kullanıcı #${kart.atananId}`}</p>
          <p>Son tarih · {kart.sonTarih ? tarihYaz(kart.sonTarih) : "Belirtilmedi"}</p>
        </section>
        <KartEkleri key={kart.id} kartId={kart.id} token={token} sahipMi={kullanici?.id === pano.sahipId}
          kullaniciId={kullanici?.id} />
      </aside>
    </div>
    {duzenle && <IslemPenceresi baslik="Kartı düzenle" onKapat={() => setDuzenle(false)}>
      <KartFormu baslangic={kart} uyeler={pano.uyeler} onVazgec={() => setDuzenle(false)}
        onKaydet={async (girdi) => { await kartlar.guncelle(kart.id, girdi); setDuzenle(false); }} />
    </IslemPenceresi>}
  </article>;
}
