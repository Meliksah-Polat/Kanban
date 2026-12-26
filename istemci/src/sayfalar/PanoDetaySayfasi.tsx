import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { PanoProvider } from "../context/PanoContext";
import { useOturum } from "../hooks/useoturum";
import { usePano } from "../hooks/usePano";
import { useKartlar } from "../hooks/useKartlar";
import { useSutunlar } from "../hooks/useSutunlar";
import { panoGuncelle, panoSil, panoUyesiEkle, panoUyesiSil, uyeAdaylariniGetir } from "../api/panolar";
import { HataMesaji } from "../bilesenler/HataMesaji";
import { Yukleniyor } from "../bilesenler/Yukleniyor";
import { KartFormu } from "../bilesenler/KartFormu";
import { SutunFormu } from "../bilesenler/SutunFormu";
import { PanoFormu } from "../bilesenler/PanoFormu";
import { IslemPenceresi } from "../bilesenler/IslemPenceresi";
import { PanoIslemleriMenusu } from "../bilesenler/PanoIslemleriMenusu";
import { kisiAdi } from "../kisiAdi";
import { Sutun } from "../bilesenler/Sutun";
import type { UyeAdayi, Sutun as SutunVerisi } from "../types";

function filtreAnahtari(deger?: string | null) {
  return (deger ?? "").trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
}

type AcikForm =
  | { tur: "kart-ekle"; sutunId: number }
  | { tur: "sutun-ekle" }
  | { tur: "sutun-duzenle"; sutun: SutunVerisi }
  | { tur: "pano-duzenle" }
  | null;

export function PanoDetaySayfasi() {
  const { panoId } = useParams();
  const id = Number(panoId);
  if (!Number.isSafeInteger(id) || id < 1) return <p>Geçersiz pano adresi.</p>;
  return <PanoProvider key={id} panoId={id}><PanoIcerigi /></PanoProvider>;
}

