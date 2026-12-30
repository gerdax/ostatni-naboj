# Dźwięki kroków — 1.9.1

Efekty Foley wygenerowane narzędziem Sound na potrzeby tej gry. Bez muzyki i mowy.

Cztery podłoża: asfalt, betonowy chodnik, krótka trawa i drewniane deski.
Z oryginalnego arkusza wycięto siedem pojedynczych uderzeń butów, usunięto niskie dudnienie, wyrównano poziomy i dodano krótkie wygaszenie. Próbki mono PCM 24 kHz są osadzone w `royale-footstep-samples.js`, dzięki czemu gra działa również lokalnie bez dodatkowego pobierania audio.

Każda postać otrzymuje niezależny cykl wariantów. Bieg jest nieco mocniejszy i szybszy, a lądowanie ma dwa miękkie kontakty stóp.

Oryginał WAV i plik kontynuacji zachowano lokalnie w wyłączonym z publikacji katalogu `.sound-sources`.

## Korekta 1.9.2

Te same próbki mają teraz łagodniejsze uderzenie i dwustopniowe filtrowanie wysokich częstotliwości, dopasowane do każdego podłoża. Kroki są cichsze i nieco niższe; delikatna zmienność głośności zmniejsza powtarzalność. Lądowanie ma słabszy, późniejszy kontakt drugiej stopy.
