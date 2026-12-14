import { centi } from "./iznos";
import { normalizirajIBAN } from "./iban";

/** Podaci za HUB-3 2D barkod (PDF417) prema HUB-ovoj specifikaciji. */
export interface Hub3Podaci {
  iznos: number;
  platitelj?: { naziv?: string; adresa?: string; mjesto?: string };
  primatelj: { naziv: string; adresa?: string; mjesto?: string };
  iban: string;
  model?: string; // npr. "HR00"
  pozivNaBroj?: string;
  sifraNamjene?: string; // npr. "OTHR"
  opis: string;
}

const LATIN2: Record<string, number> = {
  "Č": 0xc8, "č": 0xe8, "Ć": 0xc6, "ć": 0xe6, "Đ": 0xd0, "đ": 0xf0,
  "Š": 0xa9, "š": 0xb9, "Ž": 0xae, "ž": 0xbe,
};

/** Skraćuje polje na dopuštenu duljinu i uklanja prijelome redaka. */
function polje(v: string | undefined, max: number): string {
  return (v ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, max);
}

/** Tekst barkoda (14 polja odvojenih s LF). */
export function hub3Tekst(p: Hub3Podaci): string {
  const iznos = centi(p.iznos);
  if (iznos < 0 || iznos > 999_999_999_999_999) throw new RangeError("Neispravan iznos");
  return [
    "HRVHUB30",
    "EUR",
    String(iznos).padStart(15, "0"),
    polje(p.platitelj?.naziv, 30),
    polje(p.platitelj?.adresa, 27),
    polje(p.platitelj?.mjesto, 27),
    polje(p.primatelj.naziv, 25),
    polje(p.primatelj.adresa, 25),
    polje(p.primatelj.mjesto, 27),
    polje(normalizirajIBAN(p.iban), 21),
    polje(p.model ?? "HR00", 4),
    polje(p.pozivNaBroj, 22),
    polje(p.sifraNamjene ?? "OTHR", 4),
    polje(p.opis, 35),
  ].join("\n") + "\n";
}

/**
 * Pretvara tekst u ISO-8859-2 "bajtni" string (svaki znak < 256) da ga
 * generator barkoda zapiše kao bajtove kakve očekuju bankovne aplikacije.
 */
export function uLatin2(tekst: string): string {
  let out = "";
  for (const z of tekst) {
    const kod = z.charCodeAt(0);
    if (LATIN2[z] !== undefined) out += String.fromCharCode(LATIN2[z]);
    else if (kod < 128) out += z;
    else out += "?";
  }
  return out;
}

/** Poziv na broj za model HR00 iz broja ponude (samo znamenke i crtice). */
export function pozivIzBroja(broj: string): string {
  return broj.replace(/\D+/g, "-").replace(/^-|-$/g, "").slice(0, 22);
}
