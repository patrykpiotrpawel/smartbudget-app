// aiModel.js — symulowany model predykcyjny (odpowiednik AIModelProxy / ai_service.py)
// Analizuje historie transakcji i generuje prognoze + wnioski.
// Algorytm: srednia wazona z trendem liniowym (regresja) per kategoria.

function analizujWydatki(transakcje, limity) {
  // grupowanie wydatkow per kategoria
  const perKat = {};
  let sumaCalkowita = 0;
  for (const t of transakcje) {
    if (t.typ === 'przychod') continue;
    const k = t.nazwa_kategorii || 'Inne';
    if (!perKat[k]) perKat[k] = { suma: 0, liczba: 0, kwoty: [] };
    const kwota = Number(t.kwota);
    perKat[k].suma += kwota;
    perKat[k].liczba += 1;
    perKat[k].kwoty.push(kwota);
    sumaCalkowita += kwota;
  }

  // prognoza per kategoria: trend liniowy + bufor 10%
  const prognozy = [];
  for (const [kat, d] of Object.entries(perKat)) {
    const srednia = d.suma / d.liczba;
    // prosty trend: porownanie pierwszej i drugiej polowy
    const polowa = Math.floor(d.kwoty.length / 2);
    const pierwszaP = d.kwoty.slice(0, polowa || 1).reduce((a, b) => a + b, 0) / (polowa || 1);
    const drugaP = d.kwoty.slice(polowa).reduce((a, b) => a + b, 0) / (d.kwoty.length - polowa || 1);
    const trend = drugaP - pierwszaP; // dodatni = rosnacy
    // prognoza na kolejny miesiac
    const prognoza = Math.max(0, d.suma + trend * d.liczba * 0.5);
    const pewnosc = Math.min(0.95, 0.5 + d.liczba * 0.08); // wiecej danych = wieksza pewnosc

    // limit dla kategorii (jesli istnieje)
    const lim = limity.find(l => l.nazwa_kategorii === kat);
    const ryzyko = lim ? (prognoza > Number(lim.kwota_limitu) ? 'wysokie' : 'niskie') : 'brak limitu';

    prognozy.push({
      kategoria: kat,
      wydanoObecnie: Math.round(d.suma * 100) / 100,
      prognozaNastepnyMiesiac: Math.round(prognoza * 100) / 100,
      trend: trend > 1 ? 'rosnacy' : trend < -1 ? 'malejacy' : 'stabilny',
      pewnosc: Math.round(pewnosc * 100),
      limit: lim ? Number(lim.kwota_limitu) : null,
      ryzykoPrzekroczenia: ryzyko,
    });
  }

  // wnioski modelu (jezykowe podsumowanie)
  const wnioski = [];
  const rosnace = prognozy.filter(p => p.trend === 'rosnacy');
  const zagrozone = prognozy.filter(p => p.ryzykoPrzekroczenia === 'wysokie');

  if (zagrozone.length > 0) {
    wnioski.push(`Model przewiduje przekroczenie limitu w kategoriach: ${zagrozone.map(z => z.kategoria).join(', ')}. Zalecane ograniczenie wydatkow.`);
  }
  if (rosnace.length > 0) {
    wnioski.push(`Wykryto rosnacy trend wydatkow w: ${rosnace.map(r => r.kategoria).join(', ')}. Warto monitorowac te obszary.`);
  }
  const najwieksza = prognozy.sort((a, b) => b.prognozaNastepnyMiesiac - a.prognozaNastepnyMiesiac)[0];
  if (najwieksza) {
    wnioski.push(`Najwyzsza prognozowana kategoria to ${najwieksza.kategoria} (${najwieksza.prognozaNastepnyMiesiac.toFixed(2)} zl).`);
  }
  const prognozaCalkowita = prognozy.reduce((s, p) => s + p.prognozaNastepnyMiesiac, 0);
  wnioski.push(`Laczna prognoza wydatkow na kolejny miesiac: ${prognozaCalkowita.toFixed(2)} zl (obecnie: ${sumaCalkowita.toFixed(2)} zl).`);

  if (prognozaCalkowita > sumaCalkowita * 1.1) {
    wnioski.push('Model sugeruje wzrost wydatkow. Rozwaz utworzenie rezerwy budzetowej.');
  } else if (prognozaCalkowita < sumaCalkowita * 0.9) {
    wnioski.push('Prognoza wskazuje spadek wydatkow — dobry moment na zwiekszenie oszczednosci.');
  } else {
    wnioski.push('Wydatki utrzymuja sie na stabilnym poziomie.');
  }

  // dane do wykresu (kategoria -> obecne vs prognoza)
  const wykres = prognozy.map(p => ({
    kategoria: p.kategoria,
    obecnie: p.wydanoObecnie,
    prognoza: p.prognozaNastepnyMiesiac,
  }));

  return {
    prognozaCalkowita: Math.round(prognozaCalkowita * 100) / 100,
    wydatkiObecne: Math.round(sumaCalkowita * 100) / 100,
    prognozy,
    wnioski,
    wykres,
    model: 'SmartBudget AI v1.0 (regresja liniowa z analiza trendu)',
    dataAnalizy: new Date().toISOString(),
  };
}

module.exports = { analizujWydatki };
