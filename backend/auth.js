// auth.js — uwierzytelnianie JWT i kontrola rol
const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'smartbudget-dev-secret-zmien-na-produkcji';

// Generowanie tokenu
function generujToken(uzytkownik) {
  return jwt.sign(
    { id: uzytkownik.id_konta, email: uzytkownik.adres_email, imie: uzytkownik.imie },
    SECRET,
    { expiresIn: '24h' }
  );
}

// Middleware — weryfikacja tokenu
function wymagajLogowania(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ blad: 'Brak tokenu — zaloguj sie' });
  }
  try {
    const token = header.split(' ')[1];
    req.uzytkownik = jwt.verify(token, SECRET);
    next();
  } catch (e) {
    return res.status(401).json({ blad: 'Token nieprawidlowy lub wygasl' });
  }
}

module.exports = { generujToken, wymagajLogowania, SECRET };
