// Strona MyWay (wszystkie strony): nagłówek po przewinięciu, menu (szuflada na telefonie, podmenu na komputerze),
// karty z opisem, strzałki karuzel, pasek zajęć, który sam jedzie, pojawianie się bloków przy przewijaniu,
// jednorazowe zaproszenie dla nowych osób (nie razem z banerem cookies z js/zgody.js)
// i formularz kontaktowy (makieta na podglądzie, wysyłka do /formularz.php na domenie klubu).
'use strict';

const ZAPROSZENIE_PO_MS = 20000;   // panel pojawia się dopiero po chwili oglądania, nie od wejścia
const ZAPROSZENIE_KLUCZ = 'myway-zaproszenie-zamkniete';
const PASEK_PX_NA_S = 40;          // tempo paska zajęć
const PASEK_PRZERWA_MS = 3000;     // po dotyku albo strzałce pasek rusza dopiero po chwili
// bloki, które wsuwają się przy przewijaniu (css: [data-pokaz])
const POKAZ = '.wstep__tresc, .wprowadzenie, .karuzela, .trening__tresc, .klub__pasek, .klub__panel, .opowiesc__tresc, .opowiesc__zdjecie, '
  + '.strefy__siatka, .faq__siatka > *, .kolumny .tytul, .kolumny__lead, .kolumny__pozycja, .cena, .cenniki > *, .opinia, '
  + '.formularz__siatka > *, .baner__ramka, .wizyta__kontakt, .wizyta__mapa, .stopka__marka';
const komputer = matchMedia('(min-width: 1024px)');
const bezRuchu = matchMedia('(prefers-reduced-motion: reduce)');

const naglowek = document.querySelector('[data-naglowek]');
const nawigacja = document.querySelector('[data-nawigacja]');
const przelacznikMenu = document.querySelector('[data-menu-przelacz]');
const zaslona = document.querySelector('[data-zaslona]');
const zaproszenie = document.querySelector('[data-zaproszenie]');
const banerZgod = document.querySelector('[data-zgody]');
const podmenuPrzyciski = [...document.querySelectorAll('[data-podmenu]')];
const pozaSzuflada = [document.querySelector('main'), document.querySelector('footer'), zaproszenie, banerZgod];

// Nagłówek: tło pojawia się, gdy strona zjedzie z samej góry.
const straznik = document.createElement('div');
straznik.className = 'straznik';
straznik.setAttribute('aria-hidden', 'true');
document.body.prepend(straznik);
new IntersectionObserver(([wpis]) => naglowek.toggleAttribute('data-przewiniety', !wpis.isIntersecting)).observe(straznik);

const szufladaOtwarta = () => nawigacja.hasAttribute('data-otwarta');
const otwartePodmenu = () => podmenuPrzyciski.find(b => b.getAttribute('aria-expanded') === 'true');

function zamknijPodmenu(wyjatek) {
  podmenuPrzyciski.forEach(b => { if (b !== wyjatek) b.setAttribute('aria-expanded', 'false'); });
}

function ustawZaslone() {
  const otwarte = szufladaOtwarta() || (komputer.matches && Boolean(otwartePodmenu()));
  zaslona.hidden = !otwarte;
  naglowek.toggleAttribute('data-menu-otwarte', otwarte);
}

// Na telefonie „Menu” w nagłówku otwiera i zamyka szufladę; widoczny napis jest też nazwą przycisku (Menu ↔ Zamknij).
const tekstMenu = przelacznikMenu.textContent;

function otworzSzuflade() {
  nawigacja.setAttribute('data-otwarta', '');
  przelacznikMenu.setAttribute('aria-expanded', 'true');
  przelacznikMenu.textContent = przelacznikMenu.dataset.tekstZamknij;
  // grupa z bieżącą podstroną jest od razu rozwinięta
  nawigacja.querySelector('.podmenu [aria-current="page"]')?.closest('.podmenu').previousElementSibling.setAttribute('aria-expanded', 'true');
  document.documentElement.setAttribute('data-zablokowane', '');
  pozaSzuflada.forEach(el => { el.inert = true; });
  ustawZaslone();
  nawigacja.querySelector('a, button').focus();
}

