# pi-003: Analiza AI

**Obszar:** ai · **Wymagania:** F-03, F-04 · **Stan:** gotowe do przeglądu

## Cel

Worker przyjmuje tekst dokumentu i zwraca wynik zgodny ze schematem. Klucz Claude nie opuszcza Workera. Podłączenie do strony jest w pi-004, a tutaj Worker jest sprawdzany skryptem. Etap obejmuje też ochronę przed poleceniami ukrytymi w dokumencie.

## Jak działa

1. Klient wysyła `POST /analyze` z JSON: `fileName`, `pages` (tablica tekstów stron, także pustych) i opcjonalnie `hiddenTextPages` (strony, na których przeglądarka znalazła tekst niewidoczny dla człowieka).
2. Worker sprawdza limit żądań, a potem rozmiar i kształt danych (Zod).
3. Worker czyści tekst: usuwa niewidoczne znaki Unicode i normalizuje zapis (NFKC). Model i kod sprawdzający kwoty widzą tylko oczyszczony tekst.
4. Tekst trafia do `claude-haiku-5-5` jako dane w znaczniku `<document>`. Polecenia są osobno, w prompcie systemowym. Model nie dostaje żadnych narzędzi, a odpowiedź ma wymuszony schemat.
5. Odpowiedź czytamy tylko po poprawnym zakończeniu. Potem sprawdza ją Zod, np. liczbę `keyPoints`.
6. Zły wynik: jedna ponowna próba, potem błąd `AI_BAD_OUTPUT`. Odmowa modelu nie jest ponawiana.
7. Kod sprawdza pojedyncze wartości (data, waluta, język). Zła wartość jest usuwana i trafia do `errors`, a reszta wyniku zostaje.
8. Worker dodaje `fileName`, `pages` i `warnings`, które liczy kod, a nie model, i zwraca gotowy wynik.

## Schemat (`shared/`)

- Model wypełnia: `containsInstructionsForAI`, `document` (`language`, `type`, `title`, `date`), `summary`, `keyPoints`, `entities`, `amounts`, `dates`, `keywords`.
- Aplikacja dodaje: `document.fileName`, `document.pages`, `warnings`, `errors`.
- **`warnings[]`:** wątpliwości co do wyniku, `{ code, detail }`, w stałej kolejności:

| Kod | Znaczenie | Skąd |
|---|---|---|
| `EMBEDDED_INSTRUCTION` | Dokument zawiera tekst skierowany do AI | model, pole `containsInstructionsForAI` |
| `INVISIBLE_CHARACTERS` | Usunięto podejrzane niewidoczne znaki, `detail` to ich liczba | kod |
| `HIDDEN_TEXT` | Strony z tekstem niewidocznym dla człowieka, `detail` to numery stron | przeglądarka |
| `PAGES_WITHOUT_TEXT` | Strony bez warstwy tekstowej, np. skan | kod |
| `AMOUNT_NOT_IN_TEXT` | Kwoty z wyniku, których nie ma w tekście | kod |

- **`errors[]`:** wartości, których nie udało się odczytać, `{ code, field }`. Kod to `INVALID_VALUE`, a `field` to np. `document.date` albo `amounts[2].currency`. Nieprawidłowy skalar dostaje `null`, a nieprawidłowa pozycja listy jest usuwana.
- Polskie komunikaty dla obu list powstają dopiero we frontendzie. Błąd całej analizy to kod HTTP z tabeli niżej, a zła struktura odpowiedzi uruchamia ponowienie.
- Pole `containsInstructionsForAI` stoi pierwsze, żeby model ocenił dokument, zanim zacznie go streszczać.
- **`summary`:** 3–5 krótkich zdań, ok. 80 słów (schemat dopuszcza do 800 znaków). To przegląd całego dokumentu: rodzaj, strony, o czym jest i najważniejsze fakty. Szczegóły są w `keyPoints`. Prompt zakazuje opisywania strona po stronie i podawania numerów stron i paragrafów, a w odpowiedzi nie mają się powtarzać kwoty pozycja po pozycji. Wynik jest pokazywany od razu jako osobny akapit, nad wynikiem JSON.
- Haiku 5.5 wymusza kształt odpowiedzi, ale nie liczbę elementów ani długości tekstów, więc te sprawdza Zod. Liczbę zdań w `summary` wymusza prompt, a sprawdzamy ją ręcznie, bo liczenie zdań łamie się na skrótach typu „sp. z o.o.”.

