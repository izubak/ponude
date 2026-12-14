import "./style.css";
import type { Ponuda, Stavka } from "./lib/ponuda";
import { praznaStavka, zbroji, iznosStavke } from "./lib/ponuda";
import { formatirajIznos, parsirajIznos } from "./lib/iznos";
import { provjeriOIB } from "./lib/oib";
import { provjeriIBAN } from "./lib/iban";
import { predloziPonudu, pruzateljZaKljuc, ZADANI_MODEL } from "./lib/ai";
import { ucitajPostavke, spremiPostavke, ucitajPonude, spremiPonude, novaPonuda, izvoz, type Postavke } from "./store";
import { esc, prikaziPonudu, tekstEmaila } from "./prikaz";

type Pogled = { ime: "popis" } | { ime: "uredi"; id: string } | { ime: "postavke" };

let postavke: Postavke = ucitajPostavke();
let ponude: Ponuda[] = ucitajPonude();
let pogled: Pogled = { ime: "popis" };
let aiRadi: AbortController | null = null;

const app = document.getElementById("app")!;

function obavijest(tekst: string, vrsta: "ok" | "greska" = "ok") {
  const el = document.createElement("div");
  el.className = `obavijest ${vrsta}`;
  el.textContent = tekst;
  document.body.append(el);
  setTimeout(() => el.remove(), vrsta === "greska" ? 6000 : 2500);
}

function idi(p: Pogled) {
  pogled = p;
  location.hash = p.ime === "uredi" ? `#/ponuda/${p.id}` : `#/${p.ime}`;
  iscrtaj();
}

