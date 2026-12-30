import { useEffect, useRef, useState, type FormEvent } from "react";
import { ekleriGetir, ekiGetir, ekiSil, ekYukle, type KartEki } from "../api/kartEkleri";
import { hedefeKaydirVeVurgula } from "../bildirimHedefi";
import { EkOnizleme, onizlemeTurunuBul } from "./EkOnizleme";

const IZINLI_DOSYA_UZANTILARI =
  ".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt,.md,.log,.csv,.json,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.zip";

function ekleriBirlestir(eski: KartEki[], yeni: KartEki[]) {
  const kayitlar = new Map([...eski, ...yeni].map((ek) => [ek.id, ek]));
  return [...kayitlar.values()].sort((a, b) => b.id - a.id);
}

function EkSimge({ tur }: { tur: "dosya" | "onizle" | "indir" | "sil" }) {
  const yollar = {
    dosya: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h4" /></>,
    onizle: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z" /><circle cx="12" cy="12" r="2.5" /></>,
    indir: <><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" /></>,
    sil: <><path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{yollar[tur]}</svg>;
}

export function KartEkleri({ kartId, token, sahipMi, kullaniciId, hedefHash, hedefAnahtari }: {
  kartId: number; token: string | null; sahipMi: boolean; kullaniciId?: number; hedefHash?: string; hedefAnahtari?: string;
}) {
  const [ekler, setEkler] = useState<KartEki[]>([]);
  const [onceki, setOnceki] = useState<number | null>(null);
  const [dosya, setDosya] = useState<File | null>(null);
  const [girdiNo, setGirdiNo] = useState(0);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [yukleniyorDosya, setYukleniyorDosya] = useState(false);
  const [eskiYukleniyor, setEskiYukleniyor] = useState(false);
  const [silinenId, setSilinenId] = useState<number | null>(null);
  const [indirilenId, setIndirilenId] = useState<number | null>(null);
  const [onizlenen, setOnizlenen] = useState<KartEki | null>(null);
  const bagliRef = useRef(true);
  const eskiKontrolRef = useRef<AbortController | null>(null);
  const yukleKontrolRef = useRef<AbortController | null>(null);
  const indirKontrolRef = useRef<AbortController | null>(null);
  const iptalZamanlayicilariRef = useRef<Map<number, string>>(new Map());

  useEffect(() => {
    bagliRef.current = true;
    const kontrol = new AbortController();
    setYukleniyor(true);
    setHata("");
    setEkler([]);
    setOnceki(null);
    setOnizlenen(null);
    void ekleriGetir(kartId, token, undefined, kontrol.signal).then((veri) => {
      if (!kontrol.signal.aborted) { setEkler(veri.items); setOnceki(veri.oncekiCursor); setHata(""); }
    }).catch((error: unknown) => {
      if (!kontrol.signal.aborted) {
        setHata(error instanceof Error ? error.message : "Dosyalar yüklenemedi.");
      }
    }).finally(() => { if (!kontrol.signal.aborted) setYukleniyor(false); });
    const zamanlayicilar = iptalZamanlayicilariRef.current;
    return () => {
      bagliRef.current = false;
      kontrol.abort();
      eskiKontrolRef.current?.abort();
      eskiKontrolRef.current = null;
      yukleKontrolRef.current?.abort();
      yukleKontrolRef.current = null;
      indirKontrolRef.current?.abort();
      indirKontrolRef.current = null;
      for (const [zamanlayici, adres] of zamanlayicilar.entries()) {
        window.clearTimeout(zamanlayici);
        URL.revokeObjectURL(adres);
      }
      zamanlayicilar.clear();
    };
  }, [kartId, token]);

  useEffect(() => {
    if (yukleniyor || !hedefHash || !hedefHash.startsWith("#ek")) return;
    hedefeKaydirVeVurgula(hedefHash.slice(1), "ekler");
  }, [yukleniyor, hedefHash, hedefAnahtari]);

  async function yukle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dosya || yukleniyorDosya) return;
    if (dosya.size === 0) { setHata("Dosya boş olamaz."); return; }
    if (dosya.size > 10 * 1024 * 1024) { setHata("Dosya en fazla 10 MB olabilir."); return; }
    yukleKontrolRef.current?.abort();
    const kontrol = new AbortController();
    yukleKontrolRef.current = kontrol;
    setYukleniyorDosya(true);
    setHata("");
    try {
      const ek = await ekYukle(kartId, dosya, token, kontrol.signal);
      if (!kontrol.signal.aborted) {
        setEkler((eski) => ekleriBirlestir(eski, [ek]));
        setDosya(null);
        setGirdiNo((n) => n + 1);
      }
    } catch (error) {
      if (!kontrol.signal.aborted) {
        setHata(error instanceof Error ? error.message : "Dosya yüklenemedi.");
      }
    } finally {
      if (yukleKontrolRef.current === kontrol) {
        yukleKontrolRef.current = null;
        if (bagliRef.current) setYukleniyorDosya(false);
      }
    }
  }

  async function indir(ek: KartEki) {
    indirKontrolRef.current?.abort();
    const kontrol = new AbortController();
    indirKontrolRef.current = kontrol;
    setIndirilenId(ek.id);
    setHata("");
    try {
      const blob = await ekiGetir(kartId, ek.id, token, kontrol.signal);
      if (kontrol.signal.aborted) return;
      const adres = URL.createObjectURL(blob);
      const bag = document.createElement("a");
      bag.href = adres; bag.download = ek.dosyaAdi; bag.click();
      const zamanlayici = window.setTimeout(() => {
        URL.revokeObjectURL(adres);
        iptalZamanlayicilariRef.current.delete(zamanlayici);
      }, 1000);
      iptalZamanlayicilariRef.current.set(zamanlayici, adres);
    } catch (error) {
      if (!kontrol.signal.aborted) {
        setHata(error instanceof Error ? error.message : "Dosya indirilemedi.");
      }
    } finally {
      if (indirKontrolRef.current === kontrol) {
        indirKontrolRef.current = null;
        if (bagliRef.current) setIndirilenId(null);
      }
    }
  }

  async function sil(ek: KartEki) {
    if (silinenId !== null || !window.confirm(`«${ek.dosyaAdi}» dosyası kaldırılsın mı?`)) return;
    setSilinenId(ek.id);
    setHata("");
    try {
      await ekiSil(kartId, ek.id, token);
      if (!bagliRef.current) return;
      setEkler((eski) => eski.filter((kayit) => kayit.id !== ek.id));
      setOnizlenen((eski) => eski?.id === ek.id ? null : eski);
    } catch (error) {
      if (bagliRef.current) setHata(error instanceof Error ? error.message : "Dosya kaldırılamadı.");
    } finally {
      if (bagliRef.current) setSilinenId(null);
    }
  }

  async function eskileriGetir() {
    if (!onceki || eskiYukleniyor) return;
    eskiKontrolRef.current?.abort();
    const kontrol = new AbortController();
    eskiKontrolRef.current = kontrol;
    setEskiYukleniyor(true);
    setHata("");
    try {
      const veri = await ekleriGetir(kartId, token, onceki, kontrol.signal);
      if (!kontrol.signal.aborted) {
        setEkler((eski) => ekleriBirlestir(eski, veri.items));
        setOnceki(veri.oncekiCursor);
      }
    } catch (error) {
      if (!kontrol.signal.aborted) {
        setHata(error instanceof Error ? error.message : "Eski dosyalar yüklenemedi.");
      }
    } finally {
      if (eskiKontrolRef.current === kontrol) {
        eskiKontrolRef.current = null;
        if (bagliRef.current) setEskiYukleniyor(false);
      }
    }
  }

  return <section id="ekler" className="kart-ekleri">
    <h2>Dosyalar ve görseller</h2>
    <form onSubmit={yukle} className="ek-yukleme">
      <div className="ek-yukleme-satir">
        <label className="ek-gozat">
          Dosya ekle
          <input key={girdiNo} type="file" accept={IZINLI_DOSYA_UZANTILARI} disabled={yukleniyorDosya || yukleniyor}
            onChange={(e) => setDosya(e.target.files?.[0] ?? null)} />
        </label>
        <span className="ek-secili-ad" title={dosya?.name}>{dosya?.name ?? "Dosya seçilmedi"}</span>
        <button type="submit" className="ek-gonder" title="Dosyayı gönder" aria-label="Dosyayı gönder"
          disabled={!dosya || yukleniyorDosya || yukleniyor}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 12h16m-6-6 6 6-6 6" />
          </svg>
        </button>
      </div>
      <small>En fazla 10 MB · Görsel, PDF, Office, metin veya ZIP</small>
    </form>
    {hata && <p role="alert">{hata}</p>}
    {yukleniyor ? <p>Dosyalar yükleniyor…</p> : !ekler.length && <p>Henüz dosya eklenmedi.</p>}
    <ul className="ek-listesi">{ekler.map((ek) => <li key={ek.id} id={`ek-${ek.id}`}>
      <span className="ek-dosya-simgesi"><EkSimge tur="dosya" /></span>
      <div className="ek-dosya-bilgi"><strong title={ek.dosyaAdi}>{ek.dosyaAdi}</strong>
        <small>{ek.yazarAdi} · {Math.ceil(ek.boyut / 1024)} KB</small></div>
      <div className="ek-islemler">
        {onizlemeTurunuBul(ek) && <button type="button" title="Önizle" aria-label={`${ek.dosyaAdi} önizle`}
          onClick={() => setOnizlenen(ek)}><EkSimge tur="onizle" /></button>}
        <button type="button" title="İndir" aria-label={`${ek.dosyaAdi} indir`} disabled={indirilenId === ek.id}
          onClick={() => void indir(ek)}><EkSimge tur="indir" /></button>
        {(sahipMi || (kullaniciId != null && ek.kullaniciId === kullaniciId)) && <button type="button" className="ek-sil" title="Dosyayı kaldır" disabled={silinenId === ek.id}
          aria-label={`${ek.dosyaAdi} kaldır`} onClick={() => void sil(ek)}><EkSimge tur="sil" /></button>}
      </div>
    </li>)}</ul>
    {onceki && <button type="button" disabled={eskiYukleniyor} onClick={() => void eskileriGetir()}>Daha eski dosyalar</button>}
    {onizlenen && <EkOnizleme key={onizlenen.id} kartId={kartId} ek={onizlenen} token={token}
      onKapat={() => setOnizlenen(null)} />}
  </section>;
}