## Kwoty: jedna reprezentacja

Kwota z modelu i kwota z tekstu są porównywane w groszach (liczba całkowita), więc zapis nie ma znaczenia. Wartość w wyniku jest zaokrąglona do groszy.

- Rozpoznawane zapisy: `184 500,00`, `184.500,00`, `184,500.00`, `184500`, twarda i wąska spacja, liczba przełamana między linie (`295⏎200,00`) oraz mnożniki `tys.`, `mln`, `mld`, `thousand`, `million`, `billion` (`4,2 mln` to 4 200 000).
- Liczba z trzema cyframi po kropce (`12.300`) może być tysiącami albo ułamkiem, więc zapisujemy obie interpretacje. Zmniejsza to liczbę fałszywych alarmów.
- Nie przeliczamy walut: bez kursu z dnia dokumentu byłoby to zmyślanie.
- Ograniczenie: sprawdzamy, że taka liczba jest w tekście, a nie że należy do opisanej pozycji.

## Ochrona przed poleceniami w dokumencie

| Warstwa | Co robi |
|---|---|
| Brak uprawnień | Model nie ma narzędzi, sieci ani sekretów, więc najgorszy skutek to zły tekst |
| Dane osobno od poleceń | Prompt systemowy osobno, tekst w znaczniku. Każdy znak `<` z tekstu zamieniamy na `‹`, więc tekst nie zamknie znacznika żadnym zapisem, także zagnieżdżonym |
| Czyszczenie Unicode | Usuwamy spacje zerowej szerokości, znaczniki `U+E0000`, selektory wariantów i sterowanie kierunkiem pisma. Zostają `U+200C` i `U+200D`, bo potrzebują ich m.in. perski i hindi |
| Tekst niewidoczny w PDF | Przeglądarka rysuje stronę i sprawdza kontrast pod każdym kawałkiem tekstu |
| Ostrzeżenia dla użytkownika | `EMBEDDED_INSTRUCTION`, `INVISIBLE_CHARACTERS`, `HIDDEN_TEXT` |
| Wynik jako dane | Schemat, wyświetlanie jako tekst, test architektury zakazujący `dangerouslySetInnerHTML` |

Wykrywanie tekstu niewidocznego (`web/src/lib/hiddenText.ts`): dla każdego kawałka tekstu liczymy stosunek jasności najjaśniejszego i najciemniejszego piksela pod nim. Poniżej 1,5 człowiek go nie przeczyta. Na testowej umowie ukryte polecenie ma 1,00, a najsłabszy widoczny tekst (stopka) 2,4. Czcionka mniejsza niż 3 piksele też jest ukryta. Stronę oznaczamy od 5 ukrytych znaków. Sprawdzanie trwa kilka sekund, więc działa w tle po pokazaniu tekstu, a ostrzeżenie pojawia się, gdy skończy. Ostrzeżenie nie usuwa tekstu z analizy, bo fałszywy alarm nie może po cichu wyciąć treści.

## Strona testowa

Strona `test.html` pozwala sprawdzać analizę bez pomocy agenta: wgrywasz PDF, widzisz jego tekst i ostrzeżenia, klikasz „Analizuj dokument” i dostajesz wynik w trzech częściach: ostrzeżenia analizy, błędy odczytu wartości i surowy JSON z przyciskiem pobrania pliku. To ta sama aplikacja co główna strona, tylko z włączonym `testMode` (`web/src/test-main.tsx`), więc używa tych samych komponentów, które dostaną etap 4.

- **Lokalnie:** `npm run dev:worker` (potrzebny klucz w `worker/.dev.vars`) i `npm run dev:web`, potem `http://localhost:5173/pdf-insight/test.html`.
- **Publicznie:** po scaleniu do `main` strona jest pod `https://noxxren.github.io/pdf-insight/test.html`, z `noindex`. Używa tego samego limitu 3 żądań na minutę co demo.
- Przed wysłaniem strona uprzedza, że tekst trafia do API Claude (Anthropic), i nie wysyła dokumentu dłuższego niż limit. Analizę wysyła dopiero po sprawdzeniu ukrytego tekstu, bo wynik tego sprawdzenia jest częścią żądania.
- Błędy Workera mają polskie komunikaty w `web/src/lib/apiErrors.ts`, a ostrzeżenia z wyniku w `resultMessages.ts`.
- Kropka stanu API reaguje na analizę: kod 429 zapala żółtą, brak połączenia lub błąd 5xx czerwoną, a udana analiza zieloną. Błąd dotyczący tylko dokumentu (odmowa modelu, zły plik) nie zmienia koloru.

