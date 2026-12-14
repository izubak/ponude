import type { Stavka } from "./ponuda";

export interface AiPostavke {
  apiKey: string;
  model: string; // prazno = zadani model za pružatelja
  cjenik: string; // vlastiti cjenik / pravila, slobodan tekst
}

export type Pruzatelj = "openrouter" | "openai";

export const ZADANI_MODEL: Record<Pruzatelj, string> = {
  openrouter: "google/gemini-3-flash-preview",
  openai: "gpt-5-mini",
};

export function pruzateljZaKljuc(kljuc: string): Pruzatelj {
  return kljuc.trim().startsWith("sk-or-") ? "openrouter" : "openai";
}

export interface AiPrijedlog {
  naslov: string;
  uvod: string;
  stavke: Stavka[];
  napomene: string;
}

const SHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["naslov", "uvod", "stavke", "napomene"],
  properties: {
    naslov: { type: "string", description: "Kratak naslov ponude" },
    uvod: { type: "string", description: "Uvodni odlomak prema klijentu, 2–4 rečenice" },
    stavke: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["opis", "kolicina", "jedinica", "cijena"],
        properties: {
          opis: { type: "string" },
          kolicina: { type: "number" },
          jedinica: { type: "string", description: "kom, sat, mj., god., paušal…" },
          cijena: { type: "number", description: "Jedinična cijena u EUR bez PDV-a" },
        },
      },
    },
    napomene: { type: "string", description: "Rokovi, uvjeti, što nije uključeno" },
  },
} as const;

function sustavnaUputa(cjenik: string, tvrtka: string): string {
  return [
    "Ti si asistent koji piše poslovne ponude na hrvatskom jeziku (standardni hrvatski, ne srpski ni bosanski).",
    `Ponudu izdaje: ${tvrtka || "izdavatelj"}.`,
    "Iz opisa korisnika složi jasnu ponudu: kratak naslov, ljubazan i konkretan uvod, stavke s količinom, jedinicom i jediničnom cijenom u eurima BEZ PDV-a, te napomene (rok izvedbe, uvjeti plaćanja, što nije uključeno).",
    "Opisi stavki neka budu kratki i razumljivi klijentu. Ne izmišljaj popuste. Ne računaj PDV ni ukupne iznose — to radi program.",
    "Ako korisnik navede cijenu, koristi točno nju. Ako cijene nema, koristi cjenik; ako ni tamo nema, procijeni realnu tržišnu cijenu u Hrvatskoj.",
    cjenik.trim() ? `Cjenik i pravila izdavatelja:\n${cjenik.trim()}` : "",
  ].filter(Boolean).join("\n\n");
}

/** Traži od modela prijedlog ponude. Ključ ide izravno pružatelju, nigdje drugdje. */
export async function predloziPonudu(
  opis: string,
  postavke: AiPostavke,
  tvrtka: string,
  signal?: AbortSignal,
): Promise<AiPrijedlog> {
  const kljuc = postavke.apiKey.trim();
  if (!kljuc) throw new Error("Upiši API ključ (OpenAI ili OpenRouter) u Postavkama.");
  const pruzatelj = pruzateljZaKljuc(kljuc);
  const model = postavke.model.trim() || ZADANI_MODEL[pruzatelj];
  const url = pruzatelj === "openrouter"
    ? "https://openrouter.ai/api/v1/chat/completions"
    : "https://api.openai.com/v1/chat/completions";

  const tijelo: Record<string, unknown> = {
    model,
    messages: [
      { role: "system", content: sustavnaUputa(postavke.cjenik, tvrtka) },
      { role: "user", content: opis },
    ],
    response_format: { type: "json_schema", json_schema: { name: "ponuda", strict: true, schema: SHEMA } },
  };
  if (pruzatelj === "openrouter") {
    tijelo.max_tokens = 4000;
    // Podaci o klijentima: bez zadržavanja i bez treniranja.
    tijelo.provider = { zdr: true, data_collection: "deny", require_parameters: true };
  } else {
    tijelo.max_completion_tokens = 4000;
  }

  const zaglavlja: Record<string, string> = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${kljuc}`,
  };
  if (pruzatelj === "openrouter") zaglavlja["X-Title"] = "Ponude";

  const odg = await fetch(url, { method: "POST", headers: zaglavlja, body: JSON.stringify(tijelo), signal });
  if (!odg.ok) {
    let poruka = `${odg.status}`;
    try {
      const j = await odg.json();
      poruka += `: ${j?.error?.message ?? ""}`;
    } catch { /* prazno */ }
    if (odg.status === 401) poruka = "API ključ nije ispravan (401).";
    throw new Error(`Greška pružatelja ${pruzatelj} — ${poruka}`);
  }
  const j = await odg.json();
  const sadrzaj: unknown = j?.choices?.[0]?.message?.content;
  if (typeof sadrzaj !== "string" || !sadrzaj) throw new Error("Model nije vratio odgovor. Pokušaj ponovno ili drugi model.");
  return procitajPrijedlog(sadrzaj);
}

/** Parsira i čisti odgovor modela (podnosi i ```json ograde). */
export function procitajPrijedlog(tekst: string): AiPrijedlog {
  const od = tekst.indexOf("{");
  const doZ = tekst.lastIndexOf("}");
  if (od < 0 || doZ < od) throw new Error("Odgovor modela nije JSON.");
  const j = JSON.parse(tekst.slice(od, doZ + 1));
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || d);
  const stavke: Stavka[] = Array.isArray(j.stavke)
    ? j.stavke.map((s: Record<string, unknown>) => ({
        opis: str(s.opis),
        kolicina: num(s.kolicina, 1),
        jedinica: str(s.jedinica) || "kom",
        cijena: Math.max(0, num(s.cijena, 0)),
        popust: 0,
      })).filter((s: Stavka) => s.opis)
    : [];
  return { naslov: str(j.naslov), uvod: str(j.uvod), stavke, napomene: str(j.napomene) };
}
