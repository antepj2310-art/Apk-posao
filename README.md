# Belot – Android aplikacija

Bela u četvero prema pravilima iz `pravila-igre-bela-belot.pdf`.
Ti i partner (MI) igrate protiv dva računalna protivnika (VI). Igra protiv računala radi bez interneta.
Postoji i **online igra** u četvero s prijateljima – prazna mjesta igra računalo (vidi dolje).

## Što je u mapi

| Mapa / datoteka | Čemu služi |
|---|---|
| `web/index.html` | Izgled igre i igra protiv računala |
| `web/js/engine.js` | Pravila igre i računalni igrači |
| `web/js/net.js`, `web/js/online.js` | Online igra: veza s bazom, sobe, čekaonica, domaćin |
| `web/cards/` | Slike karata (SVG-cards, David Bellot, licenca LGPL-2.1 – vidi `web/cards/IZVOR.txt`) |
| `web/firebase-config.js` | Podaci tvog Firebase projekta (upisuješ ih sam) |
| `database.rules.json` | Sigurnosna pravila baze (kopiraju se u Firebase konzolu) |
| `web/manifest.webmanifest`, `web/sw.js`, `web/icon-*.png` | Za instalaciju kao web-aplikacija (PWA) |
| `android/` | Android Studio projekt koji igru pakira u pravi **APK** |
| `.github/workflows/android.yml` | Automatska izgradnja APK-a na GitHubu |

## Kako je staviti na mobitel – 3 načina

### 1) Najbrže: samo datoteka (bez instalacije)
Kopiraj cijelu mapu `web` na mobitel (USB kabel, e-mail, Google Drive…) i otvori je u **Chromeu**.
Igra radi odmah; ikonu na početni zaslon dodaš preko izbornika ⋮ → *Dodaj na početni zaslon*.

### 2) Pravi APK preko Android Studija
1. Instaliraj [Android Studio](https://developer.android.com/studio) (besplatno).
2. *File → Open* → odaberi mapu `android`.
3. Pričekaj da se projekt učita (prvi put skida Gradle i Android SDK).
4. *Build → Build App Bundle(s) / APK(s) → Build APK(s)*.
5. APK je u `android/app/build/outputs/apk/debug/app-debug.apk` – prebaci ga na mobitel i instaliraj
   (mobitel će tražiti dozvolu za instalaciju iz nepoznatih izvora).

### 3) APK preko GitHuba (bez instalacije ičega na računalo)
Stavi cijelu mapu u (privatni) GitHub repozitorij. Workflow `Android APK` sam izgradi APK,
koji se preuzme pod *Actions → zadnje pokretanje → Artifacts → Belot-apk*.

## Pravila kako ih aplikacija provodi
- 6 karata + 2 talona; adut se zove nakon prvih 6, djelitelj mora zvati (**mus**).
- Smjer igre suprotan kazaljci na satu (Ti → Desni → Partner → Lijevi).
- Obavezno poštivanje boje i **iber** (jača karta); bez boje obavezan adut, i to jači od već bačenog aduta ako ga imaš.
  Kad je boja presječena adutom, ne mora se ibrati. Nedopuštene karte se ne mogu baciti.
- Zvanja: 4 dečka 200, 4 devetke 150, 4 A/10/K/Q 100, nizovi 20/50/100; priznaju se samo paru s najjačim zvanjem.
  **Belot** (8 u nizu) = odmah dobivena partija. **Bela** (K+Q u adutu) = 20, najavljuje se automatski.
- Zadnji štih +10 (ukupno 162). Štiglja +90 (može se isključiti).
- Prolaz = više od pola svih bodova; inače **pad** i sve ide protivniku (u listi „—“).
- Igra do 1001 (ili 501/701). Ako oba para prijeđu granicu, pobjeđuje veći zbroj; jednako = neriješeno.

## Postavke u igri (☰ → Postavke)
Granica igre, jačina protivnika (Lagano / Jako), brzina, štiglja, prednost aduta kod jednakih zvanja,
karte u 4 boje, bacanje s dva dodira.

Igra se sprema automatski – kad zatvoriš aplikaciju i ponovno je otvoriš, nastavlja se gdje si stao.

## Online igra (s prijateljima)

Jedan igrač u izborniku ☰ odabere **🌐 Igraj online → Napravi sobu** i ostalima pošalje kod od 5 znakova.
Ostali odaberu **Uđi u sobu** i upišu kod. U čekaonici se bira mjesto (partner sjedi nasuprot),
a domaćin bira pravila (do koliko se igra, jačina računala, vrijeme za potez…) i pokreće igru.

- Prazna mjesta igra računalo. U igru koja je u tijeku može se ući na mjesto računala.
- **Mobitel domaćina vodi igru** – neka mu aplikacija ostane otvorena dok se igra.
- Ako se igrač odspoji, nakon 5 sekundi za njega igra računalo, sve dok se ne vrati.
- Kad se aplikacija ponovno otvori, sama se vraća u sobu.

### Jednokratno podešavanje: besplatni Firebase projekt (može se s mobitela)
Online igra treba server. Koristi se Firebase (Google), besplatni plan *Spark* je dovoljan.

1. Otvori <https://console.firebase.google.com> i prijavi se Google računom → **Create a project**
   (ime npr. `belot`; Google Analytics možeš isključiti).
2. **Build → Authentication → Get started → Sign-in method → Anonymous → Enable → Save.**
3. **Build → Realtime Database → Create database** → lokacija *Belgium (europe-west1)* → *Start in locked mode*.
   Zatim kartica **Rules**: obriši sve, zalijepi sadržaj datoteke `database.rules.json` iz ovog repozitorija → **Publish**.
4. Kotačić ⚙ → **Project settings → Your apps → ikona `</>` (Web)** → ime `Belot` → **Register app**.
   Prikazat će se `firebaseConfig = { apiKey: ..., ... }`.
5. Na GitHubu otvori `web/firebase-config.js` → olovka ✏️ (Edit) → umjesto `null` upiši te podatke
   (primjer je u samoj datoteci; važno je da postoji i `databaseURL`) → **Commit changes**.
6. GitHub sam izgradi novi APK (*Actions → zadnje pokretanje → Artifacts → Belot-apk*). Instaliraj ga na sve mobitele.

Podaci iz `firebase-config.js` nisu tajni (vidljivi su u svakoj web aplikaciji) – bazu štite pravila iz koraka 3:
tuđe karte može čitati samo njihov vlasnik, stanje igre piše samo domaćin, a mjesto može zauzeti samo onaj tko sjeda.

### Proba bez Firebasea
Otvori igru u pregledniku na računalu preko lokalnog servera (npr. `python3 -m http.server` u mapi `web`)
s dodatkom `?local=1` (`http://localhost:8000/index.html?local=1`) u nekoliko kartica – svaka kartica je jedan igrač.
