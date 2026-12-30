import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { PanoProvider } from "../context/PanoContext";
import { usePano } from "../hooks/usePano";
import { useKartlar } from "../hooks/useKartlar";
import { useOturum } from "../hooks/useoturum";
import { useCanliPano } from "../hooks/useCanliPano";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { IslemPenceresi } from "../bilesenler/IslemPenceresi";
import { KartFormu } from "../bilesenler/KartFormu";
import { KartYorumlari } from "../bilesenler/KartYorumlari";
import { KartEkleri } from "../bilesenler/KartEkleri";
import { AtananSecimPenceresi } from "../bilesenler/AtananSecimPenceresi";
import { hedefeKaydirVeVurgula } from "../bildirimHedefi";
import { gecikmisMi, tarihYaz } from "../tarih";
import { kisiAdi } from "../kisiAdi";

export function KartDetaySayfasi() {
  const { panoId, kartId } = useParams();
  const panoNo = Number(panoId), kartNo = Number(kartId);
  if (!Number.isSafeInteger(panoNo) || panoNo < 1 || !Number.isSafeInteger(kartNo) || kartNo < 1)
    return <p>Geçersiz kart adresi.</p>;
  return <PanoProvider key={panoNo} panoId={panoNo}><KartIcerigi panoId={panoNo} kartId={kartNo} /></PanoProvider>;
}

