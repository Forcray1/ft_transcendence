# Game data

## `words.txt`

French word list used to validate the words played in the game: 159,916 word forms,
including plurals, feminines and conjugated verbs, one per line.

- **Source:** [Lexique 4.00](http://www.lexique.org), by Boris New, Christophe Pallier,
  Gauvain Schalchli, Jessica Bourgin, Manuel Gimenes and contributors.
  New, B., Pallier, C., Schalchli, G., Bourgin, J. & Gimenes, M. (2026).
  *Lexique 4: a major upgrade of the « Lexique » French Lexical Database.* Behavior Research Methods.
- **License:** [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/).
  This file is a modified version of Lexique 4 and is distributed under the same license.
  The license applies to this data file only, not to the rest of the project.
- **Changes made:** only the word forms are kept (no phonology, frequencies or other columns).
  They are normalized (lowercase, accents removed, ligatures expanded), and filtered:
  letters and inner hyphens only, at least 3 letters, at least one vowel, no onomatopoeias.

To regenerate it (downloads Lexique 4, about 50 MB):

```bash
python3 scripts/build_wordlist.py
```
