import { useState, useEffect } from 'react';
import { API_URL } from './config';
import './App.css';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [uzytkownik, setUzytkownik] = useState(JSON.parse(localStorage.getItem('uzytkownik') || 'null'));

  function zaloguj(t, u) {
    localStorage.setItem('token', t);
    localStorage.setItem('uzytkownik', JSON.stringify(u));
    setToken(t); setUzytkownik(u);
  }
  function wyloguj() {
    localStorage.clear(); setToken(''); setUzytkownik(null);
  }

  if (!token) return <Auth onZaloguj={zaloguj} />;
  return <Pulpit token={token} uzytkownik={uzytkownik} onWyloguj={wyloguj} />;
}

function naglowki(token) {
  return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };
}

// ============ AUTENTYKACJA (logowanie / rejestracja / reset) ============
function Auth({ onZaloguj }) {
  const [tryb, setTryb] = useState('login'); // login | rejestracja | reset
  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="logo">💰 SmartBudget</div>
        <p className="podtytul">Zarzadzanie budzetem domowym z analiza AI</p>
        {tryb === 'login' && <Logowanie onZaloguj={onZaloguj} setTryb={setTryb} />}
        {tryb === 'rejestracja' && <Rejestracja onZaloguj={onZaloguj} setTryb={setTryb} />}
        {tryb === 'reset' && <ResetHasla setTryb={setTryb} />}
      </div>
    </div>
  );
}