function zamknijSzuflade({ wrocFokus = true } = {}) {
  if (!szufladaOtwarta()) return;
  nawigacja.removeAttribute('data-otwarta');
  przelacznikMenu.setAttribute('aria-expanded', 'false');
  przelacznikMenu.textContent = tekstMenu;
  document.documentElement.removeAttribute('data-zablokowane');
  pozaSzuflada.forEach(el => { el.inert = false; });
  zamknijPodmenu();
  ustawZaslone();
  if (wrocFokus) przelacznikMenu.focus();
}

przelacznikMenu.addEventListener('click', () => (szufladaOtwarta() ? zamknijSzuflade() : otworzSzuflade()));
// kolejność wejścia pozycji szuflady (css: --i)
nawigacja.querySelectorAll('.nawigacja__lista > li, .nawigacja__dol').forEach((el, i) => el.style.setProperty('--i', i));

podmenuPrzyciski.forEach(b => b.addEventListener('click', () => {
  const otworz = b.getAttribute('aria-expanded') !== 'true';
  zamknijPodmenu(b);
  b.setAttribute('aria-expanded', String(otworz));
  ustawZaslone();
}));

zaslona.addEventListener('click', () => {
  if (szufladaOtwarta()) { zamknijSzuflade(); return; }
  const otwarty = otwartePodmenu();
  zamknijPodmenu();
  ustawZaslone();
  otwarty?.focus();
});

// Fokus nie wychodzi z nagłówka z otwartą szufladą: „Zamknij”, logo i odnośniki szuflady (reszta strony ma atrybut inert).
naglowek.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || !szufladaOtwarta()) return;
  const ogniwa = [...naglowek.querySelectorAll('a, button')].filter(el => el.offsetParent && getComputedStyle(el).visibility !== 'hidden');
  const [pierwszy, ostatni] = [ogniwa[0], ogniwa.at(-1)];
  if (e.shiftKey && document.activeElement === pierwszy) { e.preventDefault(); ostatni.focus(); }
  else if (!e.shiftKey && document.activeElement === ostatni) { e.preventDefault(); pierwszy.focus(); }
});

// Podmenu na komputerze zamyka się po wyjściu fokusem poza nawigację.
nawigacja.addEventListener('focusout', e => {
  if (komputer.matches && !nawigacja.contains(e.relatedTarget)) { zamknijPodmenu(); ustawZaslone(); }
});

// Przy przejściu przez próg 1024 px szuflada nie może przemknąć przez ekran: przejście wyłączone na jedną klatkę.
komputer.addEventListener('change', () => {
  nawigacja.setAttribute('data-bez-ruchu', '');
  zamknijSzuflade({ wrocFokus: false });
  zamknijPodmenu();
  ustawZaslone();
  requestAnimationFrame(() => requestAnimationFrame(() => nawigacja.removeAttribute('data-bez-ruchu')));
});

// Karty: „+” otwiera i zamyka opis (na komputerze opis pokazuje też najechanie, w CSS).
document.querySelectorAll('[data-karta-przelacz]').forEach(b => b.addEventListener('click', () => {
  const karta = b.closest('[data-karta]');
  const otworz = !karta.hasAttribute('data-otwarta');
  karta.toggleAttribute('data-otwarta', otworz);
  b.setAttribute('aria-expanded', String(otworz));
}));

