/* Eigene Videoclips als Bildquelle. Dateien bleiben lokal im Browser (kein Upload, volle Qualitaet).
   Jedes Fenster (Steuerpult-Vorschau, Ausgabe, Solo) hat ein eigenes ClipDeck mit eigenen <video>-Elementen. */
window.SV = window.SV || {};

(function () {
  const keyOf = f => f.name + '|' + f.size;

  class ClipDeck {
    constructor() {
      this.clips = [];          // { key, name, file, url, video, tex }
      this.cur = null;          // aktueller Clip
      this.prev = null;         // ausblendender Clip
      this.mix = 0;             // Anteil des ausblendenden Clips (1 -> 0)
      this.listeners = [];
      this.errListeners = [];
      this.rateT = 99;  // Abspieltempo gleich beim ersten Update setzen
    }

    onChange(fn) { this.listeners.push(fn); }
    onError(fn) { this.errListeners.push(fn); }
    _failed(c) {
      if (c.failed) return;
      c.failed = true;
      for (const fn of this.errListeners) fn(c);
    }
    _changed() { for (const fn of this.listeners) fn(this); }

    /* Dateien hinzufuegen (doppelte werden ignoriert). Gibt die Anzahl neuer Clips zurueck. */
    add(files) {
      let n = 0;
      for (const file of files) {
        if (!file || !(file.type || '').startsWith('video/') && !/\.(mp4|mov|m4v|webm|mkv)$/i.test(file.name)) continue;
        const key = keyOf(file);
        if (this.clips.some(c => c.key === key)) continue;
        this.clips.push({ key, name: file.name.replace(/\.[^.]+$/, ''), file, url: URL.createObjectURL(file) });
        n++;
      }
      if (n) this._changed();
      return n;
    }

    remove(key) {
      const i = this.clips.findIndex(c => c.key === key);
      if (i < 0) return;
      const c = this.clips[i];
      if (this.cur && this.cur.clip === c) { this._release(this.cur); this.cur = null; }
      if (this.prev && this.prev.clip === c) { this._release(this.prev); this.prev = null; this.mix = 0; }
      URL.revokeObjectURL(c.url);
      this.clips.splice(i, 1);
      this._changed();
    }

    files() { return this.clips.map(c => c.file); }
    get(key) { return this.clips.find(c => c.key === key) || null; }

    /* Eine Abspiel-Instanz: eigenes <video>. Derselbe Clip kann zweimal laufen (Ueberblendung am Schleifenende). */
    _instance(c) {
      const v = document.createElement('video');
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      v.preload = 'auto';
      const inst = { clip: c, video: v, fresh: true, rvfc: false };
      v.addEventListener('error', () => this._failed(c));
      v.addEventListener('loadedmetadata', () => { if (!v.videoWidth) this._failed(c); });
      v.src = c.url;
      v.play().catch(() => {});
      if ('requestVideoFrameCallback' in v) {
        const onFrame = () => { inst.fresh = true; if (inst.video === v) v.requestVideoFrameCallback(onFrame); };
        v.requestVideoFrameCallback(onFrame);
        inst.rvfc = true;
      }
      return inst;
    }

    _release(inst) {
      if (!inst || !inst.video) return;
      inst.video.pause();
      inst.video.removeAttribute('src');
      inst.video.load();
      inst.video = null;
    }

    _ready(i) { return !!(i && i.video && i.video.readyState >= 2 && i.video.videoWidth > 0); }

    _fadeTo(c, s, sec) {
      // Der neue Clip ist noch nicht bereit oder kaum zu sehen: altes Bild behalten, den wartenden verwerfen.
      // Sonst stuende kurz gar kein Bild bereit (schwarzer Blitz).
      if (this.prev && (this.mix > 0.5 || !this._ready(this.cur))) this._release(this.cur);
      else {
        if (this.prev) this._release(this.prev);
        this.prev = this.cur;
      }
      this.cur = this._instance(c);
      this.cur.video.playbackRate = this.rate || 1;
      this.mix = this.prev ? 1 : 0;
      // Dauer: Regler, je nach Zufall mal kuerzer, mal laenger
      const ch = s.chaos == null ? 0.4 : s.chaos;
      let g = 0; for (let i = 0; i < 4; i++) g += Math.random();
      this.fadeDur = sec * Math.exp((g - 2) / 0.58 * ch * 0.5);
    }

    /* Pro Frame: gewuenschten Clip aus dem Zustand uebernehmen, Ueberblendung, Abspieltempo.
       need = ein Clip-Modus ist gerade sichtbar (sonst wird pausiert, spart Dekodierung). */
    update(s, f, dt, need) {
      const C = SV.theme.clips;
      const fadeSec = s.clipFadeSec || C.fadeSec || 4;
      let want = s.clipKey ? this.get(s.clipKey) : null;
      if (!want && this.clips.length) want = (this.cur && this.cur.clip) || this.clips[0];
      if (want && (!this.cur || want !== this.cur.clip)) this._fadeTo(want, s, fadeSec);
      // Schleifenende: kein harter Sprung an den Anfang, sondern Ueberblendung in denselben Clip von vorn
      const cv = this.cur && this.cur.video;
      if (cv && this.mix === 0 && cv.duration > 2 && isFinite(cv.duration)) {
        const loopFade = Math.min(fadeSec, cv.duration * 0.35);
        const left = (cv.duration - cv.currentTime) / Math.max(0.1, cv.playbackRate || 1);
        if (left < loopFade) this._fadeTo(this.cur.clip, { chaos: 0 }, Math.max(0.5, left - 0.1));
      }
      // Ueberblendung startet erst, wenn der neue Clip ein Bild hat (bis dahin bleibt das alte stehen)
      if (this.mix > 0 && this._ready(this.cur)) {
        this.mix = Math.max(0, this.mix - dt / (this.fadeDur || fadeSec));
        if (this.mix === 0 && this.prev) { this._release(this.prev); this.prev = null; }
      }
      for (const i of [this.cur, this.prev]) {
        if (!i || !i.video) continue;
        if (need && i.video.paused) i.video.play().catch(() => {});
        else if (!need && !i.video.paused) i.video.pause();
      }
      // Abspieltempo: nur selten und nur bei deutlicher Aenderung setzen (jede Aenderung kann kurz haken)
      this.rateT += dt;
      if (this.rateT > 2) {
        this.rateT = 0;
        const own = this.cur && s.clipCfg && s.clipCfg[this.cur.clip.key];
        let r = (own && own.speed) || s.clipSpeed || 1;   // eigenes Tempo des Clips, sonst globaler Regler
        if (s.clipReact && f && f.active && !f.silent) r *= C.rateMin + (C.rateMax - C.rateMin) * Math.min(1, f.arousal || 0);
        r = Math.round(r * 20) / 20;
        if (Math.abs((this.rate || 1) - r) >= 0.05) {
          this.rate = r;
          for (const i of [this.cur, this.prev]) if (i && i.video) i.video.playbackRate = r;
        }
      }
    }

    /* Ausgabe fuer den Renderer: bis zu zwei Instanzen mit Gewicht */
    slots() {
      const ok = i => this._ready(i);
      // neuer Clip noch ohne Bild: das alte allein zeigen
      if (!ok(this.cur) && ok(this.prev)) return { cur: this.prev, prev: null, mix: 0 };
      return { cur: ok(this.cur) ? this.cur : null, prev: ok(this.prev) ? this.prev : null, mix: this.mix };
    }
  }

  /* Dateiauswahl und Drag-and-drop an einem Element */
  function attachDrop(el, onFiles) {
    const stop = e => { e.preventDefault(); e.stopPropagation(); };
    el.addEventListener('dragover', e => { stop(e); document.body.classList.add('dropping'); });
    el.addEventListener('dragleave', e => { if (e.target === el || !el.contains(e.relatedTarget)) document.body.classList.remove('dropping'); });
    el.addEventListener('drop', e => {
      stop(e);
      document.body.classList.remove('dropping');
      if (e.dataTransfer && e.dataTransfer.files) onFiles([...e.dataTransfer.files]);
    });
  }

  /* Clip-Ordner (Chrome/Edge am Rechner): Ordner einmal waehlen, der Browser merkt ihn sich (IndexedDB).
     Beim naechsten Start reicht ein Klick auf "verbinden", dann werden alle Videos daraus geladen. */
  const DB = 'sv-clips', STORE = 'kv';
  function idb(mode, fn) {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onerror = () => rej(r.error);
      r.onsuccess = () => {
        const tx = r.result.transaction(STORE, mode);
        const q = fn(tx.objectStore(STORE));
        tx.oncomplete = () => res(q && q.result);
        tx.onerror = () => rej(tx.error);
      };
    });
  }
  const VIDEO = /\.(mp4|mov|m4v|webm|mkv)$/i;
  const ClipFolder = {
    supported: () => 'showDirectoryPicker' in window && 'indexedDB' in window,
    async saved() { try { return await idb('readonly', st => st.get('dir')); } catch (e) { return null; } },
    async pick() {
      const h = await window.showDirectoryPicker({ id: 'sv-clips', mode: 'read', startIn: 'videos' });
      try { await idb('readwrite', st => st.put(h, 'dir')); } catch (e) { /* ohne Merken weiter */ }
      return h;
    },
    async permitted(h, ask) {
      const o = { mode: 'read' };
      if ((await h.queryPermission(o)) === 'granted') return true;
      return ask ? (await h.requestPermission(o)) === 'granted' : false;
    },
    async files(h) {
      const out = [];
      for await (const e of h.values()) if (e.kind === 'file' && VIDEO.test(e.name)) out.push(await e.getFile());
      out.sort((a, b) => a.name.localeCompare(b.name, 'de', { numeric: true }));
      return out;
    }
  };
  SV.ClipFolder = ClipFolder;

  SV.ClipDeck = ClipDeck;
  SV.clipKey = keyOf;
  SV.attachDrop = attachDrop;
})();
