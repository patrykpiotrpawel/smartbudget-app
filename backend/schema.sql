-- ============================================================
--  schema.sql — SmartBudget (rozbudowany)
--  PostgreSQL · zgodny z modelem PDM z Sparx EA
--  Autor: Patryk Kowal | WAT | Wydzial Cybernetyki
-- ============================================================

DROP TABLE IF EXISTS RAPORT_AI CASCADE;
DROP TABLE IF EXISTS OSTRZEZENIE_BUDZETU CASCADE;
DROP TABLE IF EXISTS RESET_HASLA CASCADE;
DROP TABLE IF EXISTS TRANSAKCJA CASCADE;
DROP TABLE IF EXISTS LIMIT_KATEGORII CASCADE;
DROP TABLE IF EXISTS PLAN_BUDZETOWY CASCADE;
DROP TABLE IF EXISTS Invitation CASCADE;
DROP TABLE IF EXISTS GroupMembership CASCADE;
DROP TABLE IF EXISTS FamilyGroup CASCADE;
DROP TABLE IF EXISTS KATEGORIA_WYDATKU CASCADE;
DROP TABLE IF EXISTS KONTO_UZYTKOWNIKA CASCADE;

CREATE TABLE KONTO_UZYTKOWNIKA (
    id_konta        VARCHAR(36)  PRIMARY KEY,
    adres_email     VARCHAR(255) NOT NULL UNIQUE,
    haslo_hash      VARCHAR(255) NOT NULL,
    imie            VARCHAR(100),
    status_konta    VARCHAR(20)  DEFAULT 'aktywne',
    data_rejestracji TIMESTAMP   DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE KATEGORIA_WYDATKU (
    id_kategorii    VARCHAR(36)  PRIMARY KEY,
    nazwa_kategorii VARCHAR(50)  NOT NULL,
    opis            VARCHAR(255)
);

CREATE TABLE PLAN_BUDZETOWY (
    id_planu        VARCHAR(36)  PRIMARY KEY,
    id_konta        VARCHAR(36)  NOT NULL REFERENCES KONTO_UZYTKOWNIKA(id_konta) ON DELETE CASCADE,
    cel_finansowy   DECIMAL(12,2) DEFAULT 0.0,
    miesiac         CHAR(7),
    status_planu    VARCHAR(20)  DEFAULT 'aktywny',
    data_utworzenia TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE LIMIT_KATEGORII (
    id_limitu       VARCHAR(36)  PRIMARY KEY,
    id_planu        VARCHAR(36)  NOT NULL REFERENCES PLAN_BUDZETOWY(id_planu) ON DELETE CASCADE,
    id_kategorii    VARCHAR(36)  NOT NULL REFERENCES KATEGORIA_WYDATKU(id_kategorii),
    kwota_limitu    DECIMAL(12,2) NOT NULL,
    prog_ostrzegawczy DECIMAL(4,2) DEFAULT 0.9
);

CREATE TABLE TRANSAKCJA (
    id_transakcji   VARCHAR(36)  PRIMARY KEY,
    id_konta        VARCHAR(36)  NOT NULL REFERENCES KONTO_UZYTKOWNIKA(id_konta) ON DELETE CASCADE,
    id_kategorii    VARCHAR(36)  REFERENCES KATEGORIA_WYDATKU(id_kategorii),
    kwota           DECIMAL(12,2) NOT NULL CHECK (kwota > 0),
    typ             VARCHAR(20)  DEFAULT 'wydatek' CHECK (typ IN ('wydatek','przychod')),
    data_transakcji TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    opis            VARCHAR(255),
    zrodlo          VARCHAR(20)  DEFAULT 'reczne'
);

CREATE TABLE RESET_HASLA (
    id_resetu       VARCHAR(36)  PRIMARY KEY,
    id_konta        VARCHAR(36)  NOT NULL REFERENCES KONTO_UZYTKOWNIKA(id_konta) ON DELETE CASCADE,
    token           VARCHAR(255) NOT NULL UNIQUE,
    data_waznosci   TIMESTAMP    NOT NULL,
    wykorzystany    BOOLEAN      DEFAULT FALSE
);

CREATE TABLE RAPORT_AI (
    id_raportu      VARCHAR(36)  PRIMARY KEY,
    id_konta        VARCHAR(36)  NOT NULL REFERENCES KONTO_UZYTKOWNIKA(id_konta) ON DELETE CASCADE,
    miesiac_analizy CHAR(7),
    data_generowania TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
    prognozy_json   TEXT,
    sugestie_json   TEXT
);

CREATE TABLE FamilyGroup (
    idGrupy          VARCHAR(36)  PRIMARY KEY,
    nazwaGrupy       VARCHAR(255) NOT NULL,
    idWlasciciela    VARCHAR(36)  NOT NULL REFERENCES KONTO_UZYTKOWNIKA(id_konta),
    dataUtworzenia   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE GroupMembership (
    idCzlonkostwa    VARCHAR(36)  PRIMARY KEY,
    idGrupy          VARCHAR(36)  NOT NULL REFERENCES FamilyGroup(idGrupy) ON DELETE CASCADE,
    idUzytkownika    VARCHAR(36)  NOT NULL REFERENCES KONTO_UZYTKOWNIKA(id_konta),
    rola             VARCHAR(20)  NOT NULL CHECK (rola IN ('WLASCICIEL','DOROSLY','OBSERWATOR')),
    status           VARCHAR(20)  DEFAULT 'aktywne',
    dataDolaczenia   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Invitation (
    idZaproszenia    VARCHAR(36)  PRIMARY KEY,
    idGrupy          VARCHAR(36)  NOT NULL REFERENCES FamilyGroup(idGrupy) ON DELETE CASCADE,
    emailZapraszanego VARCHAR(255) NOT NULL,
    token            VARCHAR(255) NOT NULL UNIQUE,
    status           VARCHAR(20)  DEFAULT 'oczekujace' CHECK (status IN ('oczekujace','zaakceptowane','odrzucone','wygasle')),
    dataWaznosci     TIMESTAMP    NOT NULL
);

INSERT INTO KATEGORIA_WYDATKU (id_kategorii, nazwa_kategorii) VALUES
  ('cat-1','Jedzenie'),('cat-2','Transport'),('cat-3','Rozrywka'),
  ('cat-4','Rachunki'),('cat-5','Edukacja'),('cat-6','Zdrowie');
