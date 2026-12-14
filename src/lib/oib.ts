/** Provjera OIB-a (ISO 7064, MOD 11,10). */
export function provjeriOIB(oib: string): boolean {
  const s = oib.replace(/\s/g, "");
  if (!/^\d{11}$/.test(s)) return false;
  let a = 10;
  for (let i = 0; i < 10; i++) {
    a = (a + Number(s[i])) % 10;
    if (a === 0) a = 10;
    a = (a * 2) % 11;
  }
  let kontrola = 11 - a;
  if (kontrola === 10) kontrola = 0;
  return kontrola === Number(s[10]);
}
