/** Zaokruživanje na cente (bez grešaka s pomičnim zarezom). */
export function zaokruzi(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function centi(n: number): number {
  return Math.round(zaokruzi(n) * 100);
}

const fmt = new Intl.NumberFormat("hr-HR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1234.5 -> "1.234,50" */
export function formatirajIznos(n: number): string {
  return fmt.format(zaokruzi(n));
}

/** "1.234,50" ili "1234.5" -> 1234.5 */
export function parsirajIznos(s: string): number {
  const t = s.trim().replace(/\s|€|EUR/gi, "");
  if (!t) return 0;
  const zadnjiZarez = t.lastIndexOf(",");
  const zadnjaTocka = t.lastIndexOf(".");
  let norm = t;
  if (zadnjiZarez > zadnjaTocka) norm = t.replace(/\./g, "").replace(",", ".");
  else norm = t.replace(/,/g, "");
  const n = Number(norm);
  return Number.isFinite(n) ? n : 0;
}
