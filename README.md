# Guitare & Musique

Site statique (HTML, CSS, JavaScript pur) pour apprendre la guitare et la théorie musicale.
Il fonctionne sur PC et sur téléphone, et peut s'installer comme une application (PWA, utilisable hors ligne).

## Contenu de la V1

| Module | Ce qu'il fait |
|---|---|
| Parcours | 12 leçons courtes (théorie + exercice), progression enregistrée |
| Tablature | Case → note, note → case, riffs de 4 notes |
| Oreille | Intervalles, types d'accords, degrés (I, IV, V, vi…) |
| Progressions | Champ harmonique, 14 progressions, saisie libre en chiffres romains, lecture audio en boucle |
| Manche | Explorateur (notes, gammes, arpèges) + quiz (trouver, toutes les positions, nommer) |
| Réglages | Do Ré Mi / C D E, thème, son (nylon, acier, électrique), volume, gaucher, export / import |

Le son est synthétisé par le navigateur (corde pincée, algorithme Karplus-Strong) : aucun fichier audio.

## Mise en ligne sur GitHub Pages

1. Crée un compte sur <https://github.com> si besoin.
2. Clique sur **New repository**, donne-lui un nom (ex. `guitare`), laisse-le **Public**, puis **Create repository**.
3. Sur la page du dépôt, clique sur **uploading an existing file**.
4. Glisse **le contenu** du dossier `guitare-app` (les fichiers `index.html`, `sw.js`, `manifest.json`, `.nojekyll` et les dossiers `css`, `js`, `data`, `icons`), pas le dossier lui-même. Le fichier `.nojekyll` est caché sous Windows : active l'affichage des fichiers cachés. Il n'est pas obligatoire.
5. Clique sur **Commit changes**.
6. Va dans **Settings → Pages**. Dans **Build and deployment**, choisis **Source : Deploy from a branch**, branche **main**, dossier **/ (root)**, puis **Save**.
7. Après une ou deux minutes, le site est disponible à l'adresse `https://<ton-pseudo>.github.io/guitare/`.

### Installer sur le téléphone

- **Android (Chrome)** : ouvre le site, menu ⋮ → **Installer l'application** (ou « Ajouter à l'écran d'accueil »).
- **iPhone (Safari)** : bouton Partager → **Sur l'écran d'accueil**.
- Sur iPhone, si aucun son ne sort, vérifie que le mode silencieux est désactivé.

## Tester en local sur le PC

Les leçons sont chargées depuis `data/*.json`. Le navigateur bloque ce chargement si tu ouvres `index.html` en double-cliquant.
Lance plutôt un petit serveur dans le dossier :

```powershell
cd chemin\vers\guitare-app
python -m http.server 8000
```

Puis ouvre <http://localhost:8000>. L'extension **Live Server** de VS Code fonctionne aussi.

## Passer sa progression du PC au téléphone

La progression est enregistrée dans chaque navigateur séparément. Pour la transférer :

1. Sur l'appareil de départ : **Réglages → Exporter ma progression** (fichier `guitare-progression.json`) ou **Copier le code**.
2. Envoie le fichier ou le code sur l'autre appareil (OneDrive, mail, etc.).
3. Sur l'autre appareil : **Réglages → Importer un fichier** ou colle le code puis **Importer le code collé**.

L'import **remplace** la progression de l'appareil : exporte toujours depuis l'appareil le plus à jour.

## Ajouter du contenu

### Une progression (`data/progressions.json`)

```json
{ "id": "ma-progression", "name": "I – iii – IV – V", "degrees": "I iii IV V", "beatsPerChord": 4, "styles": "pop", "description": "Texte libre." }
```

Notation des degrés, toujours comptés depuis la tonique choisie :

- Majuscule = majeur (`I`, `IV`), minuscule = mineur (`ii`, `vi`)
- Suffixes : `7`, `maj7`, `°`, `ø7`, `sus2`, `sus4`, `+`
- Altération devant : `bVII`, `bVI`, `#iv°`
- Durée personnalisée en temps : `I:8`

### Une leçon (`data/lessons.json`)

```json
{
  "id": "identifiant-unique",
  "title": "13. Titre",
  "summary": "Résumé affiché dans la liste.",
  "content": ["<p>Paragraphe 1</p>", "<p>Paragraphe 2</p>"],
  "exercise": { "type": "tab", "instructions": "Consigne.", "config": { "mode": "tab2note", "strings": [0,1,2], "minFret": 0, "maxFret": 5, "naturalsOnly": true }, "goal": 10 }
}
```

Types d'exercice et options `config` :

| `type` | Options |
|---|---|
| `tab` | `mode` : `tab2note`, `note2tab`, `riff` · `strings` (0 = 6e corde Mi grave … 5 = 1re corde Mi aigu) · `minFret`, `maxFret` · `naturalsOnly` |
| `ear` | `mode` : `intervals` (`intervals` en demi-tons, `direction` : `up`, `down`, `harm`, `random`) · `chords` (`chords` : `maj`, `min`, `dim`, `aug`, `sus2`, `sus4`, `dom7`, `maj7`, `min7`, `m7b5`) · `degrees` (`degrees` : `["I","IV","V","vi"]`, `cadence`) |
| `manche` | `view` : `quiz` (`mode` : `find`, `all`, `name` + options comme `tab`) ou `explorer` (`display` : `all`, `naturals`, `scale`, `chord` · `root` 0 = Do … 11 = Si · `scale` · `chord` · `labels` : `notes` ou `degrees`) |
| `progression` | `tonic` (0 à 11), `mode`, `progression` (id), `tempo`, `pattern` : `block`, `strum`, `arp` |

`goal` = nombre de bonnes réponses pour valider la leçon. Sans `goal`, un bouton « J'ai terminé » s'affiche.

Gammes disponibles : `major`, `minor`, `harmMinor`, `pentaMaj`, `pentaMin`, `blues`, `dorian`, `phrygian`, `lydian`, `mixolydian`, `locrian`.

## Mises à jour et cache hors ligne

Le site est mis en cache pour fonctionner hors ligne. Après une modification sur GitHub, la nouvelle version s'affiche au **deuxième** chargement.
Si tu ajoutes un nouveau fichier, ajoute-le aussi dans la liste `FILES` de `sw.js` et change `CACHE_VERSION` (ex. `guitare-v2`).

## Structure

```
index.html          page unique
manifest.json       PWA
sw.js               cache hors ligne
css/style.css
js/theory.js        notes, intervalles, gammes, accords, positions d'accords
js/storage.js       sauvegarde locale, export / import
js/audio.js         son de corde pincée
js/ui.js            composants d'interface
js/fretboard.js     manche SVG
js/tab-quiz.js      module tablature
js/ear-training.js  module oreille
js/progressions.js  module progressions
js/manche.js        module manche
js/lessons.js       parcours guidé
js/app.js           navigation, accueil, réglages
data/lessons.json
data/progressions.json
icons/
```
