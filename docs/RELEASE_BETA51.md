# CL Control 3.5.3-beta.51 — User Manager: pulsanti speciali per singolo utente

**Base:** v3.5.3-beta.50. Versione candidata alla revisione e al collaudo; non attivare i profili dei clienti senza verifiche.

## Modifiche

- In **Installatore → Gestione utenti** compare un elenco ricercabile di pulsanti speciali rilevati da CL Control (entità `button.*` e `input_button.*`).
- L'installatore può assegnare individualmente, per esempio, **Apertura Scala** senza concedere tutti i pulsanti speciali o tutte le aree.
- Gli ID autorizzati vengono salvati in `user_access.profiles.<user_id>.command_entities`, limite 32 pulsanti per utente, default vuoto. Le configurazioni beta.50 restano compatibili.
- Aree e sistemi, anche se contengono il gruppo `commands`, **non** concedono automaticamente i pulsanti speciali.
- La dashboard limitata mostra solo i pulsanti autorizzati come card CL Control, con conferma obbligatoria.
- Premendo il pulsante da una dashboard limitata, il frontend invia `cl_control/users/command/press`; il backend verifica utente autenticato, ID esatto, presenza nel registro CL, disponibilità e permesso HA di controllo prima di chiamare `button.press` o `input_button.press`.
- I comandi correttamente eseguiti e gli errori sono registrati nel logger CL Control, senza riportare credenziali.
- I profili restano disattivati per default e la dashboard degli amministratori non cambia.

## Ambito e limiti di sicurezza

Questa è **una protezione delle card e degli endpoint CL Control**, non un sistema generale di autorizzazione HA. Gli account che accedono a Home Assistant possono richiamare servizi nativi al di fuori della dashboard CL Control, secondo i privilegi HA. Non utilizzare i profili CL Control come barriera di sicurezza per ingressi, serrature, cancelli o scenari critici senza un isolamento completo.

I pulsanti `script.*`, `switch.*` e le azioni composte non sono assegnabili da questo selettore in beta.51. I sistemi allarme, serrature e sirene restano esclusi.

## Casi da collaudare

1. Amministratore: invariato.
2. Utente senza profilo: nessuna card.
3. Angelo con Energia e solo `input_button.apertura_scala` (esempio): vede Energia e quel pulsante, non gli altri comandi.
4. Selezionare solo l'area Strada oppure il sistema Comandi: **nessun** pulsante senza concessione singola.
5. Premere Annulla nella conferma: nessuna chiamata a HA.
6. Tentare tramite WebSocket il press di un pulsante non autorizzato: risposta `not_allowed`, nessun servizio HA chiamato.
7. Entità rimossa/indisponibile: non si invia il comando.
8. Test su due sessioni Home Assistant separate e audit dei log. Nessun comando reale viene inviato durante i test automatici.

**Rollback:** v3.5.3-beta.50; disattivare la gestione utenti prima del downgrade se necessario.
