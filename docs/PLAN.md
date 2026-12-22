# Plan: PDF Insight

**Cel:** osoba z zewnątrz otwiera demo, wgrywa własny PDF, w mniej niż 30 sekund widzi podsumowanie i dane, a potem pobiera JSON zgodny ze schematem.

**Adresy:**
- Demo: `https://noxxren.github.io/pdf-insight/`
- API: `https://pdf-insight-api.rafal-krukowski-dev.workers.dev`

## Etapy

| Etap | Zakres | Branch | Gotowe, gdy | Stan |
|---|---|---|---|---|
| 0 | Konta, sekrety, zasady, plan | `feature/pi-000-project-setup` | Repo podpięte, sekrety dodane, dokumenty zatwierdzone | gotowe |
| 1 | Pusta aplikacja online | `feature/pi-001-deploy-skeleton` | Demo na Pages dostaje odpowiedź od Workera, a CI wdraża obie części | gotowe |
| 2 | Wgrywanie i odczyt PDF | `feature/pi-002-pdf-reading` | Aplikacja pokazuje tekst testowego PDF i wskazuje strony bez tekstu | gotowe |
| 3 | Analiza AI | `feature/pi-003-ai-analysis` | Worker zwraca poprawny JSON dla testowego PDF i nie wykonuje poleceń z dokumentu | gotowe |
| 4 | Wynik i eksport | `feature/pi-004-result-export` | Działa cały przepływ i wszystkie stany. **Komplet MUST** | gotowe |
| 5 | Dodatki | `feature/pi-005-extras` | Historia analiz, skany, długie dokumenty | |
| 6 | Jakość | `feature/pi-006-quality` | Testy, 360 px, klawiatura, przegląd bezpieczeństwa | w toku |
| 7 | Oddanie | `feature/pi-007-release-docs` | README, `AI_LOG.md`, omówienie kodu, sprawdzenie demo w oknie prywatnym | |

Szczegóły każdej funkcji są w [docs/spec](spec/README.md).

Lista nie jest zamknięta: kolejne branche dostają numery od `pi-008`.

Dodatki z etapu 5 robimy tylko wtedy, gdy etap 4 działa publicznie.

## Wymagania

| ID | Priorytet | Wymaganie | Jak sprawdzimy | Etap |
|---|---|---|---|---|
| F-01 | MUST | Drag & drop i wybór pliku, tylko PDF, maks. 10 MB | Zły typ i za duży plik dają czytelny błąd | 2 |
| F-02 | MUST | Odczyt tekstu z PDF | Tekst testowego PDF ma polskie znaki i kolejność akapitów | 2 |
| F-03 | MUST | Podsumowanie 3–5 zdań w języku dokumentu | Każda informacja ma pokrycie w dokumencie | 3 |
| F-04 | MUST | Dane zgodne ze schematem, sprawdzone przed wyświetleniem | Testy Vitest: poprawne i błędne odpowiedzi | 3 |
| F-05 | MUST | Czytelny wynik, podgląd JSON, pobranie pliku | Pobrany plik przechodzi walidację | 4 |
| F-06 | MUST | Ładowanie, błąd z ponowieniem, stan pusty | Każdy stan wywołany ręcznie | 4 |
| F-07 | MUST | Demo na GitHub Pages | Działa w oknie prywatnym i na telefonie | 1 |
| F-08 | SHOULD | Długie dokumenty | Tekst ponad limit jest dzielony, a wyniki łączone | 5 |
| F-09 | SHOULD | Historia analiz | Wyniki zostają po odświeżeniu, można je usunąć | 5 |
| F-10 | COULD | Skany bez warstwy tekstowej | Strona-skan trafia do modelu jako obraz | 5 |

## Schemat wyniku

Struktura z briefu. Pola wolno dodawać, nie wolno usuwać.

- `document`: `fileName`, `pages`, `language` (ISO 639-1), `type`, `title`, `date` (ISO 8601 lub `null`)
- `type`: `faktura`, `umowa`, `oferta`, `raport` albo `inne`
- `summary`: 3–5 zdań
- `keyPoints`: 3–7 pozycji
- `entities`: `organizations[]`, `people[]`
- `amounts[]`: `value`, `currency` (ISO 4217), `context`
- `dates[]`: `date` (ISO 8601), `context`
- `keywords[]`

`fileName` i `pages` uzupełnia aplikacja, bo zna je na pewno. Resztę podaje model.

**Pola dodane do briefu:** `warnings[]` (wątpliwości, np. „Strona 11 nie ma warstwy tekstowej”) i `errors[]` (wartości, których nie udało się odczytać). Oba liczy kod, a nie model. Szczegóły w [specyfikacji pi-003](spec/ai/pi-003-ai-analysis.md).

## Decyzje

| Decyzja | Dlaczego | Odrzucone |
|---|---|---|
| Backend na Cloudflare Workers | HTTPS i sekrety od razu, bez opieki nad serwerem przez 14 dni | Własny VPS z Dockerem: więcej konfiguracji i punktów awarii |
| Claude Haiku 5.5 | Wymusza schemat odpowiedzi, czyta obrazy, niska cena | GLM-5.3-Flash: tryb JSON bez wymuszania schematu |
| Odczyt PDF w przeglądarce | Mniej danych do wysłania, mało pracy procesora w Workerze | Wysyłanie całego pliku na backend |
| Jeden schemat Zod dla obu stron | Zmiana pola od razu psuje typy tam, gdzie trzeba poprawić kod | Osobne definicje na froncie i backendzie |
| Bez routera | Jeden ekran, brak problemu z adresami na GitHub Pages | HashRouter |
| Bez n8n | Logika zostaje w repo, da się ją testować i ocenić | Workflow w n8n |

## Ryzyka

| Ryzyko | Co robimy |
|---|---|
| Polecenia ukryte w treści PDF | Tekst jako dane, brak narzędzi, schemat, czyszczenie znaków Unicode, wykrywanie tekstu niewidocznego, ostrzeżenie `EMBEDDED_INSTRUCTION`, test na dokumencie z takim poleceniem |
| Model podaje błędną kwotę | Sprawdzenie, czy kwota występuje w tekście, i ostrzeżenie w wyniku |
| Ktoś nadużyje publicznego API | Limit żądań i rozmiaru w Workerze, limit wydatków na koncie AI |
| Analiza dłuższa niż 30 sekund | Pomiar od etapu 3, dobór ustawień modelu |
| Kod trudny do wyjaśnienia | Mało plików, proste rozwiązania, omówienie po każdym etapie |

## Etap 0: lista

- [x] Repo na GitHubie i lokalny folder
- [x] Podpis commitów
- [x] GitHub Pages przez Actions
- [x] Token i Account ID Cloudflare w sekretach GitHuba
- [x] Wybór modelu AI
- [x] Klucz Claude API
- [x] Akceptacja `AGENTS.md`, tego planu i `AI_LOG.md`
- [x] `.gitignore`, `.gitattributes`, `CLAUDE.md`
- [x] Pierwszy commit na `main`
- [x] Branch `feature/pi-000-project-setup` z dokumentami
- [x] Scalony pull request
