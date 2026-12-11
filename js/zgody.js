// Zgody na cookies i pomiar: baner, okno ustawień, Google (GA4, Google Ads), Meta Pixel i mapa Google ładowane dopiero
// po zgodzie oraz zdarzenia po kliknięciu w zapisy online, telefon i e-mail. Identyfikatory i zdarzenia: dane/klub.json → analityka
// (atrybuty data- banera, src/czesci/zgody.html). Przed decyzją strona nie łączy się ani z Google, ani z Meta
// (podstawowy tryb Consent Mode v2); pusty identyfikator oznacza, że narzędzie nie ładuje się wcale.
// Moduł (własny zasięg, wykonuje się jak defer przed js/strona.js).

const ZGODY_KLUCZ = 'myway-zgody';
const ZGODA_WAZNA_DNI = 365;   // po roku baner pyta ponownie
const DZIEN_MS = 864e5;
const CIASTKA = { analityczne: /^(_ga|_gid)(_|$)/, marketingowe: /^(_gcl_|_fbp$|_fbc$)/ };
const ODMOWA = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };

const baner = document.querySelector('[data-zgody]');
const okno = document.querySelector('[data-zgody-okno]');
const forma = okno.querySelector('[data-zgody-forma]');
const tresc = document.querySelector('#tresc');
const { wersja, ga4, googleAds, metaPixel } = baner.dataset;
const cele = JSON.parse(baner.dataset.cele);   // [początek adresu, zdarzenie GA4, zdarzenie Meta albo null]

function odczytajZgode() {
  try {
    const zgoda = JSON.parse(localStorage.getItem(ZGODY_KLUCZ));
    return zgoda?.wersja === wersja && Date.now() - zgoda.czas < ZGODA_WAZNA_DNI * DZIEN_MS ? zgoda : null;
  } catch { return null; }
}

function zapiszZgode(analityczne, marketingowe, mapy) {
  const zgoda = { wersja, czas: Date.now(), analityczne, marketingowe, mapy };
  try { localStorage.setItem(ZGODY_KLUCZ, JSON.stringify(zgoda)); } catch { /* bez localStorage wybór obowiązuje tylko na tej stronie */ }
  return zgoda;
}

function wczytajSkrypt(src) {
  document.head.append(Object.assign(document.createElement('script'), { src, async: true }));
}

// Google: gtag.js wczytuje się przy pierwszej zgodzie na narzędzie, które ma identyfikator; „default” idzie przed „js”
// i przed skryptem, a identyfikator dostaje „config” dopiero ze zgodą. Konwersje Google Ads: import kluczowych zdarzeń GA4.
window.dataLayer = window.dataLayer || [];
function gtag() { window.dataLayer.push(arguments); }   // gtag.js czyta obiekt arguments, nie tablicę
let googleWczytany = false;
const skonfigurowane = new Set();

function ustawGoogle({ analityczne, marketingowe }) {
  const ga = analityczne && ga4;
  const reklamy = marketingowe && googleAds;
  if (!ga && !reklamy) return;
  if (!googleWczytany) {
    googleWczytany = true;
    gtag('consent', 'default', ODMOWA);
    gtag('js', new Date());
    wczytajSkrypt(`https://www.googletagmanager.com/gtag/js?id=${ga || reklamy}`);
  }
  const stan = tak => (tak ? 'granted' : 'denied');
  gtag('consent', 'update', { analytics_storage: stan(analityczne), ad_storage: stan(marketingowe), ad_user_data: stan(marketingowe), ad_personalization: stan(marketingowe) });
  [ga, reklamy].filter(id => id && !skonfigurowane.has(id)).forEach(id => { skonfigurowane.add(id); gtag('config', id); });
}

// Meta Pixel: kolejka fbq jak w oficjalnym kodzie Meta, bez wstawiania go w <head> każdej strony.
let metaWczytana = false;

function ustawMete({ marketingowe }) {
  if (!metaPixel || !marketingowe || metaWczytana) return;
  const fbq = function () { if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments); else fbq.queue.push(arguments); };
  Object.assign(fbq, { push: fbq, loaded: true, version: '2.0', queue: [] });
  window.fbq = window._fbq = fbq;
  wczytajSkrypt('https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', metaPixel);
  fbq('track', 'PageView');
  metaWczytana = true;
}

// Mapa Google (stopka każdej strony): ze zgodą „Mapa Google” wczytuje się sama, gdy podjedzie pod ekran; bez niej
// po kliknięciu „Pokaż mapę” (bez JS ten przycisk otwiera mapę w Google).
let mapaWczytana = false;

function wstawMape(miejsce, leniwie) {
  const ramka = Object.assign(document.createElement('iframe'),
    { src: miejsce.dataset.mapa, title: miejsce.dataset.mapaTytul, allowFullscreen: true, loading: leniwie ? 'lazy' : 'eager' });
  miejsce.replaceChildren(ramka);
  mapaWczytana = true;
  return ramka;
}

function ustawMapy({ mapy }) {
  if (mapy) document.querySelectorAll('[data-mapa]:not(:has(iframe))').forEach(miejsce => wstawMape(miejsce, true));
}

document.querySelectorAll('[data-mapa-pokaz]').forEach(przycisk => przycisk.addEventListener('click', e => {
  e.preventDefault();
  wstawMape(przycisk.closest('[data-mapa]'), false).focus();
}));

