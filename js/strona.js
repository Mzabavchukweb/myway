// Strona MyWay (wszystkie strony): nagłówek po przewinięciu, menu (szuflada na telefonie, podmenu na komputerze),
// karty z opisem, strzałki karuzel, jednorazowe zaproszenie dla nowych osób, wideo na stronie głównej
// i formularz kontaktowy makiety.
'use strict';

const ZAPROSZENIE_PO_MS = 20000;   // panel pojawia się dopiero po chwili oglądania, nie od wejścia
const ZAPROSZENIE_KLUCZ = 'myway-zaproszenie-zamkniete';
const komputer = matchMedia('(min-width: 1024px)');
const bezRuchu = matchMedia('(prefers-reduced-motion: reduce)');

const naglowek = document.querySelector('[data-naglowek]');
const nawigacja = document.querySelector('[data-nawigacja]');
const przelacznikMenu = document.querySelector('[data-menu-przelacz]');
const zaslona = document.querySelector('[data-zaslona]');
const zaproszenie = document.querySelector('[data-zaproszenie]');
const podmenuPrzyciski = [...document.querySelectorAll('[data-podmenu]')];
const pozaSzuflada = [document.querySelector('main'), document.querySelector('footer'), zaproszenie];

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

function otworzSzuflade() {
  nawigacja.setAttribute('data-otwarta', '');
  przelacznikMenu.setAttribute('aria-expanded', 'true');
  document.documentElement.setAttribute('data-zablokowane', '');
  pozaSzuflada.forEach(el => { el.inert = true; });
  ustawZaslone();
  nawigacja.querySelector('a, button:not([data-menu-zamknij])').focus();
}

function zamknijSzuflade({ wrocFokus = true } = {}) {
  if (!szufladaOtwarta()) return;
  nawigacja.removeAttribute('data-otwarta');
  przelacznikMenu.setAttribute('aria-expanded', 'false');
  document.documentElement.removeAttribute('data-zablokowane');
  pozaSzuflada.forEach(el => { el.inert = false; });
  zamknijPodmenu();
  ustawZaslone();
  if (wrocFokus) przelacznikMenu.focus();
}

przelacznikMenu.addEventListener('click', otworzSzuflade);
document.querySelector('[data-menu-zamknij]').addEventListener('click', () => zamknijSzuflade());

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

// Fokus nie wychodzi z otwartej szuflady (reszta strony ma też atrybut inert).
nawigacja.addEventListener('keydown', e => {
  if (e.key !== 'Tab' || !szufladaOtwarta()) return;
  const ogniwa = [...nawigacja.querySelectorAll('a, button')].filter(el => el.offsetParent);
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

// Karuzele: strzałki przesuwają o szerokość karty, na końcach są wyłączone.
document.querySelectorAll('[data-karuzela]').forEach(karuzela => {
  const tor = karuzela.querySelector('.karuzela__tor');
  const wstecz = karuzela.querySelector('[data-karuzela-wstecz]');
  const dalej = karuzela.querySelector('[data-karuzela-dalej]');
  const krok = () => tor.firstElementChild.getBoundingClientRect().width + parseFloat(getComputedStyle(tor).columnGap);
  const odswiez = () => {
    wstecz.setAttribute('aria-disabled', String(tor.scrollLeft <= 2));
    dalej.setAttribute('aria-disabled', String(tor.scrollLeft + tor.clientWidth >= tor.scrollWidth - 2));
  };
  const przewin = (przycisk, kierunek) => {
    if (przycisk.getAttribute('aria-disabled') !== 'true') tor.scrollBy({ left: kierunek * krok(), behavior: bezRuchu.matches ? 'auto' : 'smooth' });
  };
  wstecz.addEventListener('click', () => przewin(wstecz, -1));
  dalej.addEventListener('click', () => przewin(dalej, 1));
  tor.addEventListener('scroll', odswiez, { passive: true });
  new ResizeObserver(odswiez).observe(tor);
});

// Zaproszenie dla nowych osób: raz na wizytę, po czasie, po przewinięciu za zdjęcie główne i nie przy otwartym menu.
const sesja = {
  czy: klucz => { try { return sessionStorage.getItem(klucz) === '1'; } catch { return false; } },
  zapisz: klucz => { try { sessionStorage.setItem(klucz, '1'); } catch { /* tryb prywatny: zaproszenie wróci przy kolejnym wejściu */ } },
};

function zamknijZaproszenie() {
  zaproszenie.hidden = true;
  sesja.zapisz(ZAPROSZENIE_KLUCZ);
}

function moznaPokazacZaproszenie() {
  return !sesja.czy(ZAPROSZENIE_KLUCZ) && !szufladaOtwarta() && scrollY > innerHeight;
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
  if (e.key !== 'Escape') return;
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

// Hero strony głównej: ładujemy i odtwarzamy tylko filmy widoczne w danym układzie (trzy kolumny albo montaż
// na telefon). Filmy ruszają dopiero po wczytaniu strony, żeby nie zabierać łącza plakatom, fontom i zdjęciom.
// Przy „ogranicz ruch”, oszczędzaniu danych i łączu 2G/3G zostają plakaty; pauza zatrzymuje ruch w każdej chwili.
const heroWideo = document.querySelector('[data-hero-wideo]');
if (heroWideo) {
  const heroPauza = document.querySelector('[data-hero-pauza]');
  const filmy = [...heroWideo.querySelectorAll('video')];
  const lacze = navigator.connection;
  const oszczedzajDane = Boolean(lacze && (lacze.saveData || /2g|3g/.test(lacze.effectiveType || '')));
  let wideoZatrzymane = bezRuchu.matches || oszczedzajDane;

  const ustawWideo = () => {
    const widoczne = filmy.filter(f => getComputedStyle(f).display !== 'none');
    filmy.forEach(f => { if (!widoczne.includes(f) || wideoZatrzymane) f.pause(); });
    if (wideoZatrzymane) return;
    widoczne.forEach(f => {
      if (!f.src) f.src = f.dataset.src;
      f.play().catch(() => {});   // przeglądarka może zablokować autoodtwarzanie: zostaje plakat
    });
  };

  const ustawPauze = zatrzymane => {
    wideoZatrzymane = zatrzymane;
    heroPauza.setAttribute('aria-pressed', String(zatrzymane));
    heroPauza.setAttribute('aria-label', zatrzymane ? 'Odtwórz wideo' : 'Zatrzymaj wideo');
    ustawWideo();
  };

  heroPauza.addEventListener('click', () => ustawPauze(!wideoZatrzymane));
  bezRuchu.addEventListener('change', e => ustawPauze(e.matches));
  matchMedia('(min-width: 768px) and (min-aspect-ratio: 3 / 4)').addEventListener('change', ustawWideo);
  const uruchom = () => ustawPauze(wideoZatrzymane);
  if (document.readyState === 'complete') uruchom();
  else addEventListener('load', uruchom, { once: true });
}

// Formularz kontaktowy w makiecie niczego nie wysyła: po sprawdzeniu pól pokazuje komunikat w regionie aria-live.
// Po wdrożeniu atrybut data-makieta znika, a formularz trafia do obsługi na serwerze (action, method="post").
const formularz = document.querySelector('[data-formularz][data-makieta]');
formularz?.addEventListener('submit', e => {
  e.preventDefault();
  formularz.querySelector('[data-formularz-status]').textContent =
    'To makieta: wiadomość nie została wysłana. Zadzwoń albo napisz na adres e-mail obok formularza.';
});