// Pasek: karuzela sama powoli jedzie w lewo, w pętli. Karty są powielone raz (kopie ukryte przed czytnikami
// i klawiaturą), więc po przejechaniu jednego kompletu pozycja wraca o jego szerokość bez widocznego skoku (pętla zaczyna się
// za lewym marginesem toru, bo dopiero od tego miejsca widok powtarza się co komplet). Pasek staje pod kursorem,
// przy fokusie z klawiatury, dotyku, otwartej karcie, poza ekranem i w ukrytej karcie przeglądarki. Zwraca funkcję dla strzałek.
function uruchomPasek(karuzela, tor) {
  const ile = tor.children.length;
  [...tor.children].forEach(karta => {
    const kopia = karta.cloneNode(true);
    kopia.setAttribute('aria-hidden', 'true');
    kopia.inert = true;
    kopia.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
    tor.append(kopia);
  });
  tor.setAttribute('data-pasek-ruch', '');
  let miary = null;   // szerokość jednego kompletu kart z odstępami i początek pętli; liczone od nowa po zmianie rozmiaru
  new ResizeObserver(() => { miary = null; }).observe(tor);
  const zmierz = () => miary ??= { okres: tor.children[ile].offsetLeft - tor.children[0].offsetLeft, start: parseFloat(getComputedStyle(tor).paddingLeft) };
  const wPetli = x => (x >= zmierz().start + zmierz().okres ? x - zmierz().okres : x);
  const powody = new Set();   // dlaczego pasek stoi
  let pozycja = 0, poprzednio = 0, klatka = 0, wEkranie = false;
  const jedz = teraz => {
    klatka = 0;
    if (powody.size || !wEkranie || document.hidden) return;
    if (poprzednio) {
      pozycja = wPetli(pozycja + PASEK_PX_NA_S * Math.min(teraz - poprzednio, 100) / 1000);
      tor.scrollLeft = pozycja;
    }
    poprzednio = teraz;
    klatka = requestAnimationFrame(jedz);
  };
  const rusz = () => {
    if (klatka || powody.size || !wEkranie || document.hidden) return;
    pozycja = wPetli(tor.scrollLeft);   // po ręcznym przewinięciu jedzie dalej z miejsca, w którym stoi
    tor.scrollLeft = pozycja;
    poprzednio = 0;
    klatka = requestAnimationFrame(jedz);
  };
  const wstrzymaj = (powod, tak) => { if (tak) powody.add(powod); else { powody.delete(powod); rusz(); } };
  const przerwa = powod => {
    wstrzymaj(powod, true);
    clearTimeout(przerwa[powod]);
    przerwa[powod] = setTimeout(() => wstrzymaj(powod, false), PASEK_PRZERWA_MS);
  };
  tor.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') wstrzymaj('kursor', true); });
  tor.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') wstrzymaj('kursor', false); });
  tor.addEventListener('touchstart', () => przerwa('dotyk'), { passive: true });
  tor.addEventListener('touchend', () => przerwa('dotyk'), { passive: true });
  karuzela.addEventListener('focusin', () => wstrzymaj('fokus', true));
  karuzela.addEventListener('focusout', e => { if (!karuzela.contains(e.relatedTarget)) wstrzymaj('fokus', false); });
  tor.addEventListener('click', () => wstrzymaj('karta', Boolean(tor.querySelector('[data-otwarta]'))));
  document.addEventListener('visibilitychange', rusz);
  new IntersectionObserver(([wpis]) => { wEkranie = wpis.isIntersecting; rusz(); }).observe(tor);
  return przesuniecie => {   // strzałki: w pętli nie ma końców, przed cofnięciem z początku przeskok o komplet kart
    przerwa('strzalka');
    if (tor.scrollLeft + przesuniecie < 0) tor.scrollLeft += zmierz().okres;
    tor.scrollBy({ left: przesuniecie, behavior: 'smooth' });
  };
}

// Karuzele: strzałki przesuwają o szerokość karty, na końcach są wyłączone (pasek nie ma końców).
document.querySelectorAll('[data-karuzela]').forEach(karuzela => {
  const tor = karuzela.querySelector('.karuzela__tor');
  const wstecz = karuzela.querySelector('[data-karuzela-wstecz]');
  const dalej = karuzela.querySelector('[data-karuzela-dalej]');
  const krok = () => tor.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(tor).columnGap);
  const przesunPasek = karuzela.hasAttribute('data-pasek') && !bezRuchu.matches ? uruchomPasek(karuzela, tor) : null;
  const odswiez = () => {
    wstecz.setAttribute('aria-disabled', String(!przesunPasek && tor.scrollLeft <= 2));
    dalej.setAttribute('aria-disabled', String(!przesunPasek && tor.scrollLeft + tor.clientWidth >= tor.scrollWidth - 2));
  };
  const przewin = (przycisk, kierunek) => {
    if (przesunPasek) przesunPasek(kierunek * krok());
    else if (przycisk.getAttribute('aria-disabled') !== 'true') tor.scrollBy({ left: kierunek * krok(), behavior: bezRuchu.matches ? 'auto' : 'smooth' });
  };
  wstecz.addEventListener('click', () => przewin(wstecz, -1));
  dalej.addEventListener('click', () => przewin(dalej, 1));
  tor.addEventListener('scroll', odswiez, { passive: true });
  new ResizeObserver(odswiez).observe(tor);
});

