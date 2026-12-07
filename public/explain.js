// Lume explainer: three cards (lumen, Kelvin, watt) and the old-watt → LED converter.
// Plain DOM, no WebGL. Numbers match the room above (main.js) so the two never disagree.
(() => {
  const $ = id => document.getElementById(id);
  const num = (v, d = 0) => v.toLocaleString('nb-NO', { minimumFractionDigits: d, maximumFractionDigits: d });
  const w = v => num(v, v % 1 ? 1 : 0);

  // the five household steps (same as main.js): lumen, typical LED watt, the glødepære it replaces
  const LUMEN = [
    { lm: 250, w: 2.5, eq: 25, say: 'Som en gammel 25 W pære. Nok til stemningslys eller en liten lampe.' },
    { lm: 470, w: 4.5, eq: 40, say: 'Som en gammel 40 W pære. Passer i en bordlampe eller på nattbordet.' },
    { lm: 806, w: 7.5, eq: 60, say: 'Som en gammel 60 W pære. Den vanligste, og passer i de fleste lamper.' },
    { lm: 1055, w: 9.5, eq: 75, say: 'Som en gammel 75 W pære. Godt lys til kjøkkenet.' },
    { lm: 1521, w: 13, eq: 100, say: 'Som en gammel 100 W pære. Mye lys til badet, arbeidsbenken eller store rom.' },
  ];
  const yearly = watt => watt * 3 * 365 / 1000 * 1.5;          // 3 h a day, 1,50 kr/kWh

  // ---------- 1. lumen: the bulb glows brighter ----------
  const lmCard = $('lmCard');
  function lumen() {
    const s = LUMEN[+lmCard.value], t = s.lm / 1521;
    const g = $('lmGlow');
    g.style.width = g.style.height = (70 + t * 230) + 'px';
    g.style.opacity = .25 + t * .75;
    $('lmVal').textContent = num(s.lm);
    $('lmSay').textContent = s.say;
    lmCard.setAttribute('aria-valuetext', `${s.lm} lumen, som en gammel ${s.eq} watt pære`);
  }
  lmCard.addEventListener('input', lumen);
  lumen();

  // ---------- 2. kelvin: the swatch changes colour ----------
  function k2rgb(K) {
    const t = K / 100;
    const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    return [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))));
  }
  const css = rgb => `rgb(${rgb.join(',')})`;
  const M0 = 1e6 / 1800, M1 = 1e6 / 10000;
  const posToK = p => 1e6 / (M0 + (M1 - M0) * p);
  const KSAY = [
    [2100, 'Stearinlys', 'Veldig varmt, nesten oransje. Koselig, men gir lite å se med.'],
    [2900, 'Varmhvit', 'Mykt og gyllent, det de fleste vil ha i stua.'],
    [3500, 'Varmhvit', 'Litt klarere. Fint på kjøkkenet og over spisebordet.'],
    [4500, 'Kaldhvit', 'Hvitt og nøytralt. Passer på kontoret og badet.'],
    [5800, 'Dagslys', 'Som lyset midt på dagen. Bra når du leser.'],
    [7800, 'Kaldt dagslys', 'Blåhvitt og kjølig. Verksted og garasje.'],
    [1e9, 'Blå himmel', 'Svært blått. Brukes nesten aldri hjemme.'],
  ];
  const kCard = $('kCard');
  const kStops = [];
  for (let i = 0; i <= 12; i++) kStops.push(`${css(k2rgb(posToK(i / 12)))} ${(i / 12 * 100).toFixed(0)}%`);
  kCard.style.setProperty('--ktrack', `linear-gradient(90deg, ${kStops.join(',')})`);
  function kelvin() {
    const K = Math.round(posToK(kCard.value / 1000) / 50) * 50;
    const [, name, say] = KSAY.find(([max]) => K < max);
    $('kSwatch').style.setProperty('--sw', css(k2rgb(K)));
    $('kCardVal').textContent = num(K);
    $('kSay').textContent = `${name}. ${say}`;
    kCard.setAttribute('aria-valuetext', `${K} kelvin, ${name.toLowerCase()}`);
  }
  kCard.addEventListener('input', kelvin);
  kCard.value = Math.round((M0 - 1e6 / 2700) / (M0 - M1) * 1000);
  kelvin();

  // ---------- 3. watt: same light, LED or glødepære ----------
  const wLed = $('wLed'), wOld = $('wOld');
  function watt(led) {
    const s = LUMEN[2];
    const W = led ? s.w : s.eq;
    $('wFill').style.width = (W / s.eq * 100) + '%';
    $('wVal').textContent = w(W);
    $('wSay').textContent = led
      ? `En LED-pære bruker ${w(s.w)} W til dette lyset. Det koster ca. ${Math.round(yearly(s.w))} kr i året.`
      : `En gammel pære bruker ${s.eq} W til det samme lyset. Det koster ca. ${Math.round(yearly(s.eq))} kr i året, og det meste blir varme.`;
    wLed.setAttribute('aria-pressed', led); wOld.setAttribute('aria-pressed', !led);
  }
  wLed.addEventListener('click', () => watt(true));
  wOld.addEventListener('click', () => watt(false));
  watt(true);

  // ---------- 4. converter: "I used to buy 60 W" → which LED ----------
  const pick = $('convPick');
  let chosen = 2;
  LUMEN.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${s.eq} W`;
    b.setAttribute('aria-label', `Jeg pleide å kjøpe ${s.eq} watt`);
    b.addEventListener('click', () => convert(i));
    s.btn = b;
    pick.appendChild(b);
  });
  function convert(i) {
    chosen = i;
    const s = LUMEN[i];
    $('oW').textContent = s.eq; $('oLm').textContent = num(s.lm); $('oKr').textContent = num(Math.round(yearly(s.eq)));
    $('nLm').textContent = num(s.lm); $('nW').textContent = w(s.w); $('nKr').textContent = num(Math.round(yearly(s.w)));
    $('oBar').style.width = (s.eq / 100 * 100) + '%';
    $('nBar').style.width = (s.w / 100 * 100) + '%';
    const save = Math.round(yearly(s.eq) - yearly(s.w));
    $('convSave').innerHTML = `Samme lys. Du sparer ca. <b>${num(save)} kr i året</b> per pære, og den varer 15 ganger lenger.`;
    LUMEN.forEach((q, j) => q.btn.setAttribute('aria-pressed', j === i));
  }
  convert(2);

  // "Prøv denne i rommet": set the room's lumen slider to the chosen bulb and scroll up
  $('tryRoom').addEventListener('click', () => {
    const lm = $('lm');
    lm.value = chosen;
    lm.dispatchEvent(new Event('input'));
    lm.focus({ preventScroll: true });
  });

  // the header turns solid over the paper sections
  const nav = $('nav'), hero = $('rommet');
  const solid = () => nav.classList.toggle('is-solid', scrollY > hero.offsetHeight - 70);
  addEventListener('scroll', solid, { passive: true });
  solid();
})();
