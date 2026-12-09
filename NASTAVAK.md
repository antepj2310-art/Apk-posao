# Nastavak rada – online Belot (pauzirano 9. 12. 2026.)

## Što radi sada
- `web/index.html` – **gotova igra protiv računala** (sve u jednoj datoteci). Ovo se koristi u APK-u.
- `android/` – Android Studio projekt koji pakira `web/` u APK.

## Što je započeto
- `web/js/engine.js` – nova verzija logike igre (još **nije spojena** na `index.html`). Dodano:
  - pravila sobe: `zvanja`, `bela`, `stiglja`, `overtrump` (obavezno nadrezivanje), `trumpPriority`, `limit`, `level`, `turnTime`
  - `publicOf(g)` – dio stanja koji smiju vidjeti svi igrači (bez tuđih karata)
  - `toView(pub, mojeSjedalo, mojaRuka)` – okreće stol tako da je svaki igrač dolje, a „MI“ je uvijek njegov par

## Dogovoreni plan za online igru
1. **Server: Firebase Realtime Database** (besplatni Spark plan) + anonimna prijava.
   Vlasnik projekta mora sam napraviti Firebase projekt i upisati podatke u `web/firebase-config.js`.
2. **Domaćin vodi igru**: mobitel koji napravi sobu drži cijelo stanje, provjerava poteze i upravlja računalnim igračima na praznim mjestima.
   Ostali šalju poteze u `rooms/{kod}/actions`, a domaćin objavljuje:
   - `rooms/{kod}/state` – javno stanje (JSON tekst)
   - `rooms/{kod}/hands/{uid}` – karte pojedinog igrača, čitljive samo njemu
   - `rooms/{kod}/hostdata` – puno stanje, samo za domaćina (nastavak nakon ponovnog otvaranja)
   - `rooms/{kod}/meta` – domaćin, status (lobby/playing), pravila, sjedala `{uid, name}`
   - `rooms/{kod}/presence/{uid}` – tko je spojen
3. **Sobe**: kod od 5 znakova. Postoje „Napravi sobu“ i „Uđi kodom“.
   U čekaonici se bira sjedalo (partner), domaćin podešava pravila i pokreće igru. Prazna mjesta igra računalo.
   Može se ući i u igru koja je u tijeku, na mjesto računala.
4. **Vrijeme za potez** (po izboru). Za igrača koji se odspoji nakon nekoliko sekundi igra računalo.
5. **Lokalni testni način** `?local=1`: LocalDB preko localStorage i BroadcastChannel, s istim sučeljem kao Firebase.
   Tako se više kartica preglednika ponaša kao više igrača.
6. **Sigurnosna pravila** (`database.rules.json`): karte čita samo vlasnik, stanje piše samo domaćin, a sjedalo može zauzeti samo onaj tko sjeda.
7. **Google Play**:
   - targetSdk 36, AGP 8.13 / Gradle 8.13
   - dozvola INTERNET
   - WebViewAssetLoader (https://appassets.androidplatform.net)
   - rubovi ekrana (edge-to-edge insets), predictive back (OnBackInvokedCallback)
   - adaptivna ikona, potpisivanje izdanja (keystore.properties), AAB
   - politika privatnosti, feature graphic 1024×500
   - zatvoreno testiranje s 12 testera kroz 14 dana (za nove osobne račune)

## Kako nastaviti
Na računalu otvori ovu mapu u Claude Codeu i napiši:
„Pročitaj NASTAVAK.md i nastavi raditi online verziju Belota.“
