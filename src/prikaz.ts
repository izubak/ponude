import { pdf417, drawingSVG } from "bwip-js/browser";
import type { Ponuda } from "./lib/ponuda";
import { zbroji, dodajDane, formatirajDatum } from "./lib/ponuda";
import { formatirajIznos } from "./lib/iznos";
import { iznosSlovima } from "./lib/slovima";
import { formatirajIBAN, provjeriIBAN } from "./lib/iban";
import { hub3Tekst, uLatin2, pozivIzBroja } from "./lib/hub3";
import type { Postavke } from "./store";

export function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]!);
}

const nl = (s: string) => esc(s).replace(/\n/g, "<br>");

export function podaciUplate(p: Ponuda, post: Postavke) {
  const iz = post.izdavatelj;
  const z = zbroji(p.stavke, iz);
  return {
    iznos: z.ukupno,
    platitelj: { naziv: p.klijent.naziv, adresa: p.klijent.adresa, mjesto: p.klijent.mjesto },
    primatelj: { naziv: iz.naziv, adresa: iz.adresa, mjesto: iz.mjesto },
    iban: iz.iban,
    model: "HR00",
    pozivNaBroj: pozivIzBroja(p.broj),
    sifraNamjene: "OTHR",
    opis: `Ponuda ${p.broj}`,
  };
}

function barkod(p: Ponuda, post: Postavke): string {
  try {
    const tekst = uLatin2(hub3Tekst(podaciUplate(p, post)));
    return pdf417({ bcid: "pdf417", text: tekst, columns: 9, eclevel: 4, scaleX: 1, scaleY: 1, rowmult: 3 } as never, drawingSVG());
  } catch (e) {
    return `<div class="greska">Barkod nije moguće izraditi: ${esc((e as Error).message)}</div>`;
  }
}

