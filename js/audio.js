/**
 * Operador CR: Centro de Mando
 * Audio Service - Lote 2
 * Sintetizador 100% Web Audio API (timbre, PTT + Roger Beep, alerta crítica, compra, sirena suave, mute/volumen) + ganchos de voz.
 */
(function () {
  'use strict';

  let audioCtx = null;
  let masterGain = null;
  let muted = false;
  let volume = 0.7;

  function getAudioContext() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      audioCtx = new AudioContextClass();
      masterGain = audioCtx.createGain();
      masterGain.gain.setValueAtTime(muted ? 0 : volume, audioCtx.currentTime);
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function ensureInit() {
    const ctx = getAudioContext();
    return ctx;
  }

  function setMuted(nextMuted) {
    muted = !!nextMuted;
    if (masterGain && audioCtx) {
      masterGain.gain.setValueAtTime(muted ? 0 : volume, audioCtx.currentTime);
    }
    updateAudioButtonUi();
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  function setVolume(v) {
    volume = Math.max(0, Math.min(1, Number(v) || 0));
    if (masterGain && audioCtx && !muted) {
      masterGain.gain.setValueAtTime(volume, audioCtx.currentTime);
    }
  }

  function updateAudioButtonUi() {
    const iconOn = document.getElementById('audio-icon-on');
    const iconOff = document.getElementById('audio-icon-off');
    const btn = document.getElementById('audio-toggle-btn');
    if (iconOn && iconOff) {
      iconOn.style.display = muted ? 'none' : 'block';
      iconOff.style.display = muted ? 'block' : 'none';
    }
    if (btn) {
      btn.setAttribute('aria-label', muted ? 'Activar audio' : 'Silenciar audio');
      btn.title = muted ? 'Audio desactivado' : 'Audio activado';
    }
  }

  // Sintetizador: Timbre de llamada entrante (beep teléfono analógico)
  function playCallRing() {
    const ctx = ensureInit();
    if (!ctx || muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.setValueAtTime(480, now + 0.1);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.05);
    gain.gain.setValueAtTime(0.2, now + 0.25);
    gain.gain.linearRampToValueAtTime(0, now + 0.35);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + 0.38);
  }

  // PTT + Roger Beep (tono de radio policial)
  function playRadioBeep(type = 'start') {
    const ctx = ensureInit();
    if (!ctx || muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    if (type === 'start') {
      osc.frequency.setValueAtTime(1800, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    } else {
      // Roger beep doble
      osc.frequency.setValueAtTime(1200, now);
      osc.frequency.setValueAtTime(1600, now + 0.06);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  // Alerta crítica (emergencia alta / fallo)
  function playCriticalAlert() {
    const ctx = ensureInit();
    if (!ctx || muted) return;

    const now = ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + (i * 0.22);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.linearRampToValueAtTime(650, t + 0.18);

      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(t);
      osc.stop(t + 0.21);
    }
  }

  // Sonido de compra / éxito
  function playPurchaseSound() {
    const ctx = ensureInit();
    if (!ctx || muted) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, idx) => {
      const t = now + (idx * 0.08);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(gain);
      gain.connect(masterGain);

      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  // Sirena suave de patrulla/unidad en código
  function playSiren() {
    const ctx = ensureInit();
    if (!ctx || muted) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.linearRampToValueAtTime(950, now + 0.3);
    osc.frequency.linearRampToValueAtTime(600, now + 0.6);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.65);

    osc.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + 0.68);
  }

  // Gancho opcional para reproducir clip de voz por URL
  async function playVoiceClip(url) {
    if (!url || muted) return;
    try {
      const audio = new Audio(url);
      audio.volume = volume;
      await audio.play();
    } catch (_) {
      // Si el navegador bloquea autoplay o el archivo no existe, no interrumpir el flujo.
    }
  }

  // Vincular botón de audio en la UI si existe
  function setupAudioToggle() {
    const btn = document.getElementById('audio-toggle-btn');
    if (btn) {
      btn.addEventListener('click', () => {
        toggleMute();
        playRadioBeep(muted ? 'start' : 'end');
      });
      updateAudioButtonUi();
    }
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', setupAudioToggle);
    } else {
      setupAudioToggle();
    }
  }

  const audioService = {
    setMuted,
    toggleMute,
    setVolume,
    playCallRing,
    playRadioBeep,
    playCriticalAlert,
    playPurchaseSound,
    playSiren,
    playVoiceClip
  };

  window.OperadorCR = window.OperadorCR || {};
  window.OperadorCR.audio = audioService;

  export { audioService };
  export default audioService;
})();
