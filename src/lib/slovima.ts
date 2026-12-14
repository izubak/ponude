/** Iznos u eurima slovima, npr. 320.5 -> "tristo dvadeset eura i pedeset centi". */

const JEDINICE_M = ["", "jedan", "dva", "tri", "četiri", "pet", "šest", "sedam", "osam", "devet"];
const JEDINICE_Z = ["", "jedna", "dvije", "tri", "četiri", "pet", "šest", "sedam", "osam", "devet"];
const NAESTI = ["deset", "jedanaest", "dvanaest", "trinaest", "četrnaest", "petnaest", "šesnaest", "sedamnaest", "osamnaest", "devetnaest"];
const DESETICE = ["", "", "dvadeset", "trideset", "četrdeset", "pedeset", "šezdeset", "sedamdeset", "osamdeset", "devedeset"];
const STOTICE = ["", "sto", "dvjesto", "tristo", "četiristo", "petsto", "šesto", "sedamsto", "osamsto", "devetsto"];

type Rod = "m" | "z";

/** Oblik imenice prema broju: [jednina, 2-4, ostalo]. */
export function oblik(n: number, oblici: [string, string, string]): string {
  const zadnjeDvije = n % 100;
  const zadnja = n % 10;
  if (zadnjeDvije >= 11 && zadnjeDvije <= 14) return oblici[2];
  if (zadnja === 1) return oblici[0];
  if (zadnja >= 2 && zadnja <= 4) return oblici[1];
  return oblici[2];
}

function doTisucu(n: number, rod: Rod): string[] {
  const rijeci: string[] = [];
  const s = Math.floor(n / 100);
  const ostatak = n % 100;
  if (s) rijeci.push(STOTICE[s]);
  if (ostatak >= 10 && ostatak < 20) rijeci.push(NAESTI[ostatak - 10]);
  else {
    const d = Math.floor(ostatak / 10);
    const j = ostatak % 10;
    if (d) rijeci.push(DESETICE[d]);
    if (j) rijeci.push((rod === "z" ? JEDINICE_Z : JEDINICE_M)[j]);
  }
  return rijeci;
}

/** Cijeli broj slovima (0 – 999.999.999). */
export function brojSlovima(n: number, rod: Rod = "m"): string {
  if (!Number.isInteger(n) || n < 0 || n > 999_999_999) throw new RangeError("Broj mora biti cijeli, 0 – 999.999.999");
  if (n === 0) return "nula";
  const milijuni = Math.floor(n / 1_000_000);
  const tisuce = Math.floor((n % 1_000_000) / 1000);
  const ostatak = n % 1000;
  const rijeci: string[] = [];
  if (milijuni) {
    rijeci.push(...doTisucu(milijuni, "m"), oblik(milijuni, ["milijun", "milijuna", "milijuna"]));
  }
  if (tisuce) {
    if (tisuce === 1) rijeci.push("tisuću");
    else rijeci.push(...doTisucu(tisuce, "z"), oblik(tisuce, ["tisuća", "tisuće", "tisuća"]));
  }
  if (ostatak) rijeci.push(...doTisucu(ostatak, rod));
  return rijeci.join(" ");
}

export function iznosSlovima(iznos: number): string {
  const ukupnoCenti = Math.round(Math.abs(iznos) * 100);
  const eura = Math.floor(ukupnoCenti / 100);
  const c = ukupnoCenti % 100;
  let tekst = `${brojSlovima(eura)} ${oblik(eura, ["euro", "eura", "eura"])}`;
  if (c) tekst += ` i ${brojSlovima(c)} ${oblik(c, ["cent", "centa", "centi"])}`;
  return (iznos < 0 ? "minus " : "") + tekst;
}
