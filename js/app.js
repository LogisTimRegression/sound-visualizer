/* Start, Ansichten (Steuerpult / Ausgabe / Solo) und Bedienung. */
(function () {
  const $ = id => document.getElementById(id);
  const T = SV.theme, F = SV.flags, L = SV.limits;
  const STORE = 'sv-state-v1';

  // Theme als CSS-Variablen
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(T.ui)) root.setProperty('--' + k, v);

  const params = new URLSearchParams(location.search);
  const view = params.get('view');

  /* Versionsstand: alle Dateien muessen zum selben Build gehoeren. Ein Mischstand aus dem Browser-Cache
     (alte index.html, neue Skripte oder umgekehrt) wird erkannt und einmal automatisch bereinigt. */
  const BUILD = '40';
  const pageBuild = (document.querySelector('meta[name="sv-build"]') || {}).content || '?';
  const scriptBuilds = [...document.querySelectorAll('script[src]')].map(x => (x.getAttribute('src').match(/[?&]v=(\w+)/) || [])[1] || '?');
  const parts = { theme: !!(T.clips && T.clips.switchBars && T.organism), modes: SV.MODES.some(m => m.id === 'prism'), clips: !!SV.ClipDeck, org: !!SV.Organism, perf: !!SV.perf };
  const stale = pageBuild !== BUILD || scriptBuilds.some(b => b !== BUILD) || Object.values(parts).some(v => !v);
  async function purge() {
    try {
      if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
      if (window.caches) for (const k of await caches.keys()) await caches.delete(k);
    } catch (e) { /* weiter */ }
  }
  if (stale) {
    console.warn('Sound Visualizer: Mischstand', { BUILD, pageBuild, scriptBuilds, parts });
    if (!sessionStorage.getItem('sv-purged')) {
      sessionStorage.setItem('sv-purged', '1');
      purge().then(() => location.reload());
      return;
    }
    const b = $('staleBanner');
    b.textContent = 'Alter Stand im Browser-Cache (Seite ' + pageBuild + ', App ' + BUILD + '). Bitte Strg+Umschalt+R drücken.';
    b.classList.remove('hidden');
  } else {
    sessionStorage.removeItem('sv-purged');
  }
  if (F.offlineCache && 'serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  }

  const emptyFeatures = () => ({
    active: false, silent: true, level: 0, bass: 0, lowMid: 0, mid: 0, high: 0,
    spec: new Array(16).fill(0), onsetCount: 0, beatCount: 0, beatPhase: 0,
    bpm: 120, bpmConf: 0, bpmLocked: false, arousal: 0.5, brightness: 0.5, inputDb: -100
  });

  function loadState() {
    const d = JSON.parse(JSON.stringify(T.defaults));
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || '{}');
      Object.assign(d, saved);
      d.rotation = Object.assign({}, T.defaults.rotation, saved.rotation || {});
    } catch (e) { /* Standardwerte */ }
    if (!['organic', 'mixed', 'geometric'].includes(d.character)) d.character = 'organic';
    const mm = SV.MODES.find(m => m.id === d.mode);
    if (!mm || !SV.modeAllowed(mm, d)) d.mode = (SV.MODES.find(m => SV.modeAllowed(m, d)) || SV.MODES[0]).id;
    if (!F.autopilot) d.autopilot = false;
    // ?org=1 startet direkt im Organismus ("eigene Version"), ?org=0 schaltet ihn aus
    if (params.has('org')) d.org = params.get('org') !== '0';
    if (!F.organism) d.org = false;
    if (!['music', 'evening', 'manual'].includes(d.orgDrive)) d.orgDrive = 'music';
    d.blackout = false;
    d.strobe = { active: false, cooldown: 0, left: 0 };
    if (d.style !== 'auto' && !T.styles[d.style]) d.style = 'auto';
    d.styleId = null;
    d.styleP = T.styleNeutral;
    d.clipCount = 0;   // Clips werden nicht gespeichert, nach dem Laden neu waehlen
    d.clipKey = null;
    return d;
  }
  function saveState(s) {
    const { strobe, blackout, styleId, styleP, accentHue, clipCount, clipKey, clipLook, orgKick, ...keep } = s;
    try { localStorage.setItem(STORE, JSON.stringify(keep)); } catch (e) { /* voll/privat */ }
  }

  function fullscreen(el) {
    const d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      return;
    }
    const fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) fn.call(el);
  }

  /* Startanzeige und Fehlermeldung: ein Bild, das nicht kommt, soll sagen warum */
  function makeRenderer(canvas, opts) {
    const box = $('bootHint');
    const say = (txt, err) => { box.textContent = txt; box.classList.toggle('err', !!err); box.classList.toggle('hidden', !txt); };
    const fail = e => { SV.perf.done(); say('Grafik startet nicht: ' + String(e && e.message || e).slice(0, 300) + ' (Version ' + BUILD + ', ' + T.perf[SV.perf.tier].name + ')', true); };
    let r;
    try { r = new SV.Renderer(canvas, opts); } catch (e) { console.error(e); fail(e); return null; }
    say('Grafik wird vorbereitet …');
    let waited = 0;                    // -1 = Anzeige schon ausgeblendet
    const iv = setInterval(() => {
      if (r.error) { clearInterval(iv); fail(r.error); return; }
      if (r.lost) return;
      if (r.booted && waited >= 0) { say(''); waited = -1; }
      if (r.shown > T.perf.bootOkSec) SV.perf.done();
    }, 250);
    // Grafik vom Geraet entzogen (iPad unter Last oder im Hintergrund): Renderer am selben Ort neu aufbauen, Ton laeuft weiter
    canvas.addEventListener('webglcontextlost', e => {
      e.preventDefault();              // sonst gibt der Browser sie nie zurueck
      r.lost = true;
      if (!document.hidden) { SV.perf.down(); say('Grafik wurde vom Gerät angehalten, wird neu gestartet …', true); }
      setTimeout(() => { if (r.lost && !document.hidden) say('Grafik kommt nicht zurück. Bitte Seite neu laden (Version ' + BUILD + ').', true); }, 8000);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      const { running, pixelRatio, maxFps, scale } = r;
      try { Object.assign(r, new SV.Renderer(canvas, opts), { running, pixelRatio, maxFps, scale: Math.max(0.3, scale * 0.8) }); } catch (e) { fail(e); return; }
      waited = 0;
    });
    return r;
  }

  function autoHideCursor() {
    let t;
    const show = () => {
      document.body.classList.remove('hide-cursor');
      clearTimeout(t);
      t = setTimeout(() => document.body.classList.add('hide-cursor'), 2000);
    };
    window.addEventListener('mousemove', show);
    show();
  }

  /* ---------------- Ausgabefenster ---------------- */
  function runOutput() {
    document.title = 'Ausgabe · Sound Visualizer';
    const stage = $('stage'), hint = $('outHint');
    stage.classList.remove('hidden');
    let input = { f: emptyFeatures(), s: loadState() };
    let lastMsg = 0;
    const bus = new SV.Bus('sv-bus');
    bus.on(m => {
      if (m && m.t === 'frame') { input = { f: m.f, s: m.s }; lastMsg = performance.now(); }
    });
    // Clips kommen als Dateien direkt vom Steuerpult (window.postMessage, kein Netzwerk)
    const deck = F.clips ? new SV.ClipDeck() : null;
    if (deck) {
      window.addEventListener('message', e => {
        const m = e.data;
        if (!m || m.t !== 'sv-clips' || !Array.isArray(m.files)) return;
        const keys = m.files.map(SV.clipKey);
        for (const c of deck.clips.slice()) if (!keys.includes(c.key)) deck.remove(c.key);
        deck.add(m.files);
      });
    }
    bus.post({ t: 'hello' });
    const r = makeRenderer(stage, { pixelRatio: T.render.outputPixelRatio, getInput: () => input, clips: deck });
    if (!r) return;
    r.start();
    SV.out = r;
    setInterval(() => {
      const waiting = performance.now() - lastMsg > 2000;
      hint.classList.toggle('hidden', !waiting);
      hint.textContent = 'Warte auf Steuerpult … Klick oder F = Vollbild';
      bus.post({ t: 'outAlive', fps: Math.round(r.fps), scale: r.scale });
    }, 1000);
    stage.addEventListener('dblclick', () => fullscreen(document.documentElement));
    stage.addEventListener('click', () => {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) fullscreen(document.documentElement);
    });
    window.addEventListener('keydown', e => { if (e.key === 'f' || e.key === 'F') fullscreen(document.documentElement); });
    autoHideCursor();
  }

  /* ---------------- Steuerpult / Solo ---------------- */
  function runController(solo) {
    const s = loadState();
    const engine = new SV.AudioEngine();
    engine.setGain(s.gain);
    engine.sensitivity = s.sensitivity;
    const strobe = new SV.StrobeControl(L);
    const pilot = new SV.Autopilot();
    const detector = new SV.StyleDetector();
    const bus = solo ? null : new SV.Bus('sv-bus');
    const panel = $('panel');
    panel.classList.remove('hidden');
    $('build').textContent = 'Version ' + BUILD;
    const changed = () => saveState(s);
    let outAliveAt = 0, outFps = 0, pvFull = false;

    // Renderer: Solo = Vollbild-Buehne, Steuerpult = Vorschau
    let renderer = null;
    // Renderer bekommt den abgeleiteten Zustand: im Organismus mit dessen Ueberlagerungen, sonst s selbst
    let view = s;
    const org = F.organism ? new SV.Organism() : null;
    const getInput = () => ({ f: engine.f, s: view });
    const deck = F.clips ? new SV.ClipDeck() : null;
    if (solo) {
      $('stage').classList.remove('hidden');
      panel.classList.add('overlay', 'hidden');
      $('btnOpenOut').classList.add('hidden');
      $('btnClose').classList.remove('hidden');
      $('secPreview').classList.add('hidden');
      renderer = makeRenderer($('stage'), { pixelRatio: T.render.outputPixelRatio, getInput, clips: deck });
      const hint = $('outHint');
      hint.textContent = 'Tippen = Steuerung einblenden';
      hint.classList.remove('hidden');
      setTimeout(() => hint.classList.add('hidden'), 5000);
      $('stage').addEventListener('click', () => { panel.classList.remove('hidden'); hint.classList.add('hidden'); });
      $('btnClose').addEventListener('click', () => panel.classList.add('hidden'));
      panel.classList.remove('hidden'); // beim Start offen, damit Audio gestartet werden kann
    } else if (F.preview) {
      renderer = makeRenderer($('preview'), { pixelRatio: T.render.previewPixelRatio, getInput, clips: deck });
      // Vorschau im Vollbild (v.a. Handy ohne Ausgabefenster). iPhone kennt kein Element-Vollbild -> fixierte Ebene reicht.
      const pv = $('secPreview');
      const setFull = on => {
        pv.classList.toggle('full', on);
        $('btnPvFull').textContent = on ? 'Schließen' : 'Vollbild';
        if (renderer) renderer.pixelRatio = on ? T.render.outputPixelRatio : T.render.previewPixelRatio;
        pvFull = on;
      };
      $('btnPvFull').addEventListener('click', () => {
        const on = !pvFull;
        setFull(on);
        const d = document, inFs = d.fullscreenElement || d.webkitFullscreenElement;
        if (on && !inFs) { const fn = pv.requestFullscreen || pv.webkitRequestFullscreen; if (fn) try { const r = fn.call(pv); if (r && r.catch) r.catch(() => {}); } catch (e) {} }
        else if (!on && inFs) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      });
      const fsOff = () => { if (pvFull && !(document.fullscreenElement || document.webkitFullscreenElement)) setFull(false); };
      document.addEventListener('fullscreenchange', fsOff);
      document.addEventListener('webkitfullscreenchange', fsOff);
    } else {
      $('secPreview').classList.add('hidden');
    }
    try { renderer && renderer.start(); } catch (e) { console.error(e); }

    if (bus) {
      bus.on(m => {
        if (m.t === 'outAlive') { outAliveAt = performance.now(); outFps = m.fps; }
        if (m.t === 'hello') sendClips();
      });
    }

    /* --- Audio --- */
    const status = $('status');
    // Fehler erscheinen als Zeile unter dem Kopf, alles andere steht im Reiter Ton
    const setStatus = (txt, cls) => {
      const err = cls === 'err';
      status.textContent = err ? txt : '';
      status.classList.toggle('hidden', !err);
      if (!err) $('srcState').textContent = txt;
    };
    status.addEventListener('click', () => status.classList.add('hidden'));
    if (!SV.AudioEngine.supported()) {
      setStatus('Kein Mikrofonzugriff (HTTPS nötig)', 'err');
      $('btnAudio').disabled = true;
    }
    async function fillInputs() {
      try {
        const list = await engine.listInputs();
        const sel = $('selInput');
        const cur = sel.value || s.deviceId || '';
        sel.innerHTML = '<option value="">Standard-Mikrofon</option>';
        list.forEach((d, i) => {
          if (!d.deviceId || d.deviceId === 'default') return;
          const o = document.createElement('option');
          o.value = d.deviceId;
          o.textContent = d.label || ('Eingang ' + (i + 1));
          sel.appendChild(o);
        });
        if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
      } catch (e) { /* ignorieren */ }
    }
    fillInputs();
    if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', fillInputs);
    }
    const audioBtn = on => { const b = $('btnAudio'); b.textContent = on ? 'Audio stoppen' : 'Audio starten'; b.classList.toggle('primary', !on); };
    $('btnAudio').addEventListener('click', async () => {
      if (engine.running) {
        await engine.stop();
        audioBtn(false);
        setStatus('Audio aus');
        return;
      }
      try {
        setStatus('Starte …');
        await engine.start($('selInput').value || undefined);
        s.deviceId = $('selInput').value;
        changed();
        audioBtn(true);
        setStatus(engine.deviceLabel ? 'Hört: ' + engine.deviceLabel.slice(0, 40) : 'Audio an', 'on');
        fillInputs(); // nach der Freigabe gibt es Geraetenamen
      } catch (e) {
        const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const chromeIos = /CriOS|EdgiOS|FxiOS/.test(navigator.userAgent);
        let msg = e.name + (e.message ? ': ' + e.message : '');
        if (e.name === 'NotAllowedError') {
          msg = 'Mikrofon blockiert (NotAllowedError).';
          if (ios && chromeIos) msg += ' iPad: Einstellungen › Chrome › Mikrofon einschalten, dann neu laden. Oder Safari nutzen.';
          else if (ios) msg += ' iPad: Einstellungen › Safari › Mikrofon › Fragen, dann neu laden.';
          else msg += ' Im Schloss-Symbol der Adresszeile Mikrofon erlauben.';
        } else if (e.name === 'NotFoundError') msg = 'Kein Mikrofon gefunden (NotFoundError).';
        else if (e.name === 'NotReadableError') msg = 'Mikrofon belegt durch eine andere App (NotReadableError).';
        setStatus('Fehler: ' + msg, 'err');
        console.error(e);
      }
    });
    $('selInput').addEventListener('change', () => {
      if (engine.running) { engine.running = false; $('btnAudio').click(); }
    });

    /* --- Regler: der ganze Balken ist Griff, Name und Wert stehen darin --- */
    function paintSlider(el) {
      const lo = +el.min, span = el.max - lo, at = v => Math.max(0, Math.min(100, (v - lo) / span * 100));
      const p = at(el.value), z = el.dataset.zero == null ? 0 : at(+el.dataset.zero), st = el.parentElement.style;
      st.setProperty('--p', p + '%');
      st.setProperty('--a', Math.min(p, z) + '%');
      st.setProperty('--b', Math.max(p, z) + '%');
      if (el.dataset.def != null) st.setProperty('--d', Math.min(99.5, at(+el.dataset.def)) + '%');
    }
    function setSlider(el, v) { el.value = v; paintSlider(el); }
    /* Maus: Klick springt an die Stelle. Finger: nur Ziehen zaehlt und startet beim alten Wert,
       damit ein Antippen oder Scrollen nichts verstellt. */
    function dragSlider(el) {
      const box = el.parentElement;
      const put = v => { el.value = v; el.dispatchEvent(new Event('input')); };
      let from = null;
      const move = e => {
        const w = box.clientWidth, span = el.max - el.min;
        put(from.touch ? from.v + (e.clientX - from.x) / w * span : +el.min + (e.clientX - box.getBoundingClientRect().left) / w * span);
      };
      box.addEventListener('pointerdown', e => {
        if (e.button) return;
        from = { x: e.clientX, v: +el.value, touch: e.pointerType === 'touch' };
        try { box.setPointerCapture(e.pointerId); } catch (x) { /* Zeiger schon weg */ }
        if (!from.touch) { e.preventDefault(); el.focus({ preventScroll: true }); move(e); }
      });
      box.addEventListener('pointermove', e => { if (from) move(e); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(t, () => { from = null; });
      box.addEventListener('click', e => e.preventDefault());
      if (el.dataset.def != null) box.addEventListener('dblclick', () => put(+el.dataset.def));
      el.addEventListener('input', () => paintSlider(el));
      paintSlider(el);
    }
    function slider(id, outId, key, fmt, onSet) {
      const el = $(id), out = $(outId);
      if (T.defaults[key] != null) el.dataset.def = T.defaults[key];
      el.value = s[key];
      out.textContent = fmt(s[key]);
      el.addEventListener('input', () => {
        s[key] = parseFloat(el.value);
        out.textContent = fmt(s[key]);
        if (onSet) onSet(s[key]);
        changed();
      });
    }
    const pct = v => Math.round(v * 100) + ' %';
    slider('inGain', 'oGain', 'gain', v => '×' + v.toFixed(2), v => engine.setGain(v));
    slider('inSens', 'oSens', 'sensitivity', v => v.toFixed(2), v => { engine.sensitivity = v; });
    slider('inHue', 'oHue', 'hue', v => Math.round(v) + '°');
    slider('inSat', 'oSat', 'saturation', pct);
    slider('inInt', 'oInt', 'intensity', pct);
    slider('inSpeed', 'oSpeed', 'speed', v => '×' + v.toFixed(2));
    slider('inFlash', 'oFlash', 'flashAmount', pct);
    slider('inMotion', 'oMotion', 'motion', pct);
    slider('inReact', 'oReact', 'reactivity', v => v < 0.2 ? 'fließend' : v > 0.75 ? 'direkt' : Math.round(v * 100) + ' %');
    slider('inRain', 'oRain', 'rain', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
    slider('inParts', 'oParts', 'particles', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
    slider('inChaos', 'oChaos', 'chaos', v => v < 0.1 ? 'berechenbar' : v > 0.8 ? 'überraschend' : Math.round(v * 100) + ' %');
    slider('inTransSpeed', 'oTransSpeed', 'transSpeed', v => '×' + v.toFixed(2));
    slider('inEvolve', 'oEvolve', 'evolve', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
    slider('inTempoVar', 'oTempoVar', 'tempoVar', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
    if (!F.evolution) { $('inEvolve').parentElement.classList.add('hidden'); $('inTempoVar').parentElement.classList.add('hidden'); }
    if (!F.rainLayer) $('inRain').parentElement.classList.add('hidden');
    if (!F.particleLayer) $('inParts').parentElement.classList.add('hidden');
    slider('inTrip', 'oTrip', 'trip', v => v === 0 ? 'nach Musik' : '+' + Math.round(v * 100) + ' %');

    /* --- Modi --- */
    const modeBox = $('modes');
    const modeBtns = {};
    for (const m of SV.MODES) {
      if (!F.modes[m.id]) continue;
      const b = document.createElement('button');
      b.className = 'btn mode';
      b.title = m.name + ': ' + m.hint;
      const pic = SV.thumbs && SV.thumbs[m.id];
      if (pic) b.style.backgroundImage = 'url(' + pic + ')';
      b.innerHTML = '<kbd>' + (m.key === 'ß' ? 'ß' : m.key.toUpperCase()) + '</kbd><b>' + m.name + '</b><i class="rot" title="Kommt von selbst dran"></i>';
      b.addEventListener('click', e => {
        if (e.target.classList.contains('rot')) {
          s.rotation[m.id] = s.rotation[m.id] === false;
        } else {
          setMode(m.id, true);
        }
        refresh();
        changed();
      });
      modeBox.appendChild(b);
      modeBtns[m.id] = b;
    }
    /* Charakter: organisch / gemischt / geometrisch */
    const CHARS = [['organic', 'Organisch'], ['mixed', 'Gemischt'], ['geometric', 'Geometrisch']];
    const charBtns = {};
    for (const [id, label] of CHARS) {
      const b = document.createElement('button');
      b.className = 'btn toggle';
      b.textContent = label;
      b.addEventListener('click', () => setCharacter(id));
      $('chars').appendChild(b);
      charBtns[id] = b;
    }
    function setCharacter(id) {
      s.character = id;
      const cur = SV.MODES.find(m => m.id === s.mode);
      if (!SV.modeAllowed(cur, s)) {
        if (s.autopilot) pilot.force = true;
        const first = SV.MODES.find(m => SV.modeAllowed(m, s));
        if (first) s.mode = first.id;
      }
      refresh();
      changed();
    }

    function setMode(id, manual) {
      if (!F.modes[id]) return;
      // Clip-Modus von Hand gewaehlt = Darstellung des laufenden Clips festlegen
      const m = SV.MODES.find(x => x.id === id);
      if (manual && m && m.kind === 'clip' && s.clipKey) { setClipCfg(s.clipKey, 'look', id); s.clipLook = id; }
      s.mode = id;
      if (manual) pilot.reset();
    }

    /* --- Einstellungen je Clip (gemerkt ueber Dateiname + Groesse) ---
       look: feste Darstellung (einer der Clip-Modi), style: nur in diesem Stil ('' = alle),
       speed: eigenes Abspieltempo (0 = globaler Regler), bg: auch als Hintergrund unter anderen Modi */
    if (!s.clipCfg || typeof s.clipCfg !== 'object') s.clipCfg = {};
    const CLIP_LOOKS = SV.MODES.filter(m => m.kind === 'clip' && F.modes[m.id]);
    const getClipCfg = key => (key && s.clipCfg[key]) || {};
    function setClipCfg(key, k, v) { if (!key) return; (s.clipCfg[key] = s.clipCfg[key] || {})[k] = v; changed(); }
    function clipLookOf(key) {
      const c = getClipCfg(key);
      if (c.look && CLIP_LOOKS.some(m => m.id === c.look)) return c.look;
      // ohne Einstellung: feste, aus dem Namen abgeleitete Darstellung (nie wechselnd)
      let h = 0; for (const ch of String(key || '')) h = (h * 31 + ch.charCodeAt(0)) | 0;
      return CLIP_LOOKS.length ? CLIP_LOOKS[Math.abs(h) % CLIP_LOOKS.length].id : null;
    }
    const clipFitsStyle = c => { const st = getClipCfg(c.key).style; return !st || st === s.styleId; };
    /* --- Wer steuert das Bild: hand | auto | org. Genau einer ist an. --- */
    const driver = () => s.org ? 'org' : s.autopilot ? 'auto' : 'hand';
    function setDriver(d) {
      s.autopilot = d === 'auto';
      if ((d === 'org') !== !!s.org) { setOrg(d === 'org'); return; }
      pilot.reset(); refresh(); changed();
    }
    if (!F.autopilot) $('btnAuto').classList.add('hidden');
    $('btnHand').addEventListener('click', () => setDriver('hand'));
    $('btnAuto').addEventListener('click', () => setDriver('auto'));
    $('btnOrg').addEventListener('click', () => setDriver('org'));
    $('btnOrgModes').addEventListener('click', () => {
      const open = $('secMain').classList.toggle('showmodes');
      $('btnOrgModes').classList.toggle('on', open);
      if (open) $('secModes').scrollIntoView({ block: 'start', behavior: 'smooth' });
    });
    $('selBars').value = String(s.autopilotBars);
    $('selBars').addEventListener('change', () => { s.autopilotBars = parseInt($('selBars').value, 10); changed(); });

    /* --- Organismus --- */
    const O = T.organism;
    const orgDriveBtns = {}, orgMoodBtns = {}, orgStBtns = [];
    function setOrg(on) {
      s.org = !!on && !!F.organism;
      if (s.org && org) org.ch = null;   // neues erstes Kapitel mit der laufenden Gattung, Gehoertes bleibt
      if (!s.org) pilot.reset();
      refresh(); changed();
    }
    if (F.organism) {
      $('btnOrgHold').addEventListener('click', () => { s.orgHold = !s.orgHold; refresh(); changed(); });
      $('btnOrgNext').addEventListener('click', () => { if (org) org.forceNext = true; if (!s.org) setOrg(true); });
      for (const [id, label, tip] of [['music', 'Folgt Musik', 'Phase aus Tempo und Lautstärke'], ['evening', 'Abendverlauf', 'Phase läuft über die eingestellte Dauer'], ['manual', 'Fest', 'Phase bleibt, wo du sie hinstellst']]) {
        const b = document.createElement('button');
        b.className = 'btn toggle'; b.textContent = label; b.title = tip;
        b.addEventListener('click', () => {
          s.orgDrive = id;
          if (id === 'evening' && !s.orgEveStart) s.orgEveStart = Date.now();
          if (id === 'music' && org) org.station = Math.round(s.orgPhase || 0);
          refresh(); changed();
        });
        $('orgDrive').appendChild(b); orgDriveBtns[id] = b;
      }
      O.stations.forEach((st, i) => {
        const b = document.createElement('button');
        b.className = 'btn'; b.title = st.name + ': ' + st.sub;
        b.textContent = st.name;
        b.addEventListener('click', () => { s.orgPhase = i; s.orgDrive = 'manual'; refresh(); changed(); });
        $('orgStations').appendChild(b); orgStBtns.push(b);
      });
      for (const h of O.evening.hours) { const o = document.createElement('option'); o.textContent = h; $('selOrgHours').appendChild(o); }
      $('selOrgHours').value = String(s.orgHours);
      $('selOrgHours').addEventListener('change', () => { s.orgHours = parseFloat($('selOrgHours').value); changed(); });
      $('btnOrgEve').addEventListener('click', () => {
        s.orgEveStart = Date.now();
        if (org) { org.peak = false; org.peakMs = 0; org.dbHist = []; org.station = 0; org._log('Abend neu gestartet'); }
        s.orgPhase = 0;
        refresh(); changed();
      });
      for (const id of ['auto'].concat(Object.keys(O.moods))) {
        const b = document.createElement('button');
        b.className = 'btn toggle';
        b.textContent = id === 'auto' ? 'Auto' : O.moods[id].name;
        if (O.moods[id] && O.moods[id].hint) b.title = O.moods[id].hint;
        b.addEventListener('click', () => { s.orgMood = id; refresh(); changed(); });
        $('orgMoods').appendChild(b); orgMoodBtns[id] = b;
      }
      const mmss = sec => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
      slider('inOrgChapter', 'oOrgChapter', 'orgChapterMin', v => v === 0 ? 'auto' : '~' + v + ' min');
      slider('inOrgPhaseMin', 'oOrgPhaseMin', 'orgPhaseMin', v => 'mind. ' + v + ' min');
      slider('inOrgGrowth', 'oOrgGrowth', 'orgGrowth', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
      slider('inOrgBeat', 'oOrgBeat', 'orgBeat', v => v === 0 ? 'aus' : v >= 0.995 ? 'maximal' : Math.round(v * 100) + ' %');
      slider('inOrgRay', 'oOrgRay', 'orgRay', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
      if (F.heartLight === false) $('inOrgRay').parentElement.classList.add('hidden');
      slider('inOrgLifeLayer', 'oOrgLifeLayer', 'orgLifeLayer', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
      SV._mmss = mmss;
      slider('inOrgLife', 'oOrgLife', 'orgLife', v => v < 0.15 ? 'gemächlich' : v > 0.85 ? 'quirlig' : Math.round(v * 100) + ' %');
      slider('inOrgSurprise', 'oOrgSurprise', 'orgSurprise', v => v < 0.01 ? 'nie' : v > 0.85 ? 'oft' : Math.round(v * 100) + ' %');
    } else {
      $('btnOrg').classList.add('hidden');
    }
    function orgUi() {
      if (!F.organism) return;
      const on = !!s.org, inf = org && org.info;
      $('btnOrgHold').classList.toggle('on', !!s.orgHold);
      for (const [id, b] of Object.entries(orgDriveBtns)) b.classList.toggle('on', s.orgDrive === id);
      for (const [id, b] of Object.entries(orgMoodBtns)) {
        b.classList.toggle('on', s.orgMood === id);
        b.classList.toggle('detected', s.orgMood === 'auto' && inf && inf.moodAuto === id);
      }
      const p = inf && on ? inf.phase : s.orgPhase || 0;
      orgStBtns.forEach((b, i) => b.classList.toggle('on', Math.abs(p - i) < 0.5));
      $('oOrgPhase').textContent = s.orgDrive === 'manual' ? '· von dir festgelegt' : '· automatisch';
      $('orgEveRow').classList.toggle('hidden', s.orgDrive !== 'evening');
      $('orgDwellRow').classList.toggle('hidden', s.orgDrive !== 'music');
      const nm = id => (SV.MODES.find(m => m.id === id) || {}).name || id;
      if (!on || !inf) {
        $('orgStatus').textContent = 'Startet …';
        return;
      }
      const moodName = inf.mood === 'none' ? 'neutral' : O.moods[inf.mood].name;
      const mmss = SV._mmss;
      const phaseNext = s.orgDrive === 'evening' && inf.eveLeftMin != null ? ', nächste Phase in ~' + Math.round(inf.eveLeftMin) + ' min'
        : s.orgDrive === 'music' ? (inf.dwellLeftMin > 0.05 ? ', Wechsel frühestens in ' + Math.ceil(inf.dwellLeftMin) + ' min' : ', Wechsel sobald die Musik es zeigt') : '';
      $('orgStatus').innerHTML = '<b>' + nm(inf.species) + '</b>' + (inf.prev && inf.prev !== inf.species ? ' aus ' + nm(inf.prev) : '')
        + (s.orgHold ? ' · gehalten' : ' · noch ' + mmss(inf.chapterLeftSec) + (inf.bangNext ? ', dann ' + inf.bangNext : s.orgGrowth !== 0 ? ', dann Auflösung' : ''))
        + (inf.pointe ? ' · <b>' + inf.pointe + '</b>' : '')
        + '<br><b>' + inf.station + '</b> seit ' + Math.floor(inf.phaseMin) + ' min · Stimmung <b>' + moodName + '</b>' + (s.orgMood === 'auto' ? ' (erkannt)' : '');
      $('orgInfo').textContent = 'Kapitel ' + inf.chapter + ' (' + mmss(inf.chapterSec) + ' min) · ' + inf.life + ', ' + inf.sub + phaseNext + ' · Leben: ' + inf.lifeKind
        + ' · ' + Math.round(inf.bpm) + ' BPM' + (inf.peak ? ' · Peak war schon' : '') + ' · Zufallskeim ' + inf.seed;
      $('orgChap').style.width = Math.round(Math.min(1, 1 - inf.chapterLeftSec / Math.max(1, inf.chapterSec)) * 100) + '%';
      $('orgTension').style.width = Math.round(Math.min(1, inf.tension) * 100) + '%';
      $('orgLoud').style.width = Math.round(inf.loud * 100) + '%';
      const lg = $('orgLog');
      const html = inf.log.map(x => '<li>' + x + '</li>').join('');
      if (lg.innerHTML !== html) lg.innerHTML = html;
    }

    /* --- Paletten --- */
    const palBox = $('palettes');
    const palBtns = {};
    const autoPal = document.createElement('button');
    autoPal.className = 'pal auto'; autoPal.textContent = 'Auto'; autoPal.title = 'Farbe folgt der Stimmung der Musik';
    autoPal.addEventListener('click', () => { s.autoPalette = true; refresh(); changed(); });
    palBox.appendChild(autoPal);
    for (const [name, cols] of Object.entries(T.palettes)) {
      const d = document.createElement('button');
      d.className = 'pal';
      d.style.background = 'linear-gradient(90deg,' + cols.join(',') + ')';
      d.textContent = name;
      d.addEventListener('click', () => { s.palette = name; s.autoPalette = false; refresh(); changed(); });
      palBox.appendChild(d);
      palBtns[name] = d;
    }

    /* --- Stil --- */
    const styleBox = $('styles');
    const styleBtns = {};
    const styleIds = ['auto'].concat(Object.keys(T.styles));
    for (const id of styleIds) {
      const b = document.createElement('button');
      b.className = 'btn toggle';
      b.textContent = id === 'auto' ? 'Auto' : T.styles[id].name;
      b.addEventListener('click', () => setStyle(id));
      styleBox.appendChild(b);
      styleBtns[id] = b;
    }
    function setStyle(id) {
      s.style = id;
      if (id === 'auto') detector.reset();
      refresh();
      changed();
    }

    /* --- Bildqualitaet: Obergrenze der internen Aufloesung (die automatische Anpassung haelt trotzdem ~60 fps) --- */
    const qBtns = {};
    for (const [id, label] of [['soft', 'Weich'], ['sharp', 'Scharf'], ['max', 'Maximal']]) {
      const b = document.createElement('button');
      b.className = 'btn toggle two';
      const px = T.render.quality[id];
      b.innerHTML = label + '<small>' + (px >= 3840 * 2160 ? 'volle Auflösung' : Math.round(Math.sqrt(px * 9 / 16) / 10) * 10 + 'p') + '</small>';
      b.addEventListener('click', () => { s.quality = id; for (const [k, x] of Object.entries(qBtns)) x.classList.toggle('on', k === id); changed(); });
      $('quality').appendChild(b);
      qBtns[id] = b;
    }
    for (const x of ['auto', 'full', 'lite', 'mini']) {
      const o = document.createElement('option');
      o.value = x;
      o.textContent = x === 'auto' ? 'Automatisch (' + T.perf[SV.perf.tier].name + ')' : T.perf[x].name;
      $('selPerf').appendChild(o);
    }
    $('selPerf').value = SV.perf.choice;
    $('selPerf').addEventListener('change', e => { changed(); SV.perf.choose(e.target.value); });
    if (!T.render.quality[s.quality]) s.quality = 'sharp';
    qBtns[s.quality].classList.add('on');

    /* --- Strobe / Blackout --- */
    const sb = $('btnStrobe');
    const strobeDown = e => { e.preventDefault(); strobe.press(performance.now()); };
    const strobeUp = e => { e && e.preventDefault(); strobe.release(performance.now()); };
    sb.addEventListener('pointerdown', strobeDown);
    sb.addEventListener('pointerup', strobeUp);
    sb.addEventListener('pointercancel', strobeUp);
    sb.addEventListener('pointerleave', strobeUp);
    sb.addEventListener('contextmenu', e => e.preventDefault());
    $('btnBlack').addEventListener('click', () => { s.blackout = !s.blackout; refresh(); });
    $('limitsInfo').textContent = 'Sicherheitsgrenzen: max. ' + L.maxFlashesPerSecond + ' Blitze/s gesamt, Strobe ≤ ' +
      L.strobeMaxHz + ' Hz, Stoß max. ' + L.strobeBurstSec + ' s, danach bis zu ' + L.strobeCooldownSec + ' s Pause.';

    /* --- Tempo --- */
    if (!F.tapTempo) { $('btnTap').classList.add('hidden'); $('btnLock').classList.add('hidden'); }
    $('btnTap').addEventListener('click', () => engine.tap());
    $('btnLock').addEventListener('click', () => engine.setLock(!engine.f.bpmLocked));

    /* --- Ausgabefenster --- */
    let outWin = null;
    function sendClips() {
      if (!deck || !outWin || outWin.closed) return;
      try { outWin.postMessage({ t: 'sv-clips', files: deck.files() }, '*'); } catch (e) { /* Fenster weg */ }
    }
    $('btnOpenOut').addEventListener('click', async () => {
      let feat = 'popup,width=960,height=540';
      if (F.screenPlacement && 'getScreenDetails' in window) {
        try {
          const sd = await window.getScreenDetails();
          const ext = sd.screens.find(x => x !== sd.currentScreen) || null;
          if (ext) feat = 'popup,left=' + ext.availLeft + ',top=' + ext.availTop + ',width=' + ext.availWidth + ',height=' + ext.availHeight;
        } catch (e) { /* keine Berechtigung: normales Fenster */ }
      }
      const url = location.pathname + '?view=output';
      outWin = window.open(url, 'sv-output', feat);
      setTimeout(sendClips, 1500);
      if (!outWin) alertHint('Popup blockiert. Bitte Popups für diese Seite erlauben.');
    });
    function alertHint(t) { setStatus(t, 'err'); }
    $('btnFullscreen').addEventListener('click', () => fullscreen(document.documentElement));

    /* --- Tastatur --- */
    if (F.keyboardShortcuts) {
      let spaceDown = false;
      window.addEventListener('keydown', e => {
        if (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
        const m = SV.MODES.find(x => x.key === e.key.toLowerCase());
        if (m) {
          if (m.kind === 'clip' && !(s.clipCount > 0)) return;
          if (!SV.modeAllowed(m, s)) { s.character = 'mixed'; s.clipOnly = false; }
          if (m.kind === 'clip') s.clipsOn = true;
          setMode(m.id, true); refresh(); changed(); return;
        }
        const k = e.key.toLowerCase();
        if (e.code === 'Space') { e.preventDefault(); if (!spaceDown) { spaceDown = true; strobe.press(performance.now()); } }
        else if (k === 'd' && F.organism) setDriver(s.org ? 'auto' : 'org');
        else if (k === '.' && F.organism && org) { org.forceNext = true; if (!s.org) setOrg(true); }
        else if (k === 'a' && F.autopilot) setDriver(driver() === 'auto' ? 'hand' : 'auto');
        else if (k === 'b') { s.blackout = !s.blackout; refresh(); }
        else if (k === 'v' && deck) nextClip(true);
        else if (k === 'x' && deck) setClipUse(clipUse() === 'off' ? s.clipOnUse || 'bg' : 'off');
        else if (k === 'c') setCharacter(CHARS[(CHARS.findIndex(c => c[0] === s.character) + 1) % 3][0]);
        else if (k === 's') setStyle(styleIds[(styleIds.indexOf(s.style) + 1) % styleIds.length]);
        else if (k === 't' && F.tapTempo) engine.tap();
        else if (k === 'l' && F.tapTempo) engine.setLock(!engine.f.bpmLocked);
        else if (k === 'f') fullscreen(document.documentElement);
        else if (k === 'escape' && solo) panel.classList.add('hidden');
      });
      window.addEventListener('keyup', e => {
        if (e.code === 'Space') { spaceDown = false; strobe.release(performance.now()); }
      });
    } else {
      $('keys').classList.add('hidden');
    }

    /* --- Clips --- */
    const clipBtns = {};
    const ceLook = {};
    /* Verwendung: eine Wahl statt dreier Schalter (clipsEnabled, clipsOn, clipOnly) */
    const CLIP_USES = [['off', 'Aus', 'Clips laufen nicht'], ['bg', 'Hintergrund', 'Clips liegen unter den Modi'],
      ['mix', 'Einmischen', 'Clip-Modi kommen zu den anderen dazu'], ['only', 'Nur Clips', 'nur Clip-Modi']];
    const clipUseBtns = {};
    const clipUse = () => s.clipsEnabled === false ? 'off' : !s.clipsOn ? 'bg' : s.clipOnly ? 'only' : 'mix';
    function setClipUse(u) {
      if (u !== 'off') s.clipOnUse = u;             // merkt sich die Wahl fuer Taste X
      const wasOn = s.clipsEnabled !== false && s.clipsOn;
      s.clipsEnabled = u !== 'off';
      if (u !== 'off') { s.clipsOn = u !== 'bg'; s.clipOnly = u === 'only'; }
      if (u === 'bg' && !(s.clipBg > 0)) { s.clipBg = T.defaults.clipBg; const el = $('inClipBg'); el.value = s.clipBg; el.dispatchEvent(new Event('input')); }
      if ((u === 'mix' || u === 'only') && !wasOn && deck.clips.length) {
        if (s.autopilot && !s.org) pilot.force = true;
        else if (!s.org) { const id = clipLookOf(s.clipKey); if (id) setMode(id, false); }
      }
      const cur = SV.MODES.find(m => m.id === s.mode);
      if (!SV.modeAllowed(cur, s)) { const first = SV.MODES.find(m => SV.modeAllowed(m, s)); if (first) setMode(first.id, true); }
      refresh(); changed();
    }
    let clipBeat = null, clipBeats = 0, clipSince = performance.now(), clipFactor = 1;
    const rollClip = () => { const r = Math.random(), ch = s.chaos == null ? 0.4 : s.chaos; clipFactor = r < ch * 0.3 ? 0.5 : r > 1 - ch * 0.3 ? 2 : 1; };
    function nextClip(manual) {
      if (!deck || deck.clips.length < 2) return;
      const i = deck.clips.findIndex(c => c.key === s.clipKey);
      let found = false;
      for (const strict of [true, false]) {          // zuerst nur Clips, die zum aktuellen Stil passen
        for (let j = 1; j <= deck.clips.length && !found; j++) {
          const c = deck.clips[(i + j) % deck.clips.length];
          if (!c.failed && (!strict || clipFitsStyle(c))) { s.clipKey = c.key; found = true; }
        }
        if (found) break;
      }
      clipBeats = 0; clipSince = performance.now();
      if (manual) refresh();
      else refreshClips();
    }
    function clipsChanged() {
      s.clipCount = deck.clips.length;
      if (!deck.get(s.clipKey)) s.clipKey = deck.clips.length ? deck.clips[0].key : null;
      const cur = SV.MODES.find(m => m.id === s.mode);
      if (!SV.modeAllowed(cur, s)) {
        const first = SV.MODES.find(m => SV.modeAllowed(m, s));
        if (first) s.mode = first.id;
      }
      const box = $('clipList');
      box.innerHTML = '';
      for (const k of Object.keys(clipBtns)) delete clipBtns[k];
      for (const c of deck.clips) {
        const b = document.createElement('button');
        b.className = 'btn cchip';
        b.title = c.name;
        b.innerHTML = '<b></b><small></small>';
        b.querySelector('b').textContent = c.name;
        b.addEventListener('click', () => {
          s.clipKey = c.key; clipBeats = 0; clipSince = performance.now();
          refresh();
        });
        box.appendChild(b);
        clipBtns[c.key] = b;
      }
      sendClips();
      refresh();
    }
    function addClips(files) {
      const before = deck.clips.length;
      const n = deck.add(files);
      if (!n) { if (!files.length) setStatus('Keine Videodatei erkannt', 'err'); return; }
      // Clips laufen erst mit, wenn "Clips einmischen" an ist
    }
    if (deck) {
      deck.onChange(clipsChanged);
      // Clip-Ordner: gemerkter Ordner wird beim Start angeboten (Browser verlangt einen Klick zur Freigabe)
      if (SV.ClipFolder.supported()) {
        const CF = SV.ClipFolder;
        const bPick = $('btnClipDir'), bLoad = $('btnClipDirLoad');
        bPick.classList.remove('hidden');
        let dir = null;
        const loadDir = async ask => {
          if (!dir || !(await CF.permitted(dir, ask))) return false;
          const files = await CF.files(dir);
          if (!files.length) { setStatus('Keine Videos im Ordner ' + dir.name, 'err'); return true; }
          addClips(files);
          bLoad.textContent = 'Ordner neu einlesen';
          return true;
        };
        CF.saved().then(async h => {
          if (!h) return;
          dir = h;
          bPick.textContent = 'Anderer Ordner';
          bPick.classList.remove('primary');
          bLoad.textContent = 'Ordner verbinden: ' + h.name;
          bLoad.classList.remove('hidden');
          try { await loadDir(false); } catch (e) { /* Freigabe per Klick */ }
        });
        bLoad.addEventListener('click', () => loadDir(true).catch(e => setStatus('Ordner: ' + e.message, 'err')));
        bPick.addEventListener('click', async () => {
          try {
            dir = await CF.pick();
            bPick.textContent = 'Anderer Ordner';
            bPick.classList.remove('primary');
            bLoad.classList.remove('hidden');
            await loadDir(true);
          } catch (e) { if (e.name !== 'AbortError') setStatus('Ordner: ' + e.message, 'err'); }
        });
        $('lblClips').classList.remove('primary');
      } else if ('webkitdirectory' in document.createElement('input') && !/iPad|iPhone/.test(navigator.userAgent)) {
        // Firefox: Ordner waehlen geht, merken nicht (nach Neuladen erneut waehlen)
        $('lblClipDir').classList.remove('hidden');
        $('inClipDir').addEventListener('change', e => {
          const files = [...e.target.files].filter(f => /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name));
          files.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
          if (files.length) addClips(files); else setStatus('Keine Videos im Ordner', 'err');
          e.target.value = '';
        });
      } else {
        $('lblClips').classList.add('primary');
      }
      // Clip, den dieser Browser nicht abspielen kann (z. B. HEVC ohne Hardware-Dekodierung)
      deck.onError(c => {
        setStatus('„' + c.name + '“ kann dieser Browser nicht abspielen (Format). Chrome/Edge oder H.264 nutzen.', 'err');
        if (s.clipKey === c.key) nextClip(true);
      });
      $('inClips').addEventListener('change', e => { addClips([...e.target.files]); e.target.value = ''; });
      SV.attachDrop(document.body, addClips);
      const sel = $('selClipBars');
      for (const n of [0].concat((T.clips && T.clips.switchBars) || [8, 16, 32, 64])) { const o = document.createElement('option'); o.value = n; o.textContent = n ? 'alle ' + n + ' Takte' : 'aus'; sel.appendChild(o); }
      sel.value = s.clipAuto ? String(s.clipBars) : '0';
      sel.addEventListener('change', () => {
        const n = parseInt(sel.value, 10);
        s.clipAuto = n > 0;
        if (n) s.clipBars = n;
        clipBeats = 0; clipSince = performance.now(); changed();
      });
      $('btnClipNext').addEventListener('click', () => nextClip(true));
      $('btnClipReact').addEventListener('click', () => { s.clipReact = !s.clipReact; refresh(); changed(); });
      for (const [id, label, tip] of CLIP_USES) {
        const b = document.createElement('button');
        b.className = 'btn toggle'; b.textContent = label; b.title = tip;
        b.addEventListener('click', () => setClipUse(id));
        $('clipUse').appendChild(b); clipUseBtns[id] = b;
      }
      slider('inClipBg', 'oClipBg', 'clipBg', v => v === 0 ? 'aus' : Math.round(v * 100) + ' %');
      slider('inClipShare', 'oClipShare', 'clipShare', v => Math.round(v * 100) + ' %');
      slider('inClipFade', 'oClipFade', 'clipFadeSec', v => v.toFixed(1) + ' s');
      slider('inClipSpeed', 'oClipSpeed', 'clipSpeed', v => '×' + v.toFixed(2));
      // Editor fuer den ausgewaehlten Clip
      for (const m of CLIP_LOOKS) {
        const b = document.createElement('button');
        b.className = 'btn toggle';
        b.textContent = m.name.replace(/^Clip:\s*/, '');
        b.title = m.hint;
        b.addEventListener('click', () => {
          setClipCfg(s.clipKey, 'look', m.id); s.clipLook = m.id;
          const cur = SV.MODES.find(x => x.id === s.mode);
          if (cur && cur.kind === 'clip') setMode(m.id, false);
          refresh();
        });
        $('ceLook').appendChild(b);
        ceLook[m.id] = b;
      }
      const ceStyle = $('ceStyle');
      for (const id of [''].concat(Object.keys(T.styles))) {
        const o = document.createElement('option');
        o.value = id; o.textContent = id ? T.styles[id].name : 'alle';
        ceStyle.appendChild(o);
      }
      ceStyle.addEventListener('change', () => { setClipCfg(s.clipKey, 'style', ceStyle.value); refresh(); });
      $('ceBg').addEventListener('click', () => { setClipCfg(s.clipKey, 'bg', getClipCfg(s.clipKey).bg === false); refresh(); });
      $('ceRemove').addEventListener('click', () => { if (s.clipKey) deck.remove(s.clipKey); });
      $('inCeSpeed').addEventListener('input', () => {
        const v = parseFloat($('inCeSpeed').value);
        setClipCfg(s.clipKey, 'speed', v < 0.1 ? 0 : v);
        deck.rateT = 99; refresh();
      });
    } else {
      document.querySelector('#tabs [data-tab="clips"]').classList.add('hidden');
    }
    function refreshClips() {
      if (!deck) return;
      const lookName = id => { const m = SV.MODES.find(x => x.id === id); return m ? m.name.replace(/^Clip:\s*/, '') : ''; };
      for (const [k, b] of Object.entries(clipBtns)) {
        b.classList.toggle('on', s.clipKey === k);
        const c = getClipCfg(k);
        b.querySelector('small').textContent = lookName(clipLookOf(k)) + (c.style && T.styles[c.style] ? ' · ' + T.styles[c.style].name : '');
      }
      const sel = s.clipKey && deck.get(s.clipKey);
      $('clipEdit').classList.toggle('hidden', !sel);
      if (sel) {
        const c = getClipCfg(s.clipKey), look = clipLookOf(s.clipKey);
        $('ceName').textContent = sel.name;
        for (const [id, b] of Object.entries(ceLook)) b.classList.toggle('on', id === look);
        $('ceStyle').value = c.style || '';
        $('ceBg').classList.toggle('on', c.bg !== false);
        setSlider($('inCeSpeed'), c.speed || 0);
        $('oCeSpeed').textContent = c.speed ? '×' + c.speed.toFixed(2) : 'wie oben';
      }
      $('btnClipReact').classList.toggle('on', s.clipReact);
      const use = clipUse();
      for (const [id, b] of Object.entries(clipUseBtns)) b.classList.toggle('on', id === use);
      $('rowClipShare').classList.toggle('hidden', use !== 'mix');
      const n = deck.clips.length;
      $('clipBody').classList.toggle('hidden', !n);
      $('clipState').textContent = n ? n + (n === 1 ? ' Clip geladen' : ' Clips geladen') : 'Noch keine Clips geladen. Ordner wählen oder Videos hierher ziehen.';
    }
    function clipTick(f, now) {
      if (!deck || !s.clipAuto || deck.clips.length < 2) return;
      if (clipBeat === null) clipBeat = f.beatCount;
      if (f.beatCount !== clipBeat) {
        clipBeats += f.beatCount - clipBeat;
        clipBeat = f.beatCount;
        if (clipBeats % 4 === 0 && clipBeats / 4 >= Math.max(4, s.clipBars * clipFactor)) { nextClip(false); rollClip(); }
      } else if (now - clipSince > s.clipBars * 4 * 750) nextClip(false); // ohne Beats: Zeitfallback
    }

    /* --- Anzeige --- */
    const dbFills = document.querySelectorAll('.dbFill');
    const meterBars = [];
    for (let i = 0; i < 16; i++) { const b = document.createElement('i'); $('meters').appendChild(b); meterBars.push(b); }

    function refresh() {
      for (const [id, b] of Object.entries(charBtns)) b.classList.toggle('on', s.character === id);
      for (const [id, b] of Object.entries(modeBtns)) {
        b.classList.toggle('hidden', !SV.modeAllowed(SV.MODES.find(m => m.id === id), s));
        b.classList.toggle('on', s.mode === id);
        b.querySelector('.rot').classList.toggle('yes', s.rotation[id] !== false);
      }
      const drv = driver();
      $('secMain').dataset.drv = drv;
      for (const [id, d] of [['btnHand', 'hand'], ['btnAuto', 'auto'], ['btnOrg', 'org']]) $(id).classList.toggle('on', d === drv);
      autoPal.classList.toggle('on', s.autoPalette);
      for (const [n, d] of Object.entries(palBtns)) d.classList.toggle('on', !s.autoPalette && s.palette === n);
      $('btnBlack').classList.toggle('on', s.blackout);
      for (const [id, b] of Object.entries(styleBtns)) {
        b.classList.toggle('on', s.style === id);
        b.classList.toggle('detected', s.style === 'auto' && s.styleId === id);
      }
      orgUi();
      $('btnLock').classList.toggle('on', engine.f.bpmLocked);
      refreshClips();
    }
    document.querySelectorAll('.slider input').forEach(dragSlider);

    /* --- Reiter und Hilfe. Modi und Farbe sind nur auf dem Handy eigene Reiter --- */
    const phone = matchMedia('(max-width: 699px)');
    function showTab(t) {
      if (t) { s.uiTab = t; changed(); }
      let cur = s.uiTab || (phone.matches ? 'main' : 'bild');
      if (!phone.matches && (cur === 'main' || cur === 'farbe')) cur = 'bild';
      $('desk').dataset.tab = cur;
      $('tabs').querySelectorAll('.btn').forEach(b => b.classList.toggle('on', b.dataset.tab === cur));
    }
    $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
    phone.addEventListener('change', () => showTab());
    showTab();
    const help = () => { panel.classList.toggle('helping', !!s.uiHelp); $('btnHelp').classList.toggle('on', !!s.uiHelp); };
    $('btnHelp').addEventListener('click', () => { s.uiHelp = !s.uiHelp; help(); changed(); });
    help();
    refresh();

    let contrastUntil = 0;
    let lastBeatUi = -1, lampOff = 0, lastTick = performance.now(), lastLocked = null, lastOrgUi = 0;
    function tick() {
      const now = performance.now();
      const dt = Math.min(0.1, (now - lastTick) / 1000);
      lastTick = now;
      const f = engine.f;
      s.strobe = strobe.update(now);
      const det = detector.update(f, now);
      const st = SV.resolveStyle(s.style, det);
      if (st.id !== s.styleId) {
        s.styleId = st.id;
        if (s.autopilot) pilot.force = true; // passenden Modus sofort waehlen
        refresh();
      }
      s.styleP = st.p;
      engine.setTempoRange(st.p.bpm);
      // Ein Clip hat genau eine Darstellung: Clip-Modus immer an den laufenden Clip koppeln
      s.clipLook = clipLookOf(s.clipKey);
      { const cm = SV.MODES.find(x => x.id === s.mode);
        if (cm && cm.kind === 'clip' && s.clipLook && s.mode !== s.clipLook) { setMode(s.clipLook, false); refresh(); } }
      if (s.org && org) {
        // Organismus ersetzt den Autopiloten und liefert den abgeleiteten Zustand fuer den Renderer
        const r = org.update(f, s, dt, now);
        if (r.mode) { setMode(r.mode, false); refresh(); }
        view = r.view;
        view.mode = s.mode;
      } else if (s.autopilot && F.autopilot) {
        const next = pilot.update(f, s, dt);
        if (next) { setMode(next, false); refresh(); }
        // Drop: fuer ein paar Takte Kontrastfarben (Komplementaer), danach zurueck
        if (pilot.dropped) {
          pilot.dropped = false;
          contrastUntil = now + T.render.contrastBars * 4 * 60000 / Math.max(60, f.bpm);
        }
      }
      s.accentHue = now < contrastUntil ? 180 : 0;
      if (!s.org || !org) view = s;
      else view.accentHue = Math.max(view.accentHue || 0, s.accentHue);
      clipTick(f, now);
      if (bus) bus.post({ t: 'frame', f, s: view });
    }
    setInterval(tick, 16);

    function ui() {
      const f = engine.f;
      const now = performance.now();
      $('oBpm').textContent = engine.running && (f.bpmConf > 0.15 || f.bpmLocked) ? Math.round(f.bpm) : '--';
      $('confFill').style.width = Math.round(Math.min(1, f.bpmConf) * 100) + '%';
      if (f.beatCount !== lastBeatUi) { lastBeatUi = f.beatCount; $('beatLamp').classList.add('on'); lampOff = now + 90; }
      if (now > lampOff) $('beatLamp').classList.remove('on');
      for (let i = 0; i < 16; i++) meterBars[i].style.height = Math.max(2, f.spec[i] * 100) + '%';
      $('arFill').style.width = Math.round(f.arousal * 100) + '%';
      $('brFill').style.width = Math.round(f.brightness * 100) + '%';
      const db = engine.running ? f.inputDb : -100;
      for (const el of dbFills) {
        el.style.width = Math.max(0, Math.min(100, (db + 60) / 60 * 100)) + '%';
        el.classList.toggle('clip', db > -1);
      }
      $('oDb').textContent = engine.running ? (db > -99 ? db.toFixed(0) + ' dB' : '–') : 'aus';
      if (lastLocked !== f.bpmLocked) { lastLocked = f.bpmLocked; refresh(); }
      if (s.org && now - lastOrgUi > 250) { lastOrgUi = now; orgUi(); }
      const st = s.strobe;
      sb.classList.toggle('on', st.active);
      sb.classList.toggle('cool', st.cooldown > 0);
      $('strobeInfo').textContent = st.active ? 'noch ' + st.left.toFixed(1) + ' s' : st.cooldown > 0 ? 'Pause ' + st.cooldown.toFixed(1) + ' s' : 'halten';
      if (!solo) {
        const alive = now - outAliveAt < 2500;
        $('outState').textContent = alive ? 'Ausgabe läuft · ' + outFps + ' fps' : 'Vorschau';
        $('outState').classList.toggle('ok', alive);
        // GPU dem Ausgabefenster ueberlassen
        if (renderer) renderer.maxFps = alive && !pvFull ? 12 : 0;
      }
      requestAnimationFrame(ui);
    }
    requestAnimationFrame(ui);

    // Debug-/Testzugriff
    SV.app = { engine, state: s, strobe, renderer, deck, addClips, org, getView: () => view };
  }

  if (view === 'output') runOutput();
  else if (view === 'dashboard') runController(false);
  else if (view === 'solo') runController(true);
  else $('landing').classList.remove('hidden');
})();
