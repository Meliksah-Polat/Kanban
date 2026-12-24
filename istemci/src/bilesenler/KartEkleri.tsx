import { useEffect, useState, type FormEvent } from "react";
import { ekleriGetir, ekiGetir, ekYukle, type KartEki } from "../api/kartEkleri";

function GorselOnizleme({ kartId, ek, token }: { kartId: number; ek: KartEki; token: string | null }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const kontrol = new AbortController();
    let adres = "";
    void ekiGetir(kartId, ek.id, token, kontrol.signal).then((blob) => {
      if (kontrol.signal.aborted) return;
      adres = URL.createObjectURL(blob);
      setUrl(adres);
    }).catch(() => {});
    return () => { kontrol.abort(); if (adres) URL.revokeObjectURL(adres); };
  }, [kartId, ek.id, token]);
  return url ? <a href={url} target="_blank" rel="noreferrer" className="ek-gorsel-bag">
    <img src={url} alt={ek.dosyaAdi} loading="lazy" />
  </a> : null;
}

export function KartEkleri({ kartId, token }: { kartId: number; token: string | null }) {
  const [ekler, setEkler] = useState<KartEki[]>([]);
  const [onceki, setOnceki] = useState<number | null>(null);
  const [dosya, setDosya] = useState<File | null>(null);
  const [girdiNo, setGirdiNo] = useState(0);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [isleniyor, setIsleniyor] = useState(false);
  useEffect(() => {
    const kontrol = new AbortController();
    setYukleniyor(true);
    void ekleriGetir(kartId, token, undefined, kontrol.signal).then((veri) => {
      if (!kontrol.signal.aborted) { setEkler(veri.items); setOnceki(veri.oncekiCursor); setHata(""); }
    }).catch(() => { if (!kontrol.signal.aborted) setHata("Dosyalar yüklenemedi."); })
      .finally(() => { if (!kontrol.signal.aborted) setYukleniyor(false); });
    return () => kontrol.abort();
  }, [kartId, token]);

  async function yukle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dosya || isleniyor) return;
    if (dosya.size > 10 * 1024 * 1024) { setHata("Dosya en fazla 10 MB olabilir."); return; }
    setIsleniyor(true); setHata("");
    try {
      const ek = await ekYukle(kartId, dosya, token);
      setEkler((eski) => [ek, ...eski]); setDosya(null); setGirdiNo((n) => n + 1);
    } catch { setHata("Dosya yüklenemedi."); }
    finally { setIsleniyor(false); }
  }

  async function indir(ek: KartEki) {
    try {
      const blob = await ekiGetir(kartId, ek.id, token);
      const adres = URL.createObjectURL(blob);
      const bag = document.createElement("a");
      bag.href = adres; bag.download = ek.dosyaAdi; bag.click();
      window.setTimeout(() => URL.revokeObjectURL(adres), 1000);
    } catch { setHata("Dosya indirilemedi."); }
  }

  return <section className="kart-ekleri">
    <h2>Dosyalar ve görseller</h2>
    <form onSubmit={yukle}>
      <label>Dosya seç · en fazla 10 MB
        <input key={girdiNo} type="file" onChange={(e) => setDosya(e.target.files?.[0] ?? null)} />
      </label>
      <button disabled={!dosya || isleniyor || yukleniyor}>Dosya ekle</button>
    </form>
    {hata && <p role="alert">{hata}</p>}
    {yukleniyor ? <p>Dosyalar yükleniyor…</p> : !ekler.length && <p>Henüz dosya eklenmedi.</p>}
    <ul className="ek-listesi">{ekler.map((ek) => <li key={ek.id}>
      {ek.icerikTuru.startsWith("image/") && <GorselOnizleme kartId={kartId} ek={ek} token={token} />}
      <div><strong>{ek.dosyaAdi}</strong><small>{ek.yazarAdi} · {Math.ceil(ek.boyut / 1024)} KB</small></div>
      <button type="button" onClick={() => void indir(ek)}>İndir</button>
    </li>)}</ul>
    {onceki && <button type="button" disabled={isleniyor} onClick={() => {
      setIsleniyor(true); setHata("");
      void ekleriGetir(kartId, token, onceki).then((veri) => {
        setEkler((eski) => [...eski, ...veri.items]); setOnceki(veri.oncekiCursor);
      }).catch(() => setHata("Eski dosyalar yüklenemedi.")).finally(() => setIsleniyor(false));
    }}>Daha eski dosyalar</button>}
  </section>;
}
