/** Normalizira IBAN: velika slova, bez razmaka. */
export function normalizirajIBAN(iban: string): string {
  return iban.replace(/\s/g, "").toUpperCase();
}

/** Provjera IBAN-a (MOD 97). Za HR provjerava i duljinu (21 znak). */
export function provjeriIBAN(iban: string): boolean {
  const s = normalizirajIBAN(iban);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
  if (s.startsWith("HR") && !/^HR\d{19}$/.test(s)) return false;
  const preslozeno = s.slice(4) + s.slice(0, 4);
  let ostatak = 0;
  for (const z of preslozeno) {
    const v = z >= "A" && z <= "Z" ? String(z.charCodeAt(0) - 55) : z;
    for (const d of v) ostatak = (ostatak * 10 + Number(d)) % 97;
  }
  return ostatak === 1;
}

/** Formatira IBAN u skupine po 4 znaka. */
export function formatirajIBAN(iban: string): string {
  return normalizirajIBAN(iban).replace(/(.{4})/g, "$1 ").trim();
}
