# CL Control 3.5.3-beta.53 — Home responsive e contrasto User Manager

Candidata non pubblicata. Base: v3.5.3-beta.52.

- Home: preferiti, sistemi, aree per piano e sistemi CL utilizzano sezioni a larghezza disponibile. Griglia Lovelace responsive: due card per riga su telefono, fino a sei su desktop, da verificare su HA reale. Intestazioni di piano a riga intera, ordine e navigazione invariati.
- Preferiti live: nessuna colonna laterale riservata; griglia senza espansione eccessiva delle singole card.
- Gestione utenti: palette chiara su superficie scura anche con tema HA chiaro; select e ricerca coerenti, warning leggibile, layout senza overflow.
- Nessuna modifica alle ACL, nessuna pubblicazione automatica. Test browser simulati e verifica strutturale; collaudo reale su HA da completare.

- Profili personalizzati: ripristino header, benvenuto, card di sistema e area, card originali dei dispositivi, ricerca e gruppi. Le entità accessorie, i preferiti e le memorie non autorizzate restano escluse; i pulsanti speciali conservano conferma e verifica backend. La grafica non cambia il perimetro di sicurezza dei profili HA/CL.