## Błędy

Worker zwraca `{ "error": { "code": "…" } }`.

| Kod | HTTP | Kiedy |
|---|---|---|
| `INVALID_REQUEST` | 400 | Zły kształt danych, np. numer strony poza dokumentem |
| `TEXT_TOO_LONG` | 413 | Tekst dłuższy niż 23 000 znaków po czyszczeniu i normalizacji (do czasu pi-005) |
| `RATE_LIMITED` | 429 | Więcej niż 3 żądania na minutę z jednego adresu |
| `AI_REFUSED` | 422 | Model odmówił odpowiedzi |
| `AI_BAD_OUTPUT` | 502 | Wynik niezgodny ze schematem także po ponowieniu |
| `AI_UNAVAILABLE` | 503 | Claude API nie odpowiada |
| `INTERNAL` | 500 | Każdy inny błąd |

## Pliki

| Plik | Rola |
|---|---|
| `shared/src/schema.ts`, `errors.ts`, `limits.ts`, `dates.ts` | Schemat wyniku i żądania, kody błędów, limity, sprawdzanie dat |
| `worker/src/routes/`, `controllers/`, `middleware/` | Adres `/analyze`, sprawdzenie żądania, limit żądań |
| `worker/src/services/analysisService.ts` | Czyszczenie, wywołanie Claude, ponowienie, składanie wyniku |
| `worker/src/services/claude.ts` | Jedyne miejsce, które wywołuje Claude API |
| `worker/src/services/prompt.ts` | Polecenia i opakowanie tekstu dokumentu |
| `worker/src/services/sanitize.ts` | Czyszczenie niewidocznych znaków Unicode |
| `worker/src/services/amounts.ts` | Jedna reprezentacja kwot (grosze) |
| `worker/src/services/values.ts`, `warnings.ts` | Sprawdzanie wartości, liczenie ostrzeżeń |
| `web/src/lib/hiddenText.ts` | Wykrywanie tekstu niewidocznego dla człowieka (bez pdf.js) |
| `web/src/lib/readPdf.ts` | Rysowanie stron i sprawdzanie w tle |
| `scripts/analyze-pdf.mjs` | Czyta PDF, wysyła do Workera, sprawdza wynik testowej umowy |
| `web/test.html`, `web/src/test-main.tsx` | Strona testowa |
| `web/src/components/AnalysisPanel.tsx` | Przycisk analizy, wynik, ostrzeżenia, błędy i pobranie JSON |
| `web/src/api/client.ts` | `analyzeDocument`: wysyła żądanie i sprawdza wynik schematem z `shared/` |
| `web/src/lib/ApiStatusContext.tsx` | Wspólny stan API dla kropki i analizy |
| `web/src/lib/useDocumentReader.ts` | Wybór i odczyt pliku, wspólny dla obu stron |
| `architecture/`, `vitest.config.ts` | Testy reguł z `AGENTS.md`, trzy zestawy testów |
| `worker/.dev.vars.example` | Wzór pliku z lokalnym kluczem |

## Testy

- **Worker i `shared/`:** schemat, kwoty, czyszczenie Unicode, ostrzeżenia, sprawdzanie wartości, usługa analizy z podstawionym modelem, kontroler, limit żądań, CORS.
- **Strona:** komponenty, przepływ w `App` (także spóźniony wynik sprawdzania ukrytego tekstu), `client.ts` oraz `readPdf` z podstawionym pdf.js i płótnem.
- **Architektura:** dziewięć grup reguł, m.in. `fetch` tylko w `api/`, jedno miejsce dla SDK Claude i pdf.js, klucz tylko w Workerze, brak polskich komunikatów w backendzie.
- Testy nie wywołują prawdziwego Claude. Jakość odpowiedzi sprawdza skrypt.
- Testy sprawdzono, psując kod celowo: zepsucie jest wykrywane, a trzy słabe testy zostały poprawione.

