// server.js — rozbudowany serwer API SmartBudget
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const db = require('./db');
const { generujToken, wymagajLogowania } = require('./auth');
const { analizujWydatki } = require('./aiModel');
const { generujRaportPDF } = require('./pdfRaport');

const app = express();
app.use(cors());
app.use(express.json());

function uuid(p) { return p + '-' + Math.random().toString(16).slice(2, 10); }

app.get('/', (req, res) => res.json({ status: 'SmartBudget API dziala', wersja: '2.0' }));

// ====================== AUTENTYKACJA ======================
app.post('/api/login', async (req, res) => {
  const { email, haslo } = req.body;
  if (!email || !haslo) return res.status(400).json({ blad: 'Podaj email i haslo' });
  try {
    const r = await db.query('SELECT * FROM KONTO_UZYTKOWNIKA WHERE adres_email = $1', [email]);
    if (r.rows.length === 0) return res.status(401).json({ blad: 'Nieprawidlowy email lub haslo' });
    const u = r.rows[0];
    if (u.status_konta === 'zablokowane') return res.status(403).json({ blad: 'Konto zablokowane' });
    const ok = await bcrypt.compare(haslo, u.haslo_hash);
    if (!ok) return res.status(401).json({ blad: 'Nieprawidlowy email lub haslo' });
    res.json({ token: generujToken(u), uzytkownik: { id: u.id_konta, email: u.adres_email, imie: u.imie } });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// Rejestracja (BP-4) — nowy uzytkownik zapisuje sie w bazie
app.post('/api/rejestracja', async (req, res) => {
  const { email, haslo, imie } = req.body;
  if (!email || !haslo) return res.status(400).json({ blad: 'Podaj email i haslo' });
  if (haslo.length < 6) return res.status(400).json({ blad: 'Haslo musi miec min. 6 znakow' });
  try {
    const istnieje = await db.query('SELECT 1 FROM KONTO_UZYTKOWNIKA WHERE adres_email = $1', [email]);
    if (istnieje.rows.length > 0) return res.status(409).json({ blad: 'Konto z tym emailem juz istnieje' });
    const id = uuid('user');
    const hash = await bcrypt.hash(haslo, 10);
    await db.query(
      'INSERT INTO KONTO_UZYTKOWNIKA (id_konta, adres_email, haslo_hash, imie) VALUES ($1,$2,$3,$4)',
      [id, email, hash, imie || email.split('@')[0]]
    );
    // automatyczne utworzenie planu budzetowego dla nowego konta
    const idPlanu = uuid('plan');
    const miesiac = new Date().toISOString().slice(0, 7);
    await db.query('INSERT INTO PLAN_BUDZETOWY (id_planu, id_konta, cel_finansowy, miesiac) VALUES ($1,$2,$3,$4)',
      [idPlanu, id, 2000, miesiac]);
    const u = { id_konta: id, adres_email: email, imie: imie || email.split('@')[0] };
    res.status(201).json({ sukces: true, token: generujToken(u), uzytkownik: { id, email, imie: u.imie } });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// Reset hasla — krok 1: zadanie tokenu (BP-9)
app.post('/api/reset/zadaj', async (req, res) => {
  const { email } = req.body;
  try {
    const r = await db.query('SELECT id_konta FROM KONTO_UZYTKOWNIKA WHERE adres_email = $1', [email]);
    // ze wzgledow bezpieczenstwa zawsze zwracamy sukces (nie zdradzamy czy email istnieje)
    if (r.rows.length === 0) return res.json({ sukces: true, komunikat: 'Jesli konto istnieje, wyslano instrukcje resetu.' });
    const token = uuid('reset') + uuid('tok');
    const waznosc = new Date(Date.now() + 15 * 60 * 1000); // 15 minut
    await db.query('INSERT INTO RESET_HASLA (id_resetu, id_konta, token, data_waznosci) VALUES ($1,$2,$3,$4)',
      [uuid('rst'), r.rows[0].id_konta, token, waznosc]);
    // W realnym systemie token poszedlby mailem. Tu zwracamy go do demonstracji.
    res.json({ sukces: true, komunikat: 'Token resetu wygenerowany (demo).', token });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// Reset hasla — krok 2: ustawienie nowego hasla
app.post('/api/reset/ustaw', async (req, res) => {
  const { token, noweHaslo } = req.body;
  if (!token || !noweHaslo) return res.status(400).json({ blad: 'Podaj token i nowe haslo' });
  if (noweHaslo.length < 6) return res.status(400).json({ blad: 'Haslo min. 6 znakow' });
  try {
    const r = await db.query('SELECT * FROM RESET_HASLA WHERE token = $1', [token]);
    if (r.rows.length === 0) return res.status(404).json({ blad: 'Nieprawidlowy token' });
    const reset = r.rows[0];
    if (reset.wykorzystany) return res.status(400).json({ blad: 'Token juz wykorzystany' });
    if (new Date(reset.data_waznosci) < new Date()) return res.status(400).json({ blad: 'Token wygasl' });
    const hash = await bcrypt.hash(noweHaslo, 10);
    await db.query('UPDATE KONTO_UZYTKOWNIKA SET haslo_hash = $1 WHERE id_konta = $2', [hash, reset.id_konta]);
    await db.query('UPDATE RESET_HASLA SET wykorzystany = TRUE WHERE id_resetu = $1', [reset.id_resetu]);
    res.json({ sukces: true, komunikat: 'Haslo zostalo zmienione. Mozesz sie zalogowac.' });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// ====================== TRANSAKCJE ======================
app.get('/api/transakcje', wymagajLogowania, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT t.id_transakcji, t.kwota, t.typ, t.opis, t.data_transakcji, k.nazwa_kategorii
       FROM TRANSAKCJA t LEFT JOIN KATEGORIA_WYDATKU k ON t.id_kategorii = k.id_kategorii
       WHERE t.id_konta = $1 ORDER BY t.data_transakcji DESC`, [req.uzytkownik.id]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

app.post('/api/transakcje', wymagajLogowania, async (req, res) => {
  const { id_kategorii, kwota, opis, typ } = req.body;
  if (!kwota || kwota <= 0) return res.status(400).json({ blad: 'Kwota musi byc dodatnia' });
  try {
    const id = uuid('tx');
    await db.query(
      'INSERT INTO TRANSAKCJA (id_transakcji, id_konta, id_kategorii, kwota, opis, typ) VALUES ($1,$2,$3,$4,$5,$6)',
      [id, req.uzytkownik.id, id_kategorii, kwota, opis, typ || 'wydatek']);
    res.status(201).json({ id_transakcji: id, sukces: true });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

app.delete('/api/transakcje/:id', wymagajLogowania, async (req, res) => {
  try {
    await db.query('DELETE FROM TRANSAKCJA WHERE id_transakcji = $1 AND id_konta = $2',
      [req.params.id, req.uzytkownik.id]);
    res.json({ sukces: true });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// ====================== KATEGORIE ======================
app.get('/api/kategorie', wymagajLogowania, async (req, res) => {
  try {
    const r = await db.query('SELECT * FROM KATEGORIA_WYDATKU ORDER BY nazwa_kategorii');
    res.json(r.rows);
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// ====================== BUDZET / LIMITY ======================
app.get('/api/budzet', wymagajLogowania, async (req, res) => {
  try {
    const r = await db.query(
      `SELECT k.nazwa_kategorii, l.kwota_limitu, l.prog_ostrzegawczy,
              COALESCE(SUM(CASE WHEN t.typ='wydatek' THEN t.kwota ELSE 0 END),0) AS wydano
       FROM PLAN_BUDZETOWY p
       JOIN LIMIT_KATEGORII l ON l.id_planu = p.id_planu
       JOIN KATEGORIA_WYDATKU k ON k.id_kategorii = l.id_kategorii
       LEFT JOIN TRANSAKCJA t ON t.id_kategorii = l.id_kategorii AND t.id_konta = p.id_konta
       WHERE p.id_konta = $1
       GROUP BY k.nazwa_kategorii, l.kwota_limitu, l.prog_ostrzegawczy
       ORDER BY k.nazwa_kategorii`, [req.uzytkownik.id]);
    res.json(r.rows);
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// Ustawianie limitu (UC-4)
app.post('/api/budzet/limit', wymagajLogowania, async (req, res) => {
  const { id_kategorii, kwota_limitu } = req.body;
  if (!kwota_limitu || kwota_limitu <= 0) return res.status(400).json({ blad: 'Kwota limitu musi byc dodatnia' });
  try {
    // znajdz lub utworz plan
    let plan = await db.query('SELECT id_planu FROM PLAN_BUDZETOWY WHERE id_konta = $1 LIMIT 1', [req.uzytkownik.id]);
    let idPlanu;
    if (plan.rows.length === 0) {
      idPlanu = uuid('plan');
      await db.query('INSERT INTO PLAN_BUDZETOWY (id_planu, id_konta, miesiac) VALUES ($1,$2,$3)',
        [idPlanu, req.uzytkownik.id, new Date().toISOString().slice(0, 7)]);
    } else idPlanu = plan.rows[0].id_planu;
    // czy limit juz istnieje?
    const istnieje = await db.query('SELECT id_limitu FROM LIMIT_KATEGORII WHERE id_planu=$1 AND id_kategorii=$2',
      [idPlanu, id_kategorii]);
    if (istnieje.rows.length > 0) {
      await db.query('UPDATE LIMIT_KATEGORII SET kwota_limitu=$1 WHERE id_limitu=$2',
        [kwota_limitu, istnieje.rows[0].id_limitu]);
    } else {
      await db.query('INSERT INTO LIMIT_KATEGORII (id_limitu, id_planu, id_kategorii, kwota_limitu) VALUES ($1,$2,$3,$4)',
        [uuid('lim'), idPlanu, id_kategorii, kwota_limitu]);
    }
    res.json({ sukces: true });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// ====================== STATYSTYKI (pulpit) ======================
app.get('/api/statystyki', wymagajLogowania, async (req, res) => {
  try {
    const wydatki = await db.query(
      `SELECT COALESCE(SUM(kwota),0) s FROM TRANSAKCJA WHERE id_konta=$1 AND typ='wydatek'`, [req.uzytkownik.id]);
    const przychody = await db.query(
      `SELECT COALESCE(SUM(kwota),0) s FROM TRANSAKCJA WHERE id_konta=$1 AND typ='przychod'`, [req.uzytkownik.id]);
    const liczba = await db.query(`SELECT COUNT(*) c FROM TRANSAKCJA WHERE id_konta=$1`, [req.uzytkownik.id]);
    const perKat = await db.query(
      `SELECT k.nazwa_kategorii, COALESCE(SUM(t.kwota),0) suma
       FROM TRANSAKCJA t JOIN KATEGORIA_WYDATKU k ON k.id_kategorii=t.id_kategorii
       WHERE t.id_konta=$1 AND t.typ='wydatek' GROUP BY k.nazwa_kategorii ORDER BY suma DESC`, [req.uzytkownik.id]);
    const w = Number(wydatki.rows[0].s), p = Number(przychody.rows[0].s);
    res.json({
      wydatki: w, przychody: p, saldo: p - w,
      liczbaTransakcji: Number(liczba.rows[0].c),
      wydatkiPerKategoria: perKat.rows.map(r => ({ kategoria: r.nazwa_kategorii, suma: Number(r.suma) })),
    });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// ====================== RAPORT AI (BP-7, CAP-6) ======================
async function pobierzAnalize(idKonta) {
  const transakcje = await db.query(
    `SELECT t.kwota, t.typ, t.data_transakcji, k.nazwa_kategorii
     FROM TRANSAKCJA t LEFT JOIN KATEGORIA_WYDATKU k ON t.id_kategorii=k.id_kategorii
     WHERE t.id_konta=$1 ORDER BY t.data_transakcji`, [idKonta]);
  const limity = await db.query(
    `SELECT k.nazwa_kategorii, l.kwota_limitu FROM PLAN_BUDZETOWY p
     JOIN LIMIT_KATEGORII l ON l.id_planu=p.id_planu
     JOIN KATEGORIA_WYDATKU k ON k.id_kategorii=l.id_kategorii WHERE p.id_konta=$1`, [idKonta]);
  return analizujWydatki(transakcje.rows, limity.rows);
}

app.get('/api/raport', wymagajLogowania, async (req, res) => {
  try {
    const analiza = await pobierzAnalize(req.uzytkownik.id);
    if (analiza.prognozy.length === 0)
      return res.json({ blad: 'Za malo danych do analizy. Dodaj transakcje.' });
    // zapis raportu w bazie
    await db.query('INSERT INTO RAPORT_AI (id_raportu, id_konta, miesiac_analizy, prognozy_json, sugestie_json) VALUES ($1,$2,$3,$4,$5)',
      [uuid('rap'), req.uzytkownik.id, new Date().toISOString().slice(0, 7),
       JSON.stringify(analiza.prognozy), JSON.stringify(analiza.wnioski)]);
    res.json(analiza);
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// Eksport raportu do PDF
app.get('/api/raport/pdf', async (req, res) => {
  // token przez query (bo to pobieranie pliku w nowej karcie)
  const jwt = require('jsonwebtoken');
  const { SECRET } = require('./auth');
  try {
    const token = req.query.token;
    const u = jwt.verify(token, SECRET);
    const analiza = await pobierzAnalize(u.id);
    if (analiza.prognozy.length === 0) return res.status(400).json({ blad: 'Za malo danych' });
    generujRaportPDF({ imie: u.imie, email: u.email }, analiza, res);
  } catch (e) { res.status(401).json({ blad: 'Brak dostepu lub blad: ' + e.message }); }
});

// ====================== GRUPA RODZINNA ======================
app.get('/api/grupa', wymagajLogowania, async (req, res) => {
  try {
    const g = await db.query(
      `SELECT fg.idGrupy, fg.nazwaGrupy, gm.rola FROM GroupMembership gm
       JOIN FamilyGroup fg ON fg.idGrupy = gm.idGrupy WHERE gm.idUzytkownika = $1`, [req.uzytkownik.id]);
    if (g.rows.length === 0) return res.json({ grupa: null });
    const grupa = g.rows[0];
    const m = await db.query(
      `SELECT u.imie, u.adres_email, gm.rola, gm.status FROM GroupMembership gm
       JOIN KONTO_UZYTKOWNIKA u ON u.id_konta = gm.idUzytkownika
       WHERE gm.idGrupy = $1 ORDER BY gm.rola`, [grupa.idgrupy]);
    res.json({ grupa: { nazwa: grupa.nazwagrupy, mojaRola: grupa.rola, czlonkowie: m.rows } });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// Utworzenie grupy (UC-L1)
app.post('/api/grupa/utworz', wymagajLogowania, async (req, res) => {
  const { nazwa } = req.body;
  if (!nazwa) return res.status(400).json({ blad: 'Podaj nazwe grupy' });
  try {
    const ist = await db.query('SELECT 1 FROM GroupMembership WHERE idUzytkownika=$1', [req.uzytkownik.id]);
    if (ist.rows.length > 0) return res.status(409).json({ blad: 'Nalezysz juz do grupy' });
    const idGrupy = uuid('grp');
    await db.query('INSERT INTO FamilyGroup (idGrupy, nazwaGrupy, idWlasciciela) VALUES ($1,$2,$3)',
      [idGrupy, nazwa, req.uzytkownik.id]);
    await db.query('INSERT INTO GroupMembership (idCzlonkostwa, idGrupy, idUzytkownika, rola) VALUES ($1,$2,$3,$4)',
      [uuid('mem'), idGrupy, req.uzytkownik.id, 'WLASCICIEL']);
    res.status(201).json({ sukces: true, komunikat: 'Grupa utworzona' });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

// Zaproszenie czlonka (UC-L2, tylko WLASCICIEL)
app.post('/api/grupa/zapros', wymagajLogowania, async (req, res) => {
  const { email } = req.body;
  try {
    const g = await db.query(
      `SELECT fg.idGrupy, gm.rola FROM GroupMembership gm
       JOIN FamilyGroup fg ON fg.idGrupy = gm.idGrupy WHERE gm.idUzytkownika = $1`, [req.uzytkownik.id]);
    if (g.rows.length === 0) return res.status(404).json({ blad: 'Nie nalezysz do grupy' });
    if (g.rows[0].rola !== 'WLASCICIEL')
      return res.status(403).json({ blad: 'Brak uprawnien — tylko wlasciciel moze zapraszac' });
    const idZap = uuid('inv');
    const token = uuid('tok') + uuid('tok');
    const waznosc = new Date(Date.now() + 7 * 24 * 3600 * 1000);
    await db.query('INSERT INTO Invitation (idZaproszenia, idGrupy, emailZapraszanego, token, dataWaznosci) VALUES ($1,$2,$3,$4,$5)',
      [idZap, g.rows[0].idgrupy, email, token, waznosc]);
    res.status(201).json({ sukces: true, komunikat: 'Zaproszenie wyslane do ' + email });
  } catch (e) { res.status(500).json({ blad: e.message }); }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`SmartBudget API v2.0 na porcie ${PORT}`));
