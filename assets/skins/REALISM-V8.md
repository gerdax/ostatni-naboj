# Twarze i stroje — wersja 8

Zmiany dotyczą modeli Snoop Dogga, Dr. Dre, Eminema i The Weeknda w lokalnej grze.

## Modele i renderowanie

- Anatomiczne siatki głów z nosami, ustami, powiekami i uszami oraz osobnymi proporcjami szczęki i policzków.
- Dopasowanie zdjęć tekstur twarzy do oczu, nosa i ust przez osobne punkty projekcji.
- Tekstury całych strojów z przodu i tyłu, przenoszone razem z animacją szkieletu.
- Dopasowane kołnierze, kieszenie, zamki, hafty, klapy, łańcuchy i materiał spodni.
- Osobne materiały włosów i czapki; cienkie oprawki okularów i przyciemniane szkła.
- Przycisk „ZBLIŻ TWARZ” w podglądzie skina.

## Zapisane materiały

Wszystkie poniższe tekstury przygotowano wbudowanym narzędziem **image_gen**, na podstawie zachowanych zdjęć użytkownika i ortograficznych szablonów rzeczywistych siatek gry. Są to generowane tekstury o fotograficznym stylu.

- [Strój Snoop Dogga](/Users/karol/Documents/ChatGPT/klaun%202/assets/skins/wardrobe-snoop-v8.png)
- [Strój Dr. Dre](/Users/karol/Documents/ChatGPT/klaun%202/assets/skins/wardrobe-dre-v8.png)
- [Strój Eminema](/Users/karol/Documents/ChatGPT/klaun%202/assets/skins/wardrobe-eminem-v8.png)
- [Strój The Weeknda](/Users/karol/Documents/ChatGPT/klaun%202/assets/skins/wardrobe-weeknd-v8.png)
- [Materiały włosów i czapki](/Users/karol/Documents/ChatGPT/klaun%202/assets/skins/hair-materials-v8.png)
- [Pełne prompty czterech strojów wraz z referencjami](/Users/karol/Documents/ChatGPT/klaun%202/assets/skins/wardrobe-v8-prompts.json)
- [Pełny prompt materiałów włosów](/Users/karol/Documents/ChatGPT/klaun%202/assets/skins/hair-v8-prompt.json)

Wcześniejszy atlas `faces-realistic-v2.png` jest używany na nowych anatomicznych siatkach głów. Oryginalne zdjęcia referencyjne zachowano bez zmian.

## Odtworzenie zasobów

`python3 tools/build-portrait-heads.py` buduje ciało i osobne głowy z zapisanych źródeł MakeHuman (CC0; szczegóły w `assets/characters/SOURCE.md`).

`python3 tools/embed-wardrobe-assets.py` osadza tekstury w `royale-wardrobe.js`, aby gra działała z lokalnego pliku bez serwera i żądań sieciowych.

`tools/render-skin-templates.py` tworzy ortograficzne szablony w Blenderze; Blender nie jest potrzebny podczas gry.

## Sprawdzenie

Testy geometrii i tekstur: `tests/royale-human.test.cjs`, `tests/royale-portraits.test.cjs`.

Test zbliżeń rzeczywistego renderera WebGL: `tests/royale-portraits-browser.cjs`.

Test wyboru skinów, obrotu, zbliżenia, zapisu i restartu: `tests/royale-skins-browser.cjs`.

## Korekta po obejrzeniu profilu postaci — 2026-12-16

Wersja 10 łączy powierzchnie ubrania w jeden przebieg renderowania, uzgadnia pozycje i normalne na granicy głowy oraz szyi i domyka okolice kostek. Brzegi atlasów dostają odbite fragmenty materiału, aby na bokach nie pojawiało się szare tło ani rozciągnięte pasy. Oryginalne obrazy pozostają bez zmian.

Okulary mają zaokrąglone, domknięte oprawki, wypukłe przyciemniane szkła, łukowy mostek i zauszniki. Włosy Weeknda zawierają 1800 osobno zakrzywionych pasm na nieregularnej powierzchni. Podgląd po zakończeniu meczu pomija ślady pocisków, ścianę burzy i filtry obrażeń.

Kontrola obejmuje widok z przodu, z boku i z tyłu, zgodność łączenia szyi, przetwarzanie brzegów tekstur oraz rzeczywisty ekran po przegranym meczu.