// Pojawianie się przy przewijaniu: tylko bloki, które przy wejściu na stronę są poniżej ekranu (to, co widać od razu, nie miga).
if (!bezRuchu.matches) {
  const odslon = new IntersectionObserver(wpisy => wpisy.forEach(wpis => {
    if (!wpis.isIntersecting) return;
    wpis.target.dataset.pokaz = 'jest';
    odslon.unobserve(wpis.target);
  }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll(POKAZ).forEach(blok => {
    if (blok.getBoundingClientRect().top < innerHeight) return;
    blok.style.setProperty('--kolejnosc', Math.min([...blok.parentElement.children].indexOf(blok), 4));
    blok.dataset.pokaz = 'czeka';
    odslon.observe(blok);
  });
}

// Zaproszenie dla nowych osób: raz na wizytę, po czasie, po przewinięciu za zdjęcie główne, nie przy otwartym menu
// i nie razem z banerem cookies (oba stoją na dole ekranu).
const sesja = {
  czy: klucz => { try { return sessionStorage.getItem(klucz) === '1'; } catch { return false; } },
  zapisz: klucz => { try { sessionStorage.setItem(klucz, '1'); } catch { /* tryb prywatny: zaproszenie wróci przy kolejnym wejściu */ } },
};

function zamknijZaproszenie() {
  zaproszenie.hidden = true;
  sesja.zapisz(ZAPROSZENIE_KLUCZ);
}

function moznaPokazacZaproszenie() {
  return !sesja.czy(ZAPROSZENIE_KLUCZ) && !szufladaOtwarta() && banerZgod.hidden && scrollY > innerHeight;
}

if (!sesja.czy(ZAPROSZENIE_KLUCZ)) {
  setTimeout(() => {
    if (moznaPokazacZaproszenie()) { zaproszenie.hidden = false; return; }
    addEventListener('scroll', function czekaj() {
      if (!moznaPokazacZaproszenie()) return;
      removeEventListener('scroll', czekaj);
      zaproszenie.hidden = false;
    }, { passive: true });
  }, ZAPROSZENIE_PO_MS);
}
zaproszenie.querySelector('[data-zaproszenie-zamknij]').addEventListener('click', zamknijZaproszenie);

document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;   // Escape w oknie zamyka tylko okno
  const otwarty = otwartePodmenu();
  if (szufladaOtwarta()) zamknijSzuflade();
  else if (otwarty) { zamknijPodmenu(); ustawZaslone(); otwarty.focus(); }
  else if (!zaproszenie.hidden) zamknijZaproszenie();
});

// Stopka: na telefonie grupy linków są zwinięte (harmonijki), od 768 px stoją otwarte w kolumnach.
// W HTML są otwarte, więc bez JS wszystko jest widoczne.
const tablet = matchMedia('(min-width: 768px)');
const grupyStopki = document.querySelectorAll('[data-stopka-grupa]');
const ustawStopke = () => grupyStopki.forEach(g => { g.open = tablet.matches; });
tablet.addEventListener('change', ustawStopke);
ustawStopke();
// Od 768 px grupa nie może się zwinąć także z klawiatury (Enter, spacja na <summary>).
grupyStopki.forEach(g => g.addEventListener('toggle', () => { if (tablet.matches && !g.open) g.open = true; }));

