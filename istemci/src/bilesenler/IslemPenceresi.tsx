import { useEffect, useRef, type ReactNode } from "react";

export function IslemPenceresi({
  baslik,
  altBaslik,
  ustSagEk,
  sinifAdi,
  onKapat,
  children,
}: {
  baslik: string;
  altBaslik?: ReactNode;
  ustSagEk?: ReactNode;
  sinifAdi?: string;
  onKapat: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const pencere = dialog.current;
    if (!pencere) return;
    if (!pencere.open) pencere.showModal();
    return () => {
      if (pencere.open) pencere.close();
    };
  }, []);

  const sinif = sinifAdi ? `islem-penceresi ${sinifAdi}` : "islem-penceresi";

  return (
    <dialog
      ref={dialog}
      className={sinif}
      aria-label={baslik}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onKapat();
      }}
      onClick={(event) => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onKapat();
      }}
    >
      <div className="islem-penceresi-icerik">
        <header className="islem-penceresi-baslik">
          <div className="islem-penceresi-baslik-sol">
            <h2>{baslik}</h2>
            {altBaslik && <small className="islem-penceresi-alt-baslik">{altBaslik}</small>}
          </div>
          <div className="islem-penceresi-ust-dugmeler">
            {ustSagEk}
            <button type="button" onClick={onKapat} aria-label="Pencereyi kapat" title="Kapat">
              ×
            </button>
          </div>
        </header>
        {children}
      </div>
    </dialog>
  );
}
