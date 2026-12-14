import type { Izdavatelj, Ponuda } from "./lib/ponuda";
import { praznaStrana, praznaStavka, sljedeciBroj } from "./lib/ponuda";
import type { AiPostavke } from "./lib/ai";

export interface Postavke {
  izdavatelj: Izdavatelj;
  ai: AiPostavke;
  logo: string; // data URL
  vrijediDana: number;
}

const K_POSTAVKE = "ponude.postavke.v1";
const K_PONUDE = "ponude.popis.v1";

export function zadanePostavke(): Postavke {
  return {
    izdavatelj: {
      ...praznaStrana(),
      iban: "",
      telefon: "",
      web: "",
      uSustavuPdv: true,
      pdvStopa: 25,
      napomenaBezPdv: "PDV nije obračunan temeljem čl. 90. st. 2. Zakona o PDV-u.",
      potpis: "",
    },
    ai: { apiKey: "", model: "", cjenik: "" },
    logo: "",
    vrijediDana: 15,
  };
}

export function ucitajPostavke(): Postavke {
  const z = zadanePostavke();
  try {
    const s = JSON.parse(localStorage.getItem(K_POSTAVKE) ?? "null");
    if (!s) return z;
    return { ...z, ...s, izdavatelj: { ...z.izdavatelj, ...s.izdavatelj }, ai: { ...z.ai, ...s.ai } };
  } catch {
    return z;
  }
}

export function spremiPostavke(p: Postavke) {
  localStorage.setItem(K_POSTAVKE, JSON.stringify(p));
}

export function ucitajPonude(): Ponuda[] {
  try {
    const p = JSON.parse(localStorage.getItem(K_PONUDE) ?? "[]");
    return Array.isArray(p) ? p : [];
  } catch {
    return [];
  }
}

export function spremiPonude(p: Ponuda[]) {
  localStorage.setItem(K_PONUDE, JSON.stringify(p));
}

export function novaPonuda(postojece: Ponuda[], postavke: Postavke): Ponuda {
  const danas = new Date().toISOString().slice(0, 10);
  return {
    id: crypto.randomUUID(),
    broj: sljedeciBroj(postojece.map((p) => p.broj), new Date().getFullYear()),
    datum: danas,
    vrijediDana: postavke.vrijediDana,
    klijent: praznaStrana(),
    naslov: "",
    uvod: "",
    stavke: [praznaStavka()],
    napomene: "",
    uplatnica: true,
    azurirano: Date.now(),
  };
}

/** Sigurnosna kopija bez API ključa. */
export function izvoz(postavke: Postavke, ponude: Ponuda[]): string {
  return JSON.stringify({ verzija: 1, postavke: { ...postavke, ai: { ...postavke.ai, apiKey: "" } }, ponude }, null, 2);
}
