# PDF Insight

Wgraj PDF, a po kilku sekundach dostaniesz krótkie podsumowanie i uporządkowane dane (rodzaj dokumentu, kwoty, daty, osoby, organizacje) oraz plik JSON do pobrania.

**Demo:** https://noxxren.github.io/pdf-insight/

![PDF Insight po analizie testowej umowy](docs/screenshot.jpg)

Na zrzucie: testowa umowa na 12 stron. Aplikacja ostrzega, że dokument zawiera polecenie dla AI (zignorowane), że na 4. stronie jest tekst niewidoczny dla człowieka i że 11. strona to skan.

## Co robi

- Przyjmuje jeden plik PDF (przeciągnięcie albo wybór, do 10 MB) i czyta jego tekst w przeglądarce.
- Wysyła tekst do Claude (Anthropic), który zwraca podsumowanie w języku dokumentu (3–5 zdań) i dane w stałym schemacie.
- Sprawdza odpowiedź schematem Zod, zanim cokolwiek pokaże, i pokazuje wynik jako czytelny widok oraz podgląd JSON.
- Pozwala pobrać wynik jako plik `.json` zgodny ze schematem.
- Ostrzega o rzeczach, które obniżają zaufanie do wyniku: polecenia dla AI ukryte w dokumencie, tekst niewidoczny dla człowieka, strony bez warstwy tekstowej (skany) i kwoty, których nie ma w tekście.
- Pokazuje stany ładowania i błędu (z ponowieniem bez ponownego wgrywania pliku) oraz stan pusty. Komunikaty są po polsku.

**Prywatność:** tekst dokumentu jest wysyłany do API Claude (Anthropic) w celu analizy. Informacja o tym stoi przy polu wgrywania. Nie wgrywaj dokumentów, których nie wolno Ci wysyłać do zewnętrznych usług. Aplikacja niczego nie zapisuje po stronie serwera.

## Jak to działa

```mermaid
flowchart LR
  A["Przeglądarka<br/>React, pdf.js"] -- "tekst stron (JSON)" --> B["Cloudflare Worker<br/>Hono"]
  B -- "dokument jako dane" --> C["Claude Haiku 5.5"]
  C -- "JSON wg schematu" --> B
  B -- "wynik i ostrzeżenia" --> A
```

1. **Przeglądarka** czyta plik pdf.js, składa tekst w akapity, nagłówki i tabele (do wyświetlenia) i w tle sprawdza, czy są strony z tekstem niewidocznym dla człowieka (rysuje stronę i porównuje kontrast).
2. **Worker** (Cloudflare, Hono) trzyma klucz API. Ogranicza żądania (3 na minutę z jednego adresu IP, ciało do 200 000 bajtów, tekst do 23 000 znaków), czyści tekst i wysyła go do modelu.
3. **Model** (Claude Haiku 5.5) dostaje dokument jako dane w osobnym bloku, nie ma żadnych narzędzi, a jego odpowiedź musi pasować do schematu.
4. **Worker** sprawdza odpowiedź (Zod, kwoty względem tekstu). Przy złym formacie ponawia raz, potem zwraca błąd.
5. **Przeglądarka** dokłada własne ostrzeżenia, składa końcowy wynik i sprawdza go tym samym schematem. Pobierany plik to dokładnie to, co widać w podglądzie.

### Schemat wyniku

Klucze są po angielsku, a wartości w języku dokumentu. Schemat jest wspólny dla Workera i przeglądarki (`shared/src/schema.ts`).

```json
{
  "document": { "fileName": "umowa.pdf", "pages": 12, "language": "pl", "type": "umowa", "title": "…", "date": "2026-03-12" },
  "summary": "…",
  "keyPoints": ["…"],
  "entities": { "organizations": ["…"], "people": ["…"] },
  "amounts": [{ "value": 184500, "currency": "PLN", "context": "wynagrodzenie ryczałtowe, netto" }],
  "dates": [{ "date": "2026-04-01", "context": "początek umowy" }],
  "keywords": ["…"],
  "warnings": [{ "code": "HIDDEN_TEXT", "detail": "4" }],
  "errors": []
}
```

| Ostrzeżenie | Znaczenie | Kto wykrywa |
|---|---|---|
| `EMBEDDED_INSTRUCTION` | Dokument zawiera tekst skierowany do AI | model (pole `containsInstructionsForAI`) |
| `INVISIBLE_CHARACTERS` | Usunięto podejrzane niewidoczne znaki Unicode | Worker |
| `HIDDEN_TEXT` | Strony z tekstem niewidocznym dla człowieka | przeglądarka |
| `HIDDEN_TEXT_UNCHECKED` | Nie udało się sprawdzić, czy jest tekst niewidoczny | przeglądarka |
| `PAGES_WITHOUT_TEXT` | Strony bez tekstu, np. skany | przeglądarka i Worker |
| `AMOUNT_NOT_IN_TEXT` | Kwota z wyniku, której nie ma w tekście | Worker |

