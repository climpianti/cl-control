# CL Control 3.5.3-beta.50 — User Manager (prima fase)

**Base:** v3.5.3-beta.49. **Canale:** beta di sviluppo; non pubblicare o distribuire in produzione senza test, review e prove su più utenti.

## Funzioni introdotte
- Nuova card **Gestione utenti** dentro la pagina **Installatore**, accessibile solo agli amministratori HA con PIN Installatore sbloccato.
- Associa utenti Home Assistant già presenti ad aree e sistemi CL Control.
- Scelte per utente: solo aree, solo sistemi, oppure intersezione aree + sistemi.
- Configurazione salvata separatamente dai dati frontend, non esposta in `cl_control/config/get`.
- Una dashboard limitata è generata **lato server** per ciascun utente standard quando la funzione è attiva. Le entità e i dettagli di configurazione esclusi non compaiono nel payload limitato.
- **Energia** è un dato globale e deve essere autorizzato esplicitamente, anche quando si selezionano una o più aree. Modalità sola lettura granulari non sono ancora implementate.
- **Sicurezza, serrature, sirene, comandi speciali, scene personalizzate e configurazione tecnica** non sono presenti nella dashboard ristretta iniziale.
- Per gli utenti con profili limitati, le API CL più sensibili (sicurezza, assistenza, preferiti, configurazione) sono bloccate.
- Configurazione inizialmente disabilitata: aggiornando la beta tutti gli accessi correnti rimangono invariati.
- Gli amministratori continuano a usare la dashboard integrale.

## Importante: restrizioni di HA
**Questo non implementa un controllo accessi completo di Home Assistant.**
La selezione di profili limita soltanto le viste generate da CL Control e alcuni servizi WebSocket CL Control. Un utente con un normale login HA può tuttora usare altre dashboard HA, servizi nativi, API e automazioni secondo le autorizzazioni che Home Assistant concede. Non usarla per isolamento di sicurezza fra clienti, inquilini, ospiti o locali indipendenti. Per quello servirà una soluzione di accesso/app dedicata con backend che controlla anche ogni comando.

## Funzioni non presenti
- Creazione/cancellazione di utenti e credenziali HA: effettuarla da **Impostazioni → Persone → Utenti**.
- Scadenze temporali degli accessi e audit dettagliato.
- Restrizione universale delle API native di Home Assistant.
- Permessi per singola entità e separazione visualizza/comanda.
- Configurazione di utente Angelo sulla demo: nessuna modifica automatica agli utenti.

## Test obbligatori prima del rilascio
1. Test Python e JavaScript; validazione archive e dipendenze frontend.
2. Utente standard con nessun profilo: dashboard con nessun accesso.
3. Utente standard solo area Strada: nessuna entità Camera.
4. Utente solo Luci: esclusione degli altri sistemi.
5. Utente solo Energia: nessun comando o modifica sulle altre funzioni CL.
6. Utente amministratore: dashboard e configurazione originali.
7. Funzione disattivata: nessuna regressione rispetto alla beta.49.
8. Test di sicurezza delle API CL e controllo del traffico WebSocket.
9. Verifica del comportamento accessi HA nativi e della documentazione dei limiti.

**Rollback:** v3.5.3-beta.49; disattivare la funzione prima del downgrade se attivata.
