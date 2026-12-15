# Lyssti

**Lyssti** er et åbent, legende og musikalsk opdagelsesspil bygget med React, TypeScript, Tailwind CSS og Web Audio API. Uden synlige tal, pointtavler eller facitliste udforsker spilleren mønstre, rytmer, farver, former og skjulte logiske regler ved at lede lysende gnister gennem stenbrikker mod klingende lanterner.

## Indhold i spillet

### Tre introduktionsbaner
- **Bane 1 · Første akkord** — Lær at dreje og placere *Vendesten* mod et farvet mål.
- **Bane 2 · Farver & porte** — Sorter forskellige former og farver med en *Farveport* til hvert sit mål.
- **Bane 3 · Samklang i mol** — Få to stier til at mødes samtidig i en *Resonanssten*, så den spiller en mol-akkord og tænder målet.

### Åbne haver og Fri sandkasse
- **Skiftende takter**, **Forgrening**, **Vinden vælger**, **Fem stemmer** og **Fri sandkasse** (hvor man frit kan placere kilder, åbne og farvede lanterner, mursten samt alle syv stenbrikker).

### Fem geometriske figurer og akkorder
| Farve | Figur | Dur-akkord (Lanterne) | Mol-akkord (Resonans) |
| :--- | :--- | :--- | :--- |
| **Rav** | Cirkel (`●`) | C-dur | C-mol |
| **Hav** | Trekant (`▲`) | F-dur | F-mol |
| **Løv** | Rombe (`◆`) | G-dur | G-mol |
| **Koral** | Kvadrat (`■`) | D-dur | D-mol |
| **Ametyst** | Sekskant (`⬡`) | A-dur | A-mol |

## Styring
- **Venstreklik på tomt felt**: Placer den valgte sten.
- **Venstreklik på eksisterende sten**: Drej retning eller skift farve/form.
- **Højreklik** (eller brug *Fjern*): Fjern en placeret sten.
- **Mellemrum**: Afspil / Pause.
- **`R`**: Drej den valgte sten i værktøjslinjen.

## Kør lokalt

Kræver [Node.js](https://nodejs.org/) (version 20 eller nyere).

```bash
npm install
npm run dev
```

Åbn derefter [http://localhost:3000](http://localhost:3000) i browseren.

Byg til produktion:

```bash
npm run build
npm run preview
```

## Udgiv gratis på GitHub Pages

Projektet indeholder allerede en færdig opsætning til automatisk udgivelse på GitHub Pages (`.github/workflows/deploy.yml`) og bruger relativ sti (`base: './'`), så det virker under ethvert repository-navn.

1. Opret et nyt repository på [GitHub](https://github.com/new) (f.eks. `lyssti`).
2. Upload eller push projektfilerne til branchen `main`:
   ```bash
   git init
   git add .
   git commit -m "Første udgivelse af Lyssti"
   git branch -M main
   git remote add origin https://github.com/<dit-brugernavn>/lyssti.git
   git push -u origin main
   ```
3. Gå til **Settings → Pages** i dit GitHub-repository og vælg **Source: GitHub Actions**.
4. Efter ca. 1 minut er spillet live på `https://<dit-brugernavn>.github.io/lyssti/`.

## Licens

Udgivet under [MIT-licensen](./LICENSE).
