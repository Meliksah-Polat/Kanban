import type { Kart as KartVerisi } from "../types";
import { tarihYaz } from "../tarih";
import { Link } from "react-router";

type Props = {
  kart: KartVerisi;
  panoId: number;
  atananAdi?: string;
  onDuzenle: (kart: KartVerisi) => void;
  onSil: (kartId: number) => void;
  onTasi: (kartId: number) => void;
};

export function Kart({ kart, panoId, atananAdi, onDuzenle, onSil, onTasi }: Props) {
  const adres = `/panolar/${panoId}/kartlar/${kart.id}`;
  return (
    <article
      className="kart"
      draggable
      onDragOver={(event) => { event.preventDefault(); event.stopPropagation(); }}
      onDrop={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const id = Number(event.dataTransfer.getData("text/plain"));
        if (Number.isInteger(id) && id > 0 && id !== kart.id) onTasi(id);
      }}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", String(kart.id));
        event.dataTransfer.effectAllowed = "move";
      }}
    >
      <h3><Link className="alink kart-baslik-bag" to={adres} draggable={false}>{kart.baslik}</Link></h3>
      {kart.aciklama && <p>{kart.aciklama}</p>}
      {kart.sonTarih && <p className="kart-tarih">Son tarih · {tarihYaz(kart.sonTarih)}</p>}
      <p className="kart-atama">Atanan · {kart.herkeseAtandi ? "Herkes" : kart.atananId == null ? "Atanmamış" : atananAdi ?? `Kullanıcı #${kart.atananId}`}</p>
      <div className="kart-islemleri">
        <Link className="alink kart-yorum-bag" to={`${adres}#yorumlar`}>Yorumlar</Link>
        <button type="button" onClick={() => onDuzenle(kart)}>Düzenle</button>
        <button type="button" onClick={() => onSil(kart.id)}>Sil</button>
      </div>
    </article>
  );
}
