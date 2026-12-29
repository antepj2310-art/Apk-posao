'use strict';
/* =====================================================================
   Jezici: hrvatski (izvorni tekst u kodu) + engleski, njemački, francuski,
   talijanski i španjolski. t('hrvatski tekst {x}',{x:..}) vraća prijevod.
   Prijevodi su nizovi redom: [en, de, fr, it, es].
   ===================================================================== */
const LANGS=[
  {code:'hr',name:'Hrvatski',flag:'🇭🇷'},
  {code:'en',name:'English',flag:'🇬🇧'},
  {code:'de',name:'Deutsch',flag:'🇩🇪'},
  {code:'fr',name:'Français',flag:'🇫🇷'},
  {code:'it',name:'Italiano',flag:'🇮🇹'},
  {code:'es',name:'Español',flag:'🇪🇸'},
];
const LANG_IDX={en:0,de:1,fr:2,it:3,es:4};
let LANG=(()=>{try{return localStorage.getItem('belot.lang')||null;}catch(e){return null;}})();
function langCode(){return LANG&&(LANG==='hr'||LANG in LANG_IDX)?LANG:'hr';}
function fmt(s,v){return v?String(s).replace(/\{(\w+)\}/g,(m,k)=>v[k]!==undefined?v[k]:m):s;}
function t(s,v){
  const i=LANG_IDX[langCode()];
  if(i!==undefined&&TR[s]&&TR[s][i]!==undefined)s=TR[s][i];
  return fmt(s,v);
}

/* imena po jeziku: sjedala (Ti, Desni, Partner, Lijevi), računala u online sobi, primjer imena */
const NAMES={
  hr:{seats:['Ti','Desni','Partner','Lijevi'],bots:['Ana','Boris','Cvita','Duje'],example:'Ante',teams:['MI','ONI']},
  en:{seats:['You','Right','Partner','Left'],bots:['Alice','Ben','Chloe','David'],example:'John',teams:['WE','THEY']},
  de:{seats:['Du','Rechts','Partner','Links'],bots:['Anna','Bernd','Clara','Dieter'],example:'Max',teams:['WIR','SIE']},
  fr:{seats:['Toi','Droite','Partenaire','Gauche'],bots:['Amélie','Bruno','Camille','Didier'],example:'Pierre',teams:['NOUS','EUX']},
  it:{seats:['Tu','Destra','Compagno','Sinistra'],bots:['Alessia','Bruno','Chiara','Dario'],example:'Marco',teams:['NOI','LORO']},
  es:{seats:['Tú','Derecha','Compañero','Izquierda'],bots:['Alba','Bruno','Carmen','Diego'],example:'Pablo',teams:['NOS','ELLOS']},
};
/* nazivi boja */
const SUIT_NAMES={hr:['Herc','Karo','Pik','Tref'],en:['Hearts','Diamonds','Spades','Clubs'],de:['Herz','Karo','Pik','Kreuz'],fr:['Cœur','Carreau','Pique','Trèfle'],it:['Cuori','Quadri','Picche','Fiori'],es:['Corazones','Diamantes','Picas','Tréboles']};
/* množina karata za zvanje "četiri iste" (J, 9, A, 10, K, Q) */
const RANK_PLURAL={
  hr:['dečka','devetke','asa','desetke','kralja','dame'],
  en:['Jacks','Nines','Aces','Tens','Kings','Queens'],
  de:['Buben','Neuner','Asse','Zehner','Könige','Damen'],
  fr:['Valets','Neuf','As','Dix','Rois','Dames'],
  it:['Fanti','Nove','Assi','Dieci','Re','Donne'],
  es:['Jotas','Nueves','Ases','Dieces','Reyes','Damas'],
};

/* Postavi sva imena ovisna o jeziku (poziva se pri pokretanju i promjeni jezika) */
function applyLang(){
  const L=langCode(),N=NAMES[L];
  const sn=SUIT_NAMES[L];
  SUIT_NAME.H=sn[0];SUIT_NAME.D=sn[1];SUIT_NAME.S=sn[2];SUIT_NAME.C=sn[3];
  TEAM_NAMES[0]=N.teams[0];TEAM_NAMES[1]=N.teams[1];
  const rp=RANK_PLURAL[L];
  ['J','9','A','10','K','Q'].forEach((r,i)=>{RANK_GEN[r]=rp[i];});
  document.documentElement.lang=L;
}
const SEAT_NAMES_ALL=Object.values(NAMES).map(n=>n.seats);
/* prikazno ime igrača: zadana imena sjedala i računala se prevode */
function displayName(raw,p){
  const N=NAMES[langCode()];
  if(raw===undefined||raw===null||raw==='')return N.seats[p]||'';
  const m=/^#bot(\d)$/.exec(raw);if(m)return N.bots[+m[1]];
  // igra protiv računala: računalni igrači dobiju imena (kao u online sobi)
  for(const s of SEAT_NAMES_ALL){const i=s.indexOf(raw);if(i>=0&&i===p)return p===0?N.seats[0]:N.bots[p];}
  if(raw==='Ti'&&p===0)return N.seats[0];
  return raw;
}

