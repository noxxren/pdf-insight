# pi-002: Wgrywanie i odczyt PDF

**Obszar:** pdf · **Wymagania:** F-01, F-02 · **Stan:** w toku

## Cel

Użytkownik wgrywa PDF i widzi jego tekst oraz strony, których nie dało się odczytać. Plik nie opuszcza przeglądarki.

## Jak działa

1. Użytkownik przeciąga plik albo wybiera go przyciskiem.
2. Aplikacja sprawdza plik: jeden, niepusty, do 10 MB, z podpisem `%PDF-` na początku.
3. pdf.js czyta tekst strona po stronie.
4. Ekran pokazuje nazwę, liczbę stron, ostrzeżenie o stronach bez tekstu i zwinięty podgląd.

Stany ekranu: pusty → czytanie → dokument albo błąd. Po błędzie można od razu wybrać inny plik.

## Błędy

| Kod | Kiedy |
|---|---|
| `TOO_MANY_FILES` | Upuszczono kilka plików naraz |
| `EMPTY_FILE` | Plik ma 0 bajtów |
| `FILE_TOO_LARGE` | Plik ma ponad 10 MB |
| `NOT_PDF` | Brak podpisu PDF, niezależnie od rozszerzenia |
| `PASSWORD_PROTECTED` | Otwarcie wymaga hasła |
| `DAMAGED_PDF` | pdf.js nie potrafi otworzyć pliku |
| `NO_TEXT` | Żadna strona nie ma tekstu |
| `READ_FAILED` | Każdy inny problem |

## Pliki

| Plik | Rola |
|---|---|
| `web/src/lib/errors.ts` | Kody błędów i polskie komunikaty |
| `web/src/lib/validateFile.ts` | Kontrola pliku przed odczytem |
| `web/src/lib/readPdf.ts` | Odczyt tekstu, jedyne miejsce z pdf.js |
| `web/src/components/Dropzone.tsx` | Przeciąganie i wybór pliku |
| `web/src/components/DocumentPreview.tsx` | Wynik odczytu |
| `web/src/App.tsx` | Stan ekranu |

## Decyzje

| Decyzja | Dlaczego | Odrzucone |
|---|---|---|
| Odczyt w przeglądarce | Mniej danych do wysłania, mało pracy dla Workera | Wysyłanie całego pliku |
| Sprawdzanie początku pliku | Rozszerzenie i typ MIME łatwo podać fałszywie | Samo rozszerzenie |
| pdf.js ładowany po wybraniu pliku | Strona startuje szybciej | Import od razu |
| Wersja `legacy` pdf.js | Działa też w starszych przeglądarkach | Wersja tylko dla najnowszych |
| Strony bez tekstu pokazane wprost | Użytkownik wie, czego brakuje w analizie | Ciche pominięcie |

## Gotowe, gdy

- [x] Testowa umowa pokazuje 12 stron i ostrzeżenie o stronie 11
- [x] Każdy błąd daje czytelny komunikat
- [x] Działa z klawiatury i przy szerokości 360 px
- [ ] Działa na publicznym demo

## Ograniczenia

- Skany nie są odczytywane. Obsługa jest planowana w etapie 5 (F-10).
- Tekst ukryty w PDF też jest odczytywany. Analiza AI musi traktować go jako dane (pi-003).
- Dokumenty chińskie, japońskie i koreańskie mogą wymagać dodatkowych tablic znaków, których nie dołączamy.
