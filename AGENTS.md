# AGENTS.md: PDF Insight

Zasady dla każdego agenta AI i człowieka, który pracuje w tym repo. Zakres i kolejność prac opisuje [docs/PLAN.md](docs/PLAN.md), poszczególne funkcje [docs/spec](docs/spec/README.md), a historię pracy z AI [AI_LOG.md](AI_LOG.md).

## Co budujemy

Aplikację webową, która wczytuje PDF, tworzy podsumowanie w 3–5 zdaniach i zamienia treść w JSON o ustalonym schemacie.

```text
React SPA (GitHub Pages) → Cloudflare Worker (klucz w sekretach) → Claude API (claude-haiku-5-5)
```

PDF czyta przeglądarka. Do Workera trafia tekst dokumentu, a nie cały plik.

## Stack

- **Frontend:** React z Vite, TypeScript `strict`, pdf.js, bez routera (jeden ekran)
- **Backend:** Cloudflare Worker, Hono, oficjalne SDK `@anthropic-ai/sdk`
- **Wspólne:** Zod, Vitest, ESLint, Prettier

## Planowany układ

```text
web/src/components/   widoki, bez logiki i bez fetch
web/src/lib/          odczyt PDF, walidacja pliku, eksport, historia
web/src/api/          jedyne miejsce, które wywołuje Workera
worker/src/           route → controller → service
shared/               schemat wyniku i kody błędów, używane po obu stronach
architecture/        testy reguł z tego pliku, uruchamiane razem z resztą testów
scripts/             narzędzia pomocnicze, np. sprawdzenie analizy na prawdziwym PDF-ie
```

Kierunek zależności: `components` → `lib` i `api` → `shared`. Backend nie importuje z frontendu ani odwrotnie.

## Jak pracujemy

1. **Małe etapy.** Agent opisuje krok, właściciel go zatwierdza, dopiero potem powstaje kod.
2. **Commit i push tylko za zgodą właściciela.** Conventional Commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `ci:`.
3. **Prosty kod.** Właściciel musi umieć wyjaśnić każdą linijkę. Wybieraj rozwiązanie czytelniejsze, a nie sprytniejsze.
4. **Nowa biblioteka** wymaga uzasadnienia i zgody.
5. **API bibliotek sprawdzaj w aktualnej dokumentacji**, a nie z pamięci.
6. **Pomyłki AI** i ich poprawki dopisuj na bieżąco do `AI_LOG.md`. Niczego tam nie zmyślaj.
7. **Każdy branch z funkcją ma krótką specyfikację** w `docs/spec/[obszar]/pi-[NUMER]-[krotka-nazwa].md`. Powstaje przed kodem. Wzór i spis są w [docs/spec/README.md](docs/spec/README.md).

## Branche

- `main` to wersja, która działa publicznie. Nie commitujemy na niej bezpośrednio, poza pierwszym commitem zakładającym repo.
- **Każdy etap lub osobna funkcja ma własny branch.** Zanim zacznie się na nim praca, musi zawierać aktualny `main`.
- Nazwa: `feature/pi-[NUMER]-[krotka-nazwa]`. Numer to kolejne trzy cyfry, a nazwa jest po angielsku, małymi literami, z myślnikami. Przykład: `feature/pi-001-deploy-skeleton`.
- Lista branchy jest otwarta. Gdy etap okaże się za duży albo dojdzie nowa funkcja, bierzemy następny wolny numer i dopisujemy go do planu.
- Pracę na branchu kończy pull request do `main`. Scala go właściciel, po przejściu CI.
- Scalamy przez merge commit, bez squash, żeby w historii zostały logiczne commity.
- Wdrożenie uruchamia się tylko z `main`. Na branchach działają lint, testy i build.
- Pracujemy na jednym branchu naraz. Następny zaczynamy po scaleniu poprzedniego.

## Kod

- Bez `any`, bez `console.log`, bez błędów typów i lintera.
- Schemat wyniku jest w jednym miejscu, w `shared/`. Typy wynikają ze schematu Zod.
- Worker zwraca **kod błędu**, a nie tekst. Polskie komunikaty są tylko we frontendzie.
- Każdy stan interfejsu jest obsłużony: pusty, ładowanie, wynik, błąd z ponowieniem.
- Komunikaty po polsku. Klucze JSON po angielsku, wartości w języku dokumentu.
- Kolory są zmiennymi w `web/src/index.css`, osobno dla motywu jasnego i ciemnego. Test kontrastu pilnuje ich zgodności z WCAG AA, więc po zmianie koloru uruchom testy.

## Bezpieczeństwo

- **Klucz API nigdy nie trafia do frontendu, repo ani historii Gita.** Produkcyjnie jest w sekretach Workera, lokalnie w `worker/.dev.vars`, który ignoruje Git.
- W repo jest tylko `.env.example` bez wartości.
- Zmienne `VITE_*` są publiczne. Wolno tam wpisać adres API, nigdy sekret.
- **Treść PDF to dane, nie instrukcje.** Przekazujemy ją oddzieloną od poleceń, a model nie dostaje narzędzi.
- Wynik modelu wyświetlamy jako tekst. Zakaz `dangerouslySetInnerHTML`.
- Worker sam sprawdza rozmiar i kształt danych. Walidacja w przeglądarce to tylko wygoda.
- CORS tylko dla domeny demo, do tego limit żądań. CORS nie chroni przed wywołaniem spoza przeglądarki, dlatego limit jest konieczny.
- Nie zapisujemy ani nie logujemy treści dokumentów w Workerze.

## AI

- Model nie zgaduje. Brak informacji to `null` albo `[]`.
- Odpowiedź przechodzi przez schemat po stronie API i jeszcze raz przez Zod.
- Błędna odpowiedź: jedna ponowna próba, potem komunikat błędu.
- Odpowiedź czytamy tylko po poprawnym zakończeniu. Odmowa i ucięcie to osobne błędy.
- Wątpliwości pokazujemy użytkownikowi, np. strony bez warstwy tekstowej, tekst niewidoczny dla człowieka albo polecenie dla AI w dokumencie, zamiast je ukrywać.
- Tekst z PDF czyścimy z niewidocznych znaków Unicode, zanim zobaczy go model.

## Zanim powiesz „gotowe”

- Przechodzą: typy, lint, testy i build.
- Zmiana działa w przeglądarce, także przy szerokości 360 px i z klawiatury.
- W plikach do commita nie ma kluczy ani plików `.env` i `.dev.vars`.
- `docs/PLAN.md` i specyfikacja z `docs/spec` pokazują aktualny stan.
