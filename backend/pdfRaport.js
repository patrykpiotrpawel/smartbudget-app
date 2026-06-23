// pdfRaport.js — generator raportu PDF (odpowiednik inicjujEksportPDF z modelu)
const PDFDocument = require('pdfkit');

function generujRaportPDF(uzytkownik, analiza, res) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="raport_predykcyjny_smartbudget.pdf"');
  doc.pipe(res);

  const NIEBIESKI = '#1F4E79';
  const JASNY = '#2E75B6';

  // Naglowek
  doc.fillColor(NIEBIESKI).fontSize(24).text('SmartBudget', { align: 'center' });
  doc.fillColor(JASNY).fontSize(14).text('Raport predykcyjny — analiza AI', { align: 'center' });
  doc.moveDown(0.5);
  doc.fillColor('#777').fontSize(9)
     .text(`Wygenerowano: ${new Date().toLocaleString('pl-PL')}`, { align: 'center' })
     .text(`Uzytkownik: ${uzytkownik.imie || uzytkownik.email}`, { align: 'center' })
     .text(`Model: ${analiza.model}`, { align: 'center' });
  doc.moveDown(1);

  // Linia
  doc.strokeColor(JASNY).lineWidth(2).moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(1);

  // Podsumowanie
  doc.fillColor(NIEBIESKI).fontSize(16).text('Podsumowanie');
  doc.moveDown(0.3);
  doc.fillColor('#000').fontSize(11);
  doc.text(`Wydatki obecne: ${analiza.wydatkiObecne.toFixed(2)} zl`);
  doc.text(`Prognoza na kolejny miesiac: ${analiza.prognozaCalkowita.toFixed(2)} zl`);
  const roznica = analiza.prognozaCalkowita - analiza.wydatkiObecne;
  const kierunek = roznica >= 0 ? 'wzrost' : 'spadek';
  doc.text(`Przewidywany ${kierunek}: ${Math.abs(roznica).toFixed(2)} zl (${((roznica / (analiza.wydatkiObecne||1)) * 100).toFixed(1)}%)`);
  doc.moveDown(1);

  // Prognoza per kategoria (tabela)
  doc.fillColor(NIEBIESKI).fontSize(16).text('Prognoza wedlug kategorii');
  doc.moveDown(0.5);

  const startX = 50;
  let y = doc.y;
  const kol = [150, 90, 90, 80, 80]; // szerokosci kolumn
  const naglowki = ['Kategoria', 'Obecnie', 'Prognoza', 'Trend', 'Ryzyko'];

  // naglowek tabeli
  doc.fillColor('#fff').fontSize(9);
  doc.rect(startX, y, 490, 20).fill(NIEBIESKI);
  let x = startX + 5;
  doc.fillColor('#fff');
  naglowki.forEach((h, i) => { doc.text(h, x, y + 6, { width: kol[i] - 5 }); x += kol[i]; });
  y += 20;

  // wiersze
  doc.fontSize(9);
  analiza.prognozy.forEach((p, idx) => {
    if (y > 720) { doc.addPage(); y = 50; }
    doc.fillColor(idx % 2 ? '#f0f4f8' : '#fff').rect(startX, y, 490, 18).fill();
    x = startX + 5;
    const wiersz = [
      p.kategoria,
      p.wydanoObecnie.toFixed(2),
      p.prognozaNastepnyMiesiac.toFixed(2),
      p.trend,
      p.ryzykoPrzekroczenia,
    ];
    doc.fillColor(p.ryzykoPrzekroczenia === 'wysokie' ? '#c0392b' : '#000');
    wiersz.forEach((c, i) => { doc.text(String(c), x, y + 5, { width: kol[i] - 5 }); x += kol[i]; });
    y += 18;
  });
  doc.y = y + 20;
  doc.moveDown(1);

  // Wnioski modelu AI
  doc.fillColor(NIEBIESKI).fontSize(16).text('Wnioski modelu AI');
  doc.moveDown(0.3);
  doc.fillColor('#000').fontSize(10);
  analiza.wnioski.forEach(w => {
    doc.text('• ' + w, { indent: 10, paragraphGap: 4 });
  });

  // Stopka
  doc.moveDown(2);
  doc.fillColor('#999').fontSize(8)
     .text('SmartBudget — Patryk Kowal | WAT | Wydzial Cybernetyki', 50, 770, { align: 'center', width: 495 });

  doc.end();
}

module.exports = { generujRaportPDF };