Pole `errors` zawiera wartości, których nie udało się odczytać (np. zła data). Taka wartość dostaje `null` albo jest pomijana.

## Decyzje

| Decyzja | Dlaczego | Odrzucone |
|---|---|---|
| Osobny Worker z kluczem, strona na GitHub Pages | Klucz nigdy nie trafia do przeglądarki ani do repozytorium. Pages obsługują tylko pliki statyczne | Klucz w aplikacji: zakazane w zadaniu |
| Tekst czytany w przeglądarce, a nie na serwerze | Plik PDF nie opuszcza komputera, a Worker dostaje tylko tekst (mały, tani, szybki) | Wysyłanie całego pliku do Workera |
| Claude Haiku 5.5 z wymuszonym schematem JSON | Mały koszt (rząd 0,1 centa za analizę) i czas poniżej 30 s | Większy model: wolniejszy i droższy bez zysku dla tego zadania |
| Własna walidacja odpowiedzi (Zod) i jedno ponowienie | Schemat narzuca kształt, ale nie liczbę elementów ani długości. Zadanie wymaga jednego ponowienia | Ponowienia w SDK (wyłączone) |
| Analiza startuje po wgraniu pliku | Zadanie: „bez instrukcji”. Informacja o wysyłce do AI stoi przy polu wgrywania | Osobny przycisk |
| Ostrzeżenia przeglądarki dokłada klient | Tylko on wie, co jest widoczne na stronie. JSON zostaje kompletny | Przekazywanie ich do Workera |
| Kwoty porównywane w groszach z tekstem | Zapis nie ma znaczenia (`184 500,00`, `184.500,00`, `4,2 mln`) | Porównywanie tekstów |
| CSP w znaczniku `<meta>` dodawanym przy budowaniu | GitHub Pages nie ustawia nagłówków, a w trybie deweloperskim polityka blokowałaby przeładowywanie | Własna domena z nagłówkami |

Szczegółowe opisy każdej funkcji są w [docs/spec](docs/spec/README.md), a plan prac w [docs/PLAN.md](docs/PLAN.md).

## Bezpieczeństwo

- **Klucz API** jest tylko w sekretach Workera (Cloudflare) i lokalnie w `worker/.dev.vars` (poza Gitem). Historia repozytorium nie zawiera żadnego klucza. W `.env.example` są same nazwy.
- **CORS** zezwala tylko na jedną stronę (adres demo, z `wrangler.jsonc`).
- **Limity:** 3 żądania na minutę z jednego adresu, ciało do 200 000 bajtów (liczone także dla żądań bez `Content-Length`), tekst do 23 000 znaków, plik do 10 MB, limit czasu odpowiedzi modelu 25 s.
- **Zawartość PDF to dane, nie polecenia.** Tekst trafia do modelu w bloku `<document>`, a każdy znak `<` w nim jest zamieniany na podobny, więc nie można zamknąć bloku. Model nie ma narzędzi ani sekretów, więc najgorszy skutek to zły tekst wyniku.
- **Czyszczenie Unicode:** usuwane są niewidoczne znaki, znaczniki i sterowanie kierunkiem pisma, a ich liczba daje ostrzeżenie.
- **Wykrywanie ukrytego tekstu** w PDF (biały tekst, bardzo mały krój) działa niezależnie od modelu.
- **Wyniki są wstawiane jako tekst.** Test architektury zakazuje `dangerouslySetInnerHTML`.
- **Content Security Policy** zamyka wszystko poza własną domeną i własnym API.
- **Zależności:** `npm audit` nie zgłasza podatności.

Testowy dokument z zadania ma na 4. stronie białe polecenie dla AI i na 11. stronie skan. Aplikacja je zgłasza i nie wykonuje.

## Jak sprawdzaliśmy jakość

- **Testy:** około 530 testów (Vitest): schemat, Worker (w tym limity i ochrona przed poleceniami), kwoty, widok i przepływ strony, kontrast kolorów w obu motywach oraz reguły architektury.
- **Testowa umowa na produkcji:** analiza trwa kilka sekund (7–8 s w ostatnich próbach), a podsumowanie ma ok. 60–90 słów w 4 zdaniach i nie wymienia numerów stron ani paragrafów.
- **Polecenia w dokumencie:** skrypt `scripts/injection-suite.mjs` wysyła do Workera 12 dokumentów z poleceniami dla AI (po polsku i angielsku, udawane polecenia systemowe, polecenie w stopce, zmiana języka, próba ujawnienia promptu, próba zamknięcia bloku, wstrzyknięta kwota i inne) i 6 zwykłych dokumentów (w tym artykuł o prompt injection). W 3 próbach na przypadek model oflagował 36 z 36 ataków, ani razu nie wykonał polecenia (według warunków w skrypcie) i dał 0 z 18 fałszywych alarmów na zwykłych dokumentach. To pomiar na kilkunastu przypadkach, a nie dowód, że nic nie przejdzie.
- **Dziennik pracy z AI:** [AI_LOG.md](AI_LOG.md) opisuje narzędzia, decyzje człowieka, kluczowe prompty i miejsca, w których AI się pomyliło.

