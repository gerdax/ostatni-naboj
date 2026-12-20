# Han Solo — ubranie i włosy, wersja 16

Strój i włosy powstają lokalnie w rendererze. Zmiany dotyczą wyłącznie Hana. Twarz nadal korzysta z oryginalnego wycinka o rozdzielczości około 65 × 95 pikseli, więc w dużym zbliżeniu jest mniej ostra od włosów.

- Włosy mają przesunięty przedziałek, falowane warstwy i cieńsze pasma przy uszach oraz na karku. Materiał zawiera 16 wariantów brązowych pasm.
- Kamizelka korzysta z fragmentu skóry z istniejącego atlasu. Ma szwy, klapy kieszeni, tylny karczek i kieszeń na plecach. Koszula ma modelowany kołnierz i oddzielne obszary tekstury rękawów.
- Spodnie mają boczne lampasy. Cholewki butów obejmują całą łydkę. Pas, metalowe okucia, kabura i pasek udowy są osadzone na szkielecie postaci.

## Kontrola w grze

Test `tests/royale-han-browser.cjs` uruchamia lokalną grę w Chrome bez sieci. Sprawdza siedem kątów w dwóch powiększeniach, dwie fazy kroku, obsługę niedostępnych materiałów, bufory modelu i błędy WebGL oraz JavaScript. Wymaga Playwright i Chrome. Zmienna `CHROME_PATH` określa ścieżkę przeglądarki, a `HAN_OUTPUT` katalog zrzutów.

[Włosy](../../podglad-han-wlosy-v16.jpg) · [Strój](../../podglad-han-stroj-v16.jpg) · [Ruch](../../podglad-han-ruch-v16.jpg)

Porównania pokazują wcześniejszy wygląd u góry i wersję 16 u dołu.

[Porównanie włosów](../../podglad-han-porownanie-wlosy-v16.jpg) · [Porównanie ubrania](../../podglad-han-porownanie-stroj-v16.jpg)
