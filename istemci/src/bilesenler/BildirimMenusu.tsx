import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { bildirimleriGetir, bildirimOku, tumBildirimleriOku, type BildirimListesi, type Bildirim } from "../api/bildirimler";

const bildirimTarihi = new Intl.DateTimeFormat("tr-TR", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function adKarsilastir(ad: string) {
  return ad.trim().toLocaleLowerCase("tr-TR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
}

function bildirimMetni(mesaj: string) {
  const [pano, ...devam] = mesaj.split(" · ");
  const metin = devam.length ? devam.join(" · ") : mesaj;
  const eslesme = metin.match(/^(.+?) «([^»]+)» (.+)$/);
  if (!eslesme) return mesaj;
  const [, yazar, baslik, islem] = eslesme;
  const panoOnEki = devam.length && adKarsilastir(pano) !== adKarsilastir(yazar) ? `${pano} · ` : "";
  if (adKarsilastir(yazar) !== adKarsilastir(baslik)) return `${panoOnEki}${metin}`;
  const islemMetni = islem.replace(/^kartını /, "bir kartı ").replace(/^kartına /, "bir karta ")
    .replace(/^sütununu /, "bir sütunu ");
  return islemMetni === islem ? `${panoOnEki}${metin}` : `${panoOnEki}${yazar} ${islemMetni}`;
}

function bildirimTarihiYaz(deger: string) {
  const tarih = new Date(/(?:Z|[+-]\d\d:\d\d)$/.test(deger) ? deger : `${deger}Z`);
  return Number.isNaN(tarih.getTime()) ? "" : bildirimTarihi.format(tarih).replace(",", "");
}

export function BildirimMenusu({ token }: { token: string }) {
  const [acik, setAcik] = useState(false);
  const [veri, setVeri] = useState<BildirimListesi>({ items: [], okunmamisSayisi: 0 });
  const [hata, setHata] = useState("");
  const [yenileme, setYenileme] = useState(0);
  const kapsayici = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!acik) return;
    function disariTiklandi(event: PointerEvent) {
      if (event.target instanceof Node && !kapsayici.current?.contains(event.target)) setAcik(false);
    }
    document.addEventListener("pointerdown", disariTiklandi);
    return () => document.removeEventListener("pointerdown", disariTiklandi);
  }, [acik]);

  useEffect(() => {
    const kontrol = new AbortController();
    async function yukle() {
      try {
        const sonuc = await bildirimleriGetir(token, kontrol.signal);
        if (!kontrol.signal.aborted) { setVeri(sonuc); setHata(""); }
      } catch {
        if (!kontrol.signal.aborted) setHata("Bildirimler yüklenemedi.");
      }
    }
    void yukle();
    const zamanlayici = window.setInterval(() => void yukle(), 15000);
    return () => { kontrol.abort(); window.clearInterval(zamanlayici); };
  }, [token, yenileme]);

  async function oku(bildirim: Bildirim) {
    try {
      await bildirimOku(bildirim.id, token);
      setYenileme((n) => n + 1);
    } catch { setHata("Bildirim silinemedi."); }
    setAcik(false);
  }

  async function tumunuOku() {
    try {
      await tumBildirimleriOku(token);
      setYenileme((n) => n + 1);
    } catch { setHata("Bildirimler güncellenemedi."); }
  }

  return <div className="bildirim-kapsayici" ref={kapsayici} onBlur={(event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setAcik(false);
  }}>
    <button type="button" className="bildirim-dugme" aria-label={`Bildirimler, ${veri.okunmamisSayisi} okunmamış`}
      aria-expanded={acik} aria-controls="bildirim-menusu" onClick={() => setAcik(!acik)}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 20a2 2 0 0 0 4 0" />
      </svg>
      {veri.okunmamisSayisi > 0 && <span className="bildirim-sayisi">{veri.okunmamisSayisi > 99 ? "99+" : veri.okunmamisSayisi}</span>}
    </button>
    {acik && <section id="bildirim-menusu" className="bildirim-menusu" aria-label="Bildirimler">
      <header><strong>Bildirimler</strong>
        <button type="button" disabled={!veri.items.length} onClick={() => void tumunuOku()}>Tümünü okundu işaretle ve sil</button>
      </header>
      {hata && <p role="alert">{hata} <button type="button" onClick={() => setYenileme((n) => n + 1)}>Tekrar dene</button></p>}
      {!hata && veri.items.length === 0 && <p>Henüz bildirim yok.</p>}
      <ul>{veri.items.map((bildirim) => {
        const icerik = <><span>{bildirimMetni(bildirim.mesaj)}</span><small>{bildirimTarihiYaz(bildirim.olusturmaZamani)}</small></>;
        return <li key={bildirim.id} className={bildirim.okundu ? "" : "bildirim-yeni"}>
          {bildirim.panoId ? <Link to={`/panolar/${bildirim.panoId}`} className="alink" onClick={() => void oku(bildirim)}>{icerik}</Link>
            : <button type="button" className="bildirim-icerik" onClick={() => void oku(bildirim)}>{icerik}</button>}
        </li>;
      })}</ul>
    </section>}
  </div>;
}
