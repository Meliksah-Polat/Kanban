import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { yorumEkle, yorumlariGetir, type KartYorumu } from "../api/kartYorumlari";

const tarihBicimi = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });

function tarihYaz(deger: string) {
  const tarih = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(deger) ? deger : `${deger}Z`);
  return Number.isNaN(tarih.getTime()) ? "" : tarihBicimi.format(tarih);
}

function birlestir(eski: KartYorumu[], yeni: KartYorumu[]) {
  const kayitlar = new Map([...eski, ...yeni].map((yorum) => [yorum.id, yorum]));
  return [...kayitlar.values()].sort((a, b) => a.id - b.id);
}

export function KartYorumlari({ kartId, token }: { kartId: number; token: string | null }) {
  const [yorumlar, setYorumlar] = useState<KartYorumu[]>([]);
  const [onceki, setOnceki] = useState<number | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [isleniyor, setIsleniyor] = useState(false);
  const listeRef = useRef<HTMLUListElement>(null);
  const sonYorumId = yorumlar.at(-1)?.id;

  useLayoutEffect(() => {
    if (listeRef.current) listeRef.current.scrollTop = listeRef.current.scrollHeight;
  }, [sonYorumId]);

  useEffect(() => {
    const kontrol = new AbortController();
    setYukleniyor(true);
    setHata("");
    async function ilkYukle() {
      try {
        const veri = await yorumlariGetir(kartId, token, undefined, kontrol.signal);
        if (!kontrol.signal.aborted) { setYorumlar(veri.items); setOnceki(veri.oncekiCursor); }
      } catch {
        if (!kontrol.signal.aborted) setHata("Yorumlar yüklenemedi.");
      } finally {
        if (!kontrol.signal.aborted) setYukleniyor(false);
      }
    }
    async function yenile() {
      if (document.hidden) return;
      try {
        const veri = await yorumlariGetir(kartId, token, undefined, kontrol.signal);
        if (!kontrol.signal.aborted) setYorumlar((eski) => birlestir(eski, veri.items));
      } catch { /* Sonraki yenilemede tekrar denenir. */ }
    }
    void ilkYukle();
    const zamanlayici = window.setInterval(() => void yenile(), 15000);
    return () => { kontrol.abort(); window.clearInterval(zamanlayici); };
  }, [kartId, token]);

  async function eskileriGetir() {
    if (!onceki) return;
    setIsleniyor(true);
    setHata("");
    try {
      const veri = await yorumlariGetir(kartId, token, onceki);
      setYorumlar((eski) => birlestir(eski, veri.items));
      setOnceki(veri.oncekiCursor);
    } catch { setHata("Eski yorumlar yüklenemedi."); }
    finally { setIsleniyor(false); }
  }

  async function gonder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mesaj.trim() || isleniyor) return;
    setIsleniyor(true);
    setHata("");
    try {
      const yorum = await yorumEkle(kartId, mesaj.trim(), token);
      setYorumlar((eski) => birlestir(eski, [yorum]));
      setMesaj("");
    } catch { setHata("Yorum gönderilemedi."); }
    finally { setIsleniyor(false); }
  }

  return <section className="kart-yorumlari">
    {yukleniyor && <p>Yorumlar yükleniyor…</p>}
    {onceki && <button type="button" disabled={isleniyor} onClick={() => void eskileriGetir()}>Daha eski yorumlar</button>}
    {!yukleniyor && !yorumlar.length && !hata && <p>Henüz yorum yok.</p>}
    <ul className="yorum-listesi" ref={listeRef} aria-live="polite">
      {yorumlar.map((yorum) => <li key={yorum.id}>
        <div className="yorum-ust"><strong>{yorum.yazarAdi}</strong><time dateTime={yorum.olusturmaZamani}>{tarihYaz(yorum.olusturmaZamani)}</time></div>
        <p>{yorum.mesaj}</p>
      </li>)}
    </ul>
    {hata && <p role="alert">{hata}</p>}
    <form onSubmit={gonder}>
      <label>Yorum yaz
        <textarea value={mesaj} onChange={(e) => setMesaj(e.target.value)} maxLength={2000} rows={3} required />
      </label>
      <button type="submit" disabled={isleniyor || yukleniyor || !mesaj.trim()}>Gönder</button>
    </form>
  </section>;
}
