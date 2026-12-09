# Belot – Android aplikacija

Bela u četvero prema pravilima iz `pravila-igre-bela-belot.pdf`.
Ti i partner (MI) igrate protiv dva računalna protivnika (VI). Igra radi bez interneta.

## Što je u mapi

| Mapa / datoteka | Čemu služi |
|---|---|
| `web/index.html` | **Cijela igra** u jednoj datoteci (pravila, računalni igrači, izgled) |
| `web/manifest.webmanifest`, `web/sw.js`, `web/icon-*.png` | Za instalaciju kao web-aplikacija (PWA) |
| `android/` | Android Studio projekt koji igru pakira u pravi **APK** |
| `.github/workflows/android.yml` | Automatska izgradnja APK-a na GitHubu |

## Kako je staviti na mobitel – 3 načina

### 1) Najbrže: samo datoteka (bez instalacije)
Kopiraj `web/index.html` na mobitel (USB kabel, e-mail, Google Drive…) i otvori je u **Chromeu**.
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
