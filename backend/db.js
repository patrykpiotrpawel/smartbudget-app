// db.js — polaczenie z baza PostgreSQL
const { Pool } = require('pg');
require('dotenv').config();

// Render dostarcza DATABASE_URL; lokalnie tez mozna go ustawic w .env
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('render.com')
    ? { rejectUnauthorized: false }
    : false,
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