// Cookies celu bez zgody znikają przy każdym wejściu i każdej decyzji: także te z wizyty sprzed zmiany wersji zgód
// albo sprzed wygaśnięcia wyboru (również zapisane na domenie nadrzędnej).
function usunCiastka({ analityczne, marketingowe }) {
  const wzory = [!analityczne && CIASTKA.analityczne, !marketingowe && CIASTKA.marketingowe].filter(Boolean);
  const domeny = ['', `; domain=${location.hostname}`, `; domain=.${location.hostname.split('.').slice(-2).join('.')}`];
  document.cookie.split('; ').map(c => c.split('=')[0]).filter(nazwa => wzory.some(wzor => wzor.test(nazwa)))
    .forEach(nazwa => domeny.forEach(domena => { document.cookie = `${nazwa}=; Max-Age=0; path=/${domena}`; }));
}

// Po decyzji baner znika razem z przyciskiem, na którym był fokus: fokus przechodzi na początek treści.
function oddajFokus() {
  if (baner.hidden && (baner.contains(document.activeElement) || document.activeElement === document.body)) {
    tresc.tabIndex = -1;
    tresc.focus({ preventScroll: true });
  }
}

let zgoda = odczytajZgode();

function zastosuj() {
  ustawGoogle(zgoda);
  ustawMete(zgoda);
  ustawMapy(zgoda);
}

function zdecyduj(analityczne, marketingowe, mapy) {
  const cofnieta = (googleWczytany && ((zgoda.analityczne && !analityczne) || (zgoda.marketingowe && !marketingowe)))
    || (metaWczytana && !marketingowe) || (mapaWczytana && !mapy);
  zgoda = zapiszZgode(analityczne, marketingowe, mapy);
  baner.hidden = true;
  usunCiastka(zgoda);
  // wczytanego narzędzia ani mapy nie da się wyłączyć bez śladu (GA4 po odmowie wysyła pingi bez cookies), więc strona
  // wczytuje się od nowa i ładuje już tylko to, na co jest zgoda
  if (cofnieta) { location.reload(); return; }
  zastosuj();
}

usunCiastka(zgoda ?? {});
if (zgoda) zastosuj(); else baner.hidden = false;

baner.querySelector('[data-zgody-odrzuc]').addEventListener('click', () => { zdecyduj(false, false, false); oddajFokus(); });
baner.querySelector('[data-zgody-wszystkie]').addEventListener('click', () => { zdecyduj(true, true, true); oddajFokus(); });

// Okno ustawień otwiera się z banera i ze stopki każdej strony (przycisk w stopce bez JS jest ukryty, bo nic by nie robił).
document.querySelectorAll('[data-zgody-ustawienia]').forEach(przycisk => {
  przycisk.hidden = false;
  przycisk.addEventListener('click', () => {
    forma.elements.analityczne.checked = Boolean(zgoda?.analityczne);
    forma.elements.marketingowe.checked = Boolean(zgoda?.marketingowe);
    forma.elements.mapy.checked = Boolean(zgoda?.mapy);
    okno.showModal();
  });
});
okno.querySelector('[data-zgody-zamknij]').addEventListener('click', () => okno.close());
okno.addEventListener('close', oddajFokus);   // okno otwarte z banera oddaje fokus ukrytemu już przyciskowi
// <form method="dialog"> sam zamyka okno; Escape i „Zamknij” zamykają je bez zmiany wyboru
forma.addEventListener('submit', e => {
  const wybor = e.submitter?.value;
  const { analityczne, marketingowe, mapy } = forma.elements;
  if (wybor === 'wszystkie' || wybor === 'zadne') zdecyduj(wybor === 'wszystkie', wybor === 'wszystkie', wybor === 'wszystkie');
  else zdecyduj(analityczne.checked, marketingowe.checked, mapy.checked);
});

// Zdarzenia: kliknięcie (także środkowym przyciskiem, do nowej karty) w zapis online (eFitness, Fitssey, Booksy, Playmore),
// telefon albo e-mail. GA4 dostaje nazwę zdarzenia, odnośnik, jego widoczny tekst i tytuł sekcji, w której był;
// Meta zdarzenie standardowe (Contact, Schedule, InitiateCheckout).
function celKlikniecia(odnosnik) {
  if (odnosnik.protocol === 'tel:') return ['telefon', 'Contact'];
  if (odnosnik.protocol === 'mailto:') return ['email', 'Contact'];
  const cel = cele.find(([poczatek]) => odnosnik.href.startsWith(poczatek));
  return cel ? cel.slice(1) : null;
}

const jedenWiersz = tekst => tekst.trim().replace(/\s+/g, ' ');

function zmierzKlikniecie(e) {
  const odnosnik = e.target.closest('a[href]');
  const cel = odnosnik && zgoda && celKlikniecia(odnosnik);
  if (!cel) return;
  const [nazwa, zdarzenieMeta] = cel;
  if (zgoda.analityczne && ga4) {
    const sekcja = odnosnik.closest('section, header, footer, aside');
    const tytul = sekcja && document.getElementById(sekcja.getAttribute('aria-labelledby'));
    gtag('event', nazwa, {
      link_url: odnosnik.href,
      link_text: jedenWiersz(odnosnik.innerText).slice(0, 100),
      miejsce: tytul ? jedenWiersz(tytul.textContent) : sekcja?.localName ?? 'main',
    });
  }
  if (zgoda.marketingowe && metaWczytana && zdarzenieMeta) window.fbq('track', zdarzenieMeta, { content_name: nazwa });
}

document.addEventListener('click', zmierzKlikniecie);
document.addEventListener('auxclick', e => { if (e.button === 1) zmierzKlikniecie(e); });
