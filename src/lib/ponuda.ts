import { zaokruzi } from "./iznos";

export interface Stavka {
  opis: string;
  kolicina: number;
  jedinica: string;
  cijena: number; // bez PDV-a
  popust: number; // u postocima
}

export interface Strana {
  naziv: string;
  adresa: string;
  mjesto: string;
  oib: string;
  email: string;
}

export interface Izdavatelj extends Strana {
  iban: string;
  telefon: string;
  web: string;
  uSustavuPdv: boolean;
  pdvStopa: number;
  napomenaBezPdv: string;
  potpis: string;
}

export interface Ponuda {
  id: string;
  broj: string;
  datum: string; // YYYY-MM-DD
  vrijediDana: number;
  klijent: Strana;
  naslov: string;
  uvod: string;
  stavke: Stavka[];
  napomene: string;
  uplatnica: boolean;
  azurirano: number;
}

export interface Zbroj {
  stavke: number[];
  osnovica: number;
  pdv: number;
  ukupno: number;
}

export function iznosStavke(s: Stavka): number {
  return zaokruzi((s.kolicina || 0) * (s.cijena || 0) * (1 - (s.popust || 0) / 100));
}

export function zbroji(stavke: Stavka[], izdavatelj: Pick<Izdavatelj, "uSustavuPdv" | "pdvStopa">): Zbroj {
  const iznosi = stavke.map(iznosStavke);
  const osnovica = zaokruzi(iznosi.reduce((a, b) => a + b, 0));
  const pdv = izdavatelj.uSustavuPdv ? zaokruzi((osnovica * izdavatelj.pdvStopa) / 100) : 0;
  return { stavke: iznosi, osnovica, pdv, ukupno: zaokruzi(osnovica + pdv) };
}

export function dodajDane(datum: string, dana: number): string {
  const d = new Date(datum + "T12:00:00");
  d.setDate(d.getDate() + dana);
  return d.toISOString().slice(0, 10);
}

export function formatirajDatum(datum: string): string {
  const [g, m, d] = datum.split("-");
  return `${Number(d)}. ${Number(m)}. ${g}.`;
}

/** Sljedeći broj u godini: "2026-001", "2026-002"… */
export function sljedeciBroj(postojeci: string[], godina: number): string {
  const prefiks = `${godina}-`;
  const max = postojeci
    .filter((b) => b.startsWith(prefiks))
    .map((b) => Number(b.slice(prefiks.length)) || 0)
    .reduce((a, b) => Math.max(a, b), 0);
  return `${prefiks}${String(max + 1).padStart(3, "0")}`;
}

export function praznaStrana(): Strana {
  return { naziv: "", adresa: "", mjesto: "", oib: "", email: "" };
}

export function praznaStavka(): Stavka {
  return { opis: "", kolicina: 1, jedinica: "kom", cijena: 0, popust: 0 };
}