function PanoIcerigi() {
  const navigate = useNavigate();
  const { panoId: rotaPanoId, sutunId: rotaSutunId } = useParams();
  const tekSutun = rotaSutunId !== undefined;
  const renkAnahtari = `makit-sutun-renkleri-${rotaPanoId}`;
  const [sutunRenkleri, setSutunRenkleri] = useState<Record<number, string>>(() => {
    try {
      const kayit: unknown = JSON.parse(localStorage.getItem(renkAnahtari) ?? "{}");
      if (!kayit || typeof kayit !== "object") return {};
      return Object.fromEntries(Object.entries(kayit).filter(([id, renk]) =>
        /^\d+$/.test(id) && typeof renk === "string" && /^#[\da-f]{6}$/i.test(renk)
      ));
    } catch { return {}; }
  });
  const { kullanici, token } = useOturum();
  const { pano, yukleniyor, hata, yenidenYukle } = usePano();
  const kartlar = useKartlar();
  const sutunlar = useSutunlar();
  const [form, setForm] = useState<AcikForm>(null);
  const [islemHatasi, setIslemHatasi] = useState("");
  const [seciliUye, setSeciliUye] = useState("");
  const [adaylar, setAdaylar] = useState<UyeAdayi[]>([]);
  const [sirketFiltresi, setSirketFiltresi] = useState(() => filtreAnahtari(kullanici?.sirket));
  const [gorevFiltresi, setGorevFiltresi] = useState("");
  const [adayHatasi, setAdayHatasi] = useState("");
  const [adaylarYukleniyor, setAdaylarYukleniyor] = useState(false);
  const [uyelerAcik, setUyelerAcik] = useState(false);
  const [isleniyor, setIsleniyor] = useState(false);
  function formAc(yeniForm: NonNullable<AcikForm>) {
    setUyelerAcik(false);
    setForm(yeniForm);
  }

  function uyeEkleAc() {
    setForm(null);
    setIslemHatasi("");
    setUyelerAcik(true);
  }
  const sahipMi = Boolean(pano && pano.sahipId === kullanici?.id);
  const panoId = pano?.id;
  const uyeSayisi = pano?.uyeler.length;
  const sirketler = new Map<string, string>();
  const gorevler = new Map<string, string>();
  for (const aday of adaylar) {
    if (aday.sirket) sirketler.set(filtreAnahtari(aday.sirket), aday.sirket);
    if (aday.gorev && (!sirketFiltresi || filtreAnahtari(aday.sirket) === sirketFiltresi)) {
      gorevler.set(filtreAnahtari(aday.gorev), aday.gorev);
    }
  }
  if (kullanici?.sirket) sirketler.set(filtreAnahtari(kullanici.sirket), kullanici.sirket);
  const filtreliAdaylar = adaylar.filter((aday) =>
    (!sirketFiltresi || filtreAnahtari(aday.sirket) === sirketFiltresi) &&
    (!gorevFiltresi || filtreAnahtari(aday.gorev) === gorevFiltresi)
  );

  useEffect(() => {
    if (!sahipMi || !uyelerAcik || !panoId) return;
    const kontrol = new AbortController();
    setAdaylarYukleniyor(true);
    setAdayHatasi("");
    setAdaylar([]);
    setSeciliUye("");
    uyeAdaylariniGetir(panoId, { token, signal: kontrol.signal })
      .then((veri) => { if (!kontrol.signal.aborted) setAdaylar(veri); })
      .catch((error: unknown) => {
        if (!kontrol.signal.aborted) setAdayHatasi(error instanceof Error ? error.message : "Kullanıcılar yüklenemedi.");
      })
      .finally(() => { if (!kontrol.signal.aborted) setAdaylarYukleniyor(false); });
    return () => kontrol.abort();
  }, [sahipMi, uyelerAcik, panoId, uyeSayisi, token]);

  async function isle(islem: () => Promise<unknown>) {
    setIslemHatasi("");
    setIsleniyor(true);
    try {
      await islem();
    } catch (error) {
      setIslemHatasi(error instanceof Error ? error.message : "İşlem tamamlanamadı.");
    } finally {
      setIsleniyor(false);
    }
  }

  if (yukleniyor && !pano) return <Yukleniyor />;
  if (!pano) return <><HataMesaji mesaj={hata || "Pano bulunamadı."} onTekrar={() => void yenidenYukle()} /><Link to="/panolarim" className="alink geri-bag">
        Panolarıma dön
      </Link></>;
  const sahip = pano.sahipId === kullanici?.id;

  async function uyeEkle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pano || !seciliUye) return;
    await isle(async () => {
      await panoUyesiEkle(pano.id, seciliUye, { token });
      setSeciliUye("");
      await yenidenYukle();
      setUyelerAcik(false);
    });
  }

  return (
    <section>
      <Link to={tekSutun ? `/panolar/${pano.id}` : "/panolarim"} className="alink geri-bag">
        {tekSutun ? "← Panoya dön" : "← Panolarım"}
      </Link>
      {!tekSutun && <header className="sayfa-baslik">
        <h1>{pano.ad}</h1>
        <PanoIslemleriMenusu sahip={sahip} siliniyor={isleniyor}
          onAdDuzenle={() => {
            setUyelerAcik(false);
            setForm({ tur: "pano-duzenle" });
          }}
          onSil={() => {
            if (window.confirm("Bu pano ve içindeki kartlar silinsin mi?")) {
              void isle(async () => { await panoSil(pano.id, { token }); navigate("/panolarim"); });
            }
          }}
          onSutunEkle={() => formAc({ tur: "sutun-ekle" })} onUyeEkle={uyeEkleAc} />
      </header>}
      {tekSutun && <header className="sayfa-baslik"><h1>{pano.ad}</h1></header>}
      <HataMesaji mesaj={islemHatasi || hata} />
      {!tekSutun && <section className="pano-uyeleri" aria-label="Pano üyeleri">
        <div className="pano-uye-baslik"><strong>Üyeler ({pano.uyeler.length})</strong></div>
        <ul>{pano.uyeler.map((uye) => <li key={uye.kullaniciId}>
          <span className="profil-avatar" aria-hidden="true">{kisiAdi(uye).slice(0, 1).toLocaleUpperCase("tr-TR")}</span>
          <span>{kisiAdi(uye)} {uye.kullaniciId === pano.sahipId && <small>· sahip</small>}</span>
          {sahip && uye.kullaniciId !== pano.sahipId && <button type="button" disabled={isleniyor}
            aria-label={`${kisiAdi(uye)} üyeliğini kaldır`} title="Üyeliği kaldır"
            onClick={() => void isle(async () => {
              await panoUyesiSil(pano.id, uye.kullaniciId, { token });
              await yenidenYukle();
            })}>×</button>}
        </li>)}</ul>
      </section>}
      {uyelerAcik && sahip && <IslemPenceresi baslik="Üye ekle" onKapat={() => setUyelerAcik(false)}>
        <form onSubmit={uyeEkle}>
          <HataMesaji mesaj={adayHatasi} />
          <HataMesaji mesaj={islemHatasi} />
          <label>Şirket
            <select value={sirketFiltresi} onChange={(e) => {
              setSirketFiltresi(e.target.value); setGorevFiltresi(""); setSeciliUye("");
            }}>
              <option value="">Tüm şirketler</option>
              {[...sirketler].sort((a, b) => a[1].localeCompare(b[1], "tr")).map(([deger, ad]) =>
                <option key={deger} value={deger}>{ad}</option>
              )}
            </select>
          </label>
          <label>Şirketteki görev
            <select value={gorevFiltresi} onChange={(e) => { setGorevFiltresi(e.target.value); setSeciliUye(""); }}>
              <option value="">Tüm görevler</option>
              {[...gorevler].sort((a, b) => a[1].localeCompare(b[1], "tr")).map(([deger, ad]) =>
                <option key={deger} value={deger}>{ad}</option>
              )}
            </select>
          </label>
          <label>Kayıtlı kullanıcılar
            <select value={seciliUye} onChange={(e) => setSeciliUye(e.target.value)} disabled={adaylarYukleniyor || !filtreliAdaylar.length} required>
              <option value="">{adaylarYukleniyor ? "Yükleniyor..." : "Kullanıcı seçin"}</option>
              {filtreliAdaylar.map((aday) => <option key={aday.kullaniciId} value={aday.kullaniciAdi}>
                {kisiAdi(aday)} · {aday.sirket ?? "Şirket belirtilmedi"} · {aday.gorev ?? "Görev belirtilmedi"}
              </option>)}
            </select>
          </label>
          {!adaylarYukleniyor && !adayHatasi && !filtreliAdaylar.length && <p>Filtrelere uygun kullanıcı bulunamadı.</p>}
          <button disabled={isleniyor || !seciliUye}>Üye ekle</button>
        </form>
      </IslemPenceresi>}
      {form && <IslemPenceresi onKapat={() => setForm(null)} baslik={{
        "pano-duzenle": "Pano adını düzenle", "sutun-ekle": "Sütun ekle",
        "sutun-duzenle": "Sütunu düzenle", "kart-ekle": "Kart ekle",
      }[form.tur]}>
        {form.tur === "pano-duzenle" && <PanoFormu baslangicAdi={pano.ad} onVazgec={() => setForm(null)}
          onKaydet={async (ad) => { await panoGuncelle(pano.id, ad, { token }); setForm(null); await yenidenYukle(); }} />}
        {form.tur === "sutun-ekle" && <SutunFormu onVazgec={() => setForm(null)}
          onKaydet={async (ad) => { await sutunlar.ekle(ad); setForm(null); }} />}
        {form.tur === "sutun-duzenle" && <SutunFormu key={form.sutun.id} baslangicAdi={form.sutun.ad}
          baslangicRengi={sutunRenkleri[form.sutun.id]} renkDuzenlenebilir={sahip}
          onVazgec={() => setForm(null)} onKaydet={async (ad, renk) => {
            await sutunlar.guncelle(form.sutun.id, { ad });
            if (sahip && renk) {
              const yeniRenkler = { ...sutunRenkleri, [form.sutun.id]: renk };
              setSutunRenkleri(yeniRenkler);
              try { localStorage.setItem(renkAnahtari, JSON.stringify(yeniRenkler)); } catch { /* Bu oturumda uygulanır. */ }
            }
            setForm(null);
          }} />}
        {form.tur === "kart-ekle" && <KartFormu uyeler={pano.uyeler} onVazgec={() => setForm(null)}
          onKaydet={async (girdi) => { await kartlar.ekle(form.sutunId, girdi); setForm(null); }} />}
      </IslemPenceresi>}
      {tekSutun && !sutunlar.sutunlar.some((s) => s.id === Number(rotaSutunId)) && <p>Sütun bulunamadı.</p>}
      <div className={tekSutun ? "pano-tahtasi tek-sutun" : "pano-tahtasi"}>
        {[...sutunlar.sutunlar].filter((s) => !tekSutun || s.id === Number(rotaSutunId)).sort((a, b) => a.sira - b.sira).map((sutun) => <Sutun key={sutun.id} sutun={sutun} renk={sutunRenkleri[sutun.id]} uyeler={pano.uyeler}
          onKartEkle={(sutunId) => formAc({ tur: "kart-ekle", sutunId })}
          onKartTasi={(id, hedefSutunId, yeniSira) => void isle(() => kartlar.tasi(id, { hedefSutunId, yeniSira }))}
          onSutunDuzenle={(s) => formAc({ tur: "sutun-duzenle", sutun: s })}
          onSutunSil={(id) => { if (window.confirm("Sütun silinsin mi?")) void isle(() => sutunlar.sil(id)); }}
        />)}
      </div>
    </section>
  );
}