function izHasha(): Pogled {
  const h = location.hash;
  const m = h.match(/^#\/ponuda\/(.+)$/);
  if (m && ponude.some((p) => p.id === m[1])) return { ime: "uredi", id: m[1] };
  if (h === "#/postavke") return { ime: "postavke" };
  return { ime: "popis" };
}

function postavkeNepotpune(): boolean {
  const iz = postavke.izdavatelj;
  return !iz.naziv || !provjeriIBAN(iz.iban);
}

/* ---------- okvir ---------- */

function iscrtaj() {
  const aktivno = (ime: string) => (pogled.ime === ime ? "aktivno" : "");
  app.innerHTML = `
    <header class="traka">
      <a class="znak" href="#/popis" data-idi="popis"><span>P</span> Ponude</a>
      <nav>
        <button class="${aktivno("popis")}" data-idi="popis">Sve ponude</button>
        <button class="${aktivno("postavke")}" data-idi="postavke">Postavke${postavkeNepotpune() ? ' <i class="tocka"></i>' : ""}</button>
        <button class="glavni" data-akcija="nova">+ Nova ponuda</button>
      </nav>
    </header>
    <main id="sadrzaj"></main>`;
  app.querySelectorAll<HTMLElement>("[data-idi]").forEach((b) =>
    b.addEventListener("click", (e) => { e.preventDefault(); idi({ ime: b.dataset.idi as "popis" | "postavke" }); }));
  app.querySelector('[data-akcija="nova"]')!.addEventListener("click", stvoriNovu);
  const s = document.getElementById("sadrzaj")!;
  if (pogled.ime === "popis") popis(s);
  else if (pogled.ime === "postavke") postavkeEkran(s);
  else uredivac(s, pogled.id);
}

function stvoriNovu() {
  const p = novaPonuda(ponude, postavke);
  ponude.unshift(p);
  spremiPonude(ponude);
  idi({ ime: "uredi", id: p.id });
}

/* ---------- popis ---------- */

function popis(el: HTMLElement) {
  const redovi = [...ponude].sort((a, b) => b.azurirano - a.azurirano).map((p) => {
    const z = zbroji(p.stavke, postavke.izdavatelj);
    return `<tr data-id="${p.id}">
      <td class="mono">${esc(p.broj)}</td>
      <td>${esc(p.klijent.naziv) || '<span class="prazno">—</span>'}</td>
      <td>${esc(p.naslov) || '<span class="prazno">bez naslova</span>'}</td>
      <td class="br mono">${formatirajIznos(z.ukupno)} €</td>
      <td class="akcije">
        <button data-a="kopiraj" title="Napravi kopiju">Kopiraj</button>
        <button data-a="obrisi" class="opasno" title="Obriši">Obriši</button>
      </td></tr>`;
  }).join("");

  el.innerHTML = `
    <div class="sredina">
      ${postavkeNepotpune() ? `<div class="upozorenje">Prvo upiši svoje podatke i IBAN u <a href="#/postavke" data-idi2="postavke">Postavkama</a>, da ponude imaju uplatnicu.</div>` : ""}
      <div class="naslov-reda"><h2>Ponude</h2>
        <div class="alati">
          <button data-a="izvoz">Izvezi kopiju (.json)</button>
          <label class="gumb">Uvezi <input type="file" accept="application/json" hidden data-a="uvoz"></label>
        </div>
      </div>
      ${ponude.length ? `<table class="popis"><thead><tr><th>Broj</th><th>Klijent</th><th>Naslov</th><th class="br">Ukupno</th><th></th></tr></thead><tbody>${redovi}</tbody></table>`
        : `<div class="prazan-popis"><p>Još nema ponuda.</p><button class="glavni" data-a="nova">Napiši prvu ponudu</button></div>`}
    </div>`;

  el.querySelector('[data-idi2]')?.addEventListener("click", (e) => { e.preventDefault(); idi({ ime: "postavke" }); });
  el.querySelector('[data-a="nova"]')?.addEventListener("click", stvoriNovu);
  el.querySelectorAll<HTMLTableRowElement>("tr[data-id]").forEach((tr) => {
    const id = tr.dataset.id!;
    tr.addEventListener("click", (e) => {
      const a = (e.target as HTMLElement).dataset.a;
      if (a === "obrisi") {
        e.stopPropagation();
        const p = ponude.find((x) => x.id === id)!;
        if (!confirm(`Obrisati ponudu ${p.broj}? Ovo se ne može poništiti.`)) return;
        ponude = ponude.filter((x) => x.id !== id);
        spremiPonude(ponude);
        iscrtaj();
      } else if (a === "kopiraj") {
        e.stopPropagation();
        const izvor = ponude.find((x) => x.id === id)!;
        const nova = novaPonuda(ponude, postavke);
        const kopija: Ponuda = { ...structuredClone(izvor), id: nova.id, broj: nova.broj, datum: nova.datum, azurirano: Date.now() };
        ponude.unshift(kopija);
        spremiPonude(ponude);
        idi({ ime: "uredi", id: kopija.id });
      } else idi({ ime: "uredi", id });
    });
  });
  el.querySelector('[data-a="izvoz"]')!.addEventListener("click", () => {
    const blob = new Blob([izvoz(postavke, ponude)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ponude-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  el.querySelector<HTMLInputElement>('[data-a="uvoz"]')!.addEventListener("change", async (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (!Array.isArray(j.ponude)) throw new Error("Datoteka nema ponuda.");
      const postojeci = new Set(ponude.map((p) => p.id));
      const nove = (j.ponude as Ponuda[]).filter((p) => !postojeci.has(p.id));
      ponude = [...nove, ...ponude];
      if (j.postavke && confirm("Uvesti i podatke tvrtke iz kopije? (API ključ ostaje tvoj)")) {
        const kljuc = postavke.ai.apiKey;
        postavke = { ...postavke, ...j.postavke, ai: { ...j.postavke.ai, apiKey: kljuc } };
        spremiPostavke(postavke);
      }
      spremiPonude(ponude);
      obavijest(`Uvezeno ponuda: ${nove.length}`);
      iscrtaj();
    } catch (err) {
      obavijest(`Uvoz nije uspio: ${(err as Error).message}`, "greska");
    }
  });
}

/* ---------- uređivač ---------- */

function uredivac(el: HTMLElement, id: string) {
  const p = ponude.find((x) => x.id === id);
  if (!p) return idi({ ime: "popis" });

  el.innerHTML = `
    <div class="uredivac">
      <section class="obrazac">
        <div class="ai-kutija">
          <label for="ai-opis">Opiši što nudiš, AI složi stavke</label>
          <textarea id="ai-opis" rows="4" placeholder="npr. Web stranica za frizerski salon, 5 podstranica, online naručivanje, hosting i održavanje godinu dana. Rok 3 tjedna."></textarea>
          <div class="red">
            <button class="glavni" data-a="ai">Napiši s AI-jem</button>
            <span class="sitno" id="ai-status">${postavke.ai.apiKey ? `${pruzateljZaKljuc(postavke.ai.apiKey) === "openrouter" ? "OpenRouter" : "OpenAI"} · ${esc(postavke.ai.model || ZADANI_MODEL[pruzateljZaKljuc(postavke.ai.apiKey)])}` : 'Nema API ključa: dodaj ga u <a href="#/postavke">Postavkama</a>'}</span>
          </div>
        </div>

        <fieldset><legend>Ponuda</legend>
          <div class="mreza3">
            <label>Broj<input data-k="broj" value="${esc(p.broj)}"></label>
            <label>Datum<input type="date" data-k="datum" value="${esc(p.datum)}"></label>
            <label>Vrijedi (dana)<input type="number" min="1" data-k="vrijediDana" data-tip="broj" value="${p.vrijediDana}"></label>
          </div>
          <label>Naslov<input data-k="naslov" value="${esc(p.naslov)}" placeholder="npr. Izrada web stranice"></label>
          <label>Uvod<textarea rows="3" data-k="uvod">${esc(p.uvod)}</textarea></label>
        </fieldset>

        <fieldset><legend>Klijent</legend>
          <label>Naziv<input data-k="klijent.naziv" value="${esc(p.klijent.naziv)}"></label>
          <div class="mreza2">
            <label>Adresa<input data-k="klijent.adresa" value="${esc(p.klijent.adresa)}"></label>
            <label>Mjesto<input data-k="klijent.mjesto" value="${esc(p.klijent.mjesto)}" placeholder="10000 Zagreb"></label>
            <label>OIB<input data-k="klijent.oib" data-provjera="oib" inputmode="numeric" value="${esc(p.klijent.oib)}"></label>
            <label>E-mail<input type="email" data-k="klijent.email" value="${esc(p.klijent.email)}"></label>
          </div>
        </fieldset>

        <fieldset><legend>Stavke</legend>
          <div id="stavke"></div>
          <button data-a="dodaj">+ Dodaj stavku</button>
        </fieldset>

        <fieldset><legend>Završno</legend>
          <label>Napomene<textarea rows="3" data-k="napomene" placeholder="Rok izvedbe, uvjeti plaćanja…">${esc(p.napomene)}</textarea></label>
          <label class="kvacica"><input type="checkbox" data-k="uplatnica" data-tip="bool" ${p.uplatnica ? "checked" : ""}> Dodaj podatke za plaćanje i HUB-3 barkod</label>
        </fieldset>
      </section>

      <section class="pregled">
        <div class="pregled-alati">
          <button class="glavni" data-a="ispis">Ispiši / spremi PDF</button>
          <button data-a="email">Kopiraj tekst e-maila</button>
          ${p.klijent.email ? `<a class="gumb" data-a="mailto" href="#">Otvori e-mail</a>` : ""}
        </div>
        <div id="papir-okvir"></div>
      </section>
    </div>`;

  const pregled = el.querySelector<HTMLElement>("#papir-okvir")!;
  let okvir = 0;
  const osvjezi = () => {
    cancelAnimationFrame(okvir);
    okvir = requestAnimationFrame(() => { pregled.innerHTML = prikaziPonudu(p, postavke); });
  };
  const spremi = () => { p.azurirano = Date.now(); spremiPonude(ponude); osvjezi(); };

  // polja ponude
  el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-k]").forEach((inp) => {
    inp.addEventListener("input", () => {
      const put = inp.dataset.k!.split(".");
      let cilj: Record<string, unknown> = p as unknown as Record<string, unknown>;
      for (const k of put.slice(0, -1)) cilj = cilj[k] as Record<string, unknown>;
      const tip = inp.dataset.tip;
      cilj[put.at(-1)!] = tip === "bool" ? (inp as HTMLInputElement).checked : tip === "broj" ? Number(inp.value) || 0 : inp.value;
      if (inp.dataset.provjera === "oib") inp.classList.toggle("neispravno", !!inp.value && !provjeriOIB(inp.value));
      spremi();
    });
  });

  // stavke
  const stavkeEl = el.querySelector<HTMLElement>("#stavke")!;
  const iscrtajStavke = () => {
    stavkeEl.innerHTML = p.stavke.map((s, i) => `
      <div class="stavka" data-i="${i}">
        <textarea rows="1" data-s="opis" placeholder="Opis stavke">${esc(s.opis)}</textarea>
        <div class="stavka-brojevi">
          <label>Kol.<input data-s="kolicina" inputmode="decimal" value="${String(s.kolicina).replace(".", ",")}"></label>
          <label>Jed.<input data-s="jedinica" value="${esc(s.jedinica)}"></label>
          <label>Cijena €<input data-s="cijena" inputmode="decimal" value="${formatirajIznos(s.cijena)}"></label>
          <label>Popust %<input data-s="popust" inputmode="decimal" value="${s.popust || ""}"></label>
          <output>${formatirajIznos(iznosStavke(s))} €</output>
          <div class="stavka-alati">
            <button data-sa="gore" title="Pomakni gore" ${i === 0 ? "disabled" : ""}>↑</button>
            <button data-sa="obrisi" class="opasno" title="Obriši stavku">✕</button>
          </div>
        </div>
      </div>`).join("");
    stavkeEl.querySelectorAll<HTMLElement>(".stavka").forEach((red) => {
      const i = Number(red.dataset.i);
      red.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-s]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const k = inp.dataset.s as keyof Stavka;
          const s = p.stavke[i];
          if (k === "opis" || k === "jedinica") s[k] = inp.value;
          else s[k] = parsirajIznos(inp.value);
          red.querySelector("output")!.textContent = `${formatirajIznos(iznosStavke(s))} €`;
          spremi();
        });
      });
      red.querySelector('[data-sa="obrisi"]')!.addEventListener("click", () => {
        p.stavke.splice(i, 1);
        if (!p.stavke.length) p.stavke.push(praznaStavka());
        iscrtajStavke(); spremi();
      });
      red.querySelector('[data-sa="gore"]')!.addEventListener("click", () => {
        [p.stavke[i - 1], p.stavke[i]] = [p.stavke[i], p.stavke[i - 1]];
        iscrtajStavke(); spremi();
      });
    });
  };
  iscrtajStavke();
  el.querySelector('[data-a="dodaj"]')!.addEventListener("click", () => {
    p.stavke.push(praznaStavka()); iscrtajStavke(); spremi();
    stavkeEl.querySelector<HTMLTextAreaElement>(".stavka:last-child textarea")?.focus();
  });

  // AI
  const aiGumb = el.querySelector<HTMLButtonElement>('[data-a="ai"]')!;
  aiGumb.addEventListener("click", async () => {
    if (aiRadi) { aiRadi.abort(); return; }
    const opis = el.querySelector<HTMLTextAreaElement>("#ai-opis")!.value.trim();
    if (!opis) return obavijest("Prvo opiši što nudiš.", "greska");
    if (!postavke.ai.apiKey) return obavijest("Dodaj API ključ u Postavkama.", "greska");
    aiRadi = new AbortController();
    aiGumb.textContent = "Pišem… (klik za prekid)";
    aiGumb.classList.add("radi");
    try {
      const r = await predloziPonudu(opis, postavke.ai, postavke.izdavatelj.naziv, aiRadi.signal);
      const imaStavki = p.stavke.some((s) => s.opis.trim());
      if (imaStavki && !confirm("Zamijeniti postojeće stavke AI prijedlogom? (Odustani = dodaj ih na kraj)")) {
        p.stavke.push(...r.stavke);
      } else p.stavke = r.stavke.length ? r.stavke : [praznaStavka()];
      if (r.naslov && !p.naslov) p.naslov = r.naslov;
      if (r.uvod) p.uvod = r.uvod;
      if (r.napomene) p.napomene = r.napomene;
      spremi();
      uredivac(el, id);
      obavijest("AI je složio ponudu. Provjeri cijene prije slanja.");
    } catch (e) {
      if ((e as Error).name !== "AbortError") obavijest((e as Error).message, "greska");
    } finally {
      aiRadi = null;
      aiGumb.textContent = "Napiši s AI-jem";
      aiGumb.classList.remove("radi");
    }
  });

  // izlaz
  el.querySelector('[data-a="ispis"]')!.addEventListener("click", () => {
    const stari = document.title;
    document.title = `Ponuda ${p.broj}${p.klijent.naziv ? " - " + p.klijent.naziv : ""}`;
    window.print();
    document.title = stari;
  });
  el.querySelector('[data-a="email"]')!.addEventListener("click", async () => {
    await navigator.clipboard.writeText(tekstEmaila(p, postavke));
    obavijest("Tekst e-maila je kopiran.");
  });
  el.querySelector('[data-a="mailto"]')?.addEventListener("click", (e) => {
    e.preventDefault();
    const predmet = `Ponuda ${p.broj}${p.naslov ? " – " + p.naslov : ""}`;
    location.href = `mailto:${encodeURIComponent(p.klijent.email)}?subject=${encodeURIComponent(predmet)}&body=${encodeURIComponent(tekstEmaila(p, postavke))}`;
  });

  osvjezi();
}