function KartIcerigi({ panoId, kartId }: { panoId: number; kartId: number }) {
  const navigate = useNavigate();
  const { pano, yukleniyor, hata, yenidenYukle, arkaPlandaYenile, tasimaAktifMi } = usePano();
  const kartlar = useKartlar();
  const { token, kullanici } = useOturum();
  useCanliPano({
    panoId,
    token,
    kullaniciId: kullanici?.id,
    tasimaAktifMi,
    arkaPlandaYenile,
  });
  const { hash, key: konumAnahtari } = useLocation();
  const [duzenle, setDuzenle] = useState(false);
  const [atamaAcik, setAtamaAcik] = useState(false);
  const [silmeOnayi, setSilmeOnayi] = useState(false);
  const [siliniyor, setSiliniyor] = useState(false);
  const [silmeHatasi, setSilmeHatasi] = useState("");
  const sutun = pano?.sutunlar.find((s) => s.kartlar.some((k) => k.id === kartId));
  const kart = sutun?.kartlar.find((k) => k.id === kartId);
  useEffect(() => {
    if (!kart || !hash) return;
    const bolum = hash.slice(1);
    if (bolum === "aciklama" || bolum === "bilgiler" || bolum === "yorumlar" || bolum === "ekler") {
      hedefeKaydirVeVurgula(bolum);
    }
  }, [kart, hash, konumAnahtari]);
  if (yukleniyor && !pano) return <Yukleniyor />;
  if (!pano || !sutun || !kart) return <><HataMesaji mesaj={hata || "Kart bulunamadı."} onTekrar={() => void yenidenYukle()} /><Link to="/panolarim" className="alink geri-bag">← Panolarım</Link></>;
  const atananUye = pano.uyeler.find((uye) => uye.kullaniciId === kart.atananId);
  const atanan = atananUye ? kisiAdi(atananUye) : undefined;
  const gecikmis = gecikmisMi(kart.sonTarih);

  async function kartiSil() {
    if (!pano || !kart || siliniyor) return;
    setSiliniyor(true);
    setSilmeHatasi("");
    try {
      await kartlar.sil(kart.id);
      navigate(`/panolar/${pano.id}`, { replace: true });
    } catch (error) {
      setSilmeHatasi(error instanceof Error ? error.message : "Kart silinemedi.");
    } finally {
      setSiliniyor(false);
    }
  }

  return <article className="kart-detay">
    <Link to={`/panolar/${pano.id}`} className="alink geri-bag">← {pano.ad}</Link>
    <header className="sayfa-baslik">
      <div>
        <p>{sutun.ad}</p>
        <div className="kart-detay-baslik-satiri">
          <h1>{kart.baslik}</h1>
          {gecikmis && <span className="gecikmis-rozet">Gecikmiş</span>}
        </div>
      </div>
      <div className="kart-detay-islemler">
        <button type="button" disabled={siliniyor} onClick={() => setDuzenle(true)}>Kartı düzenle</button>
        <button type="button" className="tehlike-dugme" disabled={siliniyor} onClick={() => {
          setSilmeHatasi("");
          setSilmeOnayi(true);
        }}>Kartı sil</button>
      </div>
    </header>
    <div className="kart-detay-izgara">
      <div>
        <section id="aciklama" className="kart-aciklama"><h2>Açıklama</h2><p>{kart.aciklama || "Açıklama eklenmedi."}</p></section>
        <section id="yorumlar" className="kart-sohbet"><h2>Yorumlar</h2><KartYorumlari key={kart.id} kartId={kart.id} token={token}
          sahipMi={kullanici?.id === pano.sahipId} kullaniciId={kullanici?.id} hedefHash={hash} hedefAnahtari={konumAnahtari} /></section>
      </div>
      <aside>
        <section id="bilgiler" className={gecikmis ? "kart-bilgileri kart-gecikmis" : "kart-bilgileri"}><h2>Kart bilgileri</h2>
          <div className="kart-bilgi-atama-satiri">
            <button
              type="button"
              className="kart-atama-dugme"
              title="Atanan kişiyi listeden seç"
              aria-haspopup="dialog"
              aria-expanded={atamaAcik}
              onClick={() => setAtamaAcik(true)}
            >
              <span className="kart-atama-etiket">Atanan ·</span>
              <span className="kart-atama-deger">
                {kart.herkeseAtandi ? "Herkes" : kart.atananId == null ? "Atanmamış" : atanan ?? `Kullanıcı #${kart.atananId}`}
              </span>
              <span className="kart-atama-ok" aria-hidden="true">▾</span>
            </button>
          </div>
          <p className={gecikmis ? "kart-tarih-gecikmis" : undefined}>
            Son tarih · {kart.sonTarih ? tarihYaz(kart.sonTarih) : "Belirtilmedi"}
            {gecikmis && <>{" "}<span className="gecikmis-rozet">Gecikmiş</span></>}
          </p>
        </section>
        <KartEkleri key={kart.id} kartId={kart.id} token={token} sahipMi={kullanici?.id === pano.sahipId}
          kullaniciId={kullanici?.id} hedefHash={hash} hedefAnahtari={konumAnahtari} />
      </aside>
    </div>
    {atamaAcik && (
      <AtananSecimPenceresi
        baslik="Kartı ata"
        altBaslik={kart.baslik}
        uyeler={pano.uyeler}
        sahipId={pano.sahipId}
        atananId={kart.atananId}
        herkeseAtandi={kart.herkeseAtandi}
        onKapat={() => setAtamaAcik(false)}
        onSec={async (secim) => {
          await kartlar.guncelle(kart.id, secim);
        }}
      />
    )}
    {duzenle && <IslemPenceresi baslik="Kartı düzenle" onKapat={() => setDuzenle(false)}>
      <KartFormu baslangic={kart} uyeler={pano.uyeler} sahipId={pano.sahipId} onVazgec={() => setDuzenle(false)}
        onKaydet={async (girdi) => { await kartlar.guncelle(kart.id, girdi); setDuzenle(false); }} />
    </IslemPenceresi>}
    {silmeOnayi && <IslemPenceresi baslik="Kartı sil" onKapat={() => { if (!siliniyor) setSilmeOnayi(false); }}>
      <p>«{kart.baslik}» kartı kalıcı olarak silinsin mi? Bu işlem geri alınamaz.</p>
      <HataMesaji mesaj={silmeHatasi} />
      <div className="onay-islemleri">
        <button type="button" disabled={siliniyor} onClick={() => setSilmeOnayi(false)}>Vazgeç</button>
        <button type="button" className="tehlike-dugme" disabled={siliniyor} onClick={() => void kartiSil()}>
          {siliniyor ? "Siliniyor…" : "Kartı sil"}
        </button>
      </div>
    </IslemPenceresi>}
  </article>;
}
