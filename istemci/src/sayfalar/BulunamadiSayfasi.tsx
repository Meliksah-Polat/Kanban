import {Link} from 'react-router';
export function BulunamadiSayfasi() {
    return(
        <section className="bulunamadi">
            <h2>404 Sayfa Bulunamadı</h2>
            <p>Aradığınız adres için tanımlı bir sayfa yok</p>
            <Link to="/" className="alink">Anasayfaya dön</Link>
        </section>

    );
}
