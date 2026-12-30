import { useEffect, useState } from "react";
import { ekiGetir, type KartEki } from "../api/kartEkleri";
import { IslemPenceresi } from "./IslemPenceresi";

type OnizlemeTuru = "gorsel" | "pdf" | "metin" | null;

const GORSEL_TURLERI = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const METIN_TURLERI = new Set(["text/plain", "text/csv", "application/json"]);
const PDF_IMZASI = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-

export function onizlemeTurunuBul(ek: KartEki): OnizlemeTuru {
  if (GORSEL_TURLERI.has(ek.icerikTuru)) return "gorsel";
  if (ek.icerikTuru === "application/pdf" || /\.pdf$/i.test(ek.dosyaAdi)) return "pdf";
  if (METIN_TURLERI.has(ek.icerikTuru) || /\.(txt|md|csv|json|log)$/i.test(ek.dosyaAdi)) return "metin";
  return null;
}

async function gecerliPdfMi(blob: Blob): Promise<boolean> {
  if (blob.size < PDF_IMZASI.length) return false;
  const bas = new Uint8Array(await blob.slice(0, PDF_IMZASI.length).arrayBuffer());
  return PDF_IMZASI.every((bayt, indeks) => bas[indeks] === bayt);
}

export function EkOnizleme({ kartId, ek, token, onKapat }: {
  kartId: number; ek: KartEki; token: string | null; onKapat: () => void;
}) {
  const tur = onizlemeTurunuBul(ek);
  const [url, setUrl] = useState("");
  const [metin, setMetin] = useState<string | null>(null);
  const [kisaltildi, setKisaltildi] = useState(false);
  const [hata, setHata] = useState("");
  useEffect(() => {
    setUrl("");
    setMetin(null);
    setKisaltildi(false);
    setHata("");
    if (!tur) {
      setHata("Bu dosya türü önizlenemiyor.");
      return;
    }
    const kontrol = new AbortController();
    let adres = "";
    const metinSiniri = 200_000;
    async function yukle() {
      try {
        const blob = await ekiGetir(kartId, ek.id, token, kontrol.signal);
        if (kontrol.signal.aborted) return;
        if (tur === "metin") {
          const yazi = await blob.slice(0, metinSiniri).text();
          if (!kontrol.signal.aborted) { setMetin(yazi); setKisaltildi(blob.size > metinSiniri); }
        } else if (tur === "gorsel") {
          if (!GORSEL_TURLERI.has(blob.type)) {
            setHata("Dosya içeriği desteklenen bir görsel biçimi değil.");
            return;
          }
          adres = URL.createObjectURL(blob);
          setUrl(adres);
        } else if (tur === "pdf") {
          const gecerli = await gecerliPdfMi(blob);
          if (kontrol.signal.aborted) return;
          if (!gecerli) {
            setHata("Bu dosya geçerli bir PDF içeriğine sahip değil.");
            return;
          }
          const pdfBlob = blob.type === "application/pdf"
            ? blob
            : blob.slice(0, blob.size, "application/pdf");
          adres = URL.createObjectURL(pdfBlob);
          setUrl(adres);
        }
      } catch (error) {
        if (!kontrol.signal.aborted) {
          setHata(error instanceof Error ? error.message : "Dosya önizlemesi yüklenemedi.");
        }
      }
    }
    void yukle();
    return () => { kontrol.abort(); if (adres) URL.revokeObjectURL(adres); };
  }, [kartId, ek.id, token, tur]);

  return <IslemPenceresi baslik={ek.dosyaAdi} onKapat={onKapat}>
    <div className="ek-onizleme">
      {hata ? <p role="alert">{hata}</p>
        : tur === "metin" && metin !== null ? <>
          <pre>{metin}</pre>{kisaltildi && <p>Metnin ilk 200 KB bölümü gösteriliyor.</p>}
        </>
        : url && tur === "gorsel" ? <img src={url} alt={ek.dosyaAdi} />
        : url && tur === "pdf" ? <iframe src={url} title={`${ek.dosyaAdi} PDF önizlemesi`} />
        : <p>Önizleme yükleniyor…</p>}
    </div>
  </IslemPenceresi>;
}