// Strefy: harmonijka z jednym stałym miejscem na zdjęcie (css/styl.css → strefy).
document.querySelectorAll('.strefy').forEach(sekcja => {
  const lista = sekcja.querySelector('.strefy__lista');
  // zdjęcia zamkniętych pozycji (loading="lazy") przeglądarka pobrałaby dopiero po kliknięciu, więc pobierają się,
  // zanim sekcja wejdzie na ekran
  new IntersectionObserver((wpisy, obserwator) => {
    if (!wpisy[0].isIntersecting) return;
    sekcja.querySelectorAll('img[loading="lazy"]').forEach(zdjecie => { zdjecie.loading = 'eager'; });
    obserwator.disconnect();
  }, { rootMargin: '600px 0px' }).observe(sekcja);
  // każdy opis dostaje wysokość najdłuższego: jedna pozycja zwija się o tyle, o ile druga się rozwija
  const wyrownaj = () => {
    const miarka = document.createElement('div');
    miarka.className = 'strefy__miarka';
    miarka.append(...[...sekcja.querySelectorAll('.strefa > .rozwin__tresc')].map(opis => opis.cloneNode(true)));
    lista.append(miarka);
    sekcja.style.setProperty('--strefa-wys', `${miarka.scrollHeight}px`);
    miarka.remove();
  };
  new ResizeObserver(wyrownaj).observe(lista);
  document.fonts.ready.then(wyrownaj);
  // pozycja pod otwartą przesuwa się w górę o wysokość opisu; gdyby miała wjechać pod nagłówek strony,
  // strona przewija się razem z nią
  sekcja.querySelectorAll('.strefa > summary').forEach(pozycja => pozycja.addEventListener('click', () => {
    const otwarta = sekcja.querySelector('.strefa[open]');
    if (!otwarta || !(otwarta.compareDocumentPosition(pozycja.parentElement) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
    const granica = naglowek.getBoundingClientRect().bottom + 16;
    const cel = pozycja.getBoundingClientRect().top - parseFloat(sekcja.style.getPropertyValue('--strefa-wys'));
    if (cel < granica) window.scrollBy({ top: cel - granica, behavior: bezRuchu.matches ? 'instant' : 'smooth' });
  }));
});

// Formularz kontaktowy. Makieta (podgląd github.io, atrybut data-makieta) niczego nie wysyła, tylko pokazuje komunikat.
// Na mywayfitness.pl wysyła do /formularz.php bez przeładowania; bez JS formularz idzie zwykłym POST-em,
// a PHP wraca na /kontakt/?formularz=wyslany|blad, co tu zamieniamy na komunikat w regionie aria-live.
const formularz = document.querySelector('[data-formularz]');
const statusFormularza = formularz?.querySelector('[data-formularz-status]');
const KOMUNIKAT_BLEDU = 'Nie udało się wysłać wiadomości. Zadzwoń do klubu albo napisz na adres e-mail obok formularza.';
if (formularz?.hasAttribute('data-makieta')) {
  formularz.addEventListener('submit', e => {
    e.preventDefault();
    statusFormularza.textContent = 'To makieta: wiadomość nie została wysłana. Zadzwoń albo napisz na adres e-mail obok formularza.';
  });
} else if (formularz) {
  const wynik = new URLSearchParams(location.search).get('formularz');
  if (wynik) {
    statusFormularza.textContent = wynik === 'wyslany' ? 'Dziękujemy, wiadomość została wysłana. Odpowiemy na podany adres e-mail.' : KOMUNIKAT_BLEDU;
    history.replaceState(null, '', location.pathname + location.hash);
  }
  formularz.addEventListener('submit', async e => {
    e.preventDefault();
    const przycisk = formularz.querySelector('[type="submit"]');
    przycisk.disabled = true;
    statusFormularza.textContent = 'Wysyłamy…';
    try {
      const odp = await fetch(formularz.action, { method: 'POST', body: new FormData(formularz), headers: { Accept: 'application/json' } });
      const dane = await odp.json();
      statusFormularza.textContent = dane.komunikat || KOMUNIKAT_BLEDU;
      if (dane.ok) formularz.reset();
    } catch {
      statusFormularza.textContent = KOMUNIKAT_BLEDU;
    } finally {
      przycisk.disabled = false;
    }
  });
}
