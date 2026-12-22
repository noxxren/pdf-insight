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
| 22.12.2026 | Krótka specyfikacja każdej funkcji w `docs/spec`, z numerem brancha | Pomysł człowieka, układ i wzór zaproponowało AI |

## Gdzie AI się pomyliło

| Etap | Co poszło źle | Jak to poprawiono |
|---|---|---|
| | *Brak wpisów. Uzupełniamy w trakcie pracy.* | |
