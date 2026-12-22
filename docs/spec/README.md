# Specyfikacje

Krótki opis każdej funkcji: co robi, jak działa i dlaczego tak. Kolejność prac jest w [PLAN.md](../PLAN.md).

## Spis

| Numer | Obszar | Funkcja | Stan |
|---|---|---|---|
| [pi-001](platform/pi-001-deploy-skeleton.md) | `platform` | Pusta aplikacja online | gotowe |
| [pi-002](pdf/pi-002-pdf-reading.md) | `pdf` | Wgrywanie i odczyt PDF | gotowe |
| [pi-003](ai/pi-003-ai-analysis.md) | `ai` | Analiza AI | gotowe |
| [pi-004](result/pi-004-result-export.md) | `result` | Wynik i eksport | gotowe |
| [pi-006](platform/pi-006-quality.md) | `platform` | Twardnienie i odporność na ataki | w toku |

## Zasady

- Ścieżka: `docs/spec/[obszar]/pi-[NUMER]-[krotka-nazwa].md`. Numer i nazwa są takie same jak w branchu.
- Obszary: `platform` (wdrożenie, CI), `pdf` (plik i tekst), `ai` (analiza), `result` (wynik i eksport). Nowy obszar dopisujemy tutaj.
- Specyfikacja powstaje przed kodem, a przed pull requestem poprawiamy ją do stanu faktycznego.
- Gdy późniejsza zmiana unieważnia opis, poprawiamy go i wskazujemy numer nowej specyfikacji.
- Najwyżej jedna strona. Nie przepisujemy kodu.

## Wzór

```markdown
# pi-000: Nazwa

**Obszar:** … · **Wymagania:** F-00 · **Stan:** w toku

## Cel
## Jak działa
## Pliki
## Decyzje
## Gotowe, gdy
## Ograniczenia
```
