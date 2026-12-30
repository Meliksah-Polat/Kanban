import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { PanoProvider } from "../context/PanoContext";
import { useOturum } from "../hooks/useoturum";
import { usePano } from "../hooks/usePano";
import { useKartlar } from "../hooks/useKartlar";
import { useSutunlar } from "../hooks/useSutunlar";
import { useSutunRenkleri } from "../hooks/useSutunRenkleri";
import { useCanliPano } from "../hooks/useCanliPano";
import { panoGuncelle, panoSil, panoUyesiEkle, panoUyesiSil } from "../api/panolar";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { KartFormu } from "../bilesenler/KartFormu";
import { SutunFormu } from "../bilesenler/SutunFormu";
import { PanoFormu } from "../bilesenler/PanoFormu";
import { IslemPenceresi } from "../bilesenler/IslemPenceresi";
import { PanoIslemleriMenusu } from "../bilesenler/PanoIslemleriMenusu";
import { UyeEklePenceresi } from "../bilesenler/UyeEklePenceresi";
import { DenetimIziPaneli } from "../bilesenler/DenetimIziPaneli";
import { AtananSecimPenceresi } from "../bilesenler/AtananSecimPenceresi";
import { hedefeKaydirVeVurgula } from "../bildirimHedefi";
import { kisiAdi } from "../kisiAdi";
import { Sutun } from "../bilesenler/Sutun";
import type { Kart, Sutun as SutunVerisi } from "../types";

type AcikForm =
  | { tur: "kart-ekle"; sutunId: number }
  | { tur: "sutun-ekle" }
  | { tur: "sutun-duzenle"; sutun: SutunVerisi }
  | { tur: "pano-duzenle" }
  | { tur: "uye-ekle" }
  | null;

interface PanoDetaySayfasiProps {
  ayarlarGorunumu?: boolean;
}

export function PanoDetaySayfasi({ ayarlarGorunumu = false }: PanoDetaySayfasiProps) {
  const { panoId } = useParams();
  const id = Number(panoId);
  if (!Number.isSafeInteger(id) || id < 1) return <p>Geçersiz pano adresi.</p>;
  return (
    <PanoProvider key={id} panoId={id}>
      <PanoIcerigi ayarlarGorunumu={ayarlarGorunumu} />
    </PanoProvider>
  );
}