/** HTML ponude za A4 (pregled i ispis). */
export function prikaziPonudu(p: Ponuda, post: Postavke): string {
  const iz = post.izdavatelj;
  const z = zbroji(p.stavke, iz);
  const vrijediDo = formatirajDatum(dodajDane(p.datum, p.vrijediDana));
  const imaPopust = p.stavke.some((s) => s.popust);
  const ibanOk = provjeriIBAN(iz.iban);

  const redovi = p.stavke.filter((s) => s.opis.trim()).map((s, i) => `
    <tr>
      <td class="rb">${i + 1}.</td>
      <td>${nl(s.opis)}</td>
      <td class="br">${esc(String(s.kolicina).replace(".", ","))} ${esc(s.jedinica)}</td>
      <td class="br">${formatirajIznos(s.cijena)}</td>
      ${imaPopust ? `<td class="br">${s.popust ? esc(s.popust) + " %" : ""}</td>` : ""}
      <td class="br">${formatirajIznos(z.stavke[p.stavke.indexOf(s)])}</td>
    </tr>`).join("");

  const uplata = p.uplatnica && ibanOk && z.ukupno > 0 ? `
    <section class="uplata">
      <div class="uplata-podaci">
        <h3>Podaci za plaćanje</h3>
        <dl>
          <dt>Primatelj</dt><dd>${esc(iz.naziv)}</dd>
          <dt>IBAN</dt><dd class="mono">${esc(formatirajIBAN(iz.iban))}</dd>
          <dt>Model i poziv na broj</dt><dd class="mono">HR00 ${esc(pozivIzBroja(p.broj))}</dd>
          <dt>Opis plaćanja</dt><dd>Ponuda ${esc(p.broj)}</dd>
          <dt>Iznos</dt><dd><strong>${formatirajIznos(z.ukupno)} EUR</strong></dd>
        </dl>
      </div>
      <figure class="barkod">${barkod(p, post)}<figcaption>Skenirajte u aplikaciji banke</figcaption></figure>
    </section>` : "";

  return `
  <article class="papir">
    <header class="zaglavlje">
      <div class="izdavatelj">
        ${post.logo ? `<img class="logo" src="${esc(post.logo)}" alt="">` : `<div class="ime">${esc(iz.naziv)}</div>`}
        <div class="sitno">
          ${post.logo ? `<strong>${esc(iz.naziv)}</strong><br>` : ""}
          ${esc(iz.adresa)}${iz.mjesto ? ", " + esc(iz.mjesto) : ""}<br>
          ${iz.oib ? "OIB: " + esc(iz.oib) + "<br>" : ""}
          ${[iz.email, iz.telefon, iz.web].filter(Boolean).map(esc).join(" · ")}
        </div>
      </div>
      <div class="dokument">
        <div class="vrsta">Ponuda</div>
        <div class="broj">br. ${esc(p.broj)}</div>
        <div class="sitno">Datum: ${formatirajDatum(p.datum)}<br>Vrijedi do: ${vrijediDo}</div>
      </div>
    </header>

    <section class="klijent">
      <div class="oznaka">Za</div>
      <strong>${esc(p.klijent.naziv) || "<span class='prazno'>Naziv klijenta</span>"}</strong><br>
      ${esc(p.klijent.adresa)}${p.klijent.mjesto ? ", " + esc(p.klijent.mjesto) : ""}
      ${p.klijent.oib ? "<br>OIB: " + esc(p.klijent.oib) : ""}
    </section>

    ${p.naslov ? `<h1>${esc(p.naslov)}</h1>` : ""}
    ${p.uvod ? `<p class="uvod">${nl(p.uvod)}</p>` : ""}

    <table class="stavke">
      <thead><tr>
        <th class="rb">#</th><th>Opis</th><th class="br">Količina</th><th class="br">Cijena €</th>
        ${imaPopust ? `<th class="br">Popust</th>` : ""}<th class="br">Iznos €</th>
      </tr></thead>
      <tbody>${redovi || `<tr><td colspan="6" class="prazno">Dodaj stavke…</td></tr>`}</tbody>
    </table>

    <table class="zbroj">
      ${iz.uSustavuPdv ? `
        <tr><td>Osnovica</td><td>${formatirajIznos(z.osnovica)} €</td></tr>
        <tr><td>PDV ${esc(iz.pdvStopa)} %</td><td>${formatirajIznos(z.pdv)} €</td></tr>` : ""}
      <tr class="ukupno"><td>Ukupno</td><td>${formatirajIznos(z.ukupno)} €</td></tr>
    </table>
    <p class="slovima">Slovima: ${esc(iznosSlovima(z.ukupno))}</p>
    ${!iz.uSustavuPdv && iz.napomenaBezPdv ? `<p class="sitno">${esc(iz.napomenaBezPdv)}</p>` : ""}

    ${p.napomene ? `<section class="napomene"><h3>Napomene</h3><p>${nl(p.napomene)}</p></section>` : ""}

    ${uplata}

    <footer class="potpis">
      ${iz.potpis ? `<div>${nl(iz.potpis)}</div>` : ""}
    </footer>
  </article>`;
}

export function tekstEmaila(p: Ponuda, post: Postavke): string {
  const iz = post.izdavatelj;
  const z = zbroji(p.stavke, iz);
  const linije = [
    "Poštovani,",
    "",
    `u privitku Vam šaljem ponudu br. ${p.broj}${p.naslov ? ` (${p.naslov})` : ""}.`,
    `Ukupan iznos ponude je ${formatirajIznos(z.ukupno)} EUR, a ponuda vrijedi do ${formatirajDatum(dodajDane(p.datum, p.vrijediDana))}.`,
  ];
  if (p.uplatnica && provjeriIBAN(iz.iban)) {
    linije.push(
      "",
      "Ako prihvaćate ponudu, uplatu možete izvršiti skeniranjem barkoda na ponudi ili prema podacima:",
      `IBAN: ${formatirajIBAN(iz.iban)}`,
      `Model i poziv na broj: HR00 ${pozivIzBroja(p.broj)}`,
      `Opis: Ponuda ${p.broj}`,
    );
  }
  linije.push("", "Za sva pitanja stojim na raspolaganju.", "", "Lijep pozdrav,", iz.potpis || iz.naziv);
  return linije.join("\n");
}
