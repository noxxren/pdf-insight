# pi-001: Pusta aplikacja online

**Obszar:** platform · **Wymagania:** F-07 · **Stan:** gotowe

## Cel

Strona i API działają publicznie, zanim powstanie właściwa funkcja. Problemy z wdrożeniem wychodzą na początku, a nie przed oddaniem.

## Jak działa

1. Strona na GitHub Pages pyta Workera o `GET /health`.
2. Worker odpowiada `{ "status": "ok" }`.
3. Stan API pokazuje kropka obok tytułu (zmiana w pi-003): zielona i pulsująca, gdy API działa, żółta po kodzie 429 (przekroczony limit zapytań), czerwona przy każdym innym błędzie, szara podczas sprawdzania. Opis znaczenia koloru pojawia się po najechaniu albo ustawieniu fokusu. Kliknięcie kropki sprawdza połączenie ponownie, a bez kliknięcia strona sprawdza je co 60 s. Puls wyłącza się przy ustawieniu systemu „ogranicz animacje”.

Pull request uruchamia lint, typy, testy i build. Po scaleniu do `main` te same kontrole poprzedzają wdrożenie Workera, a potem strony.

## Pliki

| Plik | Rola |
|---|---|
| `web/src/api/client.ts` | Jedyne miejsce z zapytaniami do API |
| `web/src/components/ApiStatus.tsx` | Kropka stanu API z opisem |
| `web/src/lib/useApiStatus.ts` | Sprawdzanie połączenia co minutę i zamiana kodu odpowiedzi na stan |
| `worker/src/index.ts` | Adres `/health` i CORS |
| `worker/wrangler.jsonc` | Nazwa Workera i dozwolona domena |
| `.github/workflows/ci.yml` | Kontrole i wdrożenie |

## Decyzje

| Decyzja | Dlaczego |
|---|---|
| CORS dla jednej domeny z ustawień | Lokalnie skrypt `dev` podmienia ją na `localhost`, więc kod jest ten sam |
| TypeScript 6.0 zamiast 7 | `typescript-eslint` nie obsługuje jeszcze wersji 7 |
| `wrangler` z projektu, bez gotowej akcji | Ta sama wersja lokalnie i w CI |

## Gotowe, gdy

- [x] Publiczne demo pokazuje „API działa”
- [x] Obca strona nie dostaje zgody CORS
- [x] Wdrożenie rusza tylko z `main`

## Ograniczenia

CORS działa tylko w przeglądarkach. Limit żądań dojdzie razem z analizą AI (pi-003).
