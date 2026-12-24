interface HataMesaji {
  mesaj: string;
}  

export function HataMesajiBileseni({ mesaj }: HataMesaji) {
  return (
    <div className="hata-mesaji">
      <p>{mesaj}</p>
    </div>
  );
}
export function HataMesaji({ mesaj, onTekrar }: { mesaj: string; onTekrar?: () => void }) {
  if (!mesaj) return null;
  return (
    <div role="alert" className="hata-mesaji">
      <p>{mesaj}</p>
      {onTekrar && <button type="button" onClick={onTekrar}>Tekrar dene</button>}
    </div>
  );
}