const TR={
/* ---- stol ---- */
'Izbornik':['Menu','Menü','Menu','Menu','Menú'],
'Dijeljenje':['This deal','Runde','Donne','Mano','Mano'],
'Zvanja':['Declarations','Meldungen','Annonces','Dichiarazioni','Cantos'],
'Ukupno':['Total','Gesamt','Total','Totale','Total'],
'Zadnji štih':['Last trick','Letzter Stich','Dernier pli','Ultima presa','Última baza'],
'Bela u četvero':['Four-player Bela','Bela zu viert','Belote à quatre','Bela in quattro','Bela para cuatro'],
'Zvanje aduta':['Choosing trump','Trumpfwahl','Choix de l’atout','Scelta della briscola','Elección del triunfo'],
'igra do {n}':['game to {n}','Spiel bis {n}','partie en {n}','partita a {n}','partida a {n}'],
'adut':['trump','Trumpf','atout','briscola','triunfo'],
'Adut':['Trump','Trumpf','Atout','Briscola','Triunfo'],
'Zvanje {p}':['Declared {p}','Meldung {p}','Annonce {p}','Dichiarazione {p}','Canto {p}'],
'Dalje':['Pass','Weiter','Passe','Passo','Paso'],
'igra računalo':['computer plays','Computer spielt','l’ordinateur joue','gioca il computer','juega el ordenador'],
'zvao adut':['called trump','hat Trumpf angesagt','a pris l’atout','ha chiamato briscola','eligió triunfo'],
'partner':['partner','Partner','partenaire','compagno','compañero'],
'djelitelj':['dealer','Geber','donneur','mazziere','repartidor'],
'Ti si zvao':['You called','Du hast angesagt','Tu as pris','Hai chiamato tu','Tú elegiste'],
'{n} je zvao':['{n} called','{n} hat angesagt','{n} a pris','{n} ha chiamato','{n} eligió'],
'Moraš zvati adut (mus)':['You must choose trump (forced)','Du musst Trumpf ansagen (Muss)','Tu dois prendre (obligé)','Devi scegliere la briscola (obbligo)','Debes elegir triunfo (obligado)'],
'Zoveš li adut?':['Do you call trump?','Sagst du Trumpf an?','Tu prends ?','Chiami la briscola?','¿Eliges triunfo?'],
'Čeka se: {w}':['Waiting for: {w}','Warten auf: {w}','En attente de : {w}','In attesa di: {w}','Esperando a: {w}'],
'Imaš li zvanja?':['Do you have declarations?','Hast du Meldungen?','As-tu des annonces ?','Hai dichiarazioni?','¿Tienes cantos?'],
'Nemam':['No','Nein','Non','No','No'],
'Imam':['Yes','Ja','Oui','Sì','Sí'],
'Dodirni u ruci karte koje zoveš.':['Tap the cards in your hand that you declare.','Tippe die Karten an, die du melden willst.','Touche les cartes de ta main que tu annonces.','Tocca le carte della mano che dichiari.','Toca las cartas de tu mano que cantas.'],
'Natrag':['Back','Zurück','Retour','Indietro','Atrás'],
'Ne zovem':['Don’t declare','Nicht melden','Ne pas annoncer','Non dichiaro','No canto'],
'Označene karte ({n}) nisu zvanje.':['The selected cards ({n}) are not a declaration.','Die markierten Karten ({n}) sind keine Meldung.','Les cartes choisies ({n}) ne forment pas une annonce.','Le carte scelte ({n}) non sono una dichiarazione.','Las cartas marcadas ({n}) no son un canto.'],
'Niz: barem 3 karte zaredom u istoj boji (7 8 9 10 J Q K A). Četiri iste: J, 9, A, 10, K ili Q.':['Sequence: at least 3 cards in a row in the same suit (7 8 9 10 J Q K A). Four of a kind: J, 9, A, 10, K or Q.','Folge: mindestens 3 Karten hintereinander in derselben Farbe (7 8 9 10 J Q K A). Vierling: J, 9, A, 10, K oder Q.','Suite : au moins 3 cartes qui se suivent dans la même couleur (7 8 9 10 J Q K A). Carré : J, 9, A, 10, K ou Q.','Scala: almeno 3 carte di fila dello stesso seme (7 8 9 10 J Q K A). Poker: J, 9, A, 10, K o Q.','Escalera: al menos 3 cartas seguidas del mismo palo (7 8 9 10 J Q K A). Cuatro iguales: J, 9, A, 10, K o Q.'],
'Poništi':['Clear','Zurücksetzen','Effacer','Annulla','Borrar'],
'Zovi {p}':['Declare {p}','{p} melden','Annoncer {p}','Dichiara {p}','Cantar {p}'],
'Označi zvanje':['Mark your declaration','Meldung markieren','Marque ton annonce','Segna la dichiarazione','Marca tu canto'],
'slabije zvanje – ne priznaje se':['weaker declaration – does not count','schwächere Meldung – zählt nicht','annonce plus faible – ne compte pas','dichiarazione più debole – non vale','canto más débil – no cuenta'],
'Igraj ▶':['Play ▶','Spielen ▶','Jouer ▶','Gioca ▶','Jugar ▶'],
'Čeka se ostale igrače…':['Waiting for the other players…','Warten auf die anderen Spieler…','En attente des autres joueurs…','In attesa degli altri giocatori…','Esperando a los demás jugadores…'],
'Priznaje se:':['Counts:','Es zählt:','Compte :','Vale:','Cuenta:'],
'Isteklo vrijeme – računalo je odigralo umjesto tebe.':['Time is up – the computer played for you.','Zeit abgelaufen – der Computer hat für dich gespielt.','Temps écoulé – l’ordinateur a joué à ta place.','Tempo scaduto – il computer ha giocato per te.','Se acabó el tiempo: el ordenador jugó por ti.'],
'Mus':['Forced','Muss','Obligé','Obbligo','Obligado'],
'Bela!':['Bela!','Bela!','Belote !','Bela!','¡Bela!'],
'Najprije se zove adut.':['First the trump is chosen.','Zuerst wird Trumpf angesagt.','D’abord on choisit l’atout.','Prima si sceglie la briscola.','Primero se elige el triunfo.'],
'Nisi na redu.':['It’s not your turn.','Du bist nicht dran.','Ce n’est pas ton tour.','Non è il tuo turno.','No es tu turno.'],
'Zoveš li belu?':['Do you call bela?','Sagst du Bela an?','Tu annonces la belote ?','Chiami la bela?','¿Cantas la bela?'],
'Kralj i dama u adutu: +20 bodova.':['King and queen of trump: +20 points.','König und Dame im Trumpf: +20 Punkte.','Roi et dame d’atout : +20 points.','Re e donna di briscola: +20 punti.','Rey y dama de triunfo: +20 puntos.'],
'Zovi belu +20':['Call bela +20','Bela ansagen +20','Annoncer belote +20','Chiama bela +20','Cantar bela +20'],
/* ---- engine: poruke i zvanja ---- */
'Moraš poštivati boju ({s}).':['You must follow suit ({s}).','Du musst Farbe bekennen ({s}).','Tu dois fournir la couleur ({s}).','Devi rispondere al seme ({s}).','Debes seguir el palo ({s}).'],
'Moraš baciti jaču kartu (iber).':['You must play a higher card.','Du musst eine höhere Karte spielen (überstechen).','Tu dois monter (jouer plus fort).','Devi giocare una carta più alta.','Debes jugar una carta más alta.'],
'Moraš baciti jači adut.':['You must play a higher trump.','Du musst einen höheren Trumpf spielen.','Tu dois monter à l’atout.','Devi giocare una briscola più alta.','Debes jugar un triunfo más alto.'],
'Nemaš boju – moraš baciti adut ({s}).':['You can’t follow suit – you must trump ({s}).','Du hast die Farbe nicht – du musst trumpfen ({s}).','Tu n’as pas la couleur – tu dois couper ({s}).','Non hai il seme – devi giocare briscola ({s}).','No tienes el palo: debes jugar triunfo ({s}).'],
'Ta karta nije dopuštena.':['That card is not allowed.','Diese Karte ist nicht erlaubt.','Cette carte n’est pas permise.','Questa carta non è consentita.','Esa carta no está permitida.'],
'4 {r} ({p})':['Four {r} ({p})','Vier {r} ({p})','Carré de {r} ({p})','Quattro {r} ({p})','Cuatro {r} ({p})'],
'BELOT – 8 u nizu':['BELOT – 8 in a row','BELOT – 8 in Folge','BELOT – 8 à la suite','BELOT – 8 in scala','BELOT – 8 seguidas'],
'zvanje ({p})':['declaration ({p})','Meldung ({p})','annonce ({p})','dichiarazione ({p})','canto ({p})'],
'{n} u nizu {s} do {r} ({p})':['{n} in a row {s} up to {r} ({p})','{n} in Folge {s} bis {r} ({p})','{n} à la suite {s} jusqu’au {r} ({p})','{n} in scala {s} fino a {r} ({p})','{n} seguidas {s} hasta {r} ({p})'],
/* ---- početna ---- */
'Nastavi igru':['Continue game','Spiel fortsetzen','Continuer la partie','Continua la partita','Continuar partida'],
'Nova igra protiv računala':['New game vs computer','Neues Spiel gegen den Computer','Nouvelle partie contre l’ordinateur','Nuova partita contro il computer','Nueva partida contra el ordenador'],
'Igraj protiv računala':['Play vs computer','Gegen den Computer spielen','Jouer contre l’ordinateur','Gioca contro il computer','Jugar contra el ordenador'],
'Igraj online':['Play online','Online spielen','Jouer en ligne','Gioca online','Jugar en línea'],
's prijateljima, kodom sobe':['with friends, using a room code','mit Freunden, per Raumcode','avec des amis, avec un code de salle','con amici, con il codice stanza','con amigos, con código de sala'],
'Pravila':['Rules','Regeln','Règles','Regole','Reglas'],
'Postavke':['Settings','Einstellungen','Réglages','Impostazioni','Ajustes'],
'Jezik':['Language','Sprache','Langue','Lingua','Idioma'],
'Odaberi jezik':['Choose your language','Sprache wählen','Choisis ta langue','Scegli la lingua','Elige tu idioma'],
'verzija {v}':['version {v}','Version {v}','version {v}','versione {v}','versión {v}'],
'Nova verzija {v}':['New version {v}','Neue Version {v}','Nouvelle version {v}','Nuova versione {v}','Nueva versión {v}'],
'preuzmi i instaliraj preko postojeće':['download and install over the current one','herunterladen und über die alte installieren','télécharger et installer par-dessus','scarica e installa sopra quella attuale','descargar e instalar encima de la actual'],
'Nova igra?':['New game?','Neues Spiel?','Nouvelle partie ?','Nuova partita?','¿Nueva partida?'],
'Spremljena partija ({s}) će se poništiti.':['The saved game ({s}) will be discarded.','Das gespeicherte Spiel ({s}) wird verworfen.','La partie sauvegardée ({s}) sera effacée.','La partita salvata ({s}) verrà cancellata.','La partida guardada ({s}) se borrará.'],
'Odustani':['Cancel','Abbrechen','Annuler','Annulla','Cancelar'],
'Da, nova igra':['Yes, new game','Ja, neues Spiel','Oui, nouvelle partie','Sì, nuova partita','Sí, nueva partida'],
/* ---- rezultat ---- */
'Imaš 8 karata u nizu':['You have 8 cards in a row','Du hast 8 Karten in Folge','Tu as 8 cartes à la suite','Hai 8 carte in scala','Tienes 8 cartas seguidas'],
'{n} ima 8 karata u nizu':['{n} has 8 cards in a row','{n} hat 8 Karten in Folge','{n} a 8 cartes à la suite','{n} ha 8 carte in scala','{n} tiene 8 cartas seguidas'],
'MI smo odmah pobijedili!':['WE win straight away!','WIR haben sofort gewonnen!','NOUS gagnons immédiatement !','NOI vinciamo subito!','¡NOSOTROS ganamos al instante!'],
'ONI su odmah pobijedili!':['THEY win straight away!','SIE haben sofort gewonnen!','EUX gagnent immédiatement !','LORO vincono subito!','¡ELLOS ganan al instante!'],
'PROLAZ':['MADE IT','GESCHAFFT','RÉUSSI','PASSATA','CUMPLIDO'],
'PAD!':['FAILED!','DURCHGEFALLEN!','DEDANS !','CADUTA!','¡FALLADO!'],
'Karte + zadnji štih':['Cards + last trick','Karten + letzter Stich','Cartes + dernier pli','Carte + ultima presa','Cartas + última baza'],
'Bela':['Bela','Bela','Belote','Bela','Bela'],
'Štiglja':['Capot','Kapot','Capot','Cappotto','Capote'],
'Ukupno (od {n})':['Total (of {n})','Gesamt (von {n})','Total (sur {n})','Totale (su {n})','Total (de {n})'],
'Upisuje se':['Scored','Wird notiert','Marqué','Si segna','Se anota'],
'MI nismo skupili više od pola ({n}) – svi bodovi idu protivniku.':['WE did not get more than half ({n}) – all points go to the opponents.','WIR haben nicht mehr als die Hälfte ({n}) – alle Punkte gehen an den Gegner.','NOUS n’avons pas plus de la moitié ({n}) – tous les points vont à l’adversaire.','NOI non abbiamo più della metà ({n}) – tutti i punti agli avversari.','NOSOTROS no llegamos a más de la mitad ({n}): todos los puntos son para el rival.'],
'ONI nisu skupili više od pola ({n}) – svi bodovi idu nama.':['THEY did not get more than half ({n}) – all points go to us.','SIE haben nicht mehr als die Hälfte ({n}) – alle Punkte gehen an uns.','EUX n’ont pas plus de la moitié ({n}) – tous les points sont pour nous.','LORO non hanno più della metà ({n}) – tutti i punti a noi.','ELLOS no llegaron a más de la mitad ({n}): todos los puntos son nuestros.'],
'Stanje':['Score','Stand','Score','Punteggio','Marcador'],
'Neriješeno!':['Draw!','Unentschieden!','Égalité !','Pareggio!','¡Empate!'],
'🏆 POBIJEDILI SMO!':['🏆 WE WON!','🏆 WIR HABEN GEWONNEN!','🏆 NOUS AVONS GAGNÉ !','🏆 ABBIAMO VINTO!','🏆 ¡HEMOS GANADO!'],
'Pobijedili su ONI':['THEY won','SIE haben gewonnen','EUX ont gagné','Hanno vinto LORO','Han ganado ELLOS'],
'Oba para imaju jednako bodova – svaki par dobiva po pola boda.':['Both teams have the same score – each team gets half a point.','Beide Paare haben gleich viele Punkte – jedes Paar bekommt einen halben Punkt.','Les deux équipes sont à égalité – chacune reçoit un demi-point.','Le due coppie hanno lo stesso punteggio – ognuna prende mezzo punto.','Ambas parejas tienen los mismos puntos: cada una recibe medio punto.'],
'Nova igra':['New game','Neues Spiel','Nouvelle partie','Nuova partita','Nueva partida'],
'Bodovna lista':['Score sheet','Punkteliste','Feuille de score','Segnapunti','Hoja de puntos'],
'Sljedeće dijeljenje ▶':['Next deal ▶','Nächste Runde ▶','Donne suivante ▶','Mano successiva ▶','Siguiente mano ▶'],
/* ---- izbornik ---- */
'Početna stranica':['Home screen','Startseite','Écran d’accueil','Schermata iniziale','Pantalla de inicio'],
'Zatvori':['Close','Schließen','Fermer','Chiudi','Cerrar'],
'Trenutna partija će se prekinuti, a bodovi poništiti.':['The current game will end and the score will be reset.','Das aktuelle Spiel wird beendet und die Punkte gelöscht.','La partie en cours sera arrêtée et le score effacé.','La partita in corso verrà interrotta e i punti azzerati.','La partida actual terminará y los puntos se borrarán.'],
'Još nema odigranih dijeljenja.':['No deals played yet.','Noch keine Runden gespielt.','Aucune donne jouée pour l’instant.','Nessuna mano giocata finora.','Aún no se ha jugado ninguna mano.'],
'„—“ = pad · igra se do {n}':['“—” = failed · game to {n}','„—“ = durchgefallen · Spiel bis {n}','« — » = dedans · partie en {n}','«—» = caduta · partita a {n}','«—» = fallo · partida a {n}'],
'Štih nosi {n} ({t}), {p} bodova.':['{n} takes the trick ({t}), {p} points.','{n} bekommt den Stich ({t}), {p} Punkte.','{n} remporte le pli ({t}), {p} points.','{n} prende la presa ({t}), {p} punti.','{n} gana la baza ({t}), {p} puntos.'],
/* ---- postavke ---- */
'Pravila online partije bira domaćin u čekaonici.':['The host chooses the rules of an online game in the waiting room.','Die Regeln eines Online-Spiels wählt der Gastgeber im Warteraum.','L’hôte choisit les règles de la partie en ligne dans la salle d’attente.','Le regole della partita online le sceglie l’host nella sala d’attesa.','El anfitrión elige las reglas de la partida en línea en la sala de espera.'],
'Igra se do':['Play to','Spiel bis','Partie en','Si gioca a','Se juega a'],
'Protivnici':['Opponents','Gegner','Adversaires','Avversari','Rivales'],
'Jako = računalo „razmišlja“ simulacijom':['Strong = the computer “thinks” by simulation','Stark = der Computer „denkt“ per Simulation','Fort = l’ordinateur « réfléchit » par simulation','Forte = il computer “pensa” con simulazioni','Fuerte = el ordenador «piensa» con simulaciones'],
'Lagano':['Easy','Leicht','Facile','Facile','Fácil'],
'Jako':['Strong','Stark','Fort','Forte','Fuerte'],
'Vrijeme za potez':['Time per move','Zeit pro Zug','Temps par coup','Tempo per mossa','Tiempo por jugada'],
'kad istekne, računalo odigra slabiji potez umjesto tebe':['when it runs out, the computer plays a weaker move for you','wenn sie abläuft, spielt der Computer einen schwächeren Zug für dich','à la fin du temps, l’ordinateur joue un coup plus faible à ta place','allo scadere, il computer gioca una mossa più debole per te','al acabarse, el ordenador hace una jugada más débil por ti'],
'kad istekne, računalo odigra slabiji potez':['when it runs out, the computer plays a weaker move','wenn sie abläuft, spielt der Computer einen schwächeren Zug','à la fin du temps, l’ordinateur joue un coup plus faible','allo scadere, il computer gioca una mossa più debole','al acabarse, el ordenador hace una jugada más débil'],
'Bez ograničenja':['No limit','Unbegrenzt','Illimité','Nessun limite','Sin límite'],
'Štiglja (svi štihovi) +90':['Capot (all tricks) +90','Kapot (alle Stiche) +90','Capot (tous les plis) +90','Cappotto (tutte le prese) +90','Capote (todas las bazas) +90'],
'Štiglja +90':['Capot +90','Kapot +90','Capot +90','Cappotto +90','Capote +90'],
'Obavezno nadrezivanje':['Must over-trump','Überstechpflicht','Obligation de monter à l’atout','Obbligo di superare la briscola','Obligación de montar el triunfo'],
'bez boje moraš baciti jači adut od već bačenog, ako ga imaš':['without the suit you must play a higher trump than the one already played, if you have it','ohne die Farbe musst du einen höheren Trumpf als den schon gespielten legen, wenn du ihn hast','sans la couleur, tu dois jouer un atout plus fort que celui déjà joué, si tu l’as','senza il seme devi giocare una briscola più alta di quella già giocata, se ce l’hai','sin el palo debes jugar un triunfo más alto que el ya jugado, si lo tienes'],
'Jednako zvanje: prednost adutu':['Equal declarations: trump wins','Gleiche Meldung: Trumpf hat Vorrang','Annonces égales : l’atout gagne','Dichiarazioni uguali: vince la briscola','Cantos iguales: gana el triunfo'],
'inače prednost ima onaj bliži djelitelju s desne':['otherwise the player nearest to the dealer’s right wins','sonst hat der Spieler rechts neben dem Geber Vorrang','sinon c’est le joueur le plus proche à droite du donneur','altrimenti vince chi è più vicino alla destra del mazziere','si no, gana el más cercano a la derecha del repartidor'],
'Brzina igre':['Game speed','Spieltempo','Vitesse du jeu','Velocità di gioco','Velocidad del juego'],
'vrijedi za računalne igrače kad si domaćin':['applies to computer players when you are the host','gilt für Computerspieler, wenn du Gastgeber bist','pour les joueurs ordinateur quand tu es l’hôte','vale per i giocatori computer quando sei l’host','se aplica a los jugadores ordenador cuando eres anfitrión'],
'Sporo':['Slow','Langsam','Lent','Lenta','Lenta'],
'Normalno':['Normal','Normal','Normal','Normale','Normal'],
'Brzo':['Fast','Schnell','Rapide','Veloce','Rápida'],
'Izgled karata':['Cards','Kartenbild','Cartes','Carte','Cartas'],
'Klasične slike':['Classic pictures','Klassische Bilder','Images classiques','Immagini classiche','Imágenes clásicas'],
'Jednostavne':['Simple','Einfach','Simples','Semplici','Sencillas'],
'Karte u 4 boje':['Four-colour cards','Karten in 4 Farben','Cartes en 4 couleurs','Carte a 4 colori','Cartas de 4 colores'],
'♦ plavo, ♣ zeleno (samo jednostavne karte)':['♦ blue, ♣ green (simple cards only)','♦ blau, ♣ grün (nur einfache Karten)','♦ bleu, ♣ vert (cartes simples seulement)','♦ blu, ♣ verde (solo carte semplici)','♦ azul, ♣ verde (solo cartas sencillas)'],
'Bacanje s dva dodira':['Two taps to play','Mit zwei Tipps spielen','Jouer en deux touches','Gioca con due tocchi','Jugar con dos toques'],
'prvi dodir označi, drugi baci kartu':['the first tap selects, the second plays the card','erster Tipp markiert, zweiter spielt die Karte','la première touche choisit, la seconde joue la carte','il primo tocco seleziona, il secondo gioca la carta','el primer toque marca, el segundo juega la carta'],
'Gotovo':['Done','Fertig','Terminé','Fatto','Listo'],
/* ---- online ---- */
'Igrač':['Player','Spieler','Joueur','Giocatore','Jugador'],
'Baza je odbila zahtjev (sigurnosna pravila). Možda je mjesto upravo zauzeto – pokušaj ponovno.':['The database refused the request (security rules). The seat may have just been taken – try again.','Die Datenbank hat die Anfrage abgelehnt (Sicherheitsregeln). Vielleicht wurde der Platz gerade besetzt – versuche es erneut.','La base a refusé la demande (règles de sécurité). La place vient peut-être d’être prise – réessaie.','Il database ha rifiutato la richiesta (regole di sicurezza). Forse il posto è appena stato preso – riprova.','La base de datos rechazó la petición (reglas de seguridad). Quizá el sitio acaba de ocuparse: inténtalo de nuevo.'],
'Nema veze s internetom.':['No internet connection.','Keine Internetverbindung.','Pas de connexion Internet.','Nessuna connessione a Internet.','Sin conexión a Internet.'],
'Online igra još nije podešena: vlasnik aplikacije treba napraviti besplatni Firebase projekt i upisati podatke u web/firebase-config.js (upute su u README.md).':['Online play is not set up yet: the app owner needs to create a free Firebase project and enter its details in web/firebase-config.js (see README.md).','Online-Spiel ist noch nicht eingerichtet: Der Besitzer der App muss ein kostenloses Firebase-Projekt anlegen und in web/firebase-config.js eintragen (siehe README.md).','Le jeu en ligne n’est pas encore configuré : le propriétaire de l’appli doit créer un projet Firebase gratuit et le renseigner dans web/firebase-config.js (voir README.md).','Il gioco online non è ancora configurato: il proprietario dell’app deve creare un progetto Firebase gratuito e inserirlo in web/firebase-config.js (vedi README.md).','El juego en línea aún no está configurado: el dueño de la app debe crear un proyecto gratuito de Firebase y ponerlo en web/firebase-config.js (ver README.md).'],
'Za probu na jednom računalu otvori igru s dodatkom ?local=1 u adresi, u više kartica preglednika.':['To test on one computer, open the game with ?local=1 added to the address, in several browser tabs.','Zum Testen auf einem Computer öffne das Spiel mit ?local=1 in der Adresse in mehreren Browser-Tabs.','Pour tester sur un seul ordinateur, ouvre le jeu avec ?local=1 dans l’adresse, dans plusieurs onglets.','Per provare su un solo computer, apri il gioco con ?local=1 nell’indirizzo, in più schede del browser.','Para probar en un solo ordenador, abre el juego con ?local=1 en la dirección, en varias pestañas.'],
'Lokalni test: svaka kartica preglednika je jedan igrač.':['Local test: each browser tab is one player.','Lokaler Test: jeder Browser-Tab ist ein Spieler.','Test local : chaque onglet est un joueur.','Test locale: ogni scheda del browser è un giocatore.','Prueba local: cada pestaña es un jugador.'],
'Tvoje ime':['Your name','Dein Name','Ton nom','Il tuo nome','Tu nombre'],
'npr. {n}':['e.g. {n}','z. B. {n}','ex. {n}','es. {n}','p. ej. {n}'],
'Lobby – dostupne sobe':['Lobby – open rooms','Lobby – offene Räume','Lobby – salles disponibles','Lobby – stanze disponibili','Lobby – salas disponibles'],
'Napravi javnu sobu':['Create public room','Öffentlichen Raum erstellen','Créer une salle publique','Crea stanza pubblica','Crear sala pública'],
'Napravi privatnu sobu':['Create private room','Privaten Raum erstellen','Créer une salle privée','Crea stanza privata','Crear sala privada'],
'Javna soba se vidi u lobbyju i svatko može ući. U privatnu se ulazi samo kodom.':['A public room is listed in the lobby and anyone can join. A private room can only be joined with its code.','Ein öffentlicher Raum steht in der Lobby und jeder kann beitreten. Einem privaten Raum tritt man nur mit dem Code bei.','Une salle publique apparaît dans le lobby et tout le monde peut entrer. On n’entre dans une salle privée qu’avec son code.','Una stanza pubblica è visibile nella lobby e chiunque può entrare. In quella privata si entra solo con il codice.','Una sala pública aparece en el lobby y cualquiera puede entrar. En una privada solo se entra con el código.'],
'ili uđi u privatnu sobu kodom':['or join a private room with a code','oder mit Code einem privaten Raum beitreten','ou rejoins une salle privée avec un code','oppure entra in una stanza privata con il codice','o entra en una sala privada con un código'],
'Kod sobe':['Room code','Raumcode','Code de la salle','Codice stanza','Código de sala'],
'Uđi kodom':['Join with code','Mit Code beitreten','Entrer avec le code','Entra con il codice','Entrar con código'],
'Upiši svoje ime.':['Enter your name.','Gib deinen Namen ein.','Saisis ton nom.','Scrivi il tuo nome.','Escribe tu nombre.'],
'Kod sobe ima 5 znakova.':['The room code has 5 characters.','Der Raumcode hat 5 Zeichen.','Le code de la salle a 5 caractères.','Il codice stanza ha 5 caratteri.','El código de sala tiene 5 caracteres.'],
'Pričekaj trenutak…':['Just a moment…','Einen Moment…','Un instant…','Un momento…','Un momento…'],
'Učitavanje soba…':['Loading rooms…','Räume werden geladen…','Chargement des salles…','Caricamento stanze…','Cargando salas…'],
'{n}/4 igrača':['{n}/4 players','{n}/4 Spieler','{n}/4 joueurs','{n}/4 giocatori','{n}/4 jugadores'],
'čeka igrače':['waiting for players','wartet auf Spieler','attend des joueurs','in attesa di giocatori','esperando jugadores'],
'igra u tijeku':['game in progress','Spiel läuft','partie en cours','partita in corso','partida en curso'],
'do {n}':['to {n}','bis {n}','en {n}','a {n}','a {n}'],
'Uđi':['Join','Beitreten','Entrer','Entra','Entrar'],
'puna':['full','voll','pleine','piena','llena'],
'Trenutno nema javnih soba.':['There are no public rooms right now.','Zurzeit gibt es keine öffentlichen Räume.','Aucune salle publique pour le moment.','Al momento non ci sono stanze pubbliche.','Ahora mismo no hay salas públicas.'],
'Napravi svoju javnu sobu pa će je drugi vidjeti ovdje.':['Create your own public room and others will see it here.','Erstelle deinen eigenen öffentlichen Raum, dann sehen ihn die anderen hier.','Crée ta salle publique et les autres la verront ici.','Crea la tua stanza pubblica e gli altri la vedranno qui.','Crea tu propia sala pública y los demás la verán aquí.'],
'Javne sobe – popis se sam osvježava. U sobu u tijeku ulaziš na mjesto računala.':['Public rooms – the list updates itself. In a game in progress you take a computer’s seat.','Öffentliche Räume – die Liste aktualisiert sich selbst. In ein laufendes Spiel kommst du auf den Platz eines Computers.','Salles publiques – la liste se met à jour toute seule. Dans une partie en cours, tu prends la place d’un ordinateur.','Stanze pubbliche – l’elenco si aggiorna da solo. In una partita in corso prendi il posto di un computer.','Salas públicas: la lista se actualiza sola. En una partida en curso ocupas el sitio de un ordenador.'],
'Spajanje…':['Connecting…','Verbinden…','Connexion…','Connessione…','Conectando…'],
'Pokušaj ponovno.':['Please try again.','Bitte erneut versuchen.','Réessaie.','Riprova.','Inténtalo de nuevo.'],
'Ulazak u sobu {c}…':['Joining room {c}…','Raum {c} wird betreten…','Entrée dans la salle {c}…','Ingresso nella stanza {c}…','Entrando en la sala {c}…'],
'Soba {c} ne postoji.':['Room {c} does not exist.','Raum {c} existiert nicht.','La salle {c} n’existe pas.','La stanza {c} non esiste.','La sala {c} no existe.'],
'Soba {c} je puna.':['Room {c} is full.','Raum {c} ist voll.','La salle {c} est pleine.','La stanza {c} è piena.','La sala {c} está llena.'],
'Soba {c} je zatvorena.':['Room {c} has been closed.','Raum {c} wurde geschlossen.','La salle {c} a été fermée.','La stanza {c} è stata chiusa.','La sala {c} se ha cerrado.'],
'Više nisi za stolom u sobi {c}.':['You are no longer at the table in room {c}.','Du sitzt nicht mehr am Tisch in Raum {c}.','Tu n’es plus à la table de la salle {c}.','Non sei più al tavolo nella stanza {c}.','Ya no estás en la mesa de la sala {c}.'],
'ti':['you','du','toi','tu','tú'],
'nije spojen':['not connected','nicht verbunden','non connecté','non connesso','no conectado'],
'računalo':['computer','Computer','ordinateur','computer','ordenador'],
'dodirni za sjesti':['tap to sit here','tippen zum Hinsetzen','touche pour t’asseoir','tocca per sederti','toca para sentarte'],
'Soba {c}':['Room {c}','Raum {c}','Salle {c}','Stanza {c}','Sala {c}'],
'Pošalji kod prijateljima. Dodirni prazno mjesto za promjenu mjesta – partner ti je mjesto gore. Prazna mjesta igra računalo.':['Send the code to your friends. Tap an empty seat to move – your partner sits at the top. The computer plays the empty seats.','Schicke den Code an deine Freunde. Tippe auf einen freien Platz, um zu wechseln – dein Partner sitzt oben. Freie Plätze spielt der Computer.','Envoie le code à tes amis. Touche une place libre pour changer – ton partenaire est en haut. L’ordinateur joue les places vides.','Invia il codice agli amici. Tocca un posto libero per spostarti – il compagno è in alto. I posti vuoti li gioca il computer.','Envía el código a tus amigos. Toca un sitio libre para cambiarte: tu compañero está arriba. El ordenador juega los sitios vacíos.'],
'bira domaćin':['chosen by the host','wählt der Gastgeber','choisies par l’hôte','le sceglie l’host','las elige el anfitrión'],
'Javna soba':['Public room','Öffentlicher Raum','Salle publique','Stanza pubblica','Sala pública'],
'vidi se u lobbyju; inače se ulazi samo kodom':['listed in the lobby; otherwise join only by code','in der Lobby sichtbar; sonst nur per Code','visible dans le lobby ; sinon entrée par code uniquement','visibile nella lobby; altrimenti solo con codice','visible en el lobby; si no, solo con código'],
'Računalni igrači':['Computer players','Computerspieler','Joueurs ordinateur','Giocatori computer','Jugadores ordenador'],
'Pokreni igru ▶':['Start game ▶','Spiel starten ▶','Lancer la partie ▶','Avvia partita ▶','Empezar partida ▶'],
'Čeka se da domaćin pokrene igru…':['Waiting for the host to start the game…','Warten, bis der Gastgeber das Spiel startet…','En attente du lancement par l’hôte…','In attesa che l’host avvii la partita…','Esperando a que el anfitrión empiece la partida…'],
'Pošalji kod':['Send code','Code senden','Envoyer le code','Invia codice','Enviar código'],
'Izađi iz sobe':['Leave room','Raum verlassen','Quitter la salle','Esci dalla stanza','Salir de la sala'],
'Igraj Belot sa mnom! Kod sobe: {c}':['Play Belot with me! Room code: {c}','Spiel Belot mit mir! Raumcode: {c}','Joue au Belot avec moi ! Code de la salle : {c}','Gioca a Belot con me! Codice stanza: {c}','¡Juega al Belot conmigo! Código de sala: {c}'],
'Kod {c} je kopiran.':['Code {c} copied.','Code {c} kopiert.','Code {c} copié.','Codice {c} copiato.','Código {c} copiado.'],
'Kod sobe: {c}':['Room code: {c}','Raumcode: {c}','Code de la salle : {c}','Codice stanza: {c}','Código de sala: {c}'],
'Izaći iz sobe?':['Leave the room?','Raum verlassen?','Quitter la salle ?','Uscire dalla stanza?','¿Salir de la sala?'],
'Ti si domaćin – soba će se zatvoriti za sve igrače.':['You are the host – the room will close for all players.','Du bist Gastgeber – der Raum wird für alle geschlossen.','Tu es l’hôte – la salle sera fermée pour tous.','Sei l’host – la stanza verrà chiusa per tutti.','Eres el anfitrión: la sala se cerrará para todos.'],
'Na tvoje mjesto sjest će računalo. Možeš se vratiti kodom {c} ako je mjesto slobodno.':['The computer will take your seat. You can come back with code {c} if the seat is free.','Der Computer übernimmt deinen Platz. Mit dem Code {c} kannst du zurückkommen, wenn der Platz frei ist.','L’ordinateur prendra ta place. Tu peux revenir avec le code {c} si la place est libre.','Il computer prenderà il tuo posto. Puoi tornare con il codice {c} se il posto è libero.','El ordenador ocupará tu sitio. Puedes volver con el código {c} si el sitio está libre.'],
'Ostani':['Stay','Bleiben','Rester','Resta','Quedarme'],
'Izađi':['Leave','Verlassen','Quitter','Esci','Salir'],
'tebe':['you','dich','toi','te','ti'],
'Nova partija':['New match','Neue Partie','Nouvelle partie','Nuova partita','Nueva partida'],
'Natrag u čekaonicu':['Back to waiting room','Zurück in den Warteraum','Retour à la salle d’attente','Torna alla sala d’attesa','Volver a la sala de espera'],
'Domaćin može pokrenuti novu partiju.':['The host can start a new match.','Der Gastgeber kann eine neue Partie starten.','L’hôte peut lancer une nouvelle partie.','L’host può avviare una nuova partita.','El anfitrión puede empezar una nueva partida.'],
'Pošalji kod sobe':['Send room code','Raumcode senden','Envoyer le code de la salle','Invia codice stanza','Enviar código de sala'],
'Prekini partiju (čekaonica)':['Stop the match (waiting room)','Partie abbrechen (Warteraum)','Arrêter la partie (salle d’attente)','Interrompi la partita (sala d’attesa)','Detener la partida (sala de espera)'],
'domaćin nije spojen':['host not connected','Gastgeber nicht verbunden','hôte non connecté','host non connesso','anfitrión no conectado'],
'Domaćin':['Host','Gastgeber','Hôte','Host','Anfitrión'],
'Rang lista':['Leaderboard','Rangliste','Classement','Classifica','Clasificación'],
'pobjede, porazi i bodovi':['wins, losses and points','Siege, Niederlagen und Punkte','victoires, défaites et points','vittorie, sconfitte e punti','victorias, derrotas y puntos'],
'Rangirana partija: rezultat se upisuje u rang.':['Ranked match: the result counts towards your rank.','Gewertete Partie: das Ergebnis zählt für die Rangliste.','Partie classée : le résultat compte pour le classement.','Partita classificata: il risultato conta per la classifica.','Partida clasificatoria: el resultado cuenta para la clasificación.'],
'Ova partija se ne broji za rang (broje se samo javne sobe s četiri igrača).':['This match is not ranked (only public rooms with four players count).','Diese Partie wird nicht gewertet (nur öffentliche Räume mit vier Spielern zählen).',"Cette partie n'est pas classée (seules les salles publiques à quatre joueurs comptent).",'Questa partita non è classificata (contano solo le stanze pubbliche con quattro giocatori).','Esta partida no cuenta (solo cuentan las salas públicas con cuatro jugadores).'],
'Partija se ne broji za rang: netko je izašao ili je neriješeno.':['This match does not count: someone left or it was a draw.','Diese Partie zählt nicht: jemand hat verlassen oder es war unentschieden.',"Cette partie ne compte pas : quelqu'un est parti ou match nul.",'Questa partita non conta: qualcuno è uscito o è finita in parità.','Esta partida no cuenta: alguien salió o hubo empate.'],
'Rang: {a} → {b} ({d})':['Rank: {a} → {b} ({d})','Wertung: {a} → {b} ({d})','Classement : {a} → {b} ({d})','Classifica: {a} → {b} ({d})','Clasificación: {a} → {b} ({d})'],
'Tvoj rang':['Your rank','Dein Rang','Ton classement','La tua posizione','Tu clasificación'],
'Partije':['Matches','Partien','Parties','Partite','Partidas'],
'Pobjede':['Wins','Siege','Victoires','Vittorie','Victorias'],
'Porazi':['Losses','Niederlagen','Défaites','Sconfitte','Derrotas'],
'Prekinute':['Abandoned','Abgebrochen','Abandonnées','Abbandonate','Abandonadas'],
'Bodovi':['Points','Punkte','Points','Punti','Puntos'],
'P':['W','S','V','V','V'],
'I':['L','N','D','S','D'],
'Pr':['A','A','A','A','A'],
'P = pobjede, I = izgubljene, Pr = prekinute':['W = wins, L = losses, A = abandoned','S = Siege, N = Niederlagen, A = abgebrochen','V = victoires, D = défaites, A = abandonnées','V = vittorie, S = sconfitte, A = abbandonate','V = victorias, D = derrotas, A = abandonadas'],
'Kvalifikacija: još {n} partija do rang liste.':['Qualifying: {n} more matches to enter the leaderboard.','Qualifikation: noch {n} Partien bis zur Rangliste.','Qualification : encore {n} parties avant le classement.','Qualificazione: ancora {n} partite per entrare in classifica.','Clasificación previa: faltan {n} partidas para entrar en la tabla.'],
'Još nitko nije na rang listi.':['Nobody is on the leaderboard yet.','Noch niemand in der Rangliste.',"Personne n'est encore au classement.",'Nessuno è ancora in classifica.','Todavía no hay nadie en la clasificación.'],
'Na listu se ulazi nakon {n} rangiranih partija u javnim sobama s četiri igrača. Prekinuta partija računa se kao poraz.':['You enter the leaderboard after {n} ranked matches in public rooms with four players. An abandoned match counts as a loss.','Nach {n} gewerteten Partien in öffentlichen Räumen mit vier Spielern kommst du in die Rangliste. Eine abgebrochene Partie zählt als Niederlage.','On entre au classement après {n} parties classées dans des salles publiques à quatre joueurs. Une partie abandonnée compte comme une défaite.','Si entra in classifica dopo {n} partite classificate in stanze pubbliche con quattro giocatori. Una partita abbandonata conta come sconfitta.','Se entra en la clasificación tras {n} partidas en salas públicas con cuatro jugadores. Una partida abandonada cuenta como derrota.'],
'Online igra još nije podešena.':['Online play is not set up yet.','Online-Spiel ist noch nicht eingerichtet.',"Le jeu en ligne n'est pas encore configuré.",'Il gioco online non è ancora configurato.','El juego en línea aún no está configurado.'],
'Majstor bele':['Bela master','Bela-Meister','Maître de la bela','Maestro di bela','Maestro de bela'],
'Platina':['Platinum','Platin','Platine','Platino','Platino'],
'Zlato':['Gold','Gold','Or','Oro','Oro'],
'Srebro':['Silver','Silber','Argent','Argento','Plata'],
'Bronca':['Bronze','Bronze','Bronze','Bronzo','Bronce'],
'Prijavljen si – ime je vezano uz tvoj račun.':['You are signed in – your name is tied to your account.','Du bist angemeldet – dein Name ist an dein Konto gebunden.','Tu es connecté – ton nom est lié à ton compte.',"Hai effettuato l'accesso – il nome è legato al tuo account.",'Has iniciado sesión: tu nombre está vinculado a tu cuenta.'],
'Taj e-mail već ima račun – odaberi „Prijavi se”.':['This email already has an account – choose “Sign in”.','Diese E-Mail hat bereits ein Konto – wähle „Anmelden“.','Cet e-mail a déjà un compte – choisis « Se connecter ».','Questa email ha già un account – scegli «Accedi».','Este correo ya tiene una cuenta: elige «Iniciar sesión».'],
'E-mail adresa nije ispravna.':['The email address is not valid.','Die E-Mail-Adresse ist ungültig.',"L'adresse e-mail n'est pas valide.","L'indirizzo email non è valido.",'La dirección de correo no es válida.'],
'Lozinka mora imati barem 6 znakova.':['The password must have at least 6 characters.','Das Passwort muss mindestens 6 Zeichen haben.','Le mot de passe doit comporter au moins 6 caractères.','La password deve avere almeno 6 caratteri.','La contraseña debe tener al menos 6 caracteres.'],
'Pogrešan e-mail ili lozinka.':['Wrong email or password.','Falsche E-Mail oder falsches Passwort.','E-mail ou mot de passe incorrect.','Email o password errati.','Correo o contraseña incorrectos.'],
'Previše pokušaja. Pokušaj ponovno za nekoliko minuta.':['Too many attempts. Try again in a few minutes.','Zu viele Versuche. Versuche es in ein paar Minuten erneut.','Trop de tentatives. Réessaie dans quelques minutes.','Troppi tentativi. Riprova tra qualche minuto.','Demasiados intentos. Vuelve a intentarlo en unos minutos.'],
'Zbog sigurnosti se ponovno prijavi pa pokušaj još jednom.':['For security, sign in again and try once more.','Melde dich aus Sicherheitsgründen erneut an und versuche es noch einmal.','Par sécurité, reconnecte-toi puis réessaie.','Per sicurezza, accedi di nuovo e riprova.','Por seguridad, vuelve a iniciar sesión e inténtalo otra vez.'],
'Prijavljen kao {n}':['Signed in as {n}','Angemeldet als {n}','Connecté en tant que {n}','Accesso come {n}','Sesión iniciada como {n}'],
'Odjava':['Sign out','Abmelden','Se déconnecter','Esci','Cerrar sesión'],
'Obriši račun':['Delete account','Konto löschen','Supprimer le compte','Elimina account','Eliminar cuenta'],
'Rang je zasad spremljen samo na ovom uređaju. Sačuvaj ga računom da ga ne izgubiš i da uđeš na rang listu.':["Your rank is saved only on this device for now. Save it with an account so you don't lose it and can enter the leaderboard.",'Dein Rang ist vorerst nur auf diesem Gerät gespeichert. Sichere ihn mit einem Konto, damit er nicht verloren geht und du in die Rangliste kommst.',"Ton classement n'est pour l'instant enregistré que sur cet appareil. Sauvegarde-le avec un compte pour ne pas le perdre et entrer au classement.",'Per ora la tua posizione è salvata solo su questo dispositivo. Salvala con un account per non perderla ed entrare in classifica.','Por ahora tu clasificación solo se guarda en este dispositivo. Guárdala con una cuenta para no perderla y entrar en la tabla.'],
'Registracija':['Sign up','Registrieren','Inscription','Registrazione','Registrarse'],
'Prijavi se':['Sign in','Anmelden','Se connecter','Accedi','Iniciar sesión'],
'Najprije izađi iz sobe.':['Leave the room first.','Verlasse zuerst den Raum.',"Quitte d'abord la salle.",'Esci prima dalla stanza.','Primero sal de la sala.'],
'Napravi račun: rang, pobjede i porazi ostaju, a na drugom mobitelu se samo prijaviš.':['Create an account: your rank, wins and losses stay, and on another phone you just sign in.','Erstelle ein Konto: Rang, Siege und Niederlagen bleiben, und auf einem anderen Handy meldest du dich einfach an.','Crée un compte : ton classement, tes victoires et défaites restent, et sur un autre téléphone tu te connectes simplement.','Crea un account: posizione, vittorie e sconfitte restano, e su un altro telefono accedi e basta.','Crea una cuenta: tu clasificación, victorias y derrotas se conservan, y en otro móvil solo inicias sesión.'],
'Ime na rang listi':['Name on the leaderboard','Name in der Rangliste','Nom au classement','Nome in classifica','Nombre en la clasificación'],
'E-mail':['Email','E-Mail','E-mail','Email','Correo electrónico'],
'Lozinka (barem 6 znakova)':['Password (at least 6 characters)','Passwort (mindestens 6 Zeichen)','Mot de passe (au moins 6 caractères)','Password (almeno 6 caratteri)','Contraseña (al menos 6 caracteres)'],
'Prijavom se vraća rang s tvog računa. Rang koji je možda nastao na ovom uređaju bez računa ostaje izgubljen.':['Signing in brings back the rank from your account. Any rank built on this device without an account is lost.','Mit der Anmeldung kommt der Rang deines Kontos zurück. Ein Rang, der auf diesem Gerät ohne Konto entstanden ist, geht verloren.','La connexion récupère le classement de ton compte. Un classement obtenu sur cet appareil sans compte est perdu.','Accedendo torna la posizione del tuo account. Quella eventualmente ottenuta su questo dispositivo senza account va persa.','Al iniciar sesión vuelve la clasificación de tu cuenta. La que hayas hecho en este dispositivo sin cuenta se pierde.'],
'Lozinka':['Password','Passwort','Mot de passe','Password','Contraseña'],
'Nova lozinka':['New password','Neues Passwort','Nouveau mot de passe','Nuova password','Nueva contraseña'],
'Poslat ćemo ti e-mail s poveznicom za novu lozinku.':['We will send you an email with a link to set a new password.','Wir schicken dir eine E-Mail mit einem Link für ein neues Passwort.',"Nous t'enverrons un e-mail avec un lien pour un nouveau mot de passe.","Ti invieremo un'email con un link per una nuova password.",'Te enviaremos un correo con un enlace para una nueva contraseña.'],
'Brišu se račun, rang i statistika. To se ne može poništiti.':['Your account, rank and statistics will be deleted. This cannot be undone.','Konto, Rang und Statistik werden gelöscht. Das kann nicht rückgängig gemacht werden.',"Le compte, le classement et les statistiques seront supprimés. C'est irréversible.",'Account, posizione e statistiche verranno eliminati. Non si può annullare.','Se eliminarán la cuenta, la clasificación y las estadísticas. No se puede deshacer.'],
'Za potvrdu upiši lozinku':['Enter your password to confirm','Gib zur Bestätigung dein Passwort ein','Saisis ton mot de passe pour confirmer','Inserisci la password per confermare','Introduce tu contraseña para confirmar'],
'Napravi račun':['Create account','Konto erstellen','Créer un compte','Crea account','Crear cuenta'],
'Pošalji e-mail':['Send email','E-Mail senden',"Envoyer l'e-mail",'Invia email','Enviar correo'],
'Obriši zauvijek':['Delete forever','Endgültig löschen','Supprimer définitivement','Elimina per sempre','Eliminar para siempre'],
'Zaboravio sam lozinku':['I forgot my password','Passwort vergessen','Mot de passe oublié','Ho dimenticato la password','He olvidado mi contraseña'],
'Ime mora imati barem 2 znaka.':['The name must have at least 2 characters.','Der Name muss mindestens 2 Zeichen haben.','Le nom doit comporter au moins 2 caractères.','Il nome deve avere almeno 2 caratteri.','El nombre debe tener al menos 2 caracteres.'],
'Ime „{n}” je zauzeto – odaberi drugo.':['The name “{n}” is taken – choose another.','Der Name „{n}“ ist vergeben – wähle einen anderen.','Le nom « {n} » est déjà pris – choisis-en un autre.','Il nome «{n}» è già preso – scegline un altro.','El nombre «{n}» ya está ocupado: elige otro.'],
'Račun je napravljen – rang je sačuvan.':['Account created – your rank is saved.','Konto erstellt – dein Rang ist gesichert.','Compte créé – ton classement est sauvegardé.','Account creato – la tua posizione è salvata.','Cuenta creada: tu clasificación está guardada.'],
'Prijavljen si.':['You are signed in.','Du bist angemeldet.','Tu es connecté.','Accesso effettuato.','Has iniciado sesión.'],
'Ako za {e} postoji račun, poslali smo e-mail s poveznicom. Provjeri i neželjenu poštu.':['If an account exists for {e}, we have sent an email with a link. Check your spam folder too.','Falls für {e} ein Konto existiert, haben wir eine E-Mail mit einem Link geschickt. Sieh auch im Spam-Ordner nach.','Si un compte existe pour {e}, nous avons envoyé un e-mail avec un lien. Vérifie aussi les spams.',"Se esiste un account per {e}, abbiamo inviato un'email con un link. Controlla anche lo spam.",'Si existe una cuenta para {e}, te hemos enviado un correo con un enlace. Revisa también el spam.'],
'U redu':['OK','OK','OK','OK','Aceptar'],
'Odjavljen si.':['You are signed out.','Du bist abgemeldet.','Tu es déconnecté.','Sei uscito.','Has cerrado sesión.'],
'Račun je obrisan.':['Your account has been deleted.','Dein Konto wurde gelöscht.','Ton compte a été supprimé.','Il tuo account è stato eliminato.','Tu cuenta se ha eliminado.'],
'Na listu ulaze prijavljeni igrači nakon {n} rangiranih partija u javnim sobama s četiri igrača. Prekinuta partija računa se kao poraz.':['Signed-in players enter the leaderboard after {n} ranked matches in public rooms with four players. An abandoned match counts as a loss.','Angemeldete Spieler kommen nach {n} gewerteten Partien in öffentlichen Räumen mit vier Spielern in die Rangliste. Eine abgebrochene Partie zählt als Niederlage.','Les joueurs connectés entrent au classement après {n} parties classées dans des salles publiques à quatre joueurs. Une partie abandonnée compte comme une défaite.','I giocatori con account entrano in classifica dopo {n} partite classificate in stanze pubbliche con quattro giocatori. Una partita abbandonata conta come sconfitta.','Los jugadores con cuenta entran en la clasificación tras {n} partidas en salas públicas con cuatro jugadores. Una partida abandonada cuenta como derrota.'],
'Profil':['Profile','Profil','Profil','Profilo','Perfil'],
'Na rang listu ulaze prijavljeni igrači – prijavi se preko ikone profila u gornjem desnom kutu početne stranice.':['Only signed-in players enter the leaderboard – sign in with the profile icon in the top right corner of the home screen.','In die Rangliste kommen nur angemeldete Spieler – melde dich über das Profilsymbol oben rechts auf der Startseite an.',"Seuls les joueurs connectés entrent au classement – connecte-toi avec l'icône de profil en haut à droite de l'accueil.","In classifica entrano solo i giocatori con account – accedi con l'icona del profilo in alto a destra nella pagina iniziale.",'Solo los jugadores con sesión iniciada entran en la clasificación: inicia sesión con el icono de perfil arriba a la derecha de la pantalla de inicio.'],
'Zlatnici':['Coins','Goldmünzen',"Pièces d'or","Monete d'oro",'Monedas de oro'],
'Danas si pogledao sve reklame. Sutra opet!':['You have watched all ads for today. Come back tomorrow!','Du hast heute alle Werbungen angesehen. Morgen wieder!',"Tu as regardé toutes les pubs aujourd'hui. Reviens demain !",'Hai guardato tutte le pubblicità di oggi. Torna domani!','Ya has visto todos los anuncios de hoy. ¡Vuelve mañana!'],
'Dnevni bonus':['Daily bonus','Tagesbonus','Bonus quotidien','Bonus giornaliero','Bonus diario'],
'Dobrodošao! Za početak dobivaš {n} zlatnika.':['Welcome! You get {n} coins to start.','Willkommen! Zum Start bekommst du {n} Goldmünzen.','Bienvenue ! Tu reçois {n} pièces pour commencer.','Benvenuto! Per iniziare ricevi {n} monete.','¡Bienvenido! Para empezar recibes {n} monedas.'],
'Dan {d} zaredom. Uđi i sutra za još više!':['Day {d} in a row. Come back tomorrow for even more!','Tag {d} in Folge. Komm morgen wieder für noch mehr!',"Jour {d} d'affilée. Reviens demain pour encore plus !",'Giorno {d} di fila. Torna domani per averne di più!','Día {d} seguido. ¡Vuelve mañana para conseguir más!'],
'Super!':['Great!','Super!','Super !','Ottimo!','¡Genial!'],
'Dan':['Day','Tag','Jour','Giorno','Día'],
'Uđi u aplikaciju svaki dan: što više dana zaredom, to veći bonus.':['Open the app every day: the more days in a row, the bigger the bonus.','Öffne die App jeden Tag: je mehr Tage in Folge, desto größer der Bonus.',"Ouvre l'appli chaque jour : plus tu enchaînes les jours, plus le bonus est grand.","Apri l'app ogni giorno: più giorni di fila, più grande il bonus.",'Abre la app cada día: cuantos más días seguidos, mayor es el bonus.'],
'Reklame':['Ads','Werbung','Publicités','Pubblicità','Anuncios'],
'Pogledaj kratku reklamu i dobij {n} zlatnika. Danas još: {l}.':['Watch a short ad and get {n} coins. Left today: {l}.','Sieh dir eine kurze Werbung an und erhalte {n} Goldmünzen. Heute noch: {l}.',"Regarde une courte pub et gagne {n} pièces. Restant aujourd'hui : {l}.",'Guarda una breve pubblicità e ricevi {n} monete. Rimaste oggi: {l}.','Mira un anuncio corto y gana {n} monedas. Quedan hoy: {l}.'],
'Pogledaj reklamu +{n}':['Watch ad +{n}','Werbung ansehen +{n}','Regarder la pub +{n}','Guarda la pubblicità +{n}','Ver anuncio +{n}'],
'Reklame s nagradom dostupne su u Android aplikaciji.':['Rewarded ads are available in the Android app.','Werbung mit Belohnung gibt es in der Android-App.',"Les pubs récompensées sont disponibles dans l'appli Android.","Le pubblicità con premio sono disponibili nell'app Android.",'Los anuncios con recompensa están disponibles en la app de Android.'],
'Zlatnici su besplatni: ne mogu se kupiti, prodati ni poslati drugom igraču.':['Coins are free: they cannot be bought, sold or sent to another player.','Goldmünzen sind kostenlos: Sie können nicht gekauft, verkauft oder an andere Spieler geschickt werden.','Les pièces sont gratuites : elles ne peuvent être ni achetées, ni vendues, ni envoyées à un autre joueur.','Le monete sono gratuite: non si possono comprare, vendere né inviare ad altri giocatori.','Las monedas son gratis: no se pueden comprar, vender ni enviar a otro jugador.'],
'Pogledaj reklamu do kraja da dobiješ zlatnike.':['Watch the ad to the end to get coins.','Sieh die Werbung bis zum Ende an, um Goldmünzen zu bekommen.',"Regarde la pub jusqu'au bout pour gagner des pièces.",'Guarda la pubblicità fino alla fine per ricevere le monete.','Mira el anuncio hasta el final para conseguir monedas.'],
'Reklama trenutno nije dostupna. Pokušaj malo kasnije.':['No ad is available right now. Try again a bit later.','Gerade ist keine Werbung verfügbar. Versuche es etwas später.',"Aucune pub n'est disponible pour l'instant. Réessaie un peu plus tard.",'Nessuna pubblicità disponibile ora. Riprova più tardi.','No hay anuncios disponibles ahora. Inténtalo un poco más tarde.'],
'{n} nema dovoljno zlatnika za ulog {s} (ulog smije biti najviše pola zlatnika).':['{n} does not have enough coins for a stake of {s} (the stake can be at most half of the coins).','{n} hat nicht genug Goldmünzen für den Einsatz {s} (der Einsatz darf höchstens die Hälfte der Münzen sein).',"{n} n'a pas assez de pièces pour une mise de {s} (la mise peut être au plus la moitié des pièces).",'{n} non ha abbastanza monete per una puntata di {s} (la puntata può essere al massimo metà delle monete).','{n} no tiene suficientes monedas para una apuesta de {s} (la apuesta puede ser como mucho la mitad de las monedas).'],
'Za ovu sobu trebaš barem {n} zlatnika (ulog {s} smije biti najviše pola tvojih zlatnika).':['You need at least {n} coins for this room (the stake of {s} can be at most half of your coins).','Für diesen Raum brauchst du mindestens {n} Goldmünzen (der Einsatz {s} darf höchstens die Hälfte deiner Münzen sein).','Il te faut au moins {n} pièces pour cette salle (la mise de {s} peut être au plus la moitié de tes pièces).','Per questa stanza ti servono almeno {n} monete (la puntata di {s} può essere al massimo metà delle tue monete).','Para esta sala necesitas al menos {n} monedas (la apuesta de {s} puede ser como mucho la mitad de tus monedas).'],
'Bez uloga':['No stake','Ohne Einsatz','Sans mise','Senza puntata','Sin apuesta'],
'Pobjednici dobivaju ulog, poraženi ga gube. Najviše pola zlatnika igrača s najmanje zlatnika.':['Winners gain the stake, losers lose it. At most half the coins of the player with the fewest coins.','Die Gewinner bekommen den Einsatz, die Verlierer verlieren ihn. Höchstens die Hälfte der Münzen des Spielers mit den wenigsten Münzen.','Les gagnants remportent la mise, les perdants la perdent. Au plus la moitié des pièces du joueur qui en a le moins.','I vincitori guadagnano la puntata, i perdenti la perdono. Al massimo metà delle monete del giocatore che ne ha meno.','Los ganadores ganan la apuesta y los perdedores la pierden. Como mucho la mitad de las monedas del jugador que menos tiene.'],
'Ulog vrijedi samo kad su za stolom četiri igrača – s računalom se igra bez uloga.':['The stake applies only with four players at the table – games with the computer are played without a stake.','Der Einsatz gilt nur mit vier Spielern am Tisch – mit dem Computer wird ohne Einsatz gespielt.',"La mise ne s'applique qu'avec quatre joueurs à table – avec l'ordinateur, on joue sans mise.",'La puntata vale solo con quattro giocatori al tavolo – con il computer si gioca senza puntata.','La apuesta solo vale con cuatro jugadores en la mesa: con el ordenador se juega sin apuesta.'],
'Ulog':['Stake','Einsatz','Mise','Puntata','Apuesta'],
'Nemaš dovoljno zlatnika za ulog – igraš bez uloga.':['You do not have enough coins for the stake – you play without a stake.','Du hast nicht genug Goldmünzen für den Einsatz – du spielst ohne Einsatz.',"Tu n'as pas assez de pièces pour la mise – tu joues sans mise.",'Non hai abbastanza monete per la puntata – giochi senza puntata.','No tienes suficientes monedas para la apuesta: juegas sin apuesta.'],
'Ulog {s} je uplaćen.':['Stake of {s} paid.','Einsatz {s} bezahlt.','Mise de {s} payée.','Puntata di {s} pagata.','Apuesta de {s} pagada.'],
'Ulog {s} je vraćen (netko je izašao ili je neriješeno).':['The stake of {s} was returned (someone left or it was a draw).','Der Einsatz {s} wurde zurückgegeben (jemand hat das Spiel verlassen oder es war unentschieden).',"La mise de {s} a été rendue (quelqu'un est parti ou match nul).",'La puntata di {s} è stata restituita (qualcuno è uscito o è finita in parità).','Se ha devuelto la apuesta de {s} (alguien salió o hubo empate).'],
'zlatnika':['coins','Goldmünzen','pièces','monete','monedas'],
'Sada imaš {n}':['You now have {n}','Du hast jetzt {n}','Tu as maintenant {n}','Ora hai {n}','Ahora tienes {n}'],
'Provjeri zlatnike igrača pa pokreni novu partiju.':['Check the players\' coins, then start a new match.','Prüfe die Goldmünzen der Spieler und starte dann eine neue Partie.','Vérifie les pièces des joueurs, puis lance une nouvelle partie.','Controlla le monete dei giocatori, poi avvia una nuova partita.','Revisa las monedas de los jugadores y luego empieza una nueva partida.'],
'Prijatelji':['Friends','Freunde','Amis','Amici','Amigos'],
'Pozovi prijatelja':['Invite a friend','Freund einladen','Inviter un ami','Invita un amico','Invitar a un amigo'],
'Avatar':['Avatar','Avatar','Avatar','Avatar','Avatar'],
'Poruka za stol':['Message to the table','Nachricht an den Tisch','Message à la table','Messaggio al tavolo','Mensaje a la mesa'],
'Bravo!':['Well done!','Bravo!','Bravo !','Bravo!','¡Bravo!'],
'Ajme…':['Oh no…','Oje…','Aïe…','Ahi…','Ay…'],
'Dobra igra!':['Good game!','Gutes Spiel!','Bien joué !','Bella partita!','¡Buena partida!'],
'Brzo malo!':['Hurry up!','Mach schneller!','Plus vite !','Dai, sbrigati!','¡Más rápido!'],
'Hvala!':['Thanks!','Danke!','Merci !','Grazie!','¡Gracias!'],
'Sretno!':['Good luck!','Viel Glück!','Bonne chance !','Buona fortuna!','¡Suerte!'],
'Malo pričekaj prije sljedeće poruke.':['Wait a moment before the next message.','Warte kurz vor der nächsten Nachricht.','Attends un peu avant le prochain message.','Aspetta un attimo prima del prossimo messaggio.','Espera un poco antes del siguiente mensaje.'],
'{n} te zove u sobu {c}.':['{n} invites you to room {c}.','{n} lädt dich in den Raum {c} ein.',"{n} t'invite dans la salle {c}.",'{n} ti invita nella stanza {c}.','{n} te invita a la sala {c}.'],
'Pozivnica':['Invitation','Einladung','Invitation','Invito','Invitación'],
'Odbij':['Decline','Ablehnen','Refuser','Rifiuta','Rechazar'],
'Uđi u sobu':['Join the room','Raum betreten','Entrer dans la salle','Entra nella stanza','Entrar en la sala'],
'u sobi {c}':['in room {c}','im Raum {c}','dans la salle {c}','nella stanza {c}','en la sala {c}'],
'online':['online','online','en ligne','online','en línea'],
'nije u aplikaciji':['not in the app','nicht in der App',"pas dans l'appli","non è nell'app",'no está en la app'],
'Pozovi':['Invite','Einladen','Inviter','Invita','Invitar'],
'Ukloni':['Remove','Entfernen','Retirer','Rimuovi','Quitar'],
'Još nemaš prijatelja. Dodaj ih po imenu s rang liste (prijatelj mora imati račun).':['You have no friends yet. Add them by their leaderboard name (your friend needs an account).','Du hast noch keine Freunde. Füge sie mit ihrem Ranglisten-Namen hinzu (dein Freund braucht ein Konto).',"Tu n'as pas encore d'amis. Ajoute-les avec leur nom au classement (ton ami doit avoir un compte).","Non hai ancora amici. Aggiungili con il nome in classifica (l'amico deve avere un account).",'Aún no tienes amigos. Añádelos por su nombre en la clasificación (tu amigo necesita una cuenta).'],
'Dodaj prijatelja (ime)':['Add a friend (name)','Freund hinzufügen (Name)','Ajouter un ami (nom)','Aggiungi un amico (nome)','Añadir amigo (nombre)'],
'Dodaj':['Add','Hinzufügen','Ajouter','Aggiungi','Añadir'],
'Pozvani prijatelj dobije poruku i jednim dodirom uđe u tvoju sobu.':['The invited friend gets a message and joins your room with one tap.','Der eingeladene Freund bekommt eine Nachricht und kommt mit einem Tipp in deinen Raum.',"L'ami invité reçoit un message et rejoint ta salle d'un seul geste.","L'amico invitato riceve un messaggio ed entra nella tua stanza con un tocco.",'El amigo invitado recibe un mensaje y entra en tu sala con un toque.'],
'„Pozovi” napravi privatnu sobu i pošalje pozivnicu.':['“Invite” creates a private room and sends an invitation.','„Einladen“ erstellt einen privaten Raum und schickt eine Einladung.','« Inviter » crée une salle privée et envoie une invitation.','«Invita» crea una stanza privata e invia un invito.','«Invitar» crea una sala privada y envía una invitación.'],
'Igrač „{n}” ne postoji (prijatelj mora imati račun).':['Player “{n}” does not exist (your friend needs an account).','Spieler „{n}“ existiert nicht (dein Freund braucht ein Konto).',"Le joueur « {n} » n'existe pas (ton ami doit avoir un compte).","Il giocatore «{n}» non esiste (l'amico deve avere un account).",'El jugador «{n}» no existe (tu amigo necesita una cuenta).'],
'To si ti. 🙂':["That's you. 🙂",'Das bist du. 🙂',"C'est toi. 🙂",'Sei tu. 🙂','Eres tú. 🙂'],
'{n} je dodan među prijatelje.':['{n} was added to your friends.','{n} wurde zu deinen Freunden hinzugefügt.','{n} a été ajouté à tes amis.','{n} è stato aggiunto agli amici.','{n} se ha añadido a tus amigos.'],
'Pozivnica je poslana: {n}':['Invitation sent: {n}','Einladung gesendet: {n}','Invitation envoyée : {n}','Invito inviato: {n}','Invitación enviada: {n}'],
'Protiv računala':['Against the computer','Gegen den Computer',"Contre l'ordinateur",'Contro il computer','Contra el ordenador'],
'vježbaj bez pritiska':['practise without pressure','üben ohne Druck','entraîne-toi sans pression','allenati senza pressione','practica sin presión'],
'pozovi u sobu':['invite to a room','in einen Raum einladen','inviter dans une salle','invita in una stanza','invitar a una sala'],
'dnevni bonus i reklame':['daily bonus and ads','Tagesbonus und Werbung','bonus quotidien et pubs','bonus giornaliero e pubblicità','bonus diario y anuncios'],
'Privatna soba':['Private room','Privater Raum','Salle privée','Stanza privata','Sala privada'],
'Vidi se na popisu soba – igrači ulaze sami.':['Shown in the room list – players join on their own.','Erscheint in der Raumliste – Spieler treten selbst bei.','Visible dans la liste des salles – les joueurs entrent seuls.',"Visibile nell'elenco stanze – i giocatori entrano da soli.",'Aparece en la lista de salas – los jugadores entran solos.'],
'KOD SOBE':['ROOM CODE','RAUMCODE','CODE DE SALLE','CODICE STANZA','CÓDIGO DE SALA'],
'Kopiraj':['Copy','Kopieren','Copier','Copia','Copiar'],
'Pošalji':['Send','Senden','Envoyer','Invia','Enviar'],
'Partner ti sjedi nasuprot. Dodirni prazno mjesto za promjenu mjesta; prazna mjesta igra računalo.':['Your partner sits opposite you. Tap an empty seat to move; the computer plays empty seats.','Dein Partner sitzt dir gegenüber. Tippe auf einen freien Platz zum Wechseln; freie Plätze spielt der Computer.',"Ton partenaire est en face. Touche une place libre pour changer ; l'ordinateur joue les places libres.",'Il partner ti siede di fronte. Tocca un posto libero per spostarti; i posti liberi li gioca il computer.','Tu compañero se sienta enfrente. Toca un asiento libre para cambiar; el ordenador juega los asientos libres.'],
'Svi su za stolom':['Everyone is at the table','Alle sitzen am Tisch','Tout le monde est à table','Sono tutti al tavolo','Todos están en la mesa'],
'Čeka se još igrača · {n} od 4':['Waiting for players · {n} of 4','Warte auf Spieler · {n} von 4','En attente de joueurs · {n} sur 4','In attesa di giocatori · {n} su 4','Esperando jugadores · {n} de 4'],
'Igra do':['Play to','Spiel bis','Partie en','Si gioca a','Juego a'],
'Računalo':['Computer','Computer','Ordinateur','Computer','Ordenador'],
'Bez':['None','Ohne','Aucun','Nessuna','Sin'],
'Sva pravila':['All rules','Alle Regeln','Toutes les règles','Tutte le regole','Todas las reglas'],
'ZAPOČNI PARTIJU':['START GAME','SPIEL STARTEN','LANCER LA PARTIE','INIZIA PARTITA','EMPEZAR PARTIDA'],
'Ne broji se za rang – potrebna su 4 igrača u javnoj sobi.':['Not ranked – needs 4 players in a public room.','Nicht gewertet – 4 Spieler im öffentlichen Raum nötig.','Non classée – il faut 4 joueurs dans une salle publique.','Non classificata – servono 4 giocatori in una stanza pubblica.','No puntúa – se necesitan 4 jugadores en una sala pública.'],
'Dijeljenje {n}':['Deal {n}','Runde {n}','Donne {n}','Mano {n}','Mano {n}'],
'SLJEDEĆE DIJELJENJE':['NEXT DEAL','NÄCHSTE RUNDE','DONNE SUIVANTE','PROSSIMA MANO','SIGUIENTE MANO'],
'NERIJEŠENO':['DRAW','UNENTSCHIEDEN','ÉGALITÉ','PAREGGIO','EMPATE'],
'POBJEDA!':['VICTORY!','SIEG!','VICTOIRE !','VITTORIA!','¡VICTORIA!'],
'PORAZ':['DEFEAT','NIEDERLAGE','DÉFAITE','SCONFITTA','DERROTA'],
'MI smo prvi stigli do {n}':['WE reached {n} first','WIR haben zuerst {n} erreicht','NOUS avons atteint {n} en premier','NOI siamo arrivati prima a {n}','NOSOTROS llegamos antes a {n}'],
'ONI su prvi stigli do {n}':['THEY reached {n} first','SIE haben zuerst {n} erreicht','EUX ont atteint {n} en premier','LORO sono arrivati prima a {n}','ELLOS llegaron antes a {n}'],
'Dijeljenja':['Deals','Runden','Donnes','Mani','Manos'],
'Rang':['Rank','Rang','Rang','Rango','Rango'],
'Početna':['Home','Start','Accueil','Home','Inicio'],
'REVANŠ':['REMATCH','REVANCHE','REVANCHE','RIVINCITA','REVANCHA'],
'Čekaonica':['Waiting room','Warteraum',"Salle d'attente","Sala d'attesa",'Sala de espera'],
'Sve':['All','Alle','Toutes','Tutte','Todas'],
'Početnici':['Beginners','Anfänger','Débutants','Principianti','Principiantes'],
'Kafana':['Tavern','Kneipe','Taverne','Osteria','Taberna'],
'Majstori':['Masters','Meister','Maîtres','Maestri','Maestros'],
'Početnici: ulog 50–100 · Kafana: 200–500 · Majstori: 1000 i više':['Beginners: stake 50–100 · Tavern: 200–500 · Masters: 1000 and more','Anfänger: Einsatz 50–100 · Kneipe: 200–500 · Meister: ab 1000','Débutants : mise 50–100 · Taverne : 200–500 · Maîtres : 1000 et plus','Principianti: posta 50–100 · Osteria: 200–500 · Maestri: 1000 e oltre','Principiantes: apuesta 50–100 · Taberna: 200–500 · Maestros: 1000 o más'],
'Statistika':['Statistics','Statistik','Statistiques','Statistiche','Estadísticas'],
'Najdulji niz':['Longest streak','Längste Serie','Plus longue série','Serie più lunga','Racha más larga'],
'Prolaz kad zoveš':['Made when calling','Geschafft als Ansager','Réussi en prenant','Riuscita quando chiami','Logrado al cantar'],
'Štiglje':['Sweeps','Alle Stiche','Capots','Cappotti','Capotes'],
'Najviše zvanja':['Best declarations','Höchste Meldung','Meilleure annonce','Dichiarazione migliore','Mejor declaración'],
'Sve partije s ovog uređaja, i protiv računala i online. Odigrano dijeljenja: {n}, zvao si {c} puta.':['All games on this device, against the computer and online. Deals played: {n}, you called {c} times.','Alle Spiele auf diesem Gerät, gegen den Computer und online. Gespielte Runden: {n}, du hast {c}-mal angesagt.',"Toutes les parties sur cet appareil, contre l'ordinateur et en ligne. Donnes jouées : {n}, tu as pris {c} fois.",'Tutte le partite su questo dispositivo, contro il computer e online. Mani giocate: {n}, hai chiamato {c} volte.','Todas las partidas en este dispositivo, contra el ordenador y en línea. Manos jugadas: {n}, cantaste {c} veces.'],
'Izgled':['Look','Aussehen','Apparence','Aspetto','Aspecto'],
'Odabrano':['Selected','Ausgewählt','Choisi','Selezionato','Elegido'],
'Odaberi':['Choose','Wählen','Choisir','Scegli','Elegir'],
'Razina {n}':['Level {n}','Stufe {n}','Niveau {n}','Livello {n}','Nivel {n}'],
'Izgled se otključava novom razinom ili kupuje zlatnicima. Imaš 🪙 {c} · razina {l}.':['Looks unlock at new levels or can be bought with coins. You have 🪙 {c} · level {l}.','Designs werden mit neuen Stufen freigeschaltet oder mit Münzen gekauft. Du hast 🪙 {c} · Stufe {l}.',"Les apparences se débloquent avec les niveaux ou s'achètent avec des pièces. Tu as 🪙 {c} · niveau {l}.",'Gli aspetti si sbloccano salendo di livello o si comprano con le monete. Hai 🪙 {c} · livello {l}.','Los aspectos se desbloquean al subir de nivel o se compran con monedas. Tienes 🪙 {c} · nivel {l}.'],
'Stol':['Table','Tisch','Table','Tavolo','Mesa'],
'Poleđina karata':['Card back','Kartenrücken','Dos des cartes','Dorso delle carte','Reverso de las cartas'],
'Nemaš dovoljno zlatnika. Otključava se i na razini {n}.':['Not enough coins. It also unlocks at level {n}.','Nicht genug Münzen. Wird auch auf Stufe {n} freigeschaltet.','Pas assez de pièces. Se débloque aussi au niveau {n}.','Monete insufficienti. Si sblocca anche al livello {n}.','No tienes suficientes monedas. También se desbloquea en el nivel {n}.'],
'Kupiti izgled?':['Buy this look?','Dieses Design kaufen?','Acheter cette apparence ?','Comprare questo aspetto?','¿Comprar este aspecto?'],
'{n} za {p} zlatnika. Ostaje ti {r}.':['{n} for {p} coins. You will have {r} left.','{n} für {p} Münzen. Dir bleiben {r}.','{n} pour {p} pièces. Il te restera {r}.','{n} per {p} monete. Ti resteranno {r}.','{n} por {p} monedas. Te quedarán {r}.'],
'Kupi':['Buy','Kaufen','Acheter','Compra','Comprar'],
'Nemaš dovoljno zlatnika.':['Not enough coins.','Nicht genug Münzen.','Pas assez de pièces.','Monete insufficienti.','No tienes suficientes monedas.'],
'Napredak':['Progress','Fortschritt','Progression','Progressi','Progreso'],
'{a} / {b} XP do razine {n}':['{a} / {b} XP to level {n}','{a} / {b} XP bis Stufe {n}',"{a} / {b} XP jusqu'au niveau {n}",'{a} / {b} XP al livello {n}','{a} / {b} XP hasta el nivel {n}'],
'Svaka partija daje iskustvo: pobjeda {w} XP, neriješeno {d}, poraz {l}. Nova razina donosi zlatnike i otključava izgled.':['Every game gives experience: win {w} XP, draw {d}, loss {l}. A new level brings coins and unlocks looks.','Jedes Spiel bringt Erfahrung: Sieg {w} XP, Unentschieden {d}, Niederlage {l}. Eine neue Stufe bringt Münzen und schaltet Designs frei.',"Chaque partie donne de l'expérience : victoire {w} XP, égalité {d}, défaite {l}. Un nouveau niveau rapporte des pièces et débloque des apparences.",'Ogni partita dà esperienza: vittoria {w} XP, pareggio {d}, sconfitta {l}. Un nuovo livello porta monete e sblocca aspetti.','Cada partida da experiencia: victoria {w} XP, empate {d}, derrota {l}. Un nuevo nivel trae monedas y desbloquea aspectos.'],
'Preuzmi nagradu za razinu {n}: +{c} 🪙':['Claim level {n} reward: +{c} 🪙','Belohnung für Stufe {n} holen: +{c} 🪙','Récupérer la récompense du niveau {n} : +{c} 🪙','Riscuoti il premio del livello {n}: +{c} 🪙','Reclamar premio del nivel {n}: +{c} 🪙'],
'Sljedeće otključavanje: {n} na razini {l}':['Next unlock: {n} at level {l}','Nächste Freischaltung: {n} auf Stufe {l}','Prochain déblocage : {n} au niveau {l}','Prossimo sblocco: {n} al livello {l}','Próximo desbloqueo: {n} en el nivel {l}'],
'stol':['table','Tisch','table','tavolo','mesa'],
'poleđina':['card back','Kartenrücken','dos','dorso','reverso'],
'Dio iskustva još se upisuje (najviše {n} XP svakih 5 minuta).':['Some experience is still being saved (at most {n} XP every 5 minutes).','Ein Teil der Erfahrung wird noch gespeichert (höchstens {n} XP alle 5 Minuten).',"Une partie de l'expérience est encore en cours d'enregistrement (au plus {n} XP toutes les 5 minutes).","Parte dell'esperienza è ancora in salvataggio (al massimo {n} XP ogni 5 minuti).",'Parte de la experiencia aún se está guardando (como máximo {n} XP cada 5 minutos).'],
'Tjedni ciljevi':['Weekly goals','Wochenziele','Objectifs de la semaine','Obiettivi settimanali','Objetivos semanales'],
'Ovaj tjedan: {x} XP · do kraja tjedna {d} d {h} h':['This week: {x} XP · week ends in {d} d {h} h','Diese Woche: {x} XP · Woche endet in {d} T {h} Std','Cette semaine : {x} XP · fin dans {d} j {h} h','Questa settimana: {x} XP · fine tra {d} g {h} h','Esta semana: {x} XP · termina en {d} d {h} h'],
'{n} XP u tjednu':['{n} XP in a week','{n} XP in der Woche','{n} XP dans la semaine','{n} XP nella settimana','{n} XP en la semana'],
'Tjedna liga':['Weekly league','Wochenliga','Ligue de la semaine','Lega settimanale','Liga semanal'],
'Još nemaš dovoljno iskustva.':['Not enough experience yet.','Noch nicht genug Erfahrung.',"Pas encore assez d'expérience.",'Esperienza ancora insufficiente.','Aún no tienes suficiente experiencia.'],
'Cilj još nije ispunjen.':['Goal not reached yet.','Ziel noch nicht erreicht.','Objectif pas encore atteint.','Obiettivo non ancora raggiunto.','Objetivo aún no cumplido.'],
'Najviše iskustva ovaj tjedan. Nova liga počinje u ponedjeljak – još {d} d {h} h.':['Most experience this week. A new league starts on Monday – {d} d {h} h left.','Meiste Erfahrung diese Woche. Neue Liga ab Montag – noch {d} T {h} Std.',"Le plus d'expérience cette semaine. Nouvelle ligue lundi – encore {d} j {h} h.",'Più esperienza questa settimana. Nuova lega lunedì – mancano {d} g {h} h.','Más experiencia esta semana. Nueva liga el lunes – faltan {d} d {h} h.'],
'Ovaj tjedan još nitko nije odigrao partiju. Budi prvi!':['Nobody has played a game this week yet. Be the first!','Diese Woche hat noch niemand gespielt. Sei der Erste!',"Personne n'a encore joué cette semaine. Sois le premier !",'Nessuno ha ancora giocato questa settimana. Sii il primo!','Nadie ha jugado esta semana todavía. ¡Sé el primero!'],
'Odigraj partiju da uđeš u ligu.':['Play a game to join the league.','Spiele eine Partie, um in die Liga zu kommen.','Joue une partie pour entrer dans la ligue.','Gioca una partita per entrare nella lega.','Juega una partida para entrar en la liga.'],
'Moj napredak':['My progress','Mein Fortschritt','Ma progression','I miei progressi','Mi progreso'],
'Razina':['Level','Stufe','Niveau','Livello','Nivel'],
'ciljevi i nagrade':['goals and rewards','Ziele und Belohnungen','objectifs et récompenses','obiettivi e premi','objetivos y premios'],
'stol i poleđina karata':['table and card back','Tisch und Kartenrücken','table et dos des cartes','tavolo e dorso delle carte','mesa y reverso'],
'Arena':['Arena','Arena','Arène','Arena','Arena'],
'Ocean':['Ocean','Ozean','Océan','Oceano','Océano'],
'Bordo':['Burgundy','Bordeaux','Bordeaux','Bordeaux','Burdeos'],
'Ljubičasta':['Purple','Lila','Violet','Viola','Morado'],
'Zlatna':['Gold','Gold','Or','Oro','Oro'],
'Crvena':['Red','Rot','Rouge','Rosso','Rojo'],
'Plava':['Blue','Blau','Bleu','Blu','Azul'],
'Zelena':['Green','Grün','Vert','Verde','Verde'],
'Crna':['Black','Schwarz','Noir','Nero','Negro'],
'Kralj':['King','König','Roi','Re','Rey'],
'Kraljica':['Queen','Königin','Reine','Regina','Reina'],
'Fante':['Jack','Bube','Valet','Fante','Sota'],
'Kartaš':['Card player','Kartenspieler','Joueur','Giocatore','Jugador'],
'Barba':['Old sailor','Alter Seebär','Vieux loup','Lupo di mare','Lobo de mar'],
'Mornar':['Sailor','Matrose','Marin','Marinaio','Marinero'],
'Gospon':['Gentleman','Herr','Monsieur','Signore','Caballero'],
'Nona':['Granny','Oma','Mamie','Nonna','Abuela'],
'Dida':['Grandpa','Opa','Papi','Nonno','Abuelo'],
'Ribar':['Fisherman','Fischer','Pêcheur','Pescatore','Pescador'],
'Kuhar':['Chef','Koch','Cuisinier','Cuoco','Cocinero'],
'Konobar':['Waiter','Kellner','Serveur','Cameriere','Camarero'],
'Kapetan':['Captain','Kapitän','Capitaine','Capitano','Capitán'],
'Težak':['Farmer','Bauer','Paysan','Contadino','Campesino'],
'Profesor':['Professor','Professor','Professeur','Professore','Profesor'],
'Joker':['Joker','Joker','Joker','Jolly','Comodín'],
'Mladić':['Young man','Junge','Jeune homme','Ragazzo','Joven'],
'Djevojka':['Girl','Mädchen','Fille','Ragazza','Chica'],
'Plavuša':['Blonde','Blondine','Blonde','Bionda','Rubia'],
'Riđa':['Redhead','Rotschopf','Rousse','Rossa','Pelirroja'],
'Brkonja':['Moustache','Schnauzbart','Moustachu','Baffone','Bigotudo'],
'Bradonja':['Beard','Bärtiger','Barbu','Barbuto','Barbudo'],
'Šef':['Boss','Chef','Patron','Capo','Jefe'],
'Rocker':['Rocker','Rocker','Rockeur','Rocker','Rockero'],
'Teta':['Auntie','Tante','Tata','Zia','Tía'],
'Nogometaš':['Footballer','Fußballer','Footballeur','Calciatore','Futbolista'],
'Klapaš':['Singer','Sänger','Chanteur','Cantante','Cantante'],
'Baka':['Grandma','Großmutter','Grand-mère','Nonnina','Abuelita'],
};

