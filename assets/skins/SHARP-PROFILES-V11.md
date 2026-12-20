# Ostrzejsze profile postaci — v11

Bok głowy korzysta teraz z osobnej tekstury profilu, zamiast rozciągniętego fragmentu atlasu całego ubrania. Cztery widoki głowy (przód, oba profile, tył) są dobierane według kierunku powierzchni modelu. Zachowano dotychczasowe rysy przedniej części twarzy. Podgląd postaci używa pełnej rozdzielczości ekranu do DPR 2, niezależnie od adaptacyjnej jakości rozgrywki.

## Zapisane tekstury

Wygenerowane wbudowanym `image_gen` w trybie edycji z fotografią referencyjną użytkownika i skalibrowanym szablonem głowy. Każdy atlas ma 1254 × 1254 piksele.

- [Snoop Dogg](head-views-snoop-v11.png)
- [Dr. Dre](head-views-dre-v11.png)
- [Eminem](head-views-eminem-v11.png)
- [The Weeknd](head-views-weeknd-v11.png)
- [Dokładne prompty i referencje](head-views-v11-prompts.json)

Wersja do lokalnego otwierania przez file:// jest osadzona bezstratnie w `royale-headviews.js`. Odbudowa: `python3 tools/embed-head-views.py`. Szablony geometrii odtwarza `tools/render-head-guides.py` uruchamiany przez Blender.

## Weryfikacja

Porównano ten sam profil The Weeknd przed zmianą i po niej, sprawdzono oba profile wszystkich czterech skinów oraz rozdzielczość Retina przy obniżonej jakości rozgrywki. Brak błędów WebGL i JavaScript. Testy danych głów, geometrii postaci, portretów i mechaniki gry przeszły.

- `tests/royale-profile-sharpness-browser.cjs`
- `tests/royale-headviews.test.cjs`
- `tests/royale-human.test.cjs`
- `tests/royale-portraits.test.cjs`
- `tests/royale-core.test.cjs`
