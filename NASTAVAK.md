# Nastavak rada – online Belot (stanje 9. 12. 2026.)

## Pravila rada (važno)
- Radi se **samo s mobitela preko GitHuba** (Claude Code sesija u oblaku).
- **Ne koristiti službeno računalo ni GS mrežu** – ništa ne spajati na njih i ne predlagati rad na njima.
- APK se gradi na GitHubu (Actions → Belot-apk) i instalira na mobitel.

## Gotovo
- `web/js/engine.js` – pravila i računalni igrači; `index.html` ga sada koristi (nema više dvije kopije pravila).
  Stare spremljene igre (v3) se automatski prebace u novi oblik.
- `web/js/net.js` – baza s dvije izvedbe istog sučelja:
  - **FireDB**: Firebase Realtime Database + anonimna prijava (SDK se učitava s gstatic.com tek kad zatreba)
  - **LocalDB** (`?local=1`): localStorage + BroadcastChannel, svaka kartica preglednika je jedan igrač
- `web/js/online.js` – sobe (kod od 5 znakova), čekaonica (izbor mjesta, pravila domaćina), domaćin vodi igru:
  - stanje: `rooms/{kod}/state`, karte: `rooms/{kod}/hands/{uid}`, puno stanje: `hostdata`, potezi: `actions`,
    `meta` (domaćin, status, pravila, sjedala), `presence`
  - računalo igra prazna mjesta i igrače odspojene dulje od 5 s; vrijeme za potez (15/30/60 s) po izboru
  - zvanja se gledaju dok svi ne pritisnu „Igraj“ (najviše 15 s); sljedeće dijeljenje kad svi potvrde
  - nastavak nakon ponovnog otvaranja (i za domaćina – iz `hostdata`); ulazak u igru u tijeku na mjesto računala
  - nova partija / povratak u čekaonicu (domaćin), izlazak iz sobe (domaćin zatvara sobu)
