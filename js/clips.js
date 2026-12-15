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
      this.rateT = 0;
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
        this.clips.push({ key, name: file.name.replace(/\.[^.]+$/, ''), file, url: URL.createObjectURL(file), video: null, tex: null });
        n++;
      }
      if (n) this._changed();
      return n;
    }

    remove(key) {
      const i = this.clips.findIndex(c => c.key === key);
      if (i < 0) return;
      const c = this.clips[i];
      this._release(c);
      URL.revokeObjectURL(c.url);
      this.clips.splice(i, 1);
      if (this.cur === c) this.cur = null;
      if (this.prev === c) { this.prev = null; this.mix = 0; }
      this._changed();
    }

    files() { return this.clips.map(c => c.file); }
    get(key) { return this.clips.find(c => c.key === key) || null; }

    _video(c) {
      if (c.video) return c.video;
      const v = document.createElement('video');
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      v.preload = 'auto';
      v.addEventListener('error', () => this._failed(c));
      v.addEventListener('loadedmetadata', () => { if (!v.videoWidth) this._failed(c); });
      v.src = c.url;
      v.play().catch(() => {});
      c.video = v;
      c.fresh = true;
      if ('requestVideoFrameCallback' in v) {
        const onFrame = () => { c.fresh = true; if (c.video === v) v.requestVideoFrameCallback(onFrame); };
        v.requestVideoFrameCallback(onFrame);
        c.rvfc = true;
      }
      return v;
    }

    _release(c) {
      if (!c || !c.video) return;
      c.video.pause();
      c.video.removeAttribute('src');
      c.video.load();
      c.video = null;
      c.dropTex = true; // Renderer gibt die Textur frei
    }

    /* Pro Frame: gewuenschten Clip aus dem Zustand uebernehmen, Ueberblendung, Abspieltempo.
       need = ein Clip-Modus ist gerade sichtbar (sonst wird pausiert, spart Dekodierung). */
    update(s, f, dt, need) {
      const C = SV.theme.clips;
      let want = s.clipKey ? this.get(s.clipKey) : null;
      if (!want && this.clips.length) want = this.cur || this.clips[0];
      if (want && want !== this.cur) {
        if (this.prev && this.prev !== want) this._release(this.prev);
        this.prev = this.cur;
        this.cur = want;
        this.mix = this.prev ? 1 : 0;
        // Dauer: Regler, je nach Zufall mal kuerzer, mal laenger
        const ch = s.chaos == null ? 0.4 : s.chaos;
        let g = 0; for (let i = 0; i < 4; i++) g += Math.random();
        this.fadeDur = (s.clipFadeSec || C.fadeSec || 4) * Math.exp((g - 2) / 0.58 * ch * 0.5);
      }
      if (this.mix > 0) {
        this.mix = Math.max(0, this.mix - dt / (this.fadeDur || C.fadeSec || 4));
        if (this.mix === 0 && this.prev) { this._release(this.prev); this.prev = null; }
      }
      for (const c of [this.cur, this.prev]) {
        if (!c) continue;
        const v = this._video(c);
        if (need && v.paused) v.play().catch(() => {});
        else if (!need && !v.paused) v.pause();
      }
      // Abspieltempo: Grundtempo, optional leicht von der Energie der Musik gezogen (nur alle 0,5 s, ruckelt sonst)
      this.rateT += dt;
      if (this.rateT > 0.5 && this.cur && this.cur.video) {
        this.rateT = 0;
        let r = s.clipSpeed || 1;
        if (s.clipReact && f && f.active && !f.silent) r *= C.rateMin + (C.rateMax - C.rateMin) * Math.min(1, f.arousal || 0);
        r = Math.round(r * 20) / 20;
        for (const c of [this.cur, this.prev]) if (c && c.video && Math.abs(c.video.playbackRate - r) > 0.01) c.video.playbackRate = r;
      }
    }

    /* Ausgabe fuer den Renderer: bis zu zwei Clips mit Gewicht */
    slots() {
      const ok = c => c && c.video && c.video.readyState >= 2 && c.video.videoWidth > 0;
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
