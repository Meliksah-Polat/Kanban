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

function bildirimAdresi(bildirim: Bildirim): string {
  if (!bildirim.panoId) return "/panolarim";
  const bolum = bildirim.hedefBolum
    ? `#${bildirim.hedefBolum}`
    : /kartına yorum yazdı\.?$/.test(bildirim.mesaj)
      ? "#yorumlar"
      : /dosya ekledi|dosyasını kaldırdı/.test(bildirim.mesaj)
        ? "#ekler"
        : "";
  if (bildirim.kartId) {
    return `/panolar/${bildirim.panoId}/kartlar/${bildirim.kartId}${bolum}`;
  }
  if (bildirim.sutunId && !bolum) {
    return `/panolar/${bildirim.panoId}#sutun-${bildirim.sutunId}`;
  }
  return `/panolar/${bildirim.panoId}${bolum}`;
}

export function BildirimMenusu({ token }: { token: string }) {
  const [acik, setAcik] = useState(false);
  const [veri, setVeri] = useState<BildirimListesi>({ items: [], okunmamisSayisi: 0 });
  const [hata, setHata] = useState("");
  const [yenileme, setYenileme] = useState(0);
  const kapsayici = useRef<HTMLDivElement>(null);
  const dugme = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!acik) return;
    function disariTiklandi(event: PointerEvent) {
      if (event.target instanceof Node && !kapsayici.current?.contains(event.target)) setAcik(false);
    }
    function tusBasildi(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setAcik(false);
        dugme.current?.focus();
      }
    }
    document.addEventListener("pointerdown", disariTiklandi);
    document.addEventListener("keydown", tusBasildi);
    return () => {
      document.removeEventListener("pointerdown", disariTiklandi);
      document.removeEventListener("keydown", tusBasildi);
    };
  }, [acik]);

  useEffect(() => {
    const kontrol = new AbortController();
    async function yukle() {
      if (document.hidden) return;
      try {
        const sonuc = await bildirimleriGetir(token, kontrol.signal);
        if (!kontrol.signal.aborted) { setVeri(sonuc); setHata(""); }
      } catch (error) {
        if (!kontrol.signal.aborted) {
          setHata(error instanceof Error ? error.message : "Bildirimler yüklenemedi.");
        }
      }
    }
    function gorunurlukDegisti() {
      if (!document.hidden) void yukle();
    }
    void yukle();
    const zamanlayici = window.setInterval(() => void yukle(), 15000);
    document.addEventListener("visibilitychange", gorunurlukDegisti);
    return () => {
      kontrol.abort();
      window.clearInterval(zamanlayici);
      document.removeEventListener("visibilitychange", gorunurlukDegisti);
    };
  }, [token, yenileme]);

  async function oku(bildirim: Bildirim) {
    try {
      await bildirimOku(bildirim.id, token);
      setHata("");
      setYenileme((n) => n + 1);
      setAcik(false);
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Bildirim silinemedi.");
    }
  }

  async function tumunuOku() {
    try {
      await tumBildirimleriOku(token);
      setHata("");
      setYenileme((n) => n + 1);
    } catch (error) {
      setHata(error instanceof Error ? error.message : "Bildirimler güncellenemedi.");
    }
  }

  return <div className="bildirim-kapsayici" ref={kapsayici} onBlur={(event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setAcik(false);
  }}>
    <button ref={dugme} type="button" className="bildirim-dugme" aria-label={`Bildirimler, ${veri.okunmamisSayisi} okunmamış`}
      aria-expanded={acik} aria-controls={acik ? "bildirim-menusu" : undefined} onClick={() => setAcik(!acik)}>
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
        const hedefAdres = bildirimAdresi(bildirim);
        return <li key={bildirim.id} className={bildirim.okundu ? "" : "bildirim-yeni"}>
          <Link to={hedefAdres} className="alink" onClick={() => void oku(bildirim)}>{icerik}</Link>
        </li>;
      })}</ul>
    </section>}
  </div>;
}
