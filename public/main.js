// Lume: relight a photographed room for any colour temperature.
// The room photo is lit by one neutral lamp and nothing else, so every pixel is (surface colour × lamp colour).
// The shader neutralises the photo's own cast (grey-world over the lit pixels), then multiplies by the
// blackbody colour of the chosen temperature in linear light, scales it by the bulb's lumen, and rolls off highlights.
// The package card translates the choice into what a Norwegian shop box says: lumen, K, LED watt,
// the glødepære it replaces, the energy class and a yearly cost.
(() => {
  const canvas = document.getElementById('room');
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = id => document.getElementById(id);
  const kInput = $('k'), lmInput = $('lm'), power = $('power');
  const num = (v, d = 0) => v.toLocaleString('nb-NO', { minimumFractionDigits: d, maximumFractionDigits: d });

  // ---------- colour science ----------
  // blackbody → display sRGB (Tanner Helland's fit, good to ~1% between 1000 and 40000 K)
  function k2rgb(K) {
    const t = K / 100;
    let r, g, b;
    r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
    return [r, g, b].map(v => Math.max(0, Math.min(255, v)));
  }
  const toLin = v => Math.pow(v / 255, 2.2);
  function lampLinear(K) {
    const l = k2rgb(K).map(toLin);
    const lum = .2126 * l[0] + .7152 * l[1] + .0722 * l[2];
    return l.map(v => v / lum);                       // same brightness at every temperature
  }
  const hex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

  // the slider is linear in mired (1e6/K), which is how the eye spaces colour temperature
  const K_MIN = 1800, K_MAX = 10000;
  const M0 = 1e6 / K_MIN, M1 = 1e6 / K_MAX;
  const posToK = p => 1e6 / (M0 + (M1 - M0) * p);
  const kToPos = K => (M0 - 1e6 / K) / (M0 - M1);

  // names as they appear on Norwegian bulb packaging ("varmhvit", "kaldhvit", "dagslys")
  const PRESETS = [
    { k: 1800, short: 'Stearinlys', name: 'Stearinlys', pack: 'ekstra varmhvit', desc: 'Som en flamme. Koselig, men gir lite å se med.' },
    { k: 2700, short: 'Varmhvit', name: 'Varmhvit', pack: 'varmhvit', desc: 'Mykt og gyllent. Passer i stua og på soverommet.' },
    { k: 3000, short: 'Varm', name: 'Varmhvit, litt klarere', pack: 'varmhvit', desc: 'Varmt, men litt klarere. Passer på kjøkkenet og i gangen.' },
    { k: 4000, short: 'Kaldhvit', name: 'Kaldhvit', pack: 'kaldhvit', desc: 'Hvitt og nøytralt. Passer på kontoret og badet.' },
    { k: 5000, short: 'Dagslys', name: 'Dagslys', pack: 'dagslys', desc: 'Som lyset midt på dagen. Bra når du leser eller vil se farger riktig.' },
    { k: 6500, short: 'Overskyet', name: 'Kaldt dagslys', pack: 'dagslys', desc: 'Kjølig og blåhvitt, som en overskyet dag. Passer i verksted og garasje.' },
    { k: 10000, short: 'Himmel', name: 'Blå himmel', pack: 'finnes sjelden i butikken', desc: 'Svært blått, som skyggen en klar dag. Sjelden fint hjemme.' },
  ];

  // the five standard household bulb steps: lumen, typical LED watt, and the old glødepære it replaces
  const LUMEN = [
    { lm: 250, w: 2.5, eq: 25 },
    { lm: 470, w: 4.5, eq: 40 },
    { lm: 806, w: 7.5, eq: 60 },
    { lm: 1055, w: 9.5, eq: 75 },
    { lm: 1521, w: 13, eq: 100 },
  ];
  // EU energy label for light sources, 2021 scale: lumen per watt
  const energyClass = eff => eff >= 210 ? 0 : eff >= 185 ? 1 : eff >= 160 ? 2 : eff >= 135 ? 3 : eff >= 110 ? 4 : eff >= 85 ? 5 : 6;
  const HOURS = 3, PRICE = 1.5;                       // per day, kr per kWh
  const yearly = w => w * HOURS * 365 / 1000 * PRICE;

  // ---------- UI ----------
  const presetsEl = $('presets');
  PRESETS.forEach(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.k = p.k;
    b.style.left = (kToPos(p.k) * 100) + '%';
    b.innerHTML = `${num(p.k / 1000, p.k % 1000 ? 1 : 0)}k<span>${p.short}</span>`;
    b.setAttribute('aria-label', `${p.name}, ${p.k} kelvin`);
    b.addEventListener('click', () => goTo(p.k));
    p.el = b;
    presetsEl.appendChild(b);
  });
  // the track: the blackbody locus, painted
  const stops = [];
  for (let i = 0; i <= 16; i++) { const p = i / 16; stops.push(`${hex(k2rgb(posToK(p)))} ${(p * 100).toFixed(1)}%`); }
  $('track').style.background = `linear-gradient(90deg, ${stops.join(', ')})`;

  function nearest(K) {
    const m = 1e6 / K;
    return PRESETS.reduce((a, b) => Math.abs(1e6 / b.k - m) < Math.abs(1e6 / a.k - m) ? b : a);
  }
  // lumen steps under the brightness slider: "806 lm" over "60 W"
  const lmPresets = $('lmPresets');
  LUMEN.forEach((s, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.style.left = (i / (LUMEN.length - 1) * 100) + '%';
    b.innerHTML = `<b>${num(s.lm)}<i> lm</i></b><span>som ${s.eq} W</span>`;
    b.setAttribute('aria-label', `${s.lm} lumen, som en gammel ${s.eq} watt pære`);
    b.addEventListener('click', () => { lmInput.value = i; setLumen(i); });
    s.el = b;
    lmPresets.appendChild(b);
  });

  let lastName = '';
  function updateUI(K) {
    const shown = Math.round(K / 50) * 50;
    $('kVal').textContent = num(shown);
    const p = nearest(K);
    if (p.name !== lastName) {
      $('kName').textContent = p.name; $('kDesc').textContent = p.desc; lastName = p.name;
    }
    PRESETS.forEach(q => q.el.setAttribute('aria-pressed', Math.abs(1e6 / q.k - 1e6 / K) < 6 ? 'true' : 'false'));
    root.style.setProperty('--k', hex(k2rgb(K)));
    $('pK').textContent = `${num(shown)} K · ${p.pack}`;
    kInput.setAttribute('aria-valuetext', `${shown} kelvin, ${p.name.toLowerCase()}`);
  }

  // the package card: what the box in the shop would say for this bulb
  function updatePack(i) {
    const s = LUMEN[i];
    $('pLm').textContent = num(s.lm);
    $('pW').textContent = `${num(s.w, s.w % 1 ? 1 : 0)} W`;
    $('pEq').textContent = `gammel ${s.eq} W pære`;
    $('pSum').textContent = `${num(s.w, s.w % 1 ? 1 : 0)} W · som ${s.eq} W`;
    $('pCost').innerHTML = `${num(Math.round(yearly(s.w)))} kr <span>(gammel pære ${num(Math.round(yearly(s.eq)))} kr)</span>`;
    const cls = energyClass(s.lm / s.w);
    document.querySelectorAll('.pack__class span').forEach((el, j) => el.classList.toggle('is-on', j === cls));
    $('pClass').setAttribute('aria-label', `Energiklasse ${'ABCDEFG'[cls]}, på en skala fra A til G`);
    LUMEN.forEach((q, j) => q.el.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
    lmInput.setAttribute('aria-valuetext', `${s.lm} lumen, som en gammel ${s.eq} watt pære. LED-pæra bruker ${num(s.w, s.w % 1 ? 1 : 0)} watt`);
  }

  // ---------- WebGL ----------
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  const state = { K: 2700, targetK: 2700, dim: 1, targetDim: 1, on: 1, targetOn: 1 };

  function render() {}                                   // replaced below when GL is available
  let draw = render;

  if (gl) {
    const vs = `attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*.5 + .5; gl_Position = vec4(aPos, 0., 1.); }`;
    const fs = `precision mediump float;
    uniform sampler2D uImg;
    uniform vec2 uScale, uOff;
    uniform vec3 uWB, uLamp;
    uniform float uExp, uOn;
    varying vec2 vUv;
    float roll(float x){ return x < .8 ? x : .8 + .2*(1. - exp(-(x - .8)/.2)); }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
    void main(){
      vec2 uv = vUv*uScale + uOff;
      vec3 c = pow(texture2D(uImg, uv).rgb, vec3(2.2));
      c *= uWB;                                         // neutral base: the photo's own cast removed
      vec3 lit = c*uLamp*uExp;                         // surface × lamp
      vec3 dark = c*vec3(.3, .38, .55)*.035;           // lamp off: a trace of night from the window
      vec3 col = mix(dark, lit, uOn);
      col = vec3(roll(col.r), roll(col.g), roll(col.b));
      col = pow(col, vec3(1./2.2));
      col += (hash(gl_FragCoord.xy) - .5)/255.;
      gl_FragColor = vec4(col, 1.);
    }`;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'aPos'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = {}; ['uImg', 'uScale', 'uOff', 'uWB', 'uLamp', 'uExp', 'uOn'].forEach(k => U[k] = gl.getUniformLocation(prog, k));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    let img = null, imgTall = null;
    // where to keep the crop centred: the lamp and the vase
    // tall: zoom in a little and lift the lamp into the top third, above the controls
    const FOCUS = { wide: { f: [.4, .55], zoom: 1, y: .5 }, tall: { f: [.4, .45], zoom: 1.22, y: .27 } };

    // grey world over the lit pixels: the average colour the photo's lamp actually had
    function whiteBalance(im) {
      const c = document.createElement('canvas'); c.width = 96; c.height = 96;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0, 96, 96);
      const d = g.getImageData(0, 0, 96, 96).data;
      let r = 0, gg = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) {
        const lr = toLin(d[i]), lg = toLin(d[i + 1]), lb = toLin(d[i + 2]);
        const w = .2126 * lr + .7152 * lg + .0722 * lb;   // weight by brightness: the lamp-lit surfaces count most
        r += lr * w; gg += lg * w; b += lb * w;
      }
      const lum = .2126 * r + .7152 * gg + .0722 * b;
      return [lum / r, lum / gg, lum / b];
    }

    function cover() {
      if (!img) return;
      const sa = innerWidth / innerHeight, ia = img.naturalWidth / img.naturalHeight;
      // short landscape screens (phones on their side): lift the lamp above the controls too
      const F = imgTall ? FOCUS.tall : innerHeight < 560 ? { f: [.4, .5], zoom: 1.15, y: .36 } : FOCUS.wide;
      const sx = (sa > ia ? 1 : sa / ia) / F.zoom, sy = (sa > ia ? ia / sa : 1) / F.zoom;
      // put the focus at screen height F.y, but never past the photo's edges (uv y is flipped)
      const ox = Math.min(1 - sx, Math.max(0, F.f[0] - sx / 2));
      const oy = Math.min(1 - sy, Math.max(0, (1 - F.f[1]) - (1 - F.y) * sy));
      gl.uniform2f(U.uScale, sx, sy); gl.uniform2f(U.uOff, ox, oy);
    }

    function load() {
      const want = innerWidth / innerHeight < .9;
      if (img && imgTall === want) return;
      imgTall = want;
      const im = new Image();
      im.onload = () => {
        if (imgTall !== want) return;
        img = im;
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.uniform3fv(U.uWB, whiteBalance(im));
        cover();
        canvas.classList.add('is-ready');
        draw();
      };
      im.src = want ? 'room-tall.jpg' : 'room-wide.jpg';
    }

    function resize() {
      const s = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(innerWidth * s); canvas.height = Math.round(innerHeight * s);
      gl.viewport(0, 0, canvas.width, canvas.height);
      cover(); load(); draw();
    }

    draw = () => {
      if (!img) return;
      gl.uniform3fv(U.uLamp, lampLinear(state.K));
      gl.uniform1f(U.uExp, state.dim);
      gl.uniform1f(U.uOn, state.on);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    addEventListener('resize', resize);
    resize();
  } else {
    // no WebGL: the photo as it is, tinted with CSS
    canvas.outerHTML = `<img class="room is-ready" src="room-wide.jpg" alt="${canvas.getAttribute('aria-label')}" style="object-fit:cover">`;
  }

  // ---------- animation ----------
  let raf = 0;
  function tick() {
    raf = 0;
    const ease = reduce ? 1 : .16;
    // ease in mired space so the colour moves evenly
    const m = 1e6 / state.K, mt = 1e6 / state.targetK;
    const mn = m + (mt - m) * ease;
    state.K = Math.abs(mn - mt) < .05 ? state.targetK : 1e6 / mn;
    state.dim += (state.targetDim - state.dim) * (reduce ? 1 : .2);
    state.on += (state.targetOn - state.on) * (reduce ? 1 : .12);
    if (Math.abs(state.targetDim - state.dim) < .002) state.dim = state.targetDim;
    if (Math.abs(state.targetOn - state.on) < .002) state.on = state.targetOn;
    updateUI(state.K);
    draw();
    if (state.K !== state.targetK || state.dim !== state.targetDim || state.on !== state.targetOn) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  function goTo(K) {
    state.targetK = K;
    kInput.value = Math.round(kToPos(K) * 1000);
    if (!state.targetOn) setOn(true);
    kick();
  }
  kInput.addEventListener('input', () => {
    // dragging follows the thumb directly; only preset jumps glide
    state.targetK = state.K = posToK(kInput.value / 1000);
    if (!state.targetOn) setOn(true);
    kick();
  });
  // brightness follows lumen: the photo is exposed for an 806 lm bulb (a "60 W"); the eye
  // compresses brightness, so exposure goes with lumen to the power .8 rather than linearly
  function setLumen(i) {
    state.targetDim = Math.pow(LUMEN[i].lm / 806, .8);
    updatePack(i);
    if (!state.targetOn) setOn(true);
    kick();
  }
  lmInput.addEventListener('input', () => setLumen(+lmInput.value));
  // the package card folds only on phones; elsewhere it is always open, and says so
  const packToggle = $('packToggle'), phone = matchMedia('(max-width: 760px)');
  function syncPack() {
    const open = !phone.matches || $('pack').classList.contains('is-open');
    packToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    packToggle.querySelector('span').textContent = open ? '−' : '+';
  }
  packToggle.addEventListener('click', () => {
    if (!phone.matches) return;
    $('pack').classList.toggle('is-open');
    syncPack();
  });
  phone.addEventListener('change', syncPack);
  syncPack();
  function setOn(on) {
    state.targetOn = on ? 1 : 0;
    power.setAttribute('aria-pressed', on ? 'true' : 'false');
    $('powerText').textContent = on ? 'Lyset er på' : 'Lyset er av';
    kick();
  }
  power.addEventListener('click', () => setOn(!state.targetOn));
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'l' && !e.metaKey && !e.ctrlKey && !e.altKey) setOn(!state.targetOn); });

  kInput.value = Math.round(kToPos(2700) * 1000);
  updateUI(2700);
  updatePack(2);
})();
