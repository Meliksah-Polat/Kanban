import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import "./styles.css";

function BaslangicSayfasi() {
  return (
    <main className="sayfa">
      <section className="hosgeldin" aria-labelledby="baslik">
        <span className="etiket">EKİP GÖREV PANOSU</span>
        <h1 id="baslik">Kanban</h1>
        <p>Projeyi birlikte adım adım kuruyoruz.</p>
      </section>
    </main>
  );
}

function BulunamadiSayfasi() {
  return <main className="sayfa"><h1>Sayfa bulunamadı</h1></main>;
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<BaslangicSayfasi />} />
        <Route path="*" element={<BulunamadiSayfasi />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
);
