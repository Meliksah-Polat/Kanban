import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { yorumEkle, yorumlariGetir, yorumSil, type KartYorumu } from "../api/kartYorumlari";
import { hedefeKaydirVeVurgula } from "../bildirimHedefi";

const tarihBicimi = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });

function tarihYaz(deger: string) {
  const tarih = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(deger) ? deger : `${deger}Z`);
  return Number.isNaN(tarih.getTime()) ? "" : tarihBicimi.format(tarih);
}

function birlestir(eski: KartYorumu[], yeni: KartYorumu[]) {
  const kayitlar = new Map([...eski, ...yeni].map((yorum) => [yorum.id, yorum]));
  return [...kayitlar.values()].sort((a, b) => a.id - b.id);
}

export function KartYorumlari({ kartId, token, sahipMi, kullaniciId, hedefHash, hedefAnahtari }: {
  kartId: number; token: string | null; sahipMi: boolean; kullaniciId?: number; hedefHash?: string; hedefAnahtari?: string;
}) {
  const [yorumlar, setYorumlar] = useState<KartYorumu[]>([]);
  const [onceki, setOnceki] = useState<number | null>(null);
  const [mesaj, setMesaj] = useState("");
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [isleniyor, setIsleniyor] = useState(false);
  const listeRef = useRef<HTMLUListElement>(null);
  const silinenler = useRef(new Set<number>());
  const istekNo = useRef(0);
  const eskiKontrolRef = useRef<AbortController | null>(null);
  const bagliRef = useRef(true);
  const yukleniyorRef = useRef(true);
  const sonYorumId = yorumlar.at(-1)?.id;

  useLayoutEffect(() => {
    if (hedefHash?.startsWith("#yorum-")) return;
    if (listeRef.current) listeRef.current.scrollTop = listeRef.current.scrollHeight;
  }, [sonYorumId, hedefHash]);

  useEffect(() => {
    if (yukleniyor || !hedefHash || !hedefHash.startsWith("#yorum")) return;
    hedefeKaydirVeVurgula(hedefHash.slice(1), "yorumlar");
  }, [yukleniyor, hedefHash, hedefAnahtari]);

  useEffect(() => {
    bagliRef.current = true;
    silinenler.current.clear();
    const kontrol = new AbortController();
    const ilkNo = ++istekNo.current;
    yukleniyorRef.current = true;
    setYukleniyor(true);
    setHata("");
    setYorumlar([]);
    setOnceki(null);

    async function ilkYukle() {
      try {
        const veri = await yorumlariGetir(kartId, token, undefined, kontrol.signal);
        if (!kontrol.signal.aborted && ilkNo === istekNo.current) {
          setYorumlar(veri.items);
          setOnceki(veri.oncekiCursor);
        }
      } catch (error) {
        if (!kontrol.signal.aborted && ilkNo === istekNo.current) {
          setHata(error instanceof Error ? error.message : "Yorumlar yüklenemedi.");
        }
      } finally {
        if (!kontrol.signal.aborted && ilkNo === istekNo.current) {
          yukleniyorRef.current = false;
          setYukleniyor(false);
        }
      }
    }

    async function yenile() {
      if (document.hidden || yukleniyorRef.current) return;
      const no = istekNo.current;
      try {
        const veri = await yorumlariGetir(kartId, token, undefined, kontrol.signal);
        if (!kontrol.signal.aborted && no === istekNo.current) {
          setHata("");
          setYorumlar((eski) => {
            const enEskiId = veri.items[0]?.id;
            const oncekiKayitlar = veri.oncekiCursor && enEskiId
              ? eski.filter((yorum) => yorum.id < enEskiId) : [];
            return birlestir(oncekiKayitlar, veri.items).filter((yorum) => !silinenler.current.has(yorum.id));
          });
          setOnceki((mevcut) => mevcut ?? veri.oncekiCursor);
        }
      } catch { /* Sonraki yenilemede tekrar denenir. */ }
    }

    function gorunurlukDegisti() {
      if (!document.hidden) void yenile();
    }

    void ilkYukle();
    const zamanlayici = window.setInterval(() => void yenile(), 15000);
    document.addEventListener("visibilitychange", gorunurlukDegisti);
    return () => {
      bagliRef.current = false;
      ++istekNo.current;
      kontrol.abort();
      eskiKontrolRef.current?.abort();
      eskiKontrolRef.current = null;
      window.clearInterval(zamanlayici);
      document.removeEventListener("visibilitychange", gorunurlukDegisti);
    };
  }, [kartId, token]);

  async function eskileriGetir() {
    if (!onceki || isleniyor) return;
    eskiKontrolRef.current?.abort();
    const kontrol = new AbortController();
    eskiKontrolRef.current = kontrol;
    const no = ++istekNo.current;
    setIsleniyor(true);
    setHata("");
    try {
      const veri = await yorumlariGetir(kartId, token, onceki, kontrol.signal);
      if (!kontrol.signal.aborted && no === istekNo.current) {
        setYorumlar((eski) => birlestir(eski, veri.items).filter((yorum) => !silinenler.current.has(yorum.id)));
        setOnceki(veri.oncekiCursor);
      }
    } catch (error) {
      if (!kontrol.signal.aborted && no === istekNo.current) {
        setHata(error instanceof Error ? error.message : "Eski yorumlar yüklenemedi.");
      }
    } finally {
      if (eskiKontrolRef.current === kontrol) {
        eskiKontrolRef.current = null;
        if (bagliRef.current) setIsleniyor(false);
      }
    }
  }

  async function gonder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mesaj.trim() || isleniyor) return;
    setIsleniyor(true);
    setHata("");
    try {
      const yorum = await yorumEkle(kartId, mesaj.trim(), token);
      if (!bagliRef.current) return;
      ++istekNo.current;
      setYorumlar((eski) => birlestir(eski, [yorum]).filter((k) => !silinenler.current.has(k.id)));
      setMesaj("");
    } catch (error) {
      if (bagliRef.current) setHata(error instanceof Error ? error.message : "Yorum gönderilemedi.");
    } finally {
      if (bagliRef.current) setIsleniyor(false);
    }
  }

  async function sil(yorumId: number) {
    if (isleniyor || !window.confirm("Bu yorum kaldırılsın mı?")) return;
    setIsleniyor(true);
    setHata("");
    try {
      await yorumSil(kartId, yorumId, token);
      if (!bagliRef.current) return;
      ++istekNo.current;
      silinenler.current.add(yorumId);
      setYorumlar((eski) => eski.filter((yorum) => yorum.id !== yorumId));
    } catch (error) {
      if (bagliRef.current) setHata(error instanceof Error ? error.message : "Yorum kaldırılamadı.");
    } finally {
      if (bagliRef.current) setIsleniyor(false);
    }
  }

  return <section className="kart-yorumlari">
    {yukleniyor && <p>Yorumlar yükleniyor…</p>}
    {onceki && <button type="button" disabled={isleniyor} onClick={() => void eskileriGetir()}>Daha eski yorumlar</button>}
    {!yukleniyor && !yorumlar.length && !hata && <p>Henüz yorum yok.</p>}
    <ul className="yorum-listesi" ref={listeRef} aria-live="polite">
      {yorumlar.map((yorum) => <li key={yorum.id} id={`yorum-${yorum.id}`}>
        {(sahipMi || (kullaniciId != null && yorum.kullaniciId === kullaniciId)) && <button type="button" className="yorum-sil" title="Yorumu kaldır"
          aria-label="Yorumu kaldır" disabled={isleniyor} onClick={() => void sil(yorum.id)}>×</button>}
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
