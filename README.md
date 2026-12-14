# Ponude

**Ponude s AI-jem i uplatnicom, za hrvatske obrte, freelancere i male firme.**

Opišeš posao u jednoj rečenici, AI složi naslov, uvod, stavke i napomene, a program izračuna PDV, ispiše iznos slovima i doda **HUB-3 barkod** koji klijent skenira u aplikaciji banke i odmah plati.

- 🧠 **AI po izboru**: tvoj OpenAI (`sk-…`) ili OpenRouter (`sk-or-…`) ključ i bilo koji model
- 🏦 **Uplatnica odmah**: HUB-3 PDF417 barkod, IBAN, model HR00 i poziv na broj iz broja ponude
- 🧾 **Hrvatska pravila**: provjera OIB-a i IBAN-a, PDV 25/13/5 % ili napomena za obrte izvan sustava PDV-a, iznos slovima
- 📄 **PDF jednim klikom**: čisti A4 ispis, tekst e-maila za klijenta, `mailto:` link
- 🔒 **Bez servera**: sve ostaje u tvom pregledniku (localStorage), izvoz i uvoz kopije u JSON
- 🛡️ **Privatnost**: upiti idu izravno pružatelju; kod OpenRoutera se traže pružatelji bez zadržavanja podataka (ZDR)

## Pokretanje

```bash
npm install
npm run dev
```

Otvori `http://localhost:5173`, upiši svoje podatke i IBAN u **Postavke** i napravi prvu ponudu.

Statična verzija za hosting (GitHub Pages, Cloudflare Pages, Netlify, bilo koji server):

```bash
npm run build   # rezultat je u dist/
```

## Kako radi AI

U Postavkama upišeš API ključ i, po želji, **svoj cjenik i pravila** u slobodnom tekstu:

```
Sat rada: 45 €
Web stranica do 5 podstranica: od 900 €
Hosting: 10 € mjesečno
```

Model vraća strukturirani JSON (naslov, uvod, stavke, napomene). Iznose, PDV i ukupno računa program, ne model, pa su brojevi uvijek točni. Cijene prije slanja svejedno provjeri.

Zadani modeli: `google/gemini-3-flash-preview` (OpenRouter), `gpt-5-mini` (OpenAI). Možeš upisati bilo koji drugi model koji podržava JSON schema izlaz.

## Struktura

```
src/lib/oib.ts       provjera OIB-a (ISO 7064 MOD 11,10)
src/lib/iban.ts      provjera i formatiranje IBAN-a
src/lib/slovima.ts   iznos u eurima slovima (rod i padež)
src/lib/hub3.ts      HUB-3 podaci za 2D barkod, ISO-8859-2
src/lib/ponuda.ts    model ponude, PDV, numeracija
src/lib/ai.ts        OpenAI / OpenRouter klijent
src/prikaz.ts        A4 prikaz ponude i tekst e-maila
src/main.ts          sučelje
```

Biblioteke u `src/lib/` nemaju ovisnosti i možeš ih koristiti i u drugim projektima.

## Testovi

```bash
npm test
```

## Plan

- [ ] Više stopa PDV-a u jednoj ponudi
- [ ] Pretvaranje prihvaćene ponude u predračun
- [ ] Engleska verzija ponude
- [ ] Predlošci izgleda
- [ ] Sinkronizacija između uređaja (opcionalno, vlastiti backend)

Prijedlozi i PR-ovi su dobrodošli: otvori issue.

## Licenca

MIT