/* ---------------- pravila, puni tekst po jeziku ---------------- */
const RULES={
hr:`<h2>Pravila – Bela u četvero</h2>
<p><b>MI</b> (Ti + Partner gore) igramo protiv para <b>ONI</b> (Lijevi + Desni). Igra se s 32 karte, sve u smjeru suprotnom od kazaljke na satu.</p>
<h3>Dijeljenje i adut</h3><ul><li>Svatko dobije 6 karata + 2 karte talona (talon se otvara tek kad je adut zvan).</li><li>Prvi zove igrač desno od djelitelja: odredi adut ili kaže „dalje“. Djelitelj mora zvati (<b>mus</b>).</li></ul>
<h3>Vrijednost karata</h3><table class="vals"><tr><th>U adutu</th><th></th><th>Nije adut</th><th></th></tr><tr><td>Dečko (J)</td><td>20</td><td>As</td><td>11</td></tr><tr><td>Devetka</td><td>14</td><td>Desetka</td><td>10</td></tr><tr><td>As</td><td>11</td><td>Kralj</td><td>4</td></tr><tr><td>Desetka</td><td>10</td><td>Dama</td><td>3</td></tr><tr><td>Kralj</td><td>4</td><td>Dečko</td><td>2</td></tr><tr><td>Dama</td><td>3</td><td>9, 8, 7</td><td>0</td></tr><tr><td>8, 7</td><td>0</td><td></td><td></td></tr></table><p>Zadnji štih nosi još 10 bodova – ukupno 162 u igri.</p>
<h3>Zvanja</h3><ul><li>4 dečka 200, 4 devetke 150, 4 asa / desetke / kralja / dame 100 (8 i 7 ne vrijede).</li><li>Niz u istoj boji (A K Q J 10 9 8 7): 3 karte 20, 4 karte 50, 5–7 karata 100.</li><li>Četiri iste jače su od niza od 5. Kod nizova iste duljine jači je onaj s višom kartom; kod potpuno jednakih prednost ima igrač bliži djelitelju s desne.</li><li>Zvanja dobiva samo par s najjačim zvanjem – ali sva svoja (oba partnera).</li><li>Zvanje moraš sam pronaći: nakon zvanja aduta na pitanje <b>Imaš li zvanja?</b> odgovori <b>Nemam</b> ili <b>Imam</b>, zatim u ruci označi karte koje zoveš i dodirni <b>Zovi 20</b>, <b>Zovi 50</b>… Možeš i ne zvati – ponekad se isplati.</li><li>Za svaki potez ima se 20 sekundi (može se promijeniti u postavkama). Kad istekne, računalo odigra slabiji potez umjesto tebe.</li><li><b>Belot</b> – 8 karata u nizu iste boje: odmah dobivena cijela partija.</li><li><b>Bela</b> – kralj i dama u adutu: +20, najavljuje se kod bacanja prve od te dvije karte – kad baciš prvu od njih, aplikacija te pita zoveš li belu; ako ne zoveš, nema bodova.</li></ul>
<h3>Bacanje</h3><ul><li>Mora se poštivati boja i baciti jača karta ako je imaš (<b>iber</b>).</li><li>Ako nemaš boju – moraš baciti adut (i to jači od već bačenog aduta ako ga imaš). Ako nemaš ni adut – bilo koja karta.</li><li>Kad je boja presječena adutom, oni koji imaju boju ne moraju ibrati.</li><li>Aplikacija ne dopušta nepravilno bacanje – dopuštene karte su istaknute.</li></ul>
<h3>Bodovanje</h3><ul><li>Par koji je zvao mora skupiti više od pola svih bodova (karte + zvanja + bela). Tada svaki par upisuje svoje.</li><li>Ako ne skupi – <b>pad</b>: sve bodove dobiva protivnik, a padu se upisuje crtica.</li><li>Štiglja (svi štihovi): +90 (može se isključiti u postavkama).</li><li>Zvanje vrijedi samo ako ga par potvrdi barem jednim štihom. Isto vrijedi i za belu. Kod štiglje bodove protivničkog zvanja i bele upisuje par koji je pokupio sve štihove.</li><li>Pobjeđuje par koji prvi skupi 1001 (ili po izboru 501/701). Ako oba prijeđu granicu, pobjeđuje onaj s više bodova; kod jednakih – neriješeno.</li></ul>
<h3>Kako dobro igrati</h3>
<p>Bela nije igra u kojoj je najvažnije što više zvati, nego pravilna procjena i kombinatorika.</p>
<ul><li><b>Zvanje:</b> zovi tek kad imaš otprilike 70 % izgleda za prolaz. Forsirana zvanja donose malo bodova uz velik rizik pada.</li>
<li>Ne zove se na asa. Primjer lošeg zvanja: as, desetka i dama u jednoj boji bez drugih aseva i punih karata – ako partner nema dečka i stranog asa, pad je vjerojatan. Isto vrijedi za 7, 8, 9 bez pratnje.</li>
<li>Asevi sa strane su vrlo važni za prolaz, čak i uz 4 manja aduta. Dečko s 2 manja aduta i 2 strana asa je skoro siguran prolaz. Puno malih aduta bez pratnje je velik rizik.</li>
<li><b>Broji adute</b> – tako znaš kad ostale boje postaju ključne.</li>
<li><b>Pravilno se odbacuj:</b> kad partner izvlači adute, nakon odgovora na adute odbacuj boje u kojima nemaš asa, a boju s asom čuvaj. Partner tako zna koju boju ti treba otvoriti. Ako nemaš nijednog asa, odbacuj odmah po jednu kartu iz svake boje (od najslabije), da partner što prije vidi da nemaš ništa.</li>
<li>Kad si zvao i prošao si, pokušaj štih-mač: nakon što pokupiš svoje štihove, otvori partneru boju koju je čuvao.</li>
<li>Ako pokupiš štih koji je partner započeo, <b>vrati mu tu boju</b> – ili mu je najduža, ili želi spasiti punog aduta.</li>
<li>Partner je zvao, a ti si prvi na štihu: solo 9 u adutu podigravaš samo ako je partner zvanjem pokazao dečka; solo 7 se podigrava. Kad je partner zvao na mus, podigraj mu aduta.</li></ul>
<p style="font-size:13px;color:#666">Računalni igrači igraju po ovim pravilima i čitaju tvoja odbacivanja kad ti je partner.</p>
<h3>Online igra</h3><ul><li>Jedan igrač napravi sobu: <b>javnu</b> (vidi se u lobbyju) ili <b>privatnu</b> (ulazi se kodom od 5 znakova). Prazna mjesta igra računalo.</li><li>Mobitel domaćina vodi igru – neka mu aplikacija ostane otvorena dok se igra.</li><li>Ako se netko odspoji, nakon nekoliko sekundi umjesto njega igra računalo dok se ne vrati.</li></ul>`,

en:`<h2>Rules – Four-player Bela</h2>
<p><b>WE</b> (You + Partner at the top) play against <b>THEY</b> (Left + Right). The game uses 32 cards and everything goes anticlockwise.</p>
<h3>Dealing and trump</h3><ul><li>Everyone gets 6 cards + 2 cards in the talon (the talon is turned over only once trump has been called).</li><li>The player to the dealer’s right speaks first: he names the trump suit or says “pass”. The dealer must call (<b>forced</b>).</li></ul>
<h3>Card values</h3><table class="vals"><tr><th>Trump</th><th></th><th>Not trump</th><th></th></tr><tr><td>Jack (J)</td><td>20</td><td>Ace</td><td>11</td></tr><tr><td>Nine</td><td>14</td><td>Ten</td><td>10</td></tr><tr><td>Ace</td><td>11</td><td>King</td><td>4</td></tr><tr><td>Ten</td><td>10</td><td>Queen</td><td>3</td></tr><tr><td>King</td><td>4</td><td>Jack</td><td>2</td></tr><tr><td>Queen</td><td>3</td><td>9, 8, 7</td><td>0</td></tr><tr><td>8, 7</td><td>0</td><td></td><td></td></tr></table><p>The last trick is worth 10 more points – 162 in total.</p>
<h3>Declarations</h3><ul><li>Four jacks 200, four nines 150, four aces / tens / kings / queens 100 (8s and 7s do not count).</li><li>Sequence in one suit (A K Q J 10 9 8 7): 3 cards 20, 4 cards 50, 5–7 cards 100.</li><li>Four of a kind beats a sequence of 5. Between sequences of the same length the one with the higher card wins; if they are exactly equal, the player nearest to the dealer’s right wins.</li><li>Only the team with the strongest declaration scores – but then all of its declarations (both partners).</li><li>You must find your declarations yourself: after trump is called, answer <b>Do you have declarations?</b> with <b>No</b> or <b>Yes</b>, then tap the cards you declare and press <b>Declare 20</b>, <b>Declare 50</b>… You may also keep quiet – sometimes it pays.</li><li>Each move has 20 seconds (can be changed in Settings). When time runs out, the computer plays a weaker move for you.</li><li><b>Belot</b> – 8 cards in a row of one suit: the whole match is won at once.</li><li><b>Bela</b> – king and queen of trump: +20, announced when the first of the two is played – when you play the first of them the app asks whether you call it; if you don’t, there are no points.</li></ul>
<h3>Playing</h3><ul><li>You must follow suit and play a higher card if you have one.</li><li>If you cannot follow suit you must play a trump (higher than any trump already played, if you can). With no trump, any card.</li><li>Once the suit has been trumped, players who follow suit do not have to play higher.</li><li>The app does not allow illegal cards – the playable ones are highlighted.</li></ul>
<h3>Scoring</h3><ul><li>The team that called trump must take more than half of all points (cards + declarations + bela). Then each team scores its own points.</li><li>If not – <b>failed</b>: the opponents get all the points and a dash is written for the callers.</li><li>Capot (all tricks): +90 (can be switched off in Settings).</li><li>A declaration only counts if the team confirms it by taking at least one trick. The same goes for bela. On a capot, the opponents' declaration and bela points go to the team that took all the tricks.</li><li>The first team to reach 1001 (or 501/701) wins. If both pass the limit, the higher score wins; if equal – a draw.</li></ul>
<h3>How to play well</h3>
<p>Bela is not about calling as often as possible but about judging your hand and counting cards.</p>
<ul><li><b>Calling:</b> only call when you have about a 70 % chance of making it. Forced calls bring few points and a big risk of failing.</li>
<li>Don’t call on an ace. A bad call: ace, ten and queen of one suit without other aces or high cards – unless your partner has the jack and a side ace you will probably fail. The same goes for 7, 8, 9 with no support.</li>
<li>Side aces matter a lot, even with 4 small trumps. Jack with 2 small trumps and 2 side aces is almost certain. Many small trumps without support are a big risk.</li>
<li><b>Count the trumps</b> – then you know when the other suits become decisive.</li>
<li><b>Discard carefully:</b> when your partner draws trumps, after following discard suits in which you have no ace and keep the suit with the ace. Your partner then knows which suit to lead for you. With no aces at all, discard one card from each suit straight away (weakest first) so your partner sees quickly that you have nothing.</li>
<li>When you called and made it, try to win the rest: after taking your tricks, lead your partner the suit he kept.</li>
<li>If you win a trick your partner started, <b>return that suit to him</b> – it is either his longest or he wants to save a high trump.</li>
<li>Your partner called and you lead: lead a lone trump 9 only if your partner showed the jack with a declaration; a lone 7 can be led. When your partner was forced to call, lead him a trump.</li></ul>
<p style="font-size:13px;color:#666">The computer players follow these rules and read your discards when they are your partner.</p>
<h3>Online play</h3><ul><li>One player creates a room: <b>public</b> (listed in the lobby) or <b>private</b> (joined with a 5-character code). The computer plays the empty seats.</li><li>The host’s phone runs the game – keep the app open while playing.</li><li>If someone disconnects, after a few seconds the computer plays for them until they return.</li></ul>`,

de:`<h2>Regeln – Bela zu viert</h2>
<p><b>WIR</b> (Du + Partner oben) spielen gegen <b>SIE</b> (Links + Rechts). Gespielt wird mit 32 Karten, alles gegen den Uhrzeigersinn.</p>
<h3>Geben und Trumpf</h3><ul><li>Jeder bekommt 6 Karten + 2 Karten Talon (der Talon wird erst aufgedeckt, wenn Trumpf angesagt ist).</li><li>Zuerst spricht der Spieler rechts vom Geber: er sagt Trumpf an oder „weiter“. Der Geber muss ansagen (<b>Muss</b>).</li></ul>
<h3>Kartenwerte</h3><table class="vals"><tr><th>Trumpf</th><th></th><th>Kein Trumpf</th><th></th></tr><tr><td>Bube (J)</td><td>20</td><td>Ass</td><td>11</td></tr><tr><td>Neun</td><td>14</td><td>Zehn</td><td>10</td></tr><tr><td>Ass</td><td>11</td><td>König</td><td>4</td></tr><tr><td>Zehn</td><td>10</td><td>Dame</td><td>3</td></tr><tr><td>König</td><td>4</td><td>Bube</td><td>2</td></tr><tr><td>Dame</td><td>3</td><td>9, 8, 7</td><td>0</td></tr><tr><td>8, 7</td><td>0</td><td></td><td></td></tr></table><p>Der letzte Stich zählt 10 Punkte extra – insgesamt 162.</p>
<h3>Meldungen</h3><ul><li>Vier Buben 200, vier Neuner 150, vier Asse / Zehner / Könige / Damen 100 (8 und 7 zählen nicht).</li><li>Folge in einer Farbe (A K Q J 10 9 8 7): 3 Karten 20, 4 Karten 50, 5–7 Karten 100.</li><li>Ein Vierling schlägt eine Folge von 5. Bei gleich langen Folgen gewinnt die mit der höheren Karte; bei völlig gleichen der Spieler, der rechts am nächsten zum Geber sitzt.</li><li>Nur das Paar mit der stärksten Meldung punktet – dann aber mit allen seinen Meldungen (beider Partner).</li><li>Meldungen musst du selbst finden: nach der Trumpfansage beantwortest du <b>Hast du Meldungen?</b> mit <b>Nein</b> oder <b>Ja</b>, markierst die Karten und tippst <b>20 melden</b>, <b>50 melden</b>… Du darfst auch schweigen – manchmal lohnt es sich.</li><li>Für jeden Zug hast du 20 Sekunden (in den Einstellungen änderbar). Danach spielt der Computer einen schwächeren Zug für dich.</li><li><b>Belot</b> – 8 Karten einer Farbe in Folge: die ganze Partie ist sofort gewonnen.</li><li><b>Bela</b> – König und Dame im Trumpf: +20, angesagt beim Ausspielen der ersten der beiden – beim ersten der beiden fragt die App, ob du ansagst; ohne Ansage gibt es keine Punkte.</li></ul>
<h3>Ausspielen</h3><ul><li>Farbe muss bedient und eine höhere Karte gespielt werden, wenn man sie hat.</li><li>Ohne die Farbe muss Trumpf gespielt werden (höher als ein schon gespielter Trumpf, wenn möglich). Ohne Trumpf – beliebige Karte.</li><li>Ist die Farbe gestochen, müssen die Bedienenden nicht mehr überstechen.</li><li>Die App erlaubt keine falschen Karten – erlaubte Karten sind hervorgehoben.</li></ul>
<h3>Wertung</h3><ul><li>Das ansagende Paar muss mehr als die Hälfte aller Punkte holen (Karten + Meldungen + Bela). Dann schreibt jedes Paar seine Punkte.</li><li>Sonst – <b>durchgefallen</b>: alle Punkte bekommt der Gegner, den Ansagern wird ein Strich notiert.</li><li>Kapot (alle Stiche): +90 (in den Einstellungen abschaltbar).</li><li>Eine Meldung zählt nur, wenn das Team sie mit mindestens einem Stich bestätigt. Das gilt auch für die Bela. Beim Kapot erhält das Team, das alle Stiche gemacht hat, auch die Punkte der gegnerischen Meldung und Bela.</li><li>Es gewinnt das Paar, das zuerst 1001 (oder 501/701) erreicht. Überschreiten beide die Grenze, gewinnt die höhere Punktzahl; bei Gleichstand – unentschieden.</li></ul>
<h3>Wie man gut spielt</h3>
<p>Bei Bela geht es nicht darum, möglichst oft anzusagen, sondern um richtige Einschätzung und Kombinatorik.</p>
<ul><li><b>Ansage:</b> Sag erst an, wenn du etwa 70 % Chance hast, es zu schaffen. Erzwungene Ansagen bringen wenig Punkte und ein großes Risiko.</li>
<li>Auf ein Ass sagt man nicht an. Schlechte Ansage: Ass, Zehn und Dame einer Farbe ohne weitere Asse oder hohe Karten – hat der Partner nicht den Buben und ein fremdes Ass, fällst du wahrscheinlich durch. Das Gleiche gilt für 7, 8, 9 ohne Begleitung.</li>
<li>Fremde Asse sind sehr wichtig, selbst mit 4 kleinen Trümpfen. Bube mit 2 kleinen Trümpfen und 2 fremden Assen ist fast sicher. Viele kleine Trümpfe ohne Begleitung sind ein großes Risiko.</li>
<li><b>Zähle die Trümpfe</b> – dann weißt du, wann die anderen Farben entscheidend werden.</li>
<li><b>Richtig abwerfen:</b> Zieht dein Partner Trümpfe, wirf danach Farben ohne Ass ab und behalte die Farbe mit dem Ass. So weiß der Partner, welche Farbe er dir spielen soll. Ohne Ass wirf sofort aus jeder Farbe eine Karte ab (die schwächste zuerst), damit der Partner schnell sieht, dass du nichts hast.</li>
<li>Hast du angesagt und es geschafft, versuche den Rest zu holen: nach deinen Stichen spiele dem Partner die Farbe, die er behalten hat.</li>
<li>Gewinnst du einen Stich, den dein Partner begonnen hat, <b>spiel ihm diese Farbe zurück</b> – sie ist seine längste oder er will einen hohen Trumpf retten.</li>
<li>Dein Partner hat angesagt und du spielst aus: eine einzelne Trumpf-9 nur, wenn der Partner den Buben gemeldet hat; eine einzelne 7 darfst du ausspielen. Musste der Partner ansagen, spiel ihm Trumpf.</li></ul>
<p style="font-size:13px;color:#666">Die Computerspieler halten sich an diese Regeln und lesen deine Abwürfe, wenn sie dein Partner sind.</p>
<h3>Online-Spiel</h3><ul><li>Ein Spieler erstellt einen Raum: <b>öffentlich</b> (in der Lobby sichtbar) oder <b>privat</b> (Beitritt mit 5-stelligem Code). Freie Plätze spielt der Computer.</li><li>Das Handy des Gastgebers leitet das Spiel – lass die App beim Spielen offen.</li><li>Verliert jemand die Verbindung, spielt nach wenigen Sekunden der Computer für ihn, bis er zurück ist.</li></ul>`,

fr:`<h2>Règles – Belote à quatre</h2>
<p><b>NOUS</b> (Toi + Partenaire en haut) jouons contre <b>EUX</b> (Gauche + Droite). On joue avec 32 cartes, toujours dans le sens inverse des aiguilles d’une montre.</p>
<h3>Donne et atout</h3><ul><li>Chacun reçoit 6 cartes + 2 cartes de talon (le talon n’est retourné qu’une fois l’atout choisi).</li><li>Le joueur à droite du donneur parle en premier : il choisit l’atout ou dit « passe ». Le donneur doit prendre (<b>obligé</b>).</li></ul>
<h3>Valeur des cartes</h3><table class="vals"><tr><th>Atout</th><th></th><th>Hors atout</th><th></th></tr><tr><td>Valet (J)</td><td>20</td><td>As</td><td>11</td></tr><tr><td>Neuf</td><td>14</td><td>Dix</td><td>10</td></tr><tr><td>As</td><td>11</td><td>Roi</td><td>4</td></tr><tr><td>Dix</td><td>10</td><td>Dame</td><td>3</td></tr><tr><td>Roi</td><td>4</td><td>Valet</td><td>2</td></tr><tr><td>Dame</td><td>3</td><td>9, 8, 7</td><td>0</td></tr><tr><td>8, 7</td><td>0</td><td></td><td></td></tr></table><p>Le dernier pli vaut 10 points de plus – 162 au total.</p>
<h3>Annonces</h3><ul><li>Carré de valets 200, de neuf 150, d’as / dix / rois / dames 100 (les 8 et 7 ne comptent pas).</li><li>Suite dans une couleur (A K Q J 10 9 8 7) : 3 cartes 20, 4 cartes 50, 5 à 7 cartes 100.</li><li>Un carré bat une suite de 5. Entre suites de même longueur, la plus haute gagne ; à égalité parfaite, le joueur le plus proche à droite du donneur l’emporte.</li><li>Seule l’équipe ayant la meilleure annonce marque – mais alors toutes ses annonces (des deux partenaires).</li><li>Tu dois trouver tes annonces toi-même : après le choix de l’atout, réponds à <b>As-tu des annonces ?</b> par <b>Non</b> ou <b>Oui</b>, touche les cartes annoncées puis <b>Annoncer 20</b>, <b>Annoncer 50</b>… Tu peux aussi te taire – parfois c’est payant.</li><li>Chaque coup dispose de 20 secondes (modifiable dans les réglages). Ensuite, l’ordinateur joue un coup plus faible à ta place.</li><li><b>Belot</b> – 8 cartes qui se suivent dans une couleur : toute la partie est gagnée immédiatement.</li><li><b>Belote</b> – roi et dame d’atout : +20, annoncée en jouant la première des deux – en jouant la première, l’appli te demande si tu l’annonces ; sans annonce, pas de points.</li></ul>
<h3>Jeu des cartes</h3><ul><li>Il faut fournir la couleur et monter si on le peut.</li><li>Sans la couleur, il faut couper à l’atout (plus fort que l’atout déjà joué si possible). Sans atout – n’importe quelle carte.</li><li>Une fois la couleur coupée, ceux qui fournissent n’ont plus à monter.</li><li>L’appli n’autorise pas les cartes interdites – les cartes jouables sont mises en évidence.</li></ul>
<h3>Décompte</h3><ul><li>L’équipe qui a pris doit faire plus de la moitié des points (cartes + annonces + belote). Chaque équipe marque alors ses points.</li><li>Sinon – <b>dedans</b> : l’adversaire prend tous les points et le preneur reçoit un tiret.</li><li>Capot (tous les plis) : +90 (désactivable dans les réglages).</li><li>Une annonce ne compte que si l'équipe la confirme en remportant au moins un pli. De même pour la bela. En cas de capot, les points de l'annonce et de la bela adverses vont à l'équipe qui a fait tous les plis.</li><li>La première équipe à 1001 (ou 501/701) gagne. Si les deux dépassent la limite, le plus haut score gagne ; à égalité – match nul.</li></ul>
<h3>Bien jouer</h3>
<p>La belote ne consiste pas à prendre le plus souvent possible, mais à bien évaluer sa main et à compter.</p>
<ul><li><b>Prendre :</b> ne prends que si tu as environ 70 % de chances de réussir. Les prises forcées rapportent peu et risquent beaucoup.</li>
<li>On ne prend pas sur un as. Mauvaise prise : as, dix et dame d’une couleur sans autres as ni grosses cartes – si ton partenaire n’a pas le valet et un as, tu seras probablement dedans. De même pour 7, 8, 9 sans soutien.</li>
<li>Les as à côté sont très importants, même avec 4 petits atouts. Valet avec 2 petits atouts et 2 as à côté, c’est presque sûr. Beaucoup de petits atouts sans soutien, c’est risqué.</li>
<li><b>Compte les atouts</b> – tu sauras quand les autres couleurs deviennent décisives.</li>
<li><b>Défausse bien :</b> quand ton partenaire tire les atouts, défausse ensuite les couleurs sans as et garde celle avec l’as. Ton partenaire sait ainsi quelle couleur te jouer. Sans aucun as, défausse tout de suite une carte de chaque couleur (la plus faible d’abord) pour qu’il voie vite que tu n’as rien.</li>
<li>Si tu as pris et réussi, cherche le reste : après tes plis, joue à ton partenaire la couleur qu’il a gardée.</li>
<li>Si tu gagnes un pli entamé par ton partenaire, <b>rejoue-lui cette couleur</b> – c’est sa plus longue ou il veut sauver un gros atout.</li>
<li>Ton partenaire a pris et tu entames : un 9 d’atout seul seulement s’il a montré le valet par une annonce ; un 7 seul peut être joué. S’il a été obligé de prendre, joue-lui atout.</li></ul>
<p style="font-size:13px;color:#666">Les joueurs ordinateur suivent ces règles et lisent tes défausses quand ils sont ton partenaire.</p>
<h3>Jeu en ligne</h3><ul><li>Un joueur crée une salle : <b>publique</b> (visible dans le lobby) ou <b>privée</b> (on entre avec un code de 5 caractères). L’ordinateur joue les places vides.</li><li>Le téléphone de l’hôte gère la partie – il doit garder l’appli ouverte.</li><li>Si quelqu’un se déconnecte, l’ordinateur joue pour lui après quelques secondes jusqu’à son retour.</li></ul>`,

it:`<h2>Regole – Bela in quattro</h2>
<p><b>NOI</b> (Tu + il Compagno in alto) giochiamo contro <b>LORO</b> (Sinistra + Destra). Si gioca con 32 carte, sempre in senso antiorario.</p>
<h3>Distribuzione e briscola</h3><ul><li>Ognuno riceve 6 carte + 2 carte di tallone (il tallone si scopre solo dopo la scelta della briscola).</li><li>Parla per primo il giocatore alla destra del mazziere: sceglie la briscola o dice «passo». Il mazziere deve scegliere (<b>obbligo</b>).</li></ul>
<h3>Valore delle carte</h3><table class="vals"><tr><th>Briscola</th><th></th><th>Non briscola</th><th></th></tr><tr><td>Fante (J)</td><td>20</td><td>Asso</td><td>11</td></tr><tr><td>Nove</td><td>14</td><td>Dieci</td><td>10</td></tr><tr><td>Asso</td><td>11</td><td>Re</td><td>4</td></tr><tr><td>Dieci</td><td>10</td><td>Donna</td><td>3</td></tr><tr><td>Re</td><td>4</td><td>Fante</td><td>2</td></tr><tr><td>Donna</td><td>3</td><td>9, 8, 7</td><td>0</td></tr><tr><td>8, 7</td><td>0</td><td></td><td></td></tr></table><p>L’ultima presa vale altri 10 punti – 162 in totale.</p>
<h3>Dichiarazioni</h3><ul><li>Quattro fanti 200, quattro nove 150, quattro assi / dieci / re / donne 100 (8 e 7 non valgono).</li><li>Scala nello stesso seme (A K Q J 10 9 8 7): 3 carte 20, 4 carte 50, 5–7 carte 100.</li><li>Il poker batte la scala di 5. Tra scale della stessa lunghezza vince quella più alta; se sono uguali, vince il giocatore più vicino alla destra del mazziere.</li><li>Segna solo la coppia con la dichiarazione più forte – ma tutte le sue dichiarazioni (di entrambi).</li><li>Le dichiarazioni le trovi tu: dopo la briscola rispondi a <b>Hai dichiarazioni?</b> con <b>No</b> o <b>Sì</b>, poi tocca le carte e premi <b>Dichiara 20</b>, <b>Dichiara 50</b>… Puoi anche tacere – a volte conviene.</li><li>Ogni mossa ha 20 secondi (modificabile nelle impostazioni). Allo scadere il computer gioca una mossa più debole per te.</li><li><b>Belot</b> – 8 carte in scala dello stesso seme: si vince subito tutta la partita.</li><li><b>Bela</b> – re e donna di briscola: +20, annunciata giocando la prima delle due – giocando la prima l’app ti chiede se la chiami; se non la chiami, niente punti.</li></ul>
<h3>Gioco delle carte</h3><ul><li>Bisogna rispondere al seme e giocare una carta più alta se la si ha.</li><li>Senza il seme si deve giocare briscola (più alta di quella già giocata, se possibile). Senza briscola – qualsiasi carta.</li><li>Quando il seme è stato tagliato, chi risponde non deve più superare.</li><li>L’app non permette giocate irregolari – le carte giocabili sono evidenziate.</li></ul>
<h3>Punteggio</h3><ul><li>La coppia che ha chiamato deve fare più della metà dei punti (carte + dichiarazioni + bela). Allora ogni coppia segna i propri.</li><li>Altrimenti – <b>caduta</b>: tutti i punti vanno agli avversari e a chi ha chiamato si segna un trattino.</li><li>Cappotto (tutte le prese): +90 (disattivabile nelle impostazioni).</li><li>Una dichiarazione vale solo se la coppia la conferma con almeno una presa. Lo stesso vale per la bela. In caso di cappotto, i punti della dichiarazione e della bela avversarie vanno alla coppia che ha fatto tutte le prese.</li><li>Vince la prima coppia che arriva a 1001 (o 501/701). Se entrambe superano il limite vince il punteggio più alto; in parità – pareggio.</li></ul>
<h3>Come giocare bene</h3>
<p>La Bela non premia chi chiama di più, ma chi valuta bene la mano e conta le carte.</p>
<ul><li><b>Chiamare:</b> chiama solo con circa il 70 % di probabilità di farcela. Le chiamate forzate danno pochi punti e un grande rischio.</li>
<li>Non si chiama su un asso. Chiamata sbagliata: asso, dieci e donna di un seme senza altri assi né carte alte – se il compagno non ha il fante e un asso, cadrai probabilmente. Lo stesso per 7, 8, 9 senza appoggio.</li>
<li>Gli assi laterali sono importantissimi, anche con 4 briscole piccole. Fante con 2 briscole piccole e 2 assi laterali è quasi sicuro. Tante briscole piccole senza appoggio sono un grande rischio.</li>
<li><b>Conta le briscole</b> – così sai quando gli altri semi diventano decisivi.</li>
<li><b>Scarta bene:</b> quando il compagno tira le briscole, scarta i semi senza asso e tieni quello con l’asso. Così il compagno sa quale seme giocarti. Senza assi, scarta subito una carta per seme (dalla più debole) perché veda presto che non hai nulla.</li>
<li>Se hai chiamato e sei passato, prova a prendere il resto: dopo le tue prese gioca al compagno il seme che ha tenuto.</li>
<li>Se vinci una presa iniziata dal compagno, <b>ritornagli quel seme</b> – è il suo più lungo o vuole salvare una briscola alta.</li>
<li>Il compagno ha chiamato e tocca a te: un 9 di briscola da solo solo se il compagno ha mostrato il fante con una dichiarazione; un 7 da solo si può giocare. Se il compagno ha chiamato per obbligo, giocagli briscola.</li></ul>
<p style="font-size:13px;color:#666">I giocatori computer seguono queste regole e leggono i tuoi scarti quando sono tuoi compagni.</p>
<h3>Gioco online</h3><ul><li>Un giocatore crea una stanza: <b>pubblica</b> (visibile nella lobby) o <b>privata</b> (si entra con un codice di 5 caratteri). I posti vuoti li gioca il computer.</li><li>Il telefono dell’host gestisce la partita – tieni l’app aperta mentre si gioca.</li><li>Se qualcuno si disconnette, dopo pochi secondi il computer gioca per lui finché non torna.</li></ul>`,

es:`<h2>Reglas – Bela para cuatro</h2>
<p><b>NOS</b> (Tú + el Compañero arriba) jugamos contra <b>ELLOS</b> (Izquierda + Derecha). Se juega con 32 cartas, siempre en sentido contrario a las agujas del reloj.</p>
<h3>Reparto y triunfo</h3><ul><li>Cada uno recibe 6 cartas + 2 cartas de talón (el talón se descubre solo cuando se ha elegido triunfo).</li><li>Habla primero el jugador a la derecha del repartidor: elige triunfo o dice «paso». El repartidor está obligado a elegir (<b>obligado</b>).</li></ul>
<h3>Valor de las cartas</h3><table class="vals"><tr><th>Triunfo</th><th></th><th>No triunfo</th><th></th></tr><tr><td>Jota (J)</td><td>20</td><td>As</td><td>11</td></tr><tr><td>Nueve</td><td>14</td><td>Diez</td><td>10</td></tr><tr><td>As</td><td>11</td><td>Rey</td><td>4</td></tr><tr><td>Diez</td><td>10</td><td>Dama</td><td>3</td></tr><tr><td>Rey</td><td>4</td><td>Jota</td><td>2</td></tr><tr><td>Dama</td><td>3</td><td>9, 8, 7</td><td>0</td></tr><tr><td>8, 7</td><td>0</td><td></td><td></td></tr></table><p>La última baza vale 10 puntos más – 162 en total.</p>
<h3>Cantos</h3><ul><li>Cuatro jotas 200, cuatro nueves 150, cuatro ases / dieces / reyes / damas 100 (los 8 y 7 no valen).</li><li>Escalera del mismo palo (A K Q J 10 9 8 7): 3 cartas 20, 4 cartas 50, 5–7 cartas 100.</li><li>Cuatro iguales ganan a una escalera de 5. Entre escaleras de igual longitud gana la más alta; si son idénticas, gana el jugador más cercano a la derecha del repartidor.</li><li>Solo puntúa la pareja con el canto más fuerte – pero con todos sus cantos (de ambos).</li><li>Los cantos los encuentras tú: tras elegir triunfo responde a <b>¿Tienes cantos?</b> con <b>No</b> o <b>Sí</b>, toca las cartas y pulsa <b>Cantar 20</b>, <b>Cantar 50</b>… También puedes callar – a veces compensa.</li><li>Cada jugada tiene 20 segundos (se puede cambiar en Ajustes). Al acabarse, el ordenador hace una jugada más débil por ti.</li><li><b>Belot</b> – 8 cartas seguidas del mismo palo: se gana toda la partida al instante.</li><li><b>Bela</b> – rey y dama de triunfo: +20, se anuncia al jugar la primera de las dos – al jugar la primera la app te pregunta si la cantas; si no la cantas, no hay puntos.</li></ul>
<h3>Jugar las cartas</h3><ul><li>Hay que seguir el palo y jugar una carta más alta si la tienes.</li><li>Sin el palo hay que jugar triunfo (más alto que el ya jugado, si puedes). Sin triunfo – cualquier carta.</li><li>Cuando el palo ya está fallado, quien sigue el palo no tiene que montar.</li><li>La app no permite jugadas ilegales – las cartas jugables están resaltadas.</li></ul>
<h3>Puntuación</h3><ul><li>La pareja que eligió triunfo debe hacer más de la mitad de los puntos (cartas + cantos + bela). Entonces cada pareja anota los suyos.</li><li>Si no – <b>fallo</b>: todos los puntos son para el rival y a quien eligió se le anota una raya.</li><li>Capote (todas las bazas): +90 (se puede desactivar en Ajustes).</li><li>Un canto solo vale si la pareja lo confirma ganando al menos una baza. Lo mismo vale para la bela. En caso de capote, los puntos del canto y de la bela rivales son para la pareja que ganó todas las bazas.</li><li>Gana la primera pareja que llegue a 1001 (o 501/701). Si las dos pasan el límite gana la puntuación más alta; si empatan – empate.</li></ul>
<h3>Cómo jugar bien</h3>
<p>En la Bela no gana quien más elige triunfo, sino quien valora bien su mano y cuenta las cartas.</p>
<ul><li><b>Elegir triunfo:</b> hazlo solo con un 70 % aproximado de posibilidades. Las elecciones forzadas dan pocos puntos y mucho riesgo.</li>
<li>No se elige triunfo con un as. Mala elección: as, diez y dama de un palo sin otros ases ni cartas altas – si tu compañero no tiene la jota y un as, probablemente fallarás. Igual con 7, 8, 9 sin apoyo.</li>
<li>Los ases de otros palos son muy importantes, incluso con 4 triunfos pequeños. Jota con 2 triunfos pequeños y 2 ases es casi seguro. Muchos triunfos pequeños sin apoyo son un gran riesgo.</li>
<li><b>Cuenta los triunfos</b> – así sabrás cuándo los otros palos son decisivos.</li>
<li><b>Descártate bien:</b> cuando tu compañero arrastra triunfos, descarta los palos sin as y guarda el del as. Así sabe qué palo jugarte. Sin ningún as, descarta enseguida una carta de cada palo (la más débil primero) para que vea pronto que no tienes nada.</li>
<li>Si elegiste y cumpliste, intenta llevarte el resto: tras tus bazas, juega a tu compañero el palo que guardó.</li>
<li>Si ganas una baza que empezó tu compañero, <b>devuélvele ese palo</b> – es su palo más largo o quiere salvar un triunfo alto.</li>
<li>Tu compañero eligió y sales tú: un 9 de triunfo solo únicamente si tu compañero mostró la jota con un canto; un 7 solo se puede jugar. Si tu compañero eligió obligado, juégale triunfo.</li></ul>
<p style="font-size:13px;color:#666">Los jugadores ordenador siguen estas reglas y leen tus descartes cuando son tu compañero.</p>
<h3>Juego en línea</h3><ul><li>Un jugador crea una sala: <b>pública</b> (aparece en el lobby) o <b>privada</b> (se entra con un código de 5 caracteres). El ordenador juega los sitios vacíos.</li><li>El móvil del anfitrión lleva la partida – mantén la app abierta mientras se juega.</li><li>Si alguien se desconecta, a los pocos segundos el ordenador juega por él hasta que vuelva.</li></ul>`,
};
