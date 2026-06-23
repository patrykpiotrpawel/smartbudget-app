// seed.js — wypelnia baze danymi testowymi (konta z hasłami, demo budzet)
const bcrypt = require('bcryptjs');
const db = require('./db');
const fs = require('fs');
const path = require('path');

function uuid(prefix) {
  return prefix + '-' + Math.random().toString(16).slice(2, 10);
}

async function seed() {
  console.log('Tworzenie schematu...');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf-8');
  await db.query(schema);

  console.log('Dodawanie kont uzytkownikow...');
  const haslo = await bcrypt.hash('Haslo123!', 10);

  // 4 konta dla roznych rol
  const konta = [
    { id: 'user-anna',  email: 'anna@smartbudget.pl',  imie: 'Anna (Wlasciciel)' },
    { id: 'user-piotr', email: 'piotr@smartbudget.pl', imie: 'Piotr (Dorosly)' },
    { id: 'user-kasia', email: 'kasia@smartbudget.pl', imie: 'Kasia (Obserwator)' },
    { id: 'user-admin', email: 'admin@smartbudget.pl', imie: 'Administrator' },
  ];
  for (const k of konta) {
    await db.query(
      `INSERT INTO KONTO_UZYTKOWNIKA (id_konta, adres_email, haslo_hash, imie) VALUES ($1,$2,$3,$4)`,
      [k.id, k.email, haslo, k.imie]
    );
  }

  console.log('Tworzenie planu budzetowego i limitow dla Anny...');
  const idPlanu = uuid('plan');
  const miesiac = new Date().toISOString().slice(0, 7);
  await db.query(
    `INSERT INTO PLAN_BUDZETOWY (id_planu, id_konta, cel_finansowy, miesiac) VALUES ($1,$2,$3,$4)`,
    [idPlanu, 'user-anna', 3000, miesiac]
  );
  const limity = [
    ['cat-1', 800], ['cat-2', 400], ['cat-3', 300], ['cat-4', 1000], ['cat-6', 200],
  ];
  for (const [cat, kwota] of limity) {
    await db.query(
      `INSERT INTO LIMIT_KATEGORII (id_limitu, id_planu, id_kategorii, kwota_limitu) VALUES ($1,$2,$3,$4)`,
      [uuid('lim'), idPlanu, cat, kwota]
    );
  }

  console.log('Dodawanie przykladowych transakcji...');
  const trans = [
    ['cat-1', 120.50, 'Zakupy spozywcze'],
    ['cat-1', 45.00, 'Restauracja'],
    ['cat-2', 89.00, 'Bilet miesieczny'],
    ['cat-4', 350.00, 'Czynsz'],
    ['cat-3', 60.00, 'Kino'],
    ['cat-6', 80.00, 'Apteka'],
  ];
  for (const [cat, kwota, opis] of trans) {
    await db.query(
      `INSERT INTO TRANSAKCJA (id_transakcji, id_konta, id_kategorii, kwota, opis) VALUES ($1,$2,$3,$4,$5)`,
      [uuid('tx'), 'user-anna', cat, kwota, opis]
    );
  }

  console.log('Tworzenie grupy rodzinnej...');
  const idGrupy = 'grp-rodzina';
  await db.query(
    `INSERT INTO FamilyGroup (idGrupy, nazwaGrupy, idWlasciciela) VALUES ($1,$2,$3)`,
    [idGrupy, 'Budzet rodzinny Kowalskich', 'user-anna']
  );
  // czlonkostwa: Anna=WLASCICIEL, Piotr=DOROSLY, Kasia=OBSERWATOR
  const czlonkowie = [
    ['user-anna', 'WLASCICIEL'],
    ['user-piotr', 'DOROSLY'],
    ['user-kasia', 'OBSERWATOR'],
  ];
  for (const [uid, rola] of czlonkowie) {
    await db.query(
      `INSERT INTO GroupMembership (idCzlonkostwa, idGrupy, idUzytkownika, rola) VALUES ($1,$2,$3,$4)`,
      [uuid('mem'), idGrupy, uid, rola]
    );
  }

  console.log('\\n=== BAZA GOTOWA ===');
  console.log('Konta testowe (haslo dla wszystkich: Haslo123!):');
  console.log('  anna@smartbudget.pl   — WLASCICIEL grupy');
  console.log('  piotr@smartbudget.pl  — DOROSLY');
  console.log('  kasia@smartbudget.pl  — OBSERWATOR');
  console.log('  admin@smartbudget.pl  — ADMIN');
  process.exit(0);
}

seed().catch(e => { console.error(e); process.exit(1); });
