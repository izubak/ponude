import { describe, it, expect } from "vitest";
import { provjeriOIB } from "../src/lib/oib";
import { provjeriIBAN, formatirajIBAN } from "../src/lib/iban";
import { iznosSlovima, brojSlovima } from "../src/lib/slovima";
import { parsirajIznos, formatirajIznos } from "../src/lib/iznos";
import { hub3Tekst, uLatin2, pozivIzBroja } from "../src/lib/hub3";
import { zbroji, sljedeciBroj, dodajDane, formatirajDatum } from "../src/lib/ponuda";
import { procitajPrijedlog, pruzateljZaKljuc } from "../src/lib/ai";

describe("OIB", () => {
  it("prihvaća ispravan", () => expect(provjeriOIB("69435151530")).toBe(true));
  it("odbija krivu kontrolnu znamenku", () => expect(provjeriOIB("69435151531")).toBe(false));
  it("odbija krivu duljinu", () => expect(provjeriOIB("123")).toBe(false));
});

describe("IBAN", () => {
  it("prihvaća ispravan HR", () => expect(provjeriIBAN("HR12 1001 0051 8630 0016 0")).toBe(true));
  it("odbija pogrešan", () => expect(provjeriIBAN("HR1210010051863000161")).toBe(false));
  it("formatira", () => expect(formatirajIBAN("hr1210010051863000160")).toBe("HR12 1001 0051 8630 0016 0"));
});

describe("slovima", () => {
  const slučajevi: [number, string][] = [
    [0, "nula eura"],
    [1, "jedan euro"],
    [2, "dva eura"],
    [5, "pet eura"],
    [11, "jedanaest eura"],
    [21, "dvadeset jedan euro"],
    [1000, "tisuću eura"],
    [2000, "dvije tisuće eura"],
    [12000, "dvanaest tisuća eura"],
    [21000, "dvadeset jedna tisuća eura"],
    [1_000_000, "jedan milijun eura"],
    [320.5, "tristo dvadeset eura i pedeset centi"],
    [1.01, "jedan euro i jedan cent"],
    [1234.22, "tisuću dvjesto trideset četiri eura i dvadeset dva centa"],
  ];
  for (const [n, t] of slučajevi) it(`${n}`, () => expect(iznosSlovima(n)).toBe(t));
  it("odbija prevelik broj", () => expect(() => brojSlovima(1e9)).toThrow());
});

describe("iznos", () => {
  it("parsira hrvatski zapis", () => expect(parsirajIznos("1.234,50 €")).toBe(1234.5));
  it("parsira točku", () => expect(parsirajIznos("1234.5")).toBe(1234.5));
  it("formatira", () => expect(formatirajIznos(1234.5)).toBe("1.234,50"));
});

describe("zbroj", () => {
  const stavke = [
    { opis: "a", kolicina: 3, jedinica: "sat", cijena: 33.33, popust: 0 },
    { opis: "b", kolicina: 1, jedinica: "kom", cijena: 100, popust: 10 },
  ];
  it("s PDV-om", () => expect(zbroji(stavke, { uSustavuPdv: true, pdvStopa: 25 })).toEqual({ stavke: [99.99, 90], osnovica: 189.99, pdv: 47.5, ukupno: 237.49 }));
  it("bez PDV-a", () => expect(zbroji(stavke, { uSustavuPdv: false, pdvStopa: 25 }).ukupno).toBe(189.99));
});

describe("brojevi i datumi", () => {
  it("sljedeći broj", () => expect(sljedeciBroj(["2026-001", "2026-007", "2025-099"], 2026)).toBe("2026-008"));
  it("prvi u godini", () => expect(sljedeciBroj(["2025-099"], 2026)).toBe("2026-001"));
  it("dodaje dane", () => expect(dodajDane("2026-12-25", 15)).toBe("2027-01-09"));
  it("formatira datum", () => expect(formatirajDatum("2026-01-09")).toBe("9. 1. 2026."));
});

describe("HUB-3", () => {
  const t = hub3Tekst({
    iznos: 1234.5,
    platitelj: { naziv: "Klijent d.o.o." },
    primatelj: { naziv: "Moj obrt", adresa: "Ulica 1", mjesto: "10000 Zagreb" },
    iban: "HR12 1001 0051 8630 0016 0",
    pozivNaBroj: "2026-001",
    opis: "Ponuda 2026-001",
  });
  const polja = t.split("\n");
  it("ima 14 polja", () => expect(polja.slice(0, 14)).toHaveLength(14));
  it("iznos u centima, 15 znamenki", () => expect(polja[2]).toBe("000000000123450"));
  it("IBAN bez razmaka", () => expect(polja[9]).toBe("HR1210010051863000160"));
  it("latin2 dijakritici", () => expect([...uLatin2("čćžšđ")].map((z) => z.charCodeAt(0))).toEqual([0xe8, 0xe6, 0xbe, 0xb9, 0xf0]));
  it("poziv na broj", () => expect(pozivIzBroja("P-2026/001")).toBe("2026-001"));
});

describe("AI odgovor", () => {
  it("čisti ```json ograde i stavke", () => {
    const p = procitajPrijedlog('```json\n{"naslov":"Web","uvod":"Bok","stavke":[{"opis":"Izrada","kolicina":1,"jedinica":"kom","cijena":"500"},{"opis":"","kolicina":1,"jedinica":"","cijena":1}],"napomene":""}\n```');
    expect(p.stavke).toEqual([{ opis: "Izrada", kolicina: 1, jedinica: "kom", cijena: 500, popust: 0 }]);
  });
  it("prepoznaje pružatelja", () => {
    expect(pruzateljZaKljuc("sk-or-v1-abc")).toBe("openrouter");
    expect(pruzateljZaKljuc("sk-proj-abc")).toBe("openai");
  });
});