function PanoIcerigi({ ayarlarGorunumu }: { ayarlarGorunumu: boolean }) {
  const navigate = useNavigate();
  const { hash, key: konumAnahtari } = useLocation();
  const { panoId: rotaPanoId, sutunId: rotaSutunId } = useParams();
  const panoIdSayi = Number(rotaPanoId);
  const tekSutun = rotaSutunId !== undefined;
  const sutunNo = Number(rotaSutunId);
  const gecerliSutunRotasi = !tekSutun || (Number.isSafeInteger(sutunNo) && sutunNo >= 1);
  const { sutunRenkleri, renkAyarla, renkSil } = useSutunRenkleri(rotaPanoId);
  const { kullanici, token } = useOturum();
  const { pano, yukleniyor, hata, yenidenYukle, arkaPlandaYenile, tasimaAktifMi } = usePano();
  const kartlar = useKartlar();
  const sutunlar = useSutunlar();

  const [form, setForm] = useState<AcikForm>(null);
  const [atamaKartId, setAtamaKartId] = useState<number | null>(null);
  const [atananSuzgeci, setAtananSuzgeci] = useState<string>("tumu");
  const [denetimAcik, setDenetimAcik] = useState(false);
  const [denetimSurumu, setDenetimSurumu] = useState(0);
  const [islemHatasi, setIslemHatasi] = useState("");
  const [isleniyor, setIsleniyor] = useState(false);
  const aktifIslemSayisi = useRef(0);
  const bagliRef = useRef(true);

  const denetimIziniTetikle = useCallback(() => {
    setDenetimSurumu((n) => n + 1);
  }, []);

  const canliDurum = useCanliPano({
    panoId: panoIdSayi,
    token,
    kullaniciId: kullanici?.id,
    tasimaAktifMi,
    arkaPlandaYenile,
    onDenetimIziDegisti: denetimIziniTetikle,
  });

  useEffect(() => {
    bagliRef.current = true;
    return () => {
      bagliRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!pano) return;
    if (atananSuzgeci.startsWith("uye:")) {
      const seciliId = Number(atananSuzgeci.slice(4));
      if (!pano.uyeler.some((u) => u.kullaniciId === seciliId)) {
        setAtananSuzgeci("tumu");
      }
    }
  }, [pano, atananSuzgeci]);

  useEffect(() => {
    if (!pano || !hash) return;
    hedefeKaydirVeVurgula(hash.slice(1));
  }, [pano, hash, konumAnahtari]);

  function formAc(yeniForm: NonNullable<AcikForm>) {
    setIslemHatasi("");
    setForm(yeniForm);
  }

  async function isle(islem: () => Promise<unknown>): Promise<boolean> {
    setIslemHatasi("");
    aktifIslemSayisi.current += 1;
    setIsleniyor(true);
    try {
      await islem();
      denetimIziniTetikle();
      return true;
    } catch (error) {
      if (bagliRef.current) {
        setIslemHatasi(error instanceof Error ? error.message : "İşlem tamamlanamadı.");
      }
      return false;
    } finally {
      aktifIslemSayisi.current = Math.max(0, aktifIslemSayisi.current - 1);
      if (bagliRef.current) setIsleniyor(aktifIslemSayisi.current > 0);
    }
  }

  if (yukleniyor && !pano) return <Yukleniyor />;
  if (!pano) {
    return (
      <>
        <HataMesaji mesaj={hata || "Pano bulunamadı."} onTekrar={() => void yenidenYukle()} />
        <Link to="/panolarim" className="alink geri-bag">
          Panolarıma dön
        </Link>
      </>
    );
  }

  const sahip = pano.sahipId === kullanici?.id;
  const uyeEkleAcik = form?.tur === "uye-ekle";
  const suzgecAktif = atananSuzgeci !== "tumu";
  const atamaKarti =
    atamaKartId != null
      ? pano.sutunlar.flatMap((s) => s.kartlar).find((k) => k.id === atamaKartId) ?? null
      : null;

  function kartSuzgeceUyuyorMu(kart: Kart): boolean {
    if (atananSuzgeci === "tumu") return true;
    if (atananSuzgeci === "bana") {
      return kart.herkeseAtandi || (kullanici != null && kart.atananId === kullanici.id);
    }
    if (atananSuzgeci === "atanmamis") {
      return !kart.herkeseAtandi && kart.atananId == null;
    }
    if (atananSuzgeci.startsWith("uye:")) {
      const hedefUyeId = Number(atananSuzgeci.slice(4));
      return kart.herkeseAtandi || kart.atananId === hedefUyeId;
    }
    return true;
  }

  // Doğrudan pano.sutunlar verisinden türetilir (ayrı state kopyası tutulmaz).
  const siraliTumSutunlar = [...pano.sutunlar].sort((a, b) => a.sira - b.sira);
  const gosterilecekSutunlar = siraliTumSutunlar.filter(
    (s) => !tekSutun || (gecerliSutunRotasi && s.id === sutunNo),
  );

  function panoyuSilOnayla() {
    if (window.confirm("Bu pano ve içindeki kartlar silinsin mi?")) {
      void isle(async () => {
        await panoSil(pano!.id, { token });
        navigate("/panolarim", { replace: true });
      });
    }
  }

  return (
    <section>
      <Link
        to={tekSutun || ayarlarGorunumu ? `/panolar/${pano.id}` : "/panolarim"}
        className="alink geri-bag"
      >
        {tekSutun || ayarlarGorunumu ? "← Panoya dön" : "← Panolarım"}
      </Link>

      <header className="sayfa-baslik">
        <div className="pano-baslik-sol">
          <h1>{ayarlarGorunumu ? `${pano.ad} · Ayarlar` : pano.ad}</h1>
          <span
            className={canliDurum === "canli" ? "canli-rozet canli-aktif" : "canli-rozet"}
            title={
              canliDurum === "canli"
                ? "Gerçek zamanlı WebSocket bağlantısı aktif"
                : "Canlı pano bağlantısı kuruluyor"
            }
            aria-live="polite"
          >
            <span className="canli-nokta" aria-hidden="true" />
            {canliDurum === "canli" ? "Canlı" : "Bağlanıyor…"}
          </span>
        </div>

        {!tekSutun && (
          <div className="pano-baslik-sag">
            <button
              type="button"
              aria-haspopup="dialog"
              aria-expanded={denetimAcik}
              onClick={() => setDenetimAcik(true)}
            >
              Denetim İzi
            </button>
            <PanoIslemleriMenusu
              sahip={sahip}
              siliniyor={isleniyor}
              onAdDuzenle={() => formAc({ tur: "pano-duzenle" })}
              onSil={panoyuSilOnayla}
              onSutunEkle={() => formAc({ tur: "sutun-ekle" })}
              onUyeEkle={() => formAc({ tur: "uye-ekle" })}
              onAyarlar={
                ayarlarGorunumu ? undefined : () => navigate(`/panolar/${pano.id}/ayarlar`)
              }
            />
          </div>
        )}
      </header>

      <HataMesaji mesaj={hata} onTekrar={() => void yenidenYukle()} />
      {!uyeEkleAcik && <HataMesaji mesaj={islemHatasi} />}

      {!tekSutun && (
        <section id="uyeler" className="pano-uyeleri" aria-label="Pano üyeleri">
          <div className="pano-uye-baslik">
            <strong>Üyeler ({pano.uyeler.length})</strong>
            {sahip && ayarlarGorunumu && (
              <button type="button" onClick={() => formAc({ tur: "uye-ekle" })}>
                + Üye ekle
              </button>
            )}
          </div>
          <ul>
            {pano.uyeler.map((uye) => (
              <li key={uye.kullaniciId}>
                <span className="profil-avatar" aria-hidden="true">
                  {kisiAdi(uye).slice(0, 1).toLocaleUpperCase("tr-TR")}
                </span>
                <span>
                  {kisiAdi(uye)} {uye.kullaniciId === pano.sahipId && <small>· sahip</small>}
                </span>
                {sahip && uye.kullaniciId !== pano.sahipId && (
                  <button
                    type="button"
                    disabled={isleniyor}
                    aria-label={`${kisiAdi(uye)} üyeliğini kaldır`}
                    title="Üyeliği kaldır"
                    onClick={() =>
                      void isle(async () => {
                        await panoUyesiSil(pano.id, uye.kullaniciId, { token });
                        await yenidenYukle();
                      })
                    }
                  >
                    ×
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {ayarlarGorunumu && (
        <section className="pano-ayarlar-kutusu" aria-label="Pano ayarları">
          <h2>Pano Ayarları</h2>
          {sahip ? (
            <>
              <div className="pano-ayarlar-bolum">
                <h3>Pano adı</h3>
                <PanoFormu
                  baslangicAdi={pano.ad}
                  onKaydet={async (ad) => {
                    await isle(async () => {
                      await panoGuncelle(pano.id, ad, { token });
                      await yenidenYukle();
                    });
                  }}
                />
              </div>
              <div className="pano-ayarlar-bolum pano-tehlike-bolumu">
                <h3>Tehlikeli işlemler</h3>
                <p>Panoyu sildiğinizde tüm sütunlar, kartlar, yorumlar ve dosya ekleri kalıcı olarak kaldırılır.</p>
                <button
                  type="button"
                  className="tehlike-dugme"
                  disabled={isleniyor}
                  onClick={panoyuSilOnayla}
                >
                  Panoyu sil
                </button>
              </div>
            </>
          ) : (
            <p>Bu panonun üyesisiniz. Pano adını değiştirme, üye yönetimi ve pano silme işlemleri yalnızca pano sahibi tarafından yapılabilir.</p>
          )}
        </section>
      )}

      {!ayarlarGorunumu && (
        <div className="pano-arac-cubugu">
          <label className="pano-suzgec-etiket">
            <span>Atanan süzgeci:</span>
            <select
              aria-label="Atanan kişiye göre süz"
              value={atananSuzgeci}
              onChange={(e) => setAtananSuzgeci(e.target.value)}
            >
              <option value="tumu">Tümü</option>
              <option value="bana">Bana atananlar</option>
              <option value="atanmamis">Atanmamış</option>
              {pano.uyeler.map((uye) => (
                <option key={uye.kullaniciId} value={`uye:${uye.kullaniciId}`}>
                  {kisiAdi(uye)}
                </option>
              ))}
            </select>
          </label>
          {suzgecAktif && (
            <button type="button" onClick={() => setAtananSuzgeci("tumu")}>
              Süzgeci temizle
            </button>
          )}
        </div>
      )}

      {uyeEkleAcik && sahip && (
        <UyeEklePenceresi
          panoId={pano.id}
          uyeSayisi={pano.uyeler.length}
          token={token}
          kullaniciSirket={kullanici?.sirket}
          isleniyor={isleniyor}
          islemHatasi={islemHatasi}
          onKapat={() => setForm(null)}
          onEkle={(kullaniciAdi) =>
            isle(async () => {
              await panoUyesiEkle(pano.id, kullaniciAdi, { token });
              await yenidenYukle();
            })
          }
        />
      )}

      {form && form.tur !== "uye-ekle" && (
        <IslemPenceresi
          onKapat={() => setForm(null)}
          baslik={
            {
              "pano-duzenle": "Pano adını düzenle",
              "sutun-ekle": "Sütun ekle",
              "sutun-duzenle": "Sütunu düzenle",
              "kart-ekle": "Kart ekle",
            }[form.tur]
          }
        >
          {form.tur === "pano-duzenle" && (
            <PanoFormu
              baslangicAdi={pano.ad}
              onVazgec={() => setForm(null)}
              onKaydet={async (ad) => {
                await panoGuncelle(pano.id, ad, { token });
                setForm(null);
                denetimIziniTetikle();
                await yenidenYukle();
              }}
            />
          )}
          {form.tur === "sutun-ekle" && (
            <SutunFormu
              renkDuzenlenebilir={sahip}
              onVazgec={() => setForm(null)}
              onKaydet={async (ad, renk) => {
                const yeniSutun = await sutunlar.ekle(ad);
                if (sahip && renk) {
                  renkAyarla(yeniSutun.id, renk);
                }
                denetimIziniTetikle();
                setForm(null);
              }}
            />
          )}
          {form.tur === "sutun-duzenle" && (
            <SutunFormu
              key={form.sutun.id}
              baslangicAdi={form.sutun.ad}
              baslangicRengi={sutunRenkleri[form.sutun.id]}
              renkDuzenlenebilir={sahip}
              onVazgec={() => setForm(null)}
              onKaydet={async (ad, renk) => {
                if (ad !== form.sutun.ad) {
                  await sutunlar.guncelle(form.sutun.id, { ad });
                  denetimIziniTetikle();
                }
                if (sahip && renk) {
                  renkAyarla(form.sutun.id, renk);
                }
                setForm(null);
              }}
            />
          )}
          {form.tur === "kart-ekle" && (
            <KartFormu
              uyeler={pano.uyeler}
              sahipId={pano.sahipId}
              onVazgec={() => setForm(null)}
              onKaydet={async (girdi) => {
                await kartlar.ekle(form.sutunId, girdi);
                denetimIziniTetikle();
                setForm(null);
              }}
            />
          )}
        </IslemPenceresi>
      )}

      {!ayarlarGorunumu && tekSutun && (!gecerliSutunRotasi || !sutunlar.sutunlar.some((s) => s.id === sutunNo)) && (
        <p>Sütun bulunamadı.</p>
      )}

      <div className="pano-calisma-alani">
        {!ayarlarGorunumu && (
          <div className={tekSutun ? "pano-tahtasi tek-sutun" : "pano-tahtasi"}>
            {gosterilecekSutunlar.map((sutun) => {
              const tamIndex = siraliTumSutunlar.findIndex((s) => s.id === sutun.id);
              const onceki = tamIndex > 0 ? siraliTumSutunlar[tamIndex - 1] : null;
              const sonraki =
                tamIndex >= 0 && tamIndex < siraliTumSutunlar.length - 1
                  ? siraliTumSutunlar[tamIndex + 1]
                  : null;
              const gorunenKartlar = [...sutun.kartlar]
                .sort((a, b) => a.sira - b.sira)
                .filter(kartSuzgeceUyuyorMu);

              return (
                <Sutun
                  key={sutun.id}
                  sutun={sutun}
                  gorunenKartlar={gorunenKartlar}
                  suzgecAktif={suzgecAktif}
                  oncekiSutun={onceki ? { id: onceki.id, ad: onceki.ad, kartSayisi: onceki.kartlar.length } : null}
                  sonrakiSutun={sonraki ? { id: sonraki.id, ad: sonraki.ad, kartSayisi: sonraki.kartlar.length } : null}
                  renk={sutunRenkleri[sutun.id]}
                  uyeler={pano.uyeler}
                  onKartEkle={(sutunId) => formAc({ tur: "kart-ekle", sutunId })}
                  onKartTasi={(id, hedefSutunId, yeniSira) =>
                    void isle(() => kartlar.tasi(id, { hedefSutunId, yeniSira }))
                  }
                  onKartAtaAc={(kart) => setAtamaKartId(kart.id)}
                  onSutunDuzenle={(s) => formAc({ tur: "sutun-duzenle", sutun: s })}
                  onSutunSil={(id) => {
                    if (window.confirm("Sütun silinsin mi?")) {
                      void isle(async () => {
                        await sutunlar.sil(id);
                        renkSil(id);
                      });
                    }
                  }}
                />
              );
            })}
          </div>
        )}
      </div>

      {atamaKarti && (
        <AtananSecimPenceresi
          baslik="Kartı ata"
          altBaslik={atamaKarti.baslik}
          uyeler={pano.uyeler}
          sahipId={pano.sahipId}
          atananId={atamaKarti.atananId}
          herkeseAtandi={atamaKarti.herkeseAtandi}
          onKapat={() => setAtamaKartId(null)}
          onSec={async (secim) => {
            await kartlar.guncelle(atamaKarti.id, secim);
            denetimIziniTetikle();
          }}
        />
      )}

      <DenetimIziPaneli
        panoId={pano.id}
        token={token}
        acik={denetimAcik}
        yenilemeAnahtari={denetimSurumu}
        onKapat={() => setDenetimAcik(false)}
      />
    </section>
  );
}
