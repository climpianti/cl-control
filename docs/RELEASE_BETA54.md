# CL Control 3.5.3-beta.54 — Ricerca universale

Base: v3.5.3-beta.53. Candidata non pubblicata.

- Ricerca istantanea per nome o entity ID in ogni area, conservando i gruppi per categoria e le card originali.
- Ricerca nei sistemi Luci, Aperture, Clima, Multimedia, Telecamere e nei nuovi collegamenti Interruttori/Prese in Home.
- Filtri Tutti, Attivi, Spenti/inattivi con aggiornamento live, dispositivi attivi per primi. Entità non disponibili o non binarie rimangono in Tutti. I comandi non vengono azionati dalla ricerca. Le azioni collettive delle luci non sono mostrate durante i filtri per evitare ambiguità.
- Utenti limitati: ricerca sulle sole entità già autorizzate, indice per prese/interruttori e altri dispositivi area-only; conferma e ACL dei pulsanti speciali conservate. Nessun nuovo privilegio nativo HA.
- Le card aggregate Sicurezza ed Energia restano separate; non sono liste di dispositivi filtrabili.
- Test offline e browser simulato; collaudo reale su Home Assistant richiesto prima di considerare confermata la resa grafica.
