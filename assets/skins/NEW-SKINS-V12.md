# Siedem nowych skinów

Cucurella, Ronaldo, Ronaldinho, Darth Vader, Luke Skywalker, Chewbacca i Han Solo. Zdjęcia użytkownika zachowano jako `reference-<id>-v12.png`. Dawne pięć skinów pozostaje dostępne. Wybór zapisuje się lokalnie i przechodzi do nowego meczu.

## Zapisane tekstury i prompty

Wbudowany **image_gen**, tryb edycji z referencją i skalibrowanym szablonem modelu. Bez zewnętrznego API/CLI.

- [Strój Cucurelli](wardrobe-spain-v12.png) i [głowa](head-views-spain-v12.png)
- [Strój Ronaldo](wardrobe-portugal-v12.png) i [głowa](head-views-portugal-v12.png)
- [Strój Ronaldinho](wardrobe-barcelona-v12.png) i [głowa](head-views-barcelona-v12.png)
- [Dokładny zestaw promptów, referencje i zapisane wyniki](new-skins-v12-prompts.json)

Generator odrzucił część pozostałych tekstur. Cztery kostiumy z Gwiezdnych wojen wykorzystują bezpośrednio zdjęcia użytkownika: projekcję twarzy i stroju oraz geometrię hełmu, peleryny, pasów i włosów. Tył strojów uzupełniają materiały tworzone przez renderer, nie skany fotograficzne. Chewbacca ma 7200 animowanych pasm futra na ciele i osobne futro głowy. Miecze Vadera i Luke’a są elementem wyglądu w menu; broń i jej działanie w meczu pozostają zgodne z mechaniką gry.

## Odbudowa

`python3 tools/add-reference-skins.py` aktualizuje katalog i miniatury. `python3 tools/embed-new-skin-assets.py` osadza referencje i ukończone atlasy w `royale-newskins.js`, dzięki czemu gra działa także przez `file://`. `python3 tools/build-portrait-heads.py` odtwarza siatki głów i ciała, w tym wariant sportowy z odsłoniętymi przedramionami i kolanami.

## Sprawdzenie

Test przeglądarkowy: `tests/royale-newskins-browser.cjs` — dwanaście przycisków wyboru, siedem nowych modeli, obracanie, zbliżenie, animowana poza, brak błędów WebGL/JavaScript, zachowanie wybranego skina w meczu i ruch klawiaturą. Podglądy zapisane w katalogu projektu jako `podglad-nowy-skin-<id>-v12.png`.
