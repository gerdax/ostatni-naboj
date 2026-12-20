# Spójność nowych skinów — v14

Prace nad modelami i skinami w tej wersji prowadził agent **GPT-6.3 Astra**, zgodnie z poleceniem użytkownika. Preferencję zapisano w projektowym `AGENTS.md`.

## Portrety wykonane metodą wcześniejszych postaci

[Atlas twarzy Cucurelli, Ronaldo, Ronaldinho i Luke’a](faces-players-v14.png) powstał wbudowanym **image_gen**, z referencjami użytkownika, w układzie takim jak wcześniejszy `faces-realistic-v2.png`. Ma 1254 × 1254 piksele i cztery komórki po 627 × 627 pikseli. Zapisany plik jest osadzony w `royale-newskins.js`, więc działa również lokalne otwieranie gry przez `file://`.

[Dokładne prompty, referencje oraz wyniki prób](v14-prompts.json). Pozostałe próby wygenerowania materiałów Hana, Vadera i Chewbacci zostały odrzucone przez narzędzie; nie używano alternatywnego API ani CLI.

## Dopasowanie modeli

Nowe portrety mają skalibrowane współrzędne oczu, nosa i ust. Usunięto nakładanie się dwóch kompletów brwi i poprawiono przejście między twarzą a skroniami. Włosy Luke’a i Hana przylegają do czaszki; loki Cucurelli i kucyk Ronaldinho mają poprawione mocowanie i materiały. Strój Hana wykorzystuje tkaniny i szczegóły z istniejących materiałów gry zamiast rozciągniętego zdjęcia tułowia.

Han nadal korzysta z frontalnego zdjęcia o znacznie niższej rozdzielczości niż wygenerowane portrety. W dużym zbliżeniu jego twarz pozostaje mniej ostra. Nie należy traktować tego pliku jako deklaracji identycznej szczegółowości wszystkich siedmiu postaci.

## Podglądy w grze

- [Cucurella](../../podglad-spojne-twarz-spain-v14.png)
- [Ronaldo](../../podglad-spojne-twarz-portugal-v14.png)
- [Ronaldinho](../../podglad-spojne-twarz-barcelona-v14.png)
- [Luke](../../podglad-spojne-twarz-luke-v14.png)
- [Han](../../podglad-spojne-twarz-han-v14.png)
- [Vader](../../podglad-spojne-twarz-vader-v14.png)
- [Chewbacca](../../podglad-spojne-twarz-chewbacca-v14.png)

## Końcowa weryfikacja

Przeszło dziewięć testów jednostkowych, w tym `royale-portrait-registration.test.cjs` (osadzenie atlasu, zgodność oczu i ust, niezmienione UV czterech wcześniejszych twarzy), oraz test Chrome `royale-consistent-skins-browser.cjs`. Sprawdzono 12 kart, zapisany wybór, obrót, pozę i ruch postaci, brak błędów WebGL/JavaScript. Obejrzano wszystkie siedem sylwetek i twarzy, profile, ujęcia skośne i tył głowy.

Vader otrzymał modelowane płyty maski po obu stronach oraz osadzone soczewki. Chewbacca korzysta z dwóch próbek rzeczywistego futra referencji i zakrzywionych pasm brody. Najsłabszym punktem pozostaje Han: frontalna twarz w referencji ma około 65 × 95 pikseli; w zbliżeniu jest mniej ostra, a z boku widać przejście przy żuchwie. Luke i Han zachowują uproszczone profile uszu. Nie powstały nowe generowane atlasy dla Hana, Vadera ani Chewbacci.

[Zestaw końcowych zbliżeń](../../podglad-spojne-zestaw-v14.jpg) · [Zestaw sylwetek](../../podglad-spojne-sylwetki-v14.jpg)
