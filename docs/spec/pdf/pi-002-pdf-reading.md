# pi-002: Wgrywanie i odczyt PDF

**Obszar:** pdf · **Wymagania:** F-01, F-02 · **Stan:** gotowe

## Cel

Użytkownik wgrywa PDF i widzi jego tekst oraz strony, których nie dało się odczytać. Plik nie opuszcza przeglądarki.

## Jak działa

1. Użytkownik przeciąga plik albo wybiera go przyciskiem.
2. Aplikacja sprawdza plik: jeden, niepusty, do 10 MB, z podpisem `%PDF-` na początku.
3. pdf.js czyta tekst strona po stronie.
4. Wynik jest w trzech kafelkach: tytuł (nazwa pliku i liczba stron), zwijane sekcje „Ostrzeżenia (n)” i „Błędy (n)” z liczbą wykrytych problemów w nawiasie oraz treść dokumentu. Sekcja z wykrytymi problemami jest rozwinięta, a pusta zwinięta.
5. W tle (pi-003) przeglądarka rysuje strony i sprawdza, czy pod tekstem jest widoczny kontrast. Strony z tekstem niewidocznym dla człowieka dostają osobne ostrzeżenie, gdy sprawdzanie się skończy.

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
| `web/src/lib/readPdf.ts` | Odczyt tekstu i sprawdzanie ukrytego tekstu w tle, jedyne miejsce z pdf.js |
| `web/src/lib/hiddenText.ts` | Wykrywanie tekstu niewidocznego dla człowieka (pi-003) |
| `web/src/components/Dropzone.tsx` | Przeciąganie i wybór pliku |
| `web/src/components/ResultScreen.tsx` | Ekran po wgraniu pliku (od pi-004; wcześniej `DocumentPreview`) |
| `web/src/components/Findings.tsx` | Zwijana lista ostrzeżeń lub błędów z licznikiem |
| `web/src/components/PageText.tsx` | Strona jako nagłówki, akapity, listy i tabele |
| `web/src/lib/layout.ts` | Dzieli tekst z pdf.js na akapity, nagłówki, listy i tabele (pi-003) |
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
- [x] Działa na publicznym demo

## Czytelny tekst

Przeglądarka nie pokazuje tekstu linia po linii, tylko dzieli go według położenia na stronie, które podaje pdf.js (`web/src/lib/layout.ts`):

- **Akapity:** nowa linia należy do tego samego akapitu, dopóki nie ma większego odstępu, a poprzednia linia nie kończy się daleko przed prawym marginesem. Słowa podzielone łącznikiem na końcu linii są sklejane.
- **Nagłówki:** linie od `§`, od słów „Załącznik”, „Rozdział” i „Część”, napisane wielkimi literami albo większą czcionką.
- **Listy:** linie od `1.`, `a)`, `-` lub `•`.
- **Tabele:** kolejne linie z kilkoma kolumnami. Zawinięty tekst komórki (linia od małej litery pod komórką) wraca do niej, a liczby są wyrównane do prawej. Pierwszy wiersz bez cyfr jest nagłówkiem.
- **Nagłówek i stopka strony** są przyciemnione, bo powtarzają się na każdej stronie.
- Do analizy AI nadal trafia zwykły tekst, a nie ten podział.

Układ treści ma maksymalnie 72 rem szerokości, pole wgrywania mieści się w jednym wierszu, a tabele przewijają się w bok także z klawiatury.

## Wygląd i motyw

- Tło strony jest szare, a kafelki (pole wgrywania i trzy kafelki wyniku) są białe z czarnym tekstem.
- Przycisk w nagłówku przełącza motyw jasny i ciemny. W ciemnym motywie kafelki i tło są ciemnoszare, a tekst jasny. Przycisk opisuje akcję („Tryb ciemny” albo „Tryb jasny”).
- Domyślnie jest motyw jasny. Wybór zapamiętuje przeglądarka (`localStorage`), a mały skrypt w `index.html` ustawia go, zanim strona się narysuje, żeby jasny nie mignął przed ciemnym. Gdy pamięć jest zablokowana, zostaje motyw jasny.
- Wszystkie kolory są zmiennymi w `web/src/index.css`. Test `architecture/contrast.test.ts` liczy kontrast każdej pary kolorów w obu motywach według WCAG 2.2: tekst co najmniej 4,5:1, elementy graficzne (obrys, pasek, kropka) co najmniej 3:1. Zła zmiana koloru zatrzyma testy.

### Pliki motywu

| Plik | Rola |
|---|---|
| `web/src/lib/theme.ts`, `useTheme.ts` | Odczyt, zapis i ustawianie motywu |
| `web/src/components/ThemeToggle.tsx` | Przycisk przełącznika |
| `architecture/contrast.test.ts`, `theme.test.ts` | Kontrast kolorów i spójność skryptu w `index.html` z aplikacją |

## Gdy nie da się sprawdzić tekstu niewidocznego

Sprawdzanie ukrytego tekstu rysuje strony, więc może się nie udać (brak płótna, błąd rysowania, brak pamięci). Wtedy wynik ma `failed: true`, a ekran dodaje ostrzeżenie „Nie udało się sprawdzić… Brak ostrzeżenia nie oznacza, że takiego tekstu nie ma”. Strony, które da się sprawdzić, są sprawdzane dalej. Wcześniej awaria kończyła się komunikatem „Nie wykryto żadnych zagrożeń”.

## Ograniczenia

- Podział na akapity i tabele to heurystyka. Na testowej umowie działa dobrze, ale układy z kilkoma kolumnami tekstu, tekstem obróconym albo nietypowymi tabelami mogą wyglądać gorzej. Pełny tekst jest zawsze dostępny.

- Skany nie są odczytywane. Obsługa jest planowana w etapie 5 (F-10).
- Tekst ukryty w PDF też jest odczytywany. Ostrzega o nim pi-003, a analiza AI traktuje go jako dane.
- Dokumenty chińskie, japońskie i koreańskie mogą wymagać dodatkowych tablic znaków, których nie dołączamy.