- `database.rules.json` – sigurnosna pravila (karte čita samo vlasnik, stanje piše samo domaćin, sjedalo zauzima samo onaj tko sjeda)
- `web/sw.js` – ne dira zahtjeve prema Firebaseu
- Android: dozvola INTERNET, igra se učitava preko WebViewAssetLoader (https://appassets.androidplatform.net)
  – zbog promjene adrese stara spremljena igra protiv računala i postavke kreću ispočetka
- Testirano (Playwright, `?local=1`, 3 kartice + računalo): čekaonica, cijela dijeljenja, odspajanje igrača,
  ponovno učitavanje domaćina. **S pravim Firebaseom još nije testirano** – treba ga napraviti prema README.md.

## Dodano kasnije
- Početna stranica (igra stoji dok je otvorena; „natrag” iz igre vodi na nju, s nje izlazi iz aplikacije).
- Karte u ruci složene 7 8 9 10 J Q K A, boje izmjenično, adut prvi.
- Zvanja: „Imaš li zvanja?” → Nemam / Imam → igrač sam označi karte → „Zovi 20/50…” ili „Ne zovem”.
  Pitaju se svi ljudski igrači (da se ne otkrije tko ima zvanje); računalo uvijek zove. Belot (8 u nizu) se zove sam.
- Vrijeme za potez 20 s (postavke / pravila sobe); kad istekne, slabiji potez (nasumična dopuštena karta, „dalje”, bez zvanja).
- Računalo igra po pravilima iskusnih igrača (zvanje ~70 %, odbacivanje, vraćanje boje, podigravanje aduta).
- Novi stol i slike karata (SVG-cards, LGPL).

## Što treba napraviti vlasnik
- Firebase projekt i `web/firebase-config.js` – upute u README.md (sve se može s mobitela).

## Ideje / ostalo
1. Ako domaćin zatvori aplikaciju, igra stoji dok se ne vrati (ostali vide „⚠ domaćin nije spojen“).
   Moguće proširenje: preuzimanje uloge domaćina iz `hostdata`.
2. **Google Play**:
   - targetSdk 36, AGP 8.13 / Gradle 8.13
   - rubovi ekrana (edge-to-edge insets), predictive back (OnBackInvokedCallback)
   - adaptivna ikona, potpisivanje izdanja (keystore.properties), AAB
   - politika privatnosti (spominje anonimnu prijavu i Firebase), feature graphic 1024×500
   - zatvoreno testiranje s 12 testera kroz 14 dana (za nove osobne račune)

## Kako nastaviti
U Claude Code sesiji spojenoj na GitHub repozitorij napiši:
„Pročitaj NASTAVAK.md i nastavi raditi online verziju Belota.“

### Dodano: lobby, javne/privatne sobe, ažuriranje
- Online: Lobby (popis javnih soba, `lobby/` čvor u bazi), "Napravi javnu sobu", "Napravi privatnu sobu" (ulaz samo kodom). Domaćin u čekaonici može sobu prebaciti javna/privatna.
- Karte u ruci razmaknute da zauzmu cijelu širinu ekrana.
- Ažuriranje: versionCode = 10 + broj GitHub izgradnje, isti ključ potpisa → nova verzija se instalira preko stare.
  Svaka izgradnja se objavljuje kao Release; stalna poveznica: https://github.com/antepj2310-art/Apk-posao/releases/latest/download/Belot.apk
  Aplikacija na početnoj sama pokaže "⬇️ Nova verzija" kad postoji novija.

### Dodano: jezici
- js/i18n.js: hrvatski (izvorni tekst u kodu) + engleski, njemački, francuski, talijanski, španjolski.
  t('hrvatski tekst {x}',{x}) vraća prijevod; pravila su cijeli tekst po jeziku (RULES).
- Imena sjedala, računala (online: oznaka #bot0..3 u stanju), MI/ONI i boje prevode se po jeziku.
- Kod prvog pokretanja bira se jezik (Hrvatski prvi); kasnije gumb "Jezik" na početnoj i u postavkama.
- Mađarice su bile isprobane pa uklonjene (korisniku se nisu svidjele).

## Računala čitaju igru (prosinac 2026.)
- engine.js: `readWeights()` – iz zvanja (tko je zvao / rekao dalje), odbacivanja, otvaranja boja i vučenja aduta
  procjenjuje tko vjerojatno ima koju kartu; `sampleWorld()` po tome bira moguće rasporede za simulaciju (razina Jako).
- Mjereno: vlasnik nepoznate karte pogođen u 46,7 % slučajeva umjesto 45,3 %; u bodovima oko +2,5 po paru ruku
  (unutar mjerne nesigurnosti). Jačina zaključaka: `READ_K=2`.

## Rang igrača – OpenSkill (prosinac 2026.)
- web/js/rating.js: OpenSkill (Weng–Lin, Plackett–Luce) za dva para; rezultati se poklapaju s bibliotekom
  openskill 5.2.0 (tests/rang_test.js). Bodovi = 1000 + 40·(mu − 3·sigma). Rangovi: Bronca <1450, Srebro, Zlato 1650,
  Platina 1800, Majstor bele 1950 (pragovi iz simulacije: ~5 % Majstora nakon 100 partija).
- Baza: players/{uid} = {name, mu, sigma, score, wins, losses, started, t, pending?}. Svaki igrač piše samo svoj zapis.
  Na početku rangirane partije upiše se poraz i started+1 (pending); na kraju se ispravi na pobjedu/poraz.
  Tko izađe ili ugasi aplikaciju, ostaje mu poraz → prekinute = started − wins − losses.
  Ako netko izađe (ili je neriješeno), ostalima se partija ne broji (vraća se stanje prije).
- Rangirane su samo javne sobe sa sva 4 igrača. Rang lista: gumb 🏆 na početnoj (top 50, ulazi se nakon 10 partija).
- database.rules.json: novi čvor players (ograničen skok bodova po zapisu). TREBA OBJAVITI u Firebase konzoli.
- Bez Cloud Functions igrač može lažirati svoj zapis (ograničeno pravilima) – prava zaštita traži plan Blaze.

## Računi – prijava e-mailom (prosinac 2026.)
- Firebase Auth Email/Password uključen. Registracija = linkWithCredential na anonimni račun (isti uid → rang ostaje).
- Profil (ikona gore desno na početnoj): Sačuvaj rang / Prijavi se / Odjava / Obriši račun + vlastita statistika, zaboravljena lozinka (Firebase šalje e-mail).
- Jedinstvena imena: names/{ključ} = uid; players/{uid}.reg = ključ. Na rang listu ulaze samo prijavljeni igrači.
- Brisanje računa (traži Google Play): briše names, players i Firebase korisnika (uz potvrdu lozinkom).
- database.rules.json: čvor names + players.reg; TREBA PONOVNO OBJAVITI pravila.

## Zlatnici (besplatni)
- wallet/{uid}: coins, dayNo (lokalni dan), streak, adWin, adCount. Kartica 🪙 gore lijevo na početnoj.
- Dobrodošlica 200 + dnevni bonus 50/60/70/80/90/100/150 (niz dana zaredom), reklama +50, najviše 5 u 24 h.
- Android: AdMob rewarded preko JS mosta BelotAds.show() -> window.onAdReward(ok,razlog). Zasad TESTNI ID-jevi u android/app/build.gradle.
- Pravila baze ograničavaju svaki upis (čvor wallet).
- Ulozi: meta.stake (0/50/…/2000), samo uz 4 igrača, najviše pola zlatnika (seats.sN.coins + pravilo coins >= 2×ulog). Na početku wallet.pending={room,mid,stake} i coins−ulog; domaćin na kraju upiše rooms/{kod}/coinres/{mid}/{uid}=w|l|v; igrač si isplati 2×ulog / ulog / ništa. Nova partija s ulogom ide preko čekaonice.
- Svi prozori s gumbom Zatvori/Natrag dobivaju ✕ gore desno (openModal).

## Društveno: avatari, emoji, prijatelji
- Avatar (emoji iz AVATARS u index.html) bira se u Profilu; localStorage belot.av, ide u seats.sN.av, players.av, online.av. Za stolom pub.avs.
- Emoji/brze poruke: gumb 😊 za stolom → akcija 'emo' domaćinu → pub.emo {id,s,k} → oblačić kod svih. Samo s popisa EMO_ALL, 3 s razmaka.
- Prijatelji: online/{uid} (presence), friends/{uid}/{f}=ime, invites/{uid}/{f}={name,room,t}. Dodaje se po imenu s računa (names/). "Pozovi" izvan sobe napravi privatnu sobu.
