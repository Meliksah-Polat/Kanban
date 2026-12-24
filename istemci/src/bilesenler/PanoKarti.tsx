import { Link } from "react-router";
import type { PanoKisa } from "../types";

export function PanoKarti({ pano }: { pano: PanoKisa }) {
  const tarih = new Date(pano.olusturmaZamani);
  const tarihMetni = Number.isNaN(tarih.getTime()) ? "Tarih bilinmiyor" : tarih.toLocaleDateString("tr-TR", {
    day: "numeric", month: "short", year: "numeric",
  });
  return (
    <Link to={`/panolar/${pano.id}`} className="pano-ozet-bag">
      <article className="pano-karti">
        <div className="pano-karti-ust">
          <h2>{pano.ad}</h2>
        </div>
        <div className="pano-karti-alt">Oluşturulma · {tarihMetni}</div>
      </article>
    </Link>
  );
}
