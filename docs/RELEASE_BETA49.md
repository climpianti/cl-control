# CL Control 3.5.3-beta.49 — Sistemi: dispositivi attivi in evidenza

Base: v3.5.3-beta.48. Mantiene telecomando VIDAA e le funzionalità precedenti.

## Novità
- Nelle viste **Sistemi → Luci, Aperture, Clima e Multimedia** i dispositivi attivi sono visualizzati per primi nella sezione **Attivi**, seguiti dagli altri in **Altri dispositivi**.
- L'ordine degli ambienti e l'ordine installatore dei dispositivi dentro ciascun ambiente restano invariati.
- Gli stati sono letti da Home Assistant in tempo reale; la lista cambia automaticamente quando un dispositivo cambia stato, senza duplicare le card.
- La ricerca per nome o entity ID continua a funzionare sulle sezioni riordinate.
- Quando nessun dispositivo è attivo rimane il raggruppamento originale per ambiente, senza intestazioni aggiuntive.

## Classificazione
- **Luci**: `on`.
- **Aperture**: qualsiasi stato disponibile diverso da `closed`.
- **Clima**: modalità disponibile diversa da `off`.
- **Multimedia**: `on`, `idle`, `paused`, `playing`, `buffering`.
- `unknown`, `unavailable` e stati mancanti non risultano attivi.
- Nei gruppi Luci, i pulsanti di accensione/spegnimento dell'intera area non vengono duplicati: restano nella prima sezione dell'area.

Nessun servizio di controllo viene richiamato per ordinare o rilevare lo stato. Non modifica entità, automazioni, impostazioni installatore o altre viste (sicurezza e telecamere).

## Collaudo
1. Verificare che ogni vista mostri gli attivi prima dei non attivi, conservando l'ordine delle aree.
2. Cambiare lo stato di un dispositivo in condizioni sicure e verificare il riordino senza ricaricare la pagina.
3. Provare la ricerca con attivi e non attivi e verificare che la ricerca non cambi gli stati.
4. Verificare i pulsanti di area nelle Luci, il comportamento con dispositivi non disponibili e l'assenza di doppie card.
5. Con nessun dispositivo attivo verificare la disposizione tradizionale per area.

Rollback: reinstallare `v3.5.3-beta.48`.