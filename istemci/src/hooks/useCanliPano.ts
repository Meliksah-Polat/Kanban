import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { TABAN_URL } from "../api/istemci";
import type { CanliPanoMesaji } from "../types";

export type CanliBaglantiDurumu = "baglaniyor" | "canli" | "kapali";

interface UseCanliPanoSecenekleri {
  panoId: number;
  token: string | null;
  kullaniciId?: number;
  tasimaAktifMi: () => boolean;
  arkaPlandaYenile: (signal?: AbortSignal) => Promise<void>;
  onDenetimIziDegisti?: () => void;
}

export function wsAdresiOlustur(panoId: number, token: string): string {
  const hamTaban = (import.meta.env.VITE_API_URL ?? TABAN_URL).trim().replace(/\/+$/, "");
  const yol = `/ws/panolar/${panoId}?token=${encodeURIComponent(token)}`;

  if (/^wss?:\/\//i.test(hamTaban)) {
    return `${hamTaban}${yol}`;
  }
  if (/^https?:\/\//i.test(hamTaban)) {
    const wsTaban = hamTaban.replace(/^http/i, "ws");
    return `${wsTaban}${yol}`;
  }
  const wsProtokol = window.location.protocol === "https:" ? "wss:" : "ws:";
  const onEk = hamTaban ? (hamTaban.startsWith("/") ? hamTaban : `/${hamTaban}`) : "";
  return `${wsProtokol}//${window.location.host}${onEk}${yol}`;
}

export function useCanliPano({
  panoId,
  token,
  kullaniciId,
  tasimaAktifMi,
  arkaPlandaYenile,
  onDenetimIziDegisti,
}: UseCanliPanoSecenekleri): CanliBaglantiDurumu {
  const navigate = useNavigate();
  const [durum, setDurum] = useState<CanliBaglantiDurumu>("baglaniyor");

  const tasimaAktifRef = useRef(tasimaAktifMi);
  const arkaPlandaYenileRef = useRef(arkaPlandaYenile);
  const onDenetimRef = useRef(onDenetimIziDegisti);
  const kullaniciIdRef = useRef(kullaniciId);
  const navigateRef = useRef(navigate);

  tasimaAktifRef.current = tasimaAktifMi;
  arkaPlandaYenileRef.current = arkaPlandaYenile;
  onDenetimRef.current = onDenetimIziDegisti;
  kullaniciIdRef.current = kullaniciId;
  navigateRef.current = navigate;

  useEffect(() => {
    if (!token || !Number.isSafeInteger(panoId) || panoId < 1) {
      setDurum("kapali");
      return;
    }

    let iptal = false;
    let yonlendirildi = false;
    let ws: WebSocket | null = null;
    let yenidenBaglanZamanlayici: number | undefined;
    let yenilemeZamanlayici: number | undefined;
    let denemeSayisi = 0;

    function panolaraYonlendir(mesaj: string) {
      if (iptal || yonlendirildi) return;
      yonlendirildi = true;
      iptal = true;
      window.clearTimeout(yenidenBaglanZamanlayici);
      window.clearTimeout(yenilemeZamanlayici);
      try {
        ws?.close();
      } catch {
        /* Kapanış hatası yoksayılır. */
      }
      navigateRef.current("/panolarim", {
        replace: true,
        state: { canliUyari: mesaj },
      });
    }

    function yenilemePlanla(gecikmeMs = 100) {
      window.clearTimeout(yenilemeZamanlayici);
      yenilemeZamanlayici = window.setTimeout(() => {
        if (iptal) return;
        if (tasimaAktifRef.current()) {
          yenilemePlanla(450);
          return;
        }
        void arkaPlandaYenileRef.current();
      }, gecikmeMs);
    }

    function baglan() {
      if (iptal) return;
      setDurum("baglaniyor");
      let soket: WebSocket;
      try {
        soket = new WebSocket(wsAdresiOlustur(panoId, token!));
      } catch {
        setDurum("kapali");
        return;
      }
      ws = soket;

      soket.onopen = () => {
        if (iptal || ws !== soket) return;
        denemeSayisi = 0;
        setDurum("canli");
      };

      soket.onmessage = (event) => {
        if (iptal || ws !== soket || typeof event.data !== "string") return;
        let veri: CanliPanoMesaji;
        try {
          veri = JSON.parse(event.data) as CanliPanoMesaji;
        } catch {
          return;
        }
        if (!veri || typeof veri !== "object") return;

        if (veri.tur === "pano_silindi" || veri.eylem === "pano_silindi") {
          panolaraYonlendir("Görüntülediğiniz pano silindiği için Panolarım sayfasına yönlendirildiniz.");
          return;
        }

        if (
          veri.cikarilanKullaniciId != null &&
          kullaniciIdRef.current != null &&
          veri.cikarilanKullaniciId === kullaniciIdRef.current
        ) {
          panolaraYonlendir("Bu panonun üyeliğinden çıkarıldığınız için Panolarım sayfasına yönlendirildiniz.");
          return;
        }

        if (veri.tur === "pano_guncellendi") {
          onDenetimRef.current?.();
          const baskaKullanici =
            veri.yapanId == null ||
            kullaniciIdRef.current == null ||
            veri.yapanId !== kullaniciIdRef.current;

          if (baskaKullanici) {
            if (!tasimaAktifRef.current()) {
              void arkaPlandaYenileRef.current();
            } else {
              yenilemePlanla(450);
            }
          } else if (!tasimaAktifRef.current()) {
            // Aynı hesabın açık diğer sekmelerini de canlı senkron tut.
            yenilemePlanla(150);
          }
        }
      };

      soket.onclose = (event) => {
        if (ws === soket) ws = null;
        if (iptal) return;
        setDurum("kapali");

        if (event.code === 1008) {
          panolaraYonlendir("Bu panoya erişim yetkiniz sona erdiği için Panolarım sayfasına yönlendirildiniz.");
          return;
        }

        const bekleme = Math.min(10000, 1500 * Math.pow(1.6, denemeSayisi));
        denemeSayisi += 1;
        yenidenBaglanZamanlayici = window.setTimeout(baglan, bekleme);
      };

      soket.onerror = () => {
        /* onclose ardından yeniden bağlanma mantığı devreye girer. */
      };
    }

    baglan();

    return () => {
      iptal = true;
      window.clearTimeout(yenidenBaglanZamanlayici);
      window.clearTimeout(yenilemeZamanlayici);
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        try {
          ws.close(1000, "Sayfadan ayrildi");
        } catch {
          /* Yoksay */
        }
      }
    };
  }, [panoId, token]);

  return durum;
}
