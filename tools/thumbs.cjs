/* Erzeugt js/thumbs.js: ein kleines Standbild je Modus fuer die Kacheln im Steuerpult.
   Nur noetig, wenn ein Modus dazukommt oder anders aussieht. Braucht Playwright mit Chromium und einen lokalen Server:
   python3 -m http.server 8000 &  node tools/thumbs.cjs http://localhost:8000 */
const { chromium } = require('playwright');
const { writeFileSync } = require('fs');
const { join } = require('path');
const base = process.argv[2] || 'http://localhost:8000';
const W = 192, H = 108, STEPS = 90, PAGES = 3;
// Palette je Modus: hilft beim Wiedererkennen, im Betrieb kommt die Farbe aus der Musik
const PAL = { river: 'Ozean', nebula: 'Drift', cells: 'Neon', fibers: 'Abendrot', prism: 'Eis', rays: 'Glut', aurora: 'Wald', fog: 'Abendrot', oil: 'Neon',
  ink: 'Drift', lava: 'Glut', metamorph: 'Neon', space: 'Nacht', hyper: 'Neon', galaxy: 'Drift', reef: 'Abendrot', projector: 'Nacht', threads: 'Eis', glyphs: 'Ozean', dusk: 'Drift', biocyber: 'Wald', waves: 'Ozean',
  fields: 'Abendrot', foil: 'Drift', hopper: 'Nacht', pulse: 'Neon', shapes: 'Nacht', beams: 'Neon' };

(async () => {
  const b = await chromium.launch();
  const open = async () => {
    const p = await (await b.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block' })).newPage();
    p.on('pageerror', e => console.error(e.message));
    await p.goto(base + '/');
    return p;
  };
  const pages = await Promise.all(Array.from({ length: PAGES }, open));
  const todo = await pages[0].evaluate(() => SV.MODES.filter(m => m.kind !== 'clip' && SV.flags.modes[m.id]).map(m => m.id));
  const out = {};
  await Promise.all(pages.map(async p => {
    for (let id; (id = todo.shift());) {
      out[id] = await p.evaluate(async ({ id, pal, W, H, STEPS }) => {
        const c = document.createElement('canvas');
        c.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px`;
        document.body.appendChild(c);
        const s = Object.assign({}, SV.theme.defaults, { mode: id, autoPalette: false, palette: pal || 'Nacht', intensity: 1, particles: 0, evolve: 0, flashAmount: 0, clipCount: 0, strobe: { active: false }, styleP: SV.theme.styleNeutral });
        const f = { active: true, silent: false, level: 0.6, bass: 0.55, lowMid: 0.5, mid: 0.5, high: 0.45, spec: Array.from({ length: 16 }, (_, i) => 0.7 - i * 0.03),
          onsetCount: 0, beatCount: 0, beatPhase: 0, bpm: 120, bpmConf: 0.9, bpmLocked: false, arousal: 0.6, brightness: 0.5, inputDb: -12 };
        const r = new SV.Renderer(c, { pixelRatio: 1, preserve: true, getInput: () => ({ f, s }) });
        let t = performance.now();
        for (let i = 0; i < 400 && !r.booted; i++) { r.frame(t += 16); await new Promise(k => setTimeout(k, 25)); }
        for (let i = 0; i < STEPS; i++) { t += 60; const bt = i * 0.12; f.beatCount = Math.floor(bt); f.beatPhase = bt % 1; r.frame(t); }
        const url = c.toDataURL('image/jpeg', 0.72);
        r.gl.getExtension('WEBGL_lose_context').loseContext();
        c.remove();
        return r.booted ? url : null;
      }, { id, pal: PAL[id], W, H, STEPS });
      console.log(id, out[id] ? Math.round(out[id].length / 1024) + ' KB' : 'kein Bild');
    }
  }));
  await b.close();
  const ids = Object.keys(out).filter(k => out[k]).sort();
  writeFileSync(join(__dirname, '..', 'js', 'thumbs.js'), '/* Erzeugt mit tools/thumbs.cjs, nicht von Hand aendern. */\nwindow.SV = window.SV || {};\nSV.thumbs = {\n'
    + ids.map(k => `  ${k}: '${out[k]}'`).join(',\n') + '\n};\n');
})();