function Logowanie({ onZaloguj, setTryb }) {
  const [email, setEmail] = useState('');
  const [haslo, setHaslo] = useState('');
  const [blad, setBlad] = useState('');
  const [ladowanie, setLadowanie] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBlad(''); setLadowanie(true);
    try {
      const r = await fetch(`${API_URL}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, haslo }) });
      const d = await r.json();
      if (!r.ok) { setBlad(d.blad); return; }
      onZaloguj(d.token, d.uzytkownik);
    } catch { setBlad('Brak polaczenia z serwerem (serwer moze sie budzic ~30s)'); }
    finally { setLadowanie(false); }
  }
  function demo(em) { setEmail(em); setHaslo('Haslo123!'); }

  return (
    <>
      <form onSubmit={submit}>
        <input type="email" placeholder="Adres e-mail" value={email} onChange={e => setEmail(e.target.value)} required />
        <input type="password" placeholder="Haslo" value={haslo} onChange={e => setHaslo(e.target.value)} required />
        {blad && <div className="blad">{blad}</div>}
        <button type="submit" disabled={ladowanie}>{ladowanie ? 'Logowanie...' : 'Zaloguj sie'}</button>
      </form>
      <div className="linki">
        <a onClick={() => setTryb('reset')}>Nie pamietasz hasla?</a>
        <a onClick={() => setTryb('rejestracja')}>Zarejestruj sie</a>
      </div>
      <div className="demo-konta">
        <p>Konta demonstracyjne (haslo: Haslo123!):</p>
        <button onClick={() => demo('anna@smartbudget.pl')}>Anna — Wlasciciel</button>
        <button onClick={() => demo('piotr@smartbudget.pl')}>Piotr — Dorosly</button>
        <button onClick={() => demo('kasia@smartbudget.pl')}>Kasia — Obserwator</button>
      </div>
    </>
  );
}

function Rejestracja({ onZaloguj, setTryb }) {
  const [imie, setImie] = useState('');
  const [email, setEmail] = useState('');
  const [haslo, setHaslo] = useState('');
  const [blad, setBlad] = useState('');
  const [ladowanie, setLadowanie] = useState(false);

  async function submit(e) {
    e.preventDefault(); setBlad(''); setLadowanie(true);
    try {
      const r = await fetch(`${API_URL}/api/rejestracja`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imie, email, haslo }) });
      const d = await r.json();
      if (!r.ok) { setBlad(d.blad); return; }
      onZaloguj(d.token, d.uzytkownik); // automatyczne logowanie po rejestracji
    } catch { setBlad('Brak polaczenia z serwerem'); }
    finally { setLadowanie(false); }
  }

  return (
    <>
      <h3 className="form-tytul">Rejestracja nowego konta</h3>
      <form onSubmit={submit}>
        <input type="text" placeholder="Imie" value={imie} onChange={e => setImie(e.target.value)} />
        <input type="email" placeholder="Adres e-mail" value={email} onChange={e => setEmail(e.target.value)} required />
        <input type="password" placeholder="Haslo (min. 6 znakow)" value={haslo} onChange={e => setHaslo(e.target.value)} required />
        {blad && <div className="blad">{blad}</div>}
        <button type="submit" disabled={ladowanie}>{ladowanie ? 'Rejestracja...' : 'Zarejestruj sie'}</button>
      </form>
      <div className="linki"><a onClick={() => setTryb('login')}>← Powrot do logowania</a></div>
    </>
  );
}

function ResetHasla({ setTryb }) {
  const [krok, setKrok] = useState(1);
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [noweHaslo, setNoweHaslo] = useState('');
  const [info, setInfo] = useState('');
  const [blad, setBlad] = useState('');

  async function zadaj(e) {
    e.preventDefault(); setBlad(''); setInfo('');
    try {
      const r = await fetch(`${API_URL}/api/reset/zadaj`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }) });
      const d = await r.json();
      if (!r.ok) { setBlad(d.blad); return; }
      setInfo(d.komunikat);
      if (d.token) { setToken(d.token); setKrok(2); } // demo: token od razu
    } catch { setBlad('Brak polaczenia'); }
  }
  async function ustaw(e) {
    e.preventDefault(); setBlad(''); setInfo('');
    try {
      const r = await fetch(`${API_URL}/api/reset/ustaw`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, noweHaslo }) });
      const d = await r.json();
      if (!r.ok) { setBlad(d.blad); return; }
      setInfo(d.komunikat); setKrok(3);
    } catch { setBlad('Brak polaczenia'); }
  }

  return (
    <>
      <h3 className="form-tytul">Reset hasla</h3>
      {krok === 1 && (
        <form onSubmit={zadaj}>
          <input type="email" placeholder="Twoj adres e-mail" value={email} onChange={e => setEmail(e.target.value)} required />
          {info && <div className="komunikat">{info}</div>}
          {blad && <div className="blad">{blad}</div>}
          <button type="submit">Wyslij link resetujacy</button>
        </form>
      )}
      {krok === 2 && (
        <form onSubmit={ustaw}>
          <div className="info-demo">Token (w realnym systemie przyszedlby mailem):<br /><code>{token}</code></div>
          <input type="password" placeholder="Nowe haslo (min. 6 znakow)" value={noweHaslo} onChange={e => setNoweHaslo(e.target.value)} required />
          {blad && <div className="blad">{blad}</div>}
          <button type="submit">Ustaw nowe haslo</button>
        </form>
      )}
      {krok === 3 && <div className="komunikat">{info}</div>}
      <div className="linki"><a onClick={() => setTryb('login')}>← Powrot do logowania</a></div>
    </>
  );
}

// ============ PULPIT ============
function Pulpit({ token, uzytkownik, onWyloguj }) {
  const [zakladka, setZakladka] = useState('pulpit');
  const zakladki = [
    ['pulpit', 'Pulpit'], ['budzet', 'Budzet'], ['transakcje', 'Transakcje'],
    ['raport', 'Raport AI'], ['grupa', 'Grupa rodzinna'],
  ];
  return (
    <div className="app">
      <header className="topbar">
        <div className="logo-mini">💰 SmartBudget</div>
        <div className="user-box"><span>{uzytkownik?.imie}</span><button onClick={onWyloguj}>Wyloguj</button></div>
      </header>
      <nav className="tabs">
        {zakladki.map(([k, l]) => (
          <button key={k} className={zakladka === k ? 'aktywna' : ''} onClick={() => setZakladka(k)}>{l}</button>
        ))}
      </nav>
      <main className="content">
        {zakladka === 'pulpit' && <PulpitGlowny token={token} />}
        {zakladka === 'budzet' && <Budzet token={token} />}
        {zakladka === 'transakcje' && <Transakcje token={token} />}
        {zakladka === 'raport' && <RaportAI token={token} />}
        {zakladka === 'grupa' && <Grupa token={token} />}
      </main>
    </div>
  );
}

// ---- Pulpit glowny: statystyki ----
function PulpitGlowny({ token }) {
  const [s, setS] = useState(null);
  useEffect(() => {
    fetch(`${API_URL}/api/statystyki`, { headers: naglowki(token) }).then(r => r.json()).then(setS).catch(() => {});
  }, [token]);
  if (!s) return <p className="pusto">Ladowanie statystyk...</p>;
  const max = Math.max(...s.wydatkiPerKategoria.map(k => k.suma), 1);
  return (
    <div>
      <h2>Pulpit</h2>
      <div className="staty">
        <div className="stat-karta przychody"><span>Przychody</span><strong>{s.przychody.toFixed(2)} zl</strong></div>
        <div className="stat-karta wydatki"><span>Wydatki</span><strong>{s.wydatki.toFixed(2)} zl</strong></div>
        <div className={`stat-karta ${s.saldo >= 0 ? 'saldo-plus' : 'saldo-minus'}`}><span>Saldo</span><strong>{s.saldo.toFixed(2)} zl</strong></div>
        <div className="stat-karta"><span>Transakcje</span><strong>{s.liczbaTransakcji}</strong></div>
      </div>
      <h3>Wydatki wedlug kategorii</h3>
      {s.wydatkiPerKategoria.length === 0 ? <p className="pusto">Brak wydatkow.</p> : (
        <div className="wykres-slupkowy">
          {s.wydatkiPerKategoria.map((k, i) => (
            <div className="slupek-wiersz" key={i}>
              <span className="slupek-label">{k.kategoria}</span>
              <div className="slupek-tor"><div className="slupek-fill" style={{ width: (k.suma / max * 100) + '%' }} /></div>
              <span className="slupek-kwota">{k.suma.toFixed(2)} zl</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---- Budzet z mozliwoscia ustawiania limitow ----
function Budzet({ token }) {
  const [dane, setDane] = useState([]);
  const [kategorie, setKategorie] = useState([]);
  const [idKat, setIdKat] = useState('');
  const [limit, setLimit] = useState('');

  function odswiez() {
    fetch(`${API_URL}/api/budzet`, { headers: naglowki(token) }).then(r => r.json()).then(setDane).catch(() => {});
  }
  useEffect(() => {
    odswiez();
    fetch(`${API_URL}/api/kategorie`, { headers: naglowki(token) }).then(r => r.json())
      .then(d => { setKategorie(d); if (d[0]) setIdKat(d[0].id_kategorii); }).catch(() => {});
  }, [token]);

  async function ustawLimit(e) {
    e.preventDefault();
    await fetch(`${API_URL}/api/budzet/limit`, { method: 'POST', headers: naglowki(token),
      body: JSON.stringify({ id_kategorii: idKat, kwota_limitu: parseFloat(limit) }) });
    setLimit(''); odswiez();
  }

  return (
    <div>
      <h2>Budzet miesieczny</h2>
      <form className="form-poziomy" onSubmit={ustawLimit}>
        <select value={idKat} onChange={e => setIdKat(e.target.value)}>
          {kategorie.map(k => <option key={k.id_kategorii} value={k.id_kategorii}>{k.nazwa_kategorii}</option>)}
        </select>
        <input type="number" step="0.01" placeholder="Kwota limitu" value={limit} onChange={e => setLimit(e.target.value)} required />
        <button type="submit">Ustaw limit</button>
      </form>
      {dane.length === 0 && <p className="pusto">Brak zdefiniowanych limitow. Ustaw pierwszy powyzej.</p>}
      <div className="karty">
        {dane.map((p, i) => {
          const proc = Math.min(100, Math.round((p.wydano / p.kwota_limitu) * 100));
          const alarm = proc >= (p.prog_ostrzegawczy * 100);
          return (
            <div className="karta" key={i}>
              <div className="karta-naglowek"><strong>{p.nazwa_kategorii}</strong>
                <span>{Number(p.wydano).toFixed(2)} / {Number(p.kwota_limitu).toFixed(2)} zl</span></div>
              <div className="pasek"><div className={`pasek-fill ${alarm ? 'alarm' : ''}`} style={{ width: proc + '%' }} /></div>
              <div className={`proc ${alarm ? 'alarm-txt' : ''}`}>{proc}%{alarm ? ' — przekroczono prog ostrzegawczy!' : ''}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- Transakcje z typem i usuwaniem ----
function Transakcje({ token }) {
  const [lista, setLista] = useState([]);
  const [kategorie, setKategorie] = useState([]);
  const [kwota, setKwota] = useState('');
  const [opis, setOpis] = useState('');
  const [idKat, setIdKat] = useState('');
  const [typ, setTyp] = useState('wydatek');

  function odswiez() {
    fetch(`${API_URL}/api/transakcje`, { headers: naglowki(token) }).then(r => r.json()).then(setLista).catch(() => {});
  }
  useEffect(() => {
    odswiez();
    fetch(`${API_URL}/api/kategorie`, { headers: naglowki(token) }).then(r => r.json())
      .then(d => { setKategorie(d); if (d[0]) setIdKat(d[0].id_kategorii); }).catch(() => {});
  }, [token]);

  async function dodaj(e) {
    e.preventDefault();
    await fetch(`${API_URL}/api/transakcje`, { method: 'POST', headers: naglowki(token),
      body: JSON.stringify({ id_kategorii: idKat, kwota: parseFloat(kwota), opis, typ }) });
    setKwota(''); setOpis(''); odswiez();
  }
  async function usun(id) {
    await fetch(`${API_URL}/api/transakcje/${id}`, { method: 'DELETE', headers: naglowki(token) });
    odswiez();
  }

  return (
    <div>
      <h2>Transakcje</h2>
      <form className="form-poziomy" onSubmit={dodaj}>
        <select value={typ} onChange={e => setTyp(e.target.value)}>
          <option value="wydatek">Wydatek</option><option value="przychod">Przychod</option>
        </select>
        <select value={idKat} onChange={e => setIdKat(e.target.value)}>
          {kategorie.map(k => <option key={k.id_kategorii} value={k.id_kategorii}>{k.nazwa_kategorii}</option>)}
        </select>
        <input type="number" step="0.01" placeholder="Kwota" value={kwota} onChange={e => setKwota(e.target.value)} required />
        <input type="text" placeholder="Opis" value={opis} onChange={e => setOpis(e.target.value)} />
        <button type="submit">Dodaj</button>
      </form>
      <table className="tabela">
        <thead><tr><th>Data</th><th>Typ</th><th>Kategoria</th><th>Opis</th><th>Kwota</th><th></th></tr></thead>
        <tbody>
          {lista.map(t => (
            <tr key={t.id_transakcji}>
              <td>{new Date(t.data_transakcji).toLocaleDateString('pl-PL')}</td>
              <td><span className={`typ typ-${t.typ}`}>{t.typ}</span></td>
              <td>{t.nazwa_kategorii || '-'}</td>
              <td>{t.opis || '-'}</td>
              <td className={`kwota ${t.typ === 'przychod' ? 'plus' : ''}`}>{t.typ === 'przychod' ? '+' : '-'}{Number(t.kwota).toFixed(2)} zl</td>
              <td><button className="usun-btn" onClick={() => usun(t.id_transakcji)}>✕</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---- Raport AI z wykresem i eksportem PDF ----
function RaportAI({ token }) {
  const [analiza, setAnaliza] = useState(null);
  const [blad, setBlad] = useState('');
  const [ladowanie, setLadowanie] = useState(false);

  async function generuj() {
    setLadowanie(true); setBlad('');
    try {
      const r = await fetch(`${API_URL}/api/raport`, { headers: naglowki(token) });
      const d = await r.json();
      if (d.blad) { setBlad(d.blad); setAnaliza(null); return; }
      setAnaliza(d);
    } catch { setBlad('Brak polaczenia'); }
    finally { setLadowanie(false); }
  }
  function pobierzPDF() {
    window.open(`${API_URL}/api/raport/pdf?token=${token}`, '_blank');
  }

  const maxW = analiza ? Math.max(...analiza.wykres.flatMap(w => [w.obecnie, w.prognoza]), 1) : 1;

  return (
    <div>
      <h2>Raport predykcyjny — analiza AI</h2>
      <p className="opis-modul">Model analizuje historie transakcji i prognozuje wydatki na kolejny miesiac (regresja liniowa z analiza trendu).</p>
      <div className="form-poziomy">
        <button onClick={generuj} disabled={ladowanie}>{ladowanie ? 'Analizowanie...' : 'Generuj raport AI'}</button>
        {analiza && <button onClick={pobierzPDF} className="btn-pdf">Eksportuj do PDF</button>}
      </div>
      {blad && <div className="blad">{blad}</div>}
      {analiza && (
        <>
          <div className="staty">
            <div className="stat-karta wydatki"><span>Wydatki obecne</span><strong>{analiza.wydatkiObecne.toFixed(2)} zl</strong></div>
            <div className="stat-karta prognoza"><span>Prognoza (kolejny mies.)</span><strong>{analiza.prognozaCalkowita.toFixed(2)} zl</strong></div>
          </div>

          <h3>Prognoza wedlug kategorii</h3>
          <div className="wykres-podwojny">
            {analiza.wykres.map((w, i) => (
              <div className="slupek-grupa" key={i}>
                <div className="slupek-label">{w.kategoria}</div>
                <div className="slupek-pair">
                  <div className="slupek-tor"><div className="slupek-fill obecnie" style={{ width: (w.obecnie / maxW * 100) + '%' }} /><span>{w.obecnie.toFixed(0)}</span></div>
                  <div className="slupek-tor"><div className="slupek-fill prognoza" style={{ width: (w.prognoza / maxW * 100) + '%' }} /><span>{w.prognoza.toFixed(0)}</span></div>
                </div>
              </div>
            ))}
          </div>
          <div className="legenda"><span className="leg obecnie">Obecnie</span><span className="leg prognoza">Prognoza</span></div>

          <h3>Wnioski modelu AI</h3>
          <ul className="wnioski">
            {analiza.wnioski.map((w, i) => <li key={i}>{w}</li>)}
          </ul>
          <p className="model-info">{analiza.model}</p>
        </>
      )}
    </div>
  );
}

// ---- Grupa rodzinna z tworzeniem grupy ----
function Grupa({ token }) {
  const [grupa, setGrupa] = useState(null);
  const [email, setEmail] = useState('');
  const [nazwaGrupy, setNazwaGrupy] = useState('');
  const [komunikat, setKomunikat] = useState('');

  function odswiez() {
    fetch(`${API_URL}/api/grupa`, { headers: naglowki(token) }).then(r => r.json()).then(d => setGrupa(d.grupa)).catch(() => {});
  }
  useEffect(odswiez, [token]);

  async function utworz(e) {
    e.preventDefault(); setKomunikat('');
    const r = await fetch(`${API_URL}/api/grupa/utworz`, { method: 'POST', headers: naglowki(token),
      body: JSON.stringify({ nazwa: nazwaGrupy }) });
    const d = await r.json();
    setKomunikat(r.ok ? d.komunikat : d.blad);
    if (r.ok) odswiez();
  }
  async function zapros(e) {
    e.preventDefault(); setKomunikat('');
    const r = await fetch(`${API_URL}/api/grupa/zapros`, { method: 'POST', headers: naglowki(token),
      body: JSON.stringify({ email }) });
    const d = await r.json();
    setKomunikat(r.ok ? d.komunikat : d.blad); setEmail('');
  }

  if (!grupa) return (
    <div>
      <h2>Grupa rodzinna</h2>
      <p className="pusto">Nie nalezysz do zadnej grupy. Utworz wlasna:</p>
      <form className="form-poziomy" onSubmit={utworz}>
        <input type="text" placeholder="Nazwa grupy" value={nazwaGrupy} onChange={e => setNazwaGrupy(e.target.value)} required />
        <button type="submit">Utworz grupe</button>
      </form>
      {komunikat && <div className="komunikat">{komunikat}</div>}
    </div>
  );

  const jestWlascicielem = grupa.mojaRola === 'WLASCICIEL';
  return (
    <div>
      <h2>{grupa.nazwa}</h2>
      <p>Twoja rola: <strong className={`rola rola-${grupa.mojaRola}`}>{grupa.mojaRola}</strong></p>
      <h3>Czlonkowie grupy</h3>
      <table className="tabela">
        <thead><tr><th>Imie</th><th>E-mail</th><th>Rola</th><th>Status</th></tr></thead>
        <tbody>
          {grupa.czlonkowie.map((c, i) => (
            <tr key={i}><td>{c.imie}</td><td>{c.adres_email}</td>
              <td><span className={`rola rola-${c.rola}`}>{c.rola}</span></td><td>{c.status}</td></tr>
          ))}
        </tbody>
      </table>
      {jestWlascicielem ? (
        <div className="zapros-box">
          <h3>Zapros nowego czlonka</h3>
          <form className="form-poziomy" onSubmit={zapros}>
            <input type="email" placeholder="E-mail zapraszanego" value={email} onChange={e => setEmail(e.target.value)} required />
            <button type="submit">Wyslij zaproszenie</button>
          </form>
          {komunikat && <div className="komunikat">{komunikat}</div>}
        </div>
      ) : <p className="info-rola">Tylko wlasciciel grupy moze zapraszac nowych czlonkow.</p>}
    </div>
  );
}
