import { useState } from "react";

const GOREVLER = [
  "Yazılım geliştirici",
  "Kıdemli yazılım geliştirici",
  "Takım lideri",
  "Proje yöneticisi",
  "Ürün yöneticisi",
  "Test uzmanı",
  "Tasarımcı",
  "İş analisti",
  "DevOps mühendisi",
  "Veri analisti",
  "Şirket yöneticisi",
];

interface Props {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

export function GorevSecimi({ value, onChange, required = false }: Props) {
  const [diger, setDiger] = useState(() => Boolean(value && !GOREVLER.includes(value)));
  return <>
    <label>Şirketteki göreviniz
      <select value={diger ? "__diger__" : value} required={required} onChange={(event) => {
        const secim = event.target.value;
        setDiger(secim === "__diger__");
        onChange(secim === "__diger__" ? "" : secim);
      }}>
        <option value="">Görev seçin</option>
        {GOREVLER.map((gorev) => <option key={gorev} value={gorev}>{gorev}</option>)}
        <option value="__diger__">Diğer</option>
      </select>
    </label>
    {diger && <label>Görevinizi yazın
      <input value={value} maxLength={120} required={required} onChange={(event) => onChange(event.target.value)} />
    </label>}
  </>;
}