/* ---------- postavke ---------- */

function postavkeEkran(el: HTMLElement) {
  const iz = postavke.izdavatelj;
  const polje = (k: string, oznaka: string, v: string, dodatno = "") =>
    `<label>${oznaka}<input data-p="${k}" value="${esc(v)}" ${dodatno}></label>`;
  el.innerHTML = `
    <div class="sredina uski">
      <h2>Postavke</h2>
      <p class="sitno">Sve se sprema samo u ovom pregledniku. Ništa ne ide na server osim AI upita, koji idu izravno OpenAI-ju ili OpenRouteru tvojim ključem.</p>
      <fieldset><legend>Tvoja tvrtka / obrt</legend>
        ${polje("izdavatelj.naziv", "Naziv", iz.naziv)}
        <div class="mreza2">
          ${polje("izdavatelj.adresa", "Adresa", iz.adresa)}
          ${polje("izdavatelj.mjesto", "Mjesto", iz.mjesto, 'placeholder="10000 Zagreb"')}
          ${polje("izdavatelj.oib", "OIB", iz.oib, 'data-provjera="oib" inputmode="numeric"')}
          ${polje("izdavatelj.iban", "IBAN", iz.iban, 'data-provjera="iban"')}
          ${polje("izdavatelj.email", "E-mail", iz.email)}
          ${polje("izdavatelj.telefon", "Telefon", iz.telefon)}
        </div>
        ${polje("izdavatelj.web", "Web", iz.web)}
        <label>Potpis (ispod ponude i u e-mailu)<textarea rows="2" data-p="izdavatelj.potpis">${esc(iz.potpis)}</textarea></label>
        <div class="logo-red">
          ${postavke.logo ? `<img src="${esc(postavke.logo)}" alt="Logo">` : ""}
          <label class="gumb">${postavke.logo ? "Promijeni logo" : "Dodaj logo"}<input type="file" accept="image/*" hidden data-a="logo"></label>
          ${postavke.logo ? `<button data-a="makni-logo">Makni logo</button>` : ""}
        </div>
      </fieldset>
      <fieldset><legend>PDV</legend>
        <label class="kvacica"><input type="checkbox" data-p="izdavatelj.uSustavuPdv" data-tip="bool" ${iz.uSustavuPdv ? "checked" : ""}> U sustavu PDV-a</label>
        <div class="mreza2">
          <label>Stopa PDV-a (%)<input type="number" data-p="izdavatelj.pdvStopa" data-tip="broj" value="${iz.pdvStopa}"></label>
          <label>Rok valjanosti ponude (dana)<input type="number" data-p="vrijediDana" data-tip="broj" value="${postavke.vrijediDana}"></label>
        </div>
        ${polje("izdavatelj.napomenaBezPdv", "Napomena kad nisi u sustavu PDV-a", iz.napomenaBezPdv)}
      </fieldset>
      <fieldset><legend>AI</legend>
        <label>API ključ (OpenAI <code>sk-…</code> ili OpenRouter <code>sk-or-…</code>)<input type="password" autocomplete="off" data-p="ai.apiKey" value="${esc(postavke.ai.apiKey)}"></label>
        <label>Model (prazno = zadani)<input data-p="ai.model" value="${esc(postavke.ai.model)}" placeholder="${ZADANI_MODEL.openrouter} / ${ZADANI_MODEL.openai}"></label>
        <label>Tvoj cjenik i pravila (AI ih koristi pri pisanju)<textarea rows="6" data-p="ai.cjenik" placeholder="Sat rada: 45 €&#10;Web stranica do 5 podstranica: od 900 €&#10;Hosting: 120 € godišnje&#10;Uvijek dodaj stavku za testiranje.">${esc(postavke.ai.cjenik)}</textarea></label>
        <p class="sitno">Kod OpenRoutera program traži pružatelje koji ne čuvaju podatke (zero data retention) i ne treniraju na njima.</p>
      </fieldset>
    </div>`;

  el.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-p]").forEach((inp) => {
    const provjeri = () => {
      const v = inp.value;
      if (inp.dataset.provjera === "oib") inp.classList.toggle("neispravno", !!v && !provjeriOIB(v));
      if (inp.dataset.provjera === "iban") inp.classList.toggle("neispravno", !!v && !provjeriIBAN(v));
    };
    provjeri();
    inp.addEventListener("input", () => {
      const put = inp.dataset.p!.split(".");
      let cilj: Record<string, unknown> = postavke as unknown as Record<string, unknown>;
      for (const k of put.slice(0, -1)) cilj = cilj[k] as Record<string, unknown>;
      const tip = inp.dataset.tip;
      cilj[put.at(-1)!] = tip === "bool" ? (inp as HTMLInputElement).checked : tip === "broj" ? Number(inp.value) || 0 : inp.value;
      provjeri();
      spremiPostavke(postavke);
    });
  });
  el.querySelector<HTMLInputElement>('[data-a="logo"]')!.addEventListener("change", (e) => {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (!f) return;
    if (f.size > 500_000) return obavijest("Logo je prevelik (najviše 500 KB).", "greska");
    const r = new FileReader();
    r.onload = () => { postavke.logo = String(r.result); spremiPostavke(postavke); iscrtaj(); };
    r.readAsDataURL(f);
  });
  el.querySelector('[data-a="makni-logo"]')?.addEventListener("click", () => { postavke.logo = ""; spremiPostavke(postavke); iscrtaj(); });
}

window.addEventListener("hashchange", () => {
  const n = izHasha();
  if (JSON.stringify(n) !== JSON.stringify(pogled)) { pogled = n; iscrtaj(); }
});
pogled = izHasha();
iscrtaj();
