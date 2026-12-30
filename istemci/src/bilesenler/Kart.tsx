import { useState, type DragEvent } from "react";
import { Link, useNavigate } from "react-router";
import type { Kart as KartVerisi } from "../types";
import { gecikmisMi, tarihYaz } from "../tarih";

let aktifSuruklenenKartId: number | null = null;

export function suruklenenKartIdCoz(event: DragEvent<HTMLElement>): number {
  const veri = event.dataTransfer?.getData("text/plain");
  const cozulmus = veri ? Number(veri) : Number.NaN;
  if (Number.isInteger(cozulmus) && cozulmus > 0) return cozulmus;
  return aktifSuruklenenKartId ?? 0;
}

export function suruklenenKartTemizle(): void {
  aktifSuruklenenKartId = null;
}

export type BirakmaBolgesi = "ust" | "merkez" | "alt";

type Props = {
  kart: KartVerisi;
  panoId: number;
  atananAdi?: string;
  oncekiSutunAdi?: string;
  sonrakiSutunAdi?: string;
  yukariTasinabilir: boolean;
  asagiTasinabilir: boolean;
  onSolTasi?: () => void;
  onSagTasi?: () => void;
  onYukariTasi?: () => void;
  onAsagiTasi?: () => void;
  onAtamaAc?: () => void;
  onBirak: (suruklenenKartId: number, bolge: BirakmaBolgesi) => void;
};

export function Kart({
  kart,
  panoId,
  atananAdi,
  oncekiSutunAdi,
  sonrakiSutunAdi,
  yukariTasinabilir,
  asagiTasinabilir,
  onSolTasi,
  onSagTasi,
  onYukariTasi,
  onAsagiTasi,
  onAtamaAc,
  onBirak,
}: Props) {
  const navigate = useNavigate();
  const [surukleniyor, setSurukleniyor] = useState(false);
  const [suruklemeHedefi, setSuruklemeHedefi] = useState(false);
  const adres = `/panolar/${panoId}/kartlar/${kart.id}`;
  const gecikmis = gecikmisMi(kart.sonTarih);

  const siniflar = [
    "kart",
    gecikmis ? "kart-gecikmis" : "",
    surukleniyor ? "kart-surukleniyor" : "",
    suruklemeHedefi ? "kart-surukleme-hedefi" : "",
  ]
    .filter(Boolean)
    .join(" ");

  function bolgeHesapla(event: DragEvent<HTMLElement>): BirakmaBolgesi {
    const kutu = event.currentTarget.getBoundingClientRect();
    if (kutu.height <= 0) return "merkez";
    const oran = (event.clientY - kutu.top) / kutu.height;
    if (oran < 0.25) return "ust";
    if (oran > 0.72) return "alt";
    return "merkez";
  }

  return (
    <article
      className={siniflar}
      draggable
      onClick={(event) => {
        if (event.target instanceof Element && !event.target.closest("a, button, .kart-ok-islemleri")) {
          navigate(adres);
        }
      }}
      onDragStart={(event) => {
        aktifSuruklenenKartId = kart.id;
        event.dataTransfer.setData("text/plain", String(kart.id));
        event.dataTransfer.effectAllowed = "move";
        setSurukleniyor(true);
      }}
      onDragEnd={() => {
        aktifSuruklenenKartId = null;
        setSurukleniyor(false);
        setSuruklemeHedefi(false);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        if (aktifSuruklenenKartId !== kart.id && !suruklemeHedefi) {
          setSuruklemeHedefi(true);
        }
      }}
      onDragLeave={(event) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
          setSuruklemeHedefi(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        setSuruklemeHedefi(false);
        const id = suruklenenKartIdCoz(event);
        suruklenenKartTemizle();
        if (Number.isInteger(id) && id > 0 && id !== kart.id) {
          onBirak(id, bolgeHesapla(event));
        }
      }}
    >
      <div className="kart-ust-satir">
        <h3>
          <Link className="alink kart-baslik-bag" to={adres} draggable={false}>
            {kart.baslik}
          </Link>
        </h3>
        {gecikmis && <span className="gecikmis-rozet">Gecikmiş</span>}
      </div>
      {kart.aciklama && <p className="kart-ozet-aciklama">{kart.aciklama}</p>}
      {kart.sonTarih && (
        <p className={gecikmis ? "kart-tarih kart-tarih-gecikmis" : "kart-tarih"}>
          Son tarih · {tarihYaz(kart.sonTarih)}
        </p>
      )}
      {(() => {
        const atamaMetni = kart.herkeseAtandi
          ? "Herkes"
          : kart.atananId == null
            ? "Atanmamış"
            : atananAdi ?? `Kullanıcı #${kart.atananId}`;

        return onAtamaAc ? (
          <button
            type="button"
            className="kart-atama-dugme"
            title="Atanan kişiyi listeden seç"
            aria-haspopup="dialog"
            aria-label={`${kart.baslik} kartının atanan kişisini değiştir (şu an: ${atamaMetni})`}
            onClick={(event) => {
              event.stopPropagation();
              onAtamaAc();
            }}
          >
            <span className="kart-atama-etiket">Atanan ·</span>
            <span className="kart-atama-deger">{atamaMetni}</span>
            <span className="kart-atama-ok" aria-hidden="true">▾</span>
          </button>
        ) : (
          <p className="kart-atama">Atanan · {atamaMetni}</p>
        );
      })()}
      <div
        className="kart-ok-islemleri"
        role="group"
        aria-label={`${kart.baslik} kartı taşıma kontrolleri`}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="kart-ok-dugme"
          disabled={!onSolTasi}
          title={oncekiSutunAdi ? `Önceki sütuna taşı (${oncekiSutunAdi})` : "İlk sütunda"}
          aria-label={
            oncekiSutunAdi
              ? `${kart.baslik} kartını önceki sütuna (${oncekiSutunAdi}) taşı`
              : `${kart.baslik} kartını önceki sütuna taşı`
          }
          onClick={(event) => {
            event.stopPropagation();
            onSolTasi?.();
          }}
        >
          ←
        </button>
        <button
          type="button"
          className="kart-ok-dugme"
          disabled={!yukariTasinabilir || !onYukariTasi}
          title={yukariTasinabilir ? "Yukarı taşı" : "En üst sırada"}
          aria-label={`${kart.baslik} kartını yukarı taşı`}
          onClick={(event) => {
            event.stopPropagation();
            onYukariTasi?.();
          }}
        >
          ↑
        </button>
        <button
          type="button"
          className="kart-ok-dugme"
          disabled={!asagiTasinabilir || !onAsagiTasi}
          title={asagiTasinabilir ? "Aşağı taşı" : "En alt sırada"}
          aria-label={`${kart.baslik} kartını aşağı taşı`}
          onClick={(event) => {
            event.stopPropagation();
            onAsagiTasi?.();
          }}
        >
          ↓
        </button>
        <button
          type="button"
          className="kart-ok-dugme"
          disabled={!onSagTasi}
          title={sonrakiSutunAdi ? `Sonraki sütuna taşı (${sonrakiSutunAdi})` : "Son sütunda"}
          aria-label={
            sonrakiSutunAdi
              ? `${kart.baslik} kartını sonraki sütuna (${sonrakiSutunAdi}) taşı`
              : `${kart.baslik} kartını sonraki sütuna taşı`
          }
          onClick={(event) => {
            event.stopPropagation();
            onSagTasi?.();
          }}
        >
          →
        </button>
      </div>
    </article>
  );
}
