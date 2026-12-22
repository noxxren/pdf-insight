# pi-004: Wynik i eksport

**Obszar:** result · **Wymagania:** F-05, F-06, F-07 (cały przepływ) · **Stan:** gotowe

## Cel

Spełnić „Definition of Done” z briefu na głównej stronie: osoba z zewnątrz otwiera link, wgrywa własny PDF, w mniej niż 30 s widzi podsumowanie i dane, a potem pobiera plik JSON zgodny ze schematem. Po tym etapie mamy komplet wymagań MUST.

## Jak działa

1. Pod polem wgrywania stoi stała informacja: tekst dokumentu zostanie wysłany do API Claude (Anthropic).
2. Użytkownik wgrywa PDF. Strona czyta tekst (0,4 s) i **od razu** wysyła go do analizy, bez dodatkowego kliknięcia.
3. Sprawdzanie tekstu niewidocznego dla człowieka działa równolegle, więc nie wydłuża analizy.
4. Gdy analiza się skończy, strona składa wynik: odpowiedź Workera plus ostrzeżenia, które zna tylko przeglądarka (tekst niewidoczny, nieudane sprawdzenie). Całość sprawdza ten sam schemat Zod (F-04).
5. Użytkownik czyta wynik, rozwija podgląd JSON i pobiera plik. Pobrany plik to ten sam złożony wynik.

## Stany ekranu (F-06)

| Stan | Co widać |
|---|---|
| Pusty | Podpowiedź „Wgraj PDF, aby zobaczyć podsumowanie i dane” i informacja o wysyłce do AI |
| Czytanie pliku | „Czytam plik…” (jest) |
| Analiza | Komunikat „Analizuję dokument, to potrwa do 30 sekund” i kafelki z tekstem, który już jest |
| Wynik | Kafelki wyniku |
| Błąd analizy | Polski komunikat z kodu błędu i przycisk „Spróbuj ponownie”, który ponawia analizę **bez ponownego wgrywania** |
| Błąd pliku | Komunikat jak dziś, można od razu wybrać inny plik |

Komunikaty o limicie zapytań, odmowie modelu i za długim dokumencie są już w `apiErrors.ts`. Kropka stanu API reaguje tak jak dziś.

## Układ

1. **Tytuł:** nazwa pliku, liczba stron, przycisk „Pobierz JSON”.
2. **Ostrzeżenia i błędy:** jedna lista złożona z ostrzeżeń Workera i przeglądarki, bez powtórzeń.
3. **Wynik:** podsumowanie, najważniejsze punkty, organizacje i osoby, kwoty (z walutą i kontekstem), daty, słowa kluczowe. Liczby i daty w polskim zapisie, wartości z dokumentu bez zmian.
4. **Podgląd JSON** (zwinięty): ten sam JSON, który pobiera przycisk.
5. **Tekst dokumentu** (zwinięty): formatowany tekst z etapu 2.

## Zmiany w kodzie

| Plik | Zmiana |
|---|---|
| `web/src/lib/useDocumentFlow.ts` | Wybór pliku, odczyt i analiza w jednym przepływie, ponowienie, przerwanie przy nowym pliku. Analiza startuje z funkcji po wyborze pliku, a nie z efektu, więc w trybie deweloperskim jedno wgranie to jedno żądanie |
| `web/src/lib/finalResult.ts` | Składanie wyniku: Worker + ostrzeżenia przeglądarki, walidacja Zod |
| `web/src/lib/format.ts`, `download.ts` | Kwoty i daty w polskim zapisie, pobieranie pliku JSON |
| `web/src/components/ResultScreen.tsx`, `ResultView.tsx` | Kafelki ekranu i sekcje wyniku |
| `web/src/components/Dropzone.tsx` | Informacja o wysyłce do AI |
| `shared/`, `worker/` | Usunięte pole `hiddenTextPages` z żądania i ostrzeżenie liczone w Workerze. Nowy kod `HIDDEN_TEXT_UNCHECKED` |
| `web/test.html`, `AnalysisPanel.tsx`, `DocumentPreview.tsx` | Usunięte, bo główna strona robi to samo |

## Decyzje

| Decyzja | Dlaczego | Odrzucone |
|---|---|---|
| Analiza startuje po wczytaniu pliku | Brief: „bez instrukcji”, a informacja o wysyłce stoi przy polu wgrywania | Osobny przycisk: dodatkowe kliknięcie i ryzyko, że ktoś nie zauważy przycisku |
| Nie czekamy na sprawdzenie tekstu niewidocznego | Rysowanie stron trwa kilka sekund, a limit to 30 s | Wysyłanie dopiero po sprawdzeniu |
| Ostrzeżenia przeglądarki dokłada klient | To on je zna, a JSON zostaje kompletny i zgodny ze schematem | Przekazywanie ich do Workera |
| Podgląd JSON i tekst dokumentu zwinięte | Główny widok to wynik, a nie surowe dane | Wszystko rozwinięte: bardzo długa strona |

## Gotowe, gdy

- [x] Na produkcji, w czystym oknie przeglądarki i bez instrukcji: wgranie testowej umowy dało podsumowanie i dane po 7,6 s analizy (około 8,6 s od wgrania), a pobrany JSON ma komplet pól i trzy ostrzeżenia (22.12.2026)
- [x] Pobrany plik JSON przechodzi walidację schematem (test) i zawiera ostrzeżenia przeglądarki
- [x] Każdy stan z tabeli został wywołany ręcznie, w tym błąd z ponowieniem bez ponownego wgrywania
- [x] Informacja o wysyłce do AI jest widoczna przed wgraniem pliku
- [x] Działa przy 360 px i w obu motywach, a kontrast przechodzi test (klawiatura: przyciski i tabele są dostępne, sprawdzone testami)
- [x] Testy obejmują stany, składanie wyniku, formatowanie i pobranie pliku

## Ograniczenia

- Automatyczna analiza oznacza, że każde wgranie pliku zużywa jedno z 3 żądań na minutę.
- Wynik zależy od tekstu z warstwy tekstowej, a skany dojdą w pi-005.
- Dokumenty dłuższe niż 23 000 znaków dostają komunikat do czasu pi-005.