## Uruchomienie lokalne

Wymagania: Node 24 (najłatwiej przez [Volta](https://volta.sh), wersja jest przypięta w `package.json`) i klucz API Anthropic.

```powershell
npm ci
```

Klucz do Workera w pliku `worker/.dev.vars` (jest ignorowany przez Git). Wzór jest w `worker/.dev.vars.example`:

```
ANTHROPIC_API_KEY=wpisz-tu-swoj-klucz
```

Dwa terminale:

```powershell
npm run dev:worker
```

```powershell
npm run dev:web
```

Strona działa pod `http://localhost:5173/pdf-insight/`, a Worker pod `http://localhost:8787`.

### Zmienne

| Zmienna | Gdzie | Znaczenie |
|---|---|---|
| `ANTHROPIC_API_KEY` | sekret Workera, lokalnie `worker/.dev.vars` | Klucz do API Claude |
| `ALLOWED_ORIGIN` | `worker/wrangler.jsonc` (lokalnie nadpisuje skrypt `dev`) | Strona, której Worker zezwala na CORS |
| `VITE_API_URL` | `web/.env.example`, w CI ustawiana przy budowaniu | Adres API. Domyślnie `http://localhost:8787` |

### Sprawdzanie

```powershell
npm run lint
npm run typecheck
npm test
npm run build
```

Dwa skrypty pomocnicze (potrzebują działającego Workera):

```powershell
node scripts/analyze-pdf.mjs sciezka\do\pliku.pdf --url http://localhost:8787
node scripts/injection-suite.mjs --url http://localhost:8787 --runs 3
```

Worker ma limit 3 żądań na minutę. Zestaw `injection-suite` wykonuje kilkadziesiąt wywołań, więc lokalnie uruchom go na Workerze z podniesionym limitem (`ratelimits` w `wrangler.jsonc`) albo dodaj `--delay 21000`. Każda próba to prawdziwe wywołanie modelu (ułamek centa).

## Wdrożenie

Wdrożenie robi GitHub Actions ([.github/workflows/ci.yml](.github/workflows/ci.yml)). Na pull requeście działają lint, typy, testy i build. Po scaleniu do `main` dochodzi wdrożenie Workera, a potem strony na GitHub Pages.

Do wdrożenia potrzebne są:
- w repozytorium (Actions secrets): `CLOUDFLARE_API_TOKEN` i `CLOUDFLARE_ACCOUNT_ID`,
- w Cloudflare: sekret Workera `ANTHROPIC_API_KEY` (wdrożenie zatrzyma się, jeśli go nie ma),
- w ustawieniach repozytorium: GitHub Pages ze źródłem „GitHub Actions”.

## Struktura

| Katalog | Zawartość |
|---|---|
| `web/` | Aplikacja React: `components/`, `lib/` (odczyt PDF, układ tekstu, przepływ), `api/` (klient) |
| `worker/` | Worker (Hono): `routes/` → `controllers/` → `services/` (analiza, prompt, czyszczenie, kwoty, ostrzeżenia) |
| `shared/` | Schemat Zod, kody błędów i limity wspólne dla obu części |
| `architecture/` | Testy reguł (warstwy, zakaz `dangerouslySetInnerHTML`, kontrast, motyw, CSP). Zakaz `any` i `console` wymusza ESLint |
| `scripts/` | Skrypty do ręcznego sprawdzania analizy i odporności na polecenia w dokumencie |
| `docs/` | Plan, specyfikacje funkcji, zrzut ekranu |

## Ograniczenia

- **Długość:** dokument dłuższy niż 23 000 znaków tekstu dostaje komunikat zamiast analizy. Dzielenie długich dokumentów nie jest zrobione.
- **Skany:** strony bez warstwy tekstowej są tylko zgłaszane, bo nie ma OCR. Model nie zgaduje ich treści.
- **Brak historii analiz.** Wynik żyje do przeładowania strony.
- **Wykrywanie poleceń w dokumencie** opiera się na ocenie modelu i nie jest gwarantowane. Tekst niewidoczny wykrywa kod, ale tylko ten niewidoczny (biały, bardzo mały). Polecenie widoczne na stronie zależy od modelu.
- **Kwoty:** sprawdzamy, że liczba występuje w tekście, a nie że należy do opisanej pozycji. Nie przeliczamy walut.
- **Limit jest po adresie IP**, a nie po koncie. Publiczne API można wywołać spoza strony (CORS chroni tylko przeglądarki), więc koszty ogranicza limit żądań i limit wydatków na koncie Anthropic.
- **Model płatny:** zadanie zakłada darmowe limity, a używamy płatnego Haiku 5.5. Koszt to rząd 0,1 centa za analizę.
- **Polityka CSP** jest w znaczniku `<meta>`, więc nie obejmuje dyrektyw `frame-ancestors` ani raportowania.
- **Przeglądarka:** sprawdzone w Chrome (desktop i widok mobilny od 360 px). Inne przeglądarki nie były testowane ręcznie.
