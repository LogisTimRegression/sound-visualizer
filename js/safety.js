/* Strobe-Steuerung und Blitz-Begrenzung. Gilt fuer Steuerpult und Ausgabe. */
window.SV = window.SV || {};

(function () {
  /* Strobe-Taste: begrenzter Stoss, danach Zwangspause */
  class StrobeControl {
    constructor(limits) {
      this.L = limits;
      this.state = 'idle';
      this.until = 0;
      this.started = 0;
    }
    press(now) {
      this.update(now);
      if (this.state !== 'idle') return false;
      this.state = 'active';
      this.started = now;
      this.until = now + this.L.strobeBurstSec * 1000;
      return true;
    }
    release(now) {
      if (this.state !== 'active') return;
      const used = now - this.started;
      // Pause skaliert mit der Nutzungsdauer, mindestens 1,5 s
      this.state = 'cooldown';
      this.until = now + Math.min(this.L.strobeCooldownSec * 1000, Math.max(1500, used * 2));
    }
    update(now) {
      if (this.state === 'active' && now >= this.until) {
        this.state = 'cooldown';
        this.until = now + this.L.strobeCooldownSec * 1000;
      }
      if (this.state === 'cooldown' && now >= this.until) this.state = 'idle';
      return {
        active: this.state === 'active',
        cooldown: this.state === 'cooldown' ? (this.until - now) / 1000 : 0,
        left: this.state === 'active' ? (this.until - now) / 1000 : 0
      };
    }
  }

  /* Gleitendes 1-s-Fenster: hoechstens N Vollbild-Blitze pro Sekunde */
  class FlashGovernor {
    constructor(maxPerSec) {
      this.max = maxPerSec;
      this.t = [];
    }
    allow(now) {
      while (this.t.length && now - this.t[0] >= 1000) this.t.shift();
      if (this.t.length >= this.max) return false;
      this.t.push(now);
      return true;
    }
  }

  SV.StrobeControl = StrobeControl;
  SV.FlashGovernor = FlashGovernor;
})();
