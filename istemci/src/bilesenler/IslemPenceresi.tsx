import { useEffect, useRef, type ReactNode } from "react";

export function IslemPenceresi({ baslik, onKapat, children }: {
  baslik: string; onKapat: () => void; children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const pencere = dialog.current;
    if (!pencere) return;
    pencere.showModal();
    return () => { if (pencere.open) pencere.close(); };
  }, []);
  return <dialog ref={dialog} className="islem-penceresi" aria-label={baslik}
    onCancel={(event) => { event.preventDefault(); onKapat(); }}
    onClick={(event) => { if (event.target === event.currentTarget) onKapat(); }}>
    <div className="islem-penceresi-icerik">
      <header><h2>{baslik}</h2><button type="button" onClick={onKapat} aria-label="Pencereyi kapat">×</button></header>
      {children}
    </div>
  </dialog>;
}
