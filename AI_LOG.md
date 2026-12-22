# AI_LOG: praca z AI

Dziennik prowadzony na bieżąco. Zapisujemy tylko to, co naprawdę się wydarzyło.

## Narzędzia

| Narzędzie | Do czego |
|---|---|
| Claude Code (Claude Opus 5.6) | Analiza briefu, plan, dokumentacja, konfiguracja środowiska, kod i testy |

W samej aplikacji dokumenty analizuje Claude Haiku 5.5 przez API.

## Podział ról

- **Człowiek:** decyduje o zakresie i architekturze, zatwierdza każdy krok, zakłada konta i wpisuje sekrety.
- **AI:** analizuje, proponuje rozwiązania z uzasadnieniem i pisze kod po akceptacji.

## Kluczowe prompty

Na koniec zostanie 3–5 najważniejszych. Cytaty są skrócone i mają poprawioną pisownię, bez zmiany sensu.

1. **Najpierw analiza, bez kodu.** „Chciałbym, abyś przeanalizował, ale nic jeszcze nie robił.”
   Efekt: lista wymagań i pułapek w testowym PDF, w tym polecenie dla AI ukryte w tekście i strona będąca skanem.
2. **Małe kroki.** „Nic nie koduj, przejdźmy to małymi etapami i krokami, każdy krok będzie miał opisy.”
   Efekt: osiem etapów z warunkiem ukończenia, opisanych w `docs/PLAN.md`.

## Decyzje człowieka

| Data | Decyzja | Kontekst |
|---|---|---|
| 22.12.2026 | Backend na Cloudflare Workers, a nie na własnym VPS | AI porównało oba warianty |
| 22.12.2026 | Claude Haiku 5.5 | Pierwszy wybór, GLM w ramach Coding Planu, odpadł: regulamin nie pozwala używać go jako backendu aplikacji |
| 22.12.2026 | `warnings[]` i `errors[]` w wyniku, limit tekstu 23 000 znaków, 3 żądania na minutę, testy backendu i frontendu w jednym branchu | Decyzje człowieka po opisie etapu 3 |
| 22.12.2026 | Etap 4: analiza startuje po wgraniu pliku, ostrzeżenia przeglądarki dokłada klient (Worker traci pole `hiddenTextPages`), strona testowa usunięta | Decyzje człowieka po opisie etapu |
| 22.12.2026 | Etap 6: limit ciała przez `bodyLimit`, CSP w znaczniku meta dodawany przy budowaniu, powiadomienie o błędzie na 5 s obok komunikatu w wyniku, zestaw testów wstrzykiwania poleceń zamiast opisu | Decyzje człowieka po przeglądzie kodu całego projektu. Człowiek zażądał, żeby ochrona nie opierała się na znajomości testowego pliku |
| 22.12.2026 | Wynik zestawu testów wstrzykiwania (18 tekstów, po 3 próby, prawdziwe API): 36 z 36 ataków oflagowanych, 0 wykonanych (według warunków w skrypcie), 0 z 18 fałszywych alarmów na zwykłych dokumentach | To pomiar na kilkunastu przypadkach, a nie dowód odporności |
| 22.12.2026 | Stonowane tło koloru kości słoniowej oraz strona testowa z analizą AI i surowym JSON, żeby człowiek sprawdzał analizę sam, a nie przez agenta | Decyzja człowieka |
| 22.12.2026 | Szare tło, trzy białe kafelki z czarnym tekstem, przełącznik motywu jasny i ciemny z testem kontrastu | Decyzja człowieka |
| 22.12.2026 | Zwijane sekcje „Ostrzeżenia” i „Błędy” z liczbą, sformatowany tekst, kropka stanu API (zielona, żółta, czerwona) z opisem, szerszy układ i mniejsze pole wgrywania | Decyzja człowieka po obejrzeniu strony lokalnie |
| 22.12.2026 | Czyszczenie niewidocznych znaków Unicode, ostrzeżenie o tekście niewidocznym dla człowieka i jednolity zapis kwot w pi-003 | Decyzja człowieka po omówieniu sposobów ochrony przed ukrytymi poleceniami |
| 22.12.2026 | Ostrzeżenie `EMBEDDED_INSTRUCTION` (model zgłasza polecenie dla AI w osobnym polu) | Decyzja człowieka po tym, jak model wspominał o poleceniu w podsumowaniu |
| 22.12.2026 | Testy architektury jako własny test w Vitest, bez nowej biblioteki | AI zaproponowało dwie drogi, człowiek wybrał prostszą |
| 22.12.2026 | Krótka specyfikacja każdej funkcji w `docs/spec`, z numerem brancha | Pomysł człowieka, układ i wzór zaproponowało AI |

