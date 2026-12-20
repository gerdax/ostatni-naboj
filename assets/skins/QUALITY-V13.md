# Poprawki jakości nowych skinów — v13

Wdrożone poprawki:

- Cucurella, Ronaldo i Ronaldinho: osobny, stabilny portret z przedniej części dokładnego atlasu głowy. W centrum twarzy zdjęcie profilowe nie miesza się już z ujęciem z przodu.
- Cucurella i Ronaldinho: drobniejsze, zwężające się pasma, gładkie normalne i fotograficzny kolor włosów. Luke i Han: tekstura włosów zamiast jednolitej ciemnej nakładki.
- Luke: [nowy atlas stroju](wardrobe-luke-v13.png), w porównywalnej rozdzielczości i tym samym układzie co atlas Eminema; szwy, tkanina, rękawica, pas i wysokie buty.
- Han: dokładniejsza projekcja twarzy z oficjalnej fotografii; twarz ma około 190 × 205 pikseli natywnego materiału zamiast około 50 × 60 pikseli poprzedniej referencji.
- Chewbacca: poprawione współrzędne projekcji twarzy, fotograficzna faktura futra ze zdjęcia użytkownika oraz 12000 cieńszych pasm animowanych z ciałem.
- Vader: gładka kopuła hełmu i odbicia otoczenia zamiast jednolitej matowej powierzchni.

## Zapisane materiały

Wbudowany **image_gen**, tryb edycji z referencją i układem istniejącej tekstury. [Dokładne prompty i wyniki prób](quality-v13-prompts.json). Ukończony wynik zapisano jako `assets/skins/wardrobe-luke-v13.png` i osadzono w `royale-newskins.js`.

Oficjalne zdjęcie Hana: [StarWars.com — Han Solo](https://www.starwars.com/databank/han-solo), [plik źródłowy](https://lumiere-a.akamaihd.net/v1/images/han-solo-main_a4c8ff79.jpeg). Lokalnie: `han-official-reference-v13.jpg`. Prawa do fotografii pozostają przy właścicielach; nie jest to materiał CC0. Fotografia Chewbacci z Databank była sprawdzana, lecz w skórce nadal wykorzystano referencję użytkownika.

## Ograniczenie

Generator ponownie odrzucił osobne atlasy głów Hana, Luke’a, Vadera i Chewbacci oraz trzy pozostałe stroje. Nie wszystkie nowe postacie mają więc pełne fotograficzne profile o jakości wcześniejszych czterech skinów. Poprawki materiałów, geometrii i mapowania zostały wdrożone mimo tego ograniczenia. Nie używano alternatywnego API ani CLI; taki tryb wymaga osobnego polecenia i zmiennej `OPENAI_API_KEY`.

## Kontrole

`tests/royale-skin-quality-browser.cjs`: obejrzano pełne postacie i siedem zbliżeń twarzy; sprawdzono obrót, pozę ruchu, zachowanie wybranego skina po otwarciu gry i ruch klawiaturą, bez błędów WebGL/JavaScript. Przeszły też testy geometrii, portretów, zapisanych atlasów oraz mechaniki gry. Podglądy: `podglad-jakosc-skin-<id>-v13.png` i `podglad-jakosc-twarz-<id>-v13.png`.