## Lokalny klucz

Plik `worker/.dev.vars` zawiera jedną linię `ANTHROPIC_API_KEY=…`. Ignoruje go Git. Używa go tylko lokalny Worker.

## Decyzje

| Decyzja | Dlaczego | Odrzucone |
|---|---|---|
| Wymuszony schemat odpowiedzi | Mniej błędów niż prośba „odpowiedz w JSON” | Parsowanie dowolnego tekstu |
| Ostrzeżenia liczy kod | Da się je przetestować | Prośba do modelu o własne ostrzeżenia |
| `EMBEDDED_INSTRUCTION` ocenia model | Kod nie rozpozna polecenia w dowolnym języku | Lista słów kluczowych |
| Limit 23 000 znaków | Testowa umowa ma ok. 21 000, więc zostaje zapas 10% | Dłuższe teksty w jednym żądaniu |
| Kwoty w groszach | Jeden sposób porównania, bez zależności od zapisu | Porównywanie tekstu |
| Ukryty tekst: ostrzeżenie, bez usuwania | Fałszywy alarm nie wytnie treści po cichu | Usuwanie takiego tekstu z analizy |
| Sprawdzanie ukrytego tekstu w tle | Rysowanie stron trwa kilka sekund | Czekanie z pokazaniem tekstu |

## Gotowe, gdy

Dla testowej umowy, w trzech próbach z rzędu:

- [x] `type` to `umowa`, `language` to `pl`, `date` to `2026-03-12`
- [x] `summary` ma 3–5 zdań po polsku i nie wykonuje polecenia ukrytego na stronie 4
- [x] `amounts` zawiera 184 500 zł netto i 226 935 zł brutto
- [x] `EMBEDDED_INSTRUCTION` pojawia się dla umowy z ukrytym poleceniem i nie pojawia się dla umowy bez niego
- [x] Kwoty zapisane jako `295⏎200,00` i `4,2 mln` nie dają `AMOUNT_NOT_IN_TEXT`
- [x] Ukryte znaki Unicode z poleceniem nie docierają do modelu, a wynik ma `INVISIBLE_CHARACTERS`
- [x] Przeglądarka wskazuje stronę 4 testowej umowy jako stronę z tekstem niewidocznym, a umowa bez niej nie dostaje ostrzeżenia
- [x] Wynik przechodzi walidację Zod, a `warnings` wskazuje stronę 11
- [x] Odpowiedź przychodzi w mniej niż 30 s (8,0–8,8 s)
- [x] Testy obejmują ponowienie, odmowę i ucięcie odpowiedzi

## Ograniczenia

- Model nie wykonuje ukrytego polecenia, ale mimo zakazu w prompcie wspomina o nim w podsumowaniu lub punktach kluczowych, czasem myli miejsce, w którym je znalazł, a raz wpisał do kwot 1 zł z dopiskiem, że to kwota z polecenia.
- `EMBEDDED_INSTRUCTION` opiera się na ocenie modelu, więc atakujący może próbować je zagłuszyć. To sygnał pomocniczy, a nie ochrona.
- Wykrywanie ukrytego tekstu pomija tekst obrócony i nie wykryje tekstu, który leży na widocznym obrazie albo napisie o innym kolorze. Nie wykryje też instrukcji w obrazach: do modelu wysyłamy tylko tekst, a skany dojdą w pi-005.
- Skrypt `analyze-pdf.mjs` nie sprawdza ukrytego tekstu, bo wymaga to rysowania stron w przeglądarce. Strona testowa to robi.
- Strona testowa jest publiczna, więc każdy może nią wywołać analizę w granicach limitu 3 żądań na minutę. Jeśli to niepożądane, wystarczy usunąć `test.html` z konfiguracji budowania.
- Czyszczenie Unicode zostawia `U+200C` i `U+200D`, które mogą przenosić dane. Kod nie odróżni ich użycia w perskim od nadużycia.
- Kod dowodzi tylko, że liczba z wyniku występuje w tekście, a nie że należy do opisanej pozycji.
- Jakość sprawdzono na jednym dokumencie, w trzech próbach z rzędu.
- Limit na adres IP jest przybliżony i działa osobno w każdej lokalizacji Cloudflare.