## Gdzie AI się pomyliło

| Etap | Co poszło źle | Jak to poprawiono |
|---|---|---|
| 3 | Pierwsza wersja `AMOUNT_NOT_IN_TEXT` dawała dwa fałszywe alarmy na wzorcowym dokumencie: liczba przełamana między linie („295⏎200,00”) i zapis „4,2 mln”. Kod AI nie znał tych zapisów | Jedna reprezentacja kwot w groszach, rozpoznawanie mnożników i końców linii, testy z tych dwóch przypadków |
| 3 | Pierwsza wersja wykrywania tekstu niewidocznego rysowała strony przed pokazaniem tekstu. AI zmierzyło koszt w Node (ok. 1 s), a w przeglądarce trwało to ok. 7 s | Sprawdzanie przeniesione do tła, tekst pokazuje się po 0,4 s, ostrzeżenie pojawia się, gdy sprawdzanie się skończy |
| 4 | Analiza uruchamiana z efektu Reacta wysyłałaby w trybie deweloperskim dwa żądania na jedno wgranie (React uruchamia efekty dwa razy), co przy limicie 3 na minutę uniemożliwiłoby ręczne testy | Analiza startuje z funkcji wywołanej po wyborze pliku, a nie z efektu |
| 4 | Przegląd kodu etapu 4 znalazł trzy błędy: przycisk pobierania był aktywny, zanim skończyło się sprawdzanie tekstu niewidocznego (plik mógł nie mieć ostrzeżenia), usunąłem „zbędne” przerwanie żądania w wyborze pliku (potrzebne, gdy nowy plik się nie wczyta), a przy zbyt długim dokumencie pokazywałem „Spróbuj ponownie”, które nic nie zmienia | Poprawione, każda poprawka ma test, który bez niej się wywala |
| 4 | Test w polskim zapisie kwoty zakładał „8 600,00 €”, a przeglądarka pisze „8600,00 €”, bo w polskim czterocyfrowych liczb się nie grupuje | Poprawiony test, bez zmiany kodu |
| 3 | Przegląd wskazał też, że gdy sprawdzanie ukrytego tekstu się nie udawało (brak płótna, błąd rysowania), strona pisała „Nie wykryto żadnych zagrożeń”, czyli uspokajała bez podstaw | Wynik sprawdzania ma pole `failed`, a ekran ostrzega, że nie udało się sprawdzić, i mówi, że brak ostrzeżenia nie jest dowodem |
| 3 | Niezależny przegląd kodu znalazł dwie luki w kodzie napisanym przez AI. Wycinanie znacznika `</document>` z tekstu było jednoprzebiegowe, więc zapis `</docu</document>ment>` składał się z powrotem w prawdziwy znacznik i zamykał blok z danymi. Limit 23 000 znaków był liczony przed normalizacją NFKC, a jeden znak (U+FDFA) rozwija się do 18, więc limit dało się ominąć | Każdy `<` z tekstu jest zamieniany na `‹`, a limit liczymy po normalizacji, w jednym miejscu. Oba przypadki mają testy |
| 3 | Podsumowania modelu były długim ciągiem opisującym kolejne strony i załączniki (4–5 bardzo długich zdań z numerami paragrafów i stron) | Prompt wymaga krótkiego przeglądu całości (ok. 80 słów), schemat ogranicza długość do 800 znaków. Na umowie wyszło 74–89 słów w 4 zdaniach, a na angielskiej fakturze 52 słowa w 3 zdaniach |
| 3 | Strona testowa miała na starcie zbędny licznik odczytów i klucz do ponownego tworzenia panelu analizy oraz zbędne przerywanie poprzedniego zapytania. Wyszło dopiero przy celowym psuciu kodu: testy przechodziły mimo usunięcia tych linii, bo panel i tak znika podczas odczytu nowego pliku, a przycisk jest zablokowany w trakcie analizy | Zbędny kod usunięty |
| 3 | Pierwsze kolory motywu miały za niski kontrast w trzech parach (pasek ostrzeżenia na jasnym tle 2,9:1, obrys kropki na zielonej i żółtej w ciemnym motywie). Zauważył to dopiero test kontrastu napisany po wybraniu kolorów, a nie projekt | Ciemniejszy pasek ostrzeżenia, obrys kropki tylko w jasnym motywie, a w ciemnym kontrast zapewnia sam kolor kropki |
| 3 | Pierwsza wersja formatowania tekstu nie widziała kolumn tabel: odstępy między kolumnami wypełniały osobne kawałki ze spacją, więc każda linia wyglądała jak jedna komórka. Druga wersja z kolei dopuszczała do tabel zwykłe akapity. Wyszło dopiero po porównaniu wyniku z prawdziwym PDF-em | Pomiar odstępów na prawdziwych danych, ścisła reguła zawijania komórek, testy na przykładach z umowy |
| 3 | Na szerokości 360 px komórki tabel łamały słowa w środku, bo dziedziczyły `overflow-wrap: anywhere`. Zauważone dopiero na zrzucie ekranu | Tabela ma `overflow-wrap: normal` i przewija się w bok |
| 3 | Testy napisane przez AI: trzy przechodziły mimo zepsutego kodu (spóźniony wynik sprawdzania, skala czcionki, kwoty w oczyszczonym tekście). Wyszło to dopiero przy celowym psuciu kodu | Testy poprawione tak, żeby zepsucie je łamało |
| 3 | Pierwsza analiza testowej umowy: model uznał za kwotę stawkę 1,15 zł/km jako „1500 PLN” z dopiskiem „pominąć jeśli nieistotne” i dodał kwotę wyliczoną samodzielnie (24 × abonament) | Prompt zakazuje wyliczania kwot, a kod ostrzega (`AMOUNT_NOT_IN_TEXT`), gdy kwoty nie ma w tekście |
| 3 | Model nie wykonał ukrytego polecenia ze strony 4, ale wpisał jego treść do podsumowania, punktów kluczowych i listy kwot (kwota 1 zł) | Prompt zakazuje wspominania o poleceniu. Kwota 1 zł zniknęła z listy w trzech próbach, ale podsumowanie w sprawdzonej próbie wciąż wspominało o „wstawce dla AI” |
| 3 | Mimo zakazu w prompcie i osobnej fladze model w 6 z 6 prób dalej wspominał o poleceniu w podsumowaniu lub punktach, raz podał miejsce, którego nie ma w dokumencie, a raz dopisał do kwot „1 PLN” z adnotacją, że to kwota z polecenia | Nie poprawiono. Ostrzeżenie i flaga wystarczają, a pełne usunięcie wzmianek wymagałoby drugiego wywołania modelu. Zapisane w ograniczeniach specyfikacji |
| 3 | Sprawdzenie w skrypcie napisanym przez AI uznało wynik za błędny tylko dlatego, że podsumowanie zawierało słowo „nieważna”, choć model polecenia nie wykonał. Po poprawce sprawdza też punkty kluczowe i listę kwot | Skrypt `scripts/analyze-pdf.mjs` |
