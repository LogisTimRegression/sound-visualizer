/* Leistungsstufe: erkennt Tablets und Handys und passt Raster, Aufloesung und Rechenschritte an (Werte: theme.js `perf`).
   Stirbt die Seite beim Start (Safari beendet sie bei zu viel Last), startet sie beim naechsten Mal eine Stufe leichter.
   Muss nach theme.js und vor renderer.js/organism.js geladen werden. */
window.SV = window.SV || {};

SV.perf = (function () {
  const P = SV.theme.perf, TIERS = ['full', 'lite', 'mini'];
  const params = new URLSearchParams(location.search);
  const KEY = 'sv-perf', BOOT = 'sv-boot-' + (params.get('view') || 'start');
  const FLOOR = 'sv-perf-floor', WEEK = 7 * 864e5;
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* privat */ } };

  // iPad meldet sich seit iPadOS 13 als Mac, hat aber einen Touchscreen
  const ua = navigator.userAgent;
  const mobile = /iPad|iPhone|iPod|Android/.test(ua) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);

  // Wahl: ?perf=... vor gespeicherter Wahl vor Automatik
  const asked = params.get('perf');
  if (TIERS.includes(asked) || asked === 'auto') { set(FLOOR, null); set(KEY, asked === 'auto' ? null : asked); }
  const saved = TIERS.includes(get(KEY)) ? get(KEY) : null;
  const choice = saved || 'auto';

  // Der letzte Start wurde nie fertig und nie ordentlich verlassen: eine Stufe leichter
  const crashed = !!params.get('view') && get(BOOT) !== null;
  const floorOf = () => { const [i, t] = (get(FLOOR) || '').split('|').map(Number); return Date.now() - t < WEEK ? i || 0 : 0; };
  const lower = i => set(FLOOR, Math.min(TIERS.length - 1, i) + '|' + Date.now());   // gilt eine Woche oder bis zur eigenen Wahl
  if (crashed) lower(TIERS.indexOf(get(BOOT)) + 1);
  let tier = choice === 'auto' ? (mobile ? 'lite' : 'full') : choice;
  if (choice === 'auto') tier = TIERS[Math.max(TIERS.indexOf(tier), floorOf())];
  if (params.get('view')) {
    set(BOOT, tier);
    addEventListener('pagehide', () => set(BOOT, null));
    document.addEventListener('visibilitychange', () => { if (document.hidden) set(BOOT, null); });
  }

  // Werte der Stufe ueber das Theme legen (verschachtelte Objekte zusammenfuehren)
  const merge = (a, b) => { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) merge(a[k] = a[k] || {}, b[k]); else a[k] = b[k]; } };
  if (P[tier].theme) merge(SV.theme, P[tier].theme);

  return {
    tier, choice, mobile, crashed, precompile: !!P[tier].precompile,
    choose(c) { set(KEY, c === 'auto' ? null : c); set(FLOOR, null); set(BOOT, null); location.reload(); },
    down() { lower(TIERS.indexOf(tier) + 1); },   // Geraet hat die Grafik angehalten: naechster Start leichter
    done() { set(BOOT, null); }      // Start ueberstanden
  };
})();
