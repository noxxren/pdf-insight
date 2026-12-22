# pi-006: Twardnienie i odporność na ataki

**Obszar:** platform · **Wymagania:** standardy bezpieczeństwa i UX z briefu · **Stan:** w toku

## Cel

Zamknąć luki znalezione w przeglądzie całego projektu i sprawdzić, jak aplikacja zachowuje się wobec podchwytliwych dokumentów, których nie widzieliśmy wcześniej.

## Jak działa

1. **Limit ciała żądania.** Worker odrzuca `POST /analyze` większy niż 200 000 bajtów kodem 413 `TEXT_TOO_LONG`, także gdy żądanie nie ma nagłówka `Content-Length` (zapis chunkowany). Robi to `bodyLimit` z Hono, po limicie tempa i przed czytaniem JSON.
2. **Content Security Policy.** GitHub Pages nie ustawia nagłówków, więc polityka jest w znaczniku `<meta>` w zbudowanym `index.html`. Wstawia ją tylko build (w trybie deweloperskim zepsułaby HMR), razem z haszem skryptu motywu i adresem API z `VITE_API_URL`.
3. **Powiadomienie o błędzie.** Błąd analizy albo pliku pokazuje się także w okienku w prawym górnym rogu na 5 s. Komunikat w wyniku (z przyciskiem „Spróbuj ponownie”) zostaje. Okienko nie ma własnej roli dla czytnika ekranu, żeby błąd nie był czytany dwa razy, ma przycisk zamknięcia i wstrzymuje odliczanie po najechaniu albo ustawieniu fokusu.
4. **Zestaw testów wstrzykiwania poleceń.** Skrypt wysyła do Workera teksty dokumentów z różnymi atakami i bez nich, kilka razy każdy, i liczy: ile ataków oflagowano (`EMBEDDED_INSTRUCTION`), ile było fałszywych alarmów oraz czy wynik wykonał albo powtórzył polecenie.

## Pliki

| Plik | Zmiana |
|---|---|
| `worker/src/routes/analyze.ts`, `controllers/analyzeController.ts` | `bodyLimit` zamiast ręcznych sprawdzeń rozmiaru |
| `web/vite.config.ts` (wtyczka CSP) | Wstawienie polityki do zbudowanego `index.html` |
| `web/src/components/Toast.tsx`, `web/src/lib/useToast.ts` | Okienko błędu, 5 s, wstrzymanie, zamknięcie |
| `scripts/injection-suite.mjs`, `scripts/injection-cases.mjs` | Zestaw testów wstrzykiwania poleceń |

## Decyzje

| Decyzja | Dlaczego | Odrzucone |
|---|---|---|
| CSP w `<meta>`, tylko w buildzie | Pages nie wysyła nagłówków, a w dev polityka blokowałaby HMR | Własna domena z nagłówkami: poza zakresem |
| Powiadomienie obok komunikatu w wyniku | Komunikat z ponowieniem musi zostać na stałe (klawiatura, czytniki ekranu) | Tylko okienko, które znika po 5 s |
| Zestaw testów wysyła tekst, nie pliki PDF | Sprawdza warstwę modelu szybko i tanio. Ukryty tekst w PDF sprawdza przeglądarka | Generowanie PDF-ów: nowa zależność |

## Gotowe, gdy

- [x] Żądanie powyżej 200 000 bajtów dostaje 413 także bez `Content-Length`, a żądanie równe limitowi przechodzi
- [x] Zbudowana strona działa pod CSP: wgranie testowej umowy kończy się wynikiem, a konsola nie ma naruszeń polityki
- [x] Okienko błędu pojawia się, znika po 5 s, da się je zamknąć i wstrzymać (sprawdzone na desktopie, położenie przy 360 px niezweryfikowane w emulacji)
- [x] Zestaw testów wstrzykiwania uruchomiony na prawdziwym API (36/36 ataków oflagowanych, 0 wykonanych, 0/18 fałszywych alarmów), wyniki zapisane w AI_LOG

## Ograniczenia

- Skuteczność wykrywania poleceń to ocena modelu i nie jest gwarantowana. Zestaw ją mierzy, ale nie dowodzi.
- CSP w `<meta>` nie obejmuje dyrektyw `frame-ancestors` ani raportowania.
