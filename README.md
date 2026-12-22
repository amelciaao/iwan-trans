# Transport Publiczny Gminy Iwanowice (Linie L1–L3)

Nieoficjalna aplikacja webowa w **Vue 3 + Vite** prezentująca rozkłady jazdy oraz wyszukiwarkę bezpośrednich połączeń dla linii L1–L3 Gminy Iwanowice.

## Funkcje
- **Wyszukiwarka połączeń** z wyborem linii, dnia tygodnia, godziny odjazdu oraz komponentem wyboru przystanków (`RouteStopSelector`) z filtrowaniem na żywo.
- **Rozkłady jazdy** według linii, kierunku, dnia tygodnia oraz wybranego przystanku (`StopPicker`) lub pełnej trasy.
- **Automatyczne wykrywanie typu dnia** na podstawie wybranej daty oraz weryfikacja daty obowiązywania rozkładu (`valid_from`).
- **Motywy kolorystyczne**: *Dzień*, *Noc* oraz *Auto* (zgodnie z ustawieniami systemu i zapisem w `localStorage`).
- **Easter egg z petycją** (`PetitionEasterEgg`) przy braku połączeń, generujący wiadomość `mailto:` na adres `sekretariat@iwanowice.pl`.

## Uruchomienie lokalne
```bash
npm install
npm run dev
```