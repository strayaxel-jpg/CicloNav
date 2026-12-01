# CicloNav – navigatore per bici (OpenCycleMap / CyclOSM)

App Android: mappa con piste ciclabili e sentieri, ricerca destinazione,
calcolo percorso per bici (BRouter, ripiego OSRM) e navigazione con istruzioni vocali in italiano.

## Ottenere l'APK

### Opzione A – GitHub (nessun programma da installare)
1. Crea un repository su GitHub e carica il contenuto di questa cartella.
2. Il workflow `.github/workflows/build-apk.yml` parte da solo (scheda **Actions**).
3. Dopo ~5 minuti scarica l'artefatto **CicloNav-apk** → `app-release.apk`.

### Opzione B – Android Studio
Apri la cartella, attendi la sincronizzazione Gradle, poi
**Build → Build App Bundle(s) / APK(s) → Build APK(s)**.

## Installazione sul telefono
Copia l'APK sul telefono, aprilo e consenti "Installa app sconosciute".
Al primo avvio concedi l'accesso alla posizione.

## Mappe
- **OpenCycleMap** (Thunderforest): serve una API key gratuita (piano Hobby Project,
  thunderforest.com). Incollala in 🗺️ → "Chiave OpenCycleMap".
- **CyclOSM**: gratuita, attiva di default; evidenzia piste, corsie, sterrati e sentieri.
- Sovrapposizioni Waymarked Trails: itinerari ciclabili e MTB.

## Uso
- Cerca una destinazione o **tieni premuto** sulla mappa.
- Scegli il profilo: Ciclabili, Più sicuro, Bici da strada, MTB/sentieri, Più corto.
- I segnaposto sono trascinabili. "Avvia navigazione" segue il GPS, annuncia le svolte
  e ricalcola se esci dal percorso. Lo schermo resta acceso durante l'uso.

Serve una connessione dati (mappe e percorsi sono online).
