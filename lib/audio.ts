import type { Options } from "@/types/store";
export function soundscape() {
  let context: AudioContext | undefined,
    last = 0,
    note = 0;
  function play(
    settings: Options,
    hz: number,
    seconds = 0.1,
    pan = 0,
    gain = 0.15,
    music = false,
    type: OscillatorType = "sine",
  ) {
    const volume = settings.volume * (music ? settings.music : settings.effects);
    if (!volume || !window.AudioContext) return;
    const ctx = (context ??= new AudioContext());
    const tone = ctx.createOscillator(),
      env = ctx.createGain(),
      position = ctx.createStereoPanner();
    tone.frequency.value = hz;
    tone.type = type;
    position.pan.value = Math.max(-1, Math.min(1, pan));
    env.gain.setValueAtTime(0.0001, ctx.currentTime);
    env.gain.linearRampToValueAtTime(gain * volume, ctx.currentTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.00001, ctx.currentTime + seconds);
    tone.connect(env).connect(position).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + seconds);
  }
  return {
    play,
    rustle(settings: Options, seconds: number) {
      if (!context || !settings.volume) return;
      const buffer = context.createBuffer(
        1,
        Math.floor(context.sampleRate * seconds),
        context.sampleRate,
      );
      const pcm = buffer.getChannelData(0);
      for (let i = 0; i < pcm.length; i++)
        pcm[i] = (Math.random() - 0.5) * Math.sin(i * 0.002) * 0.09 * settings.volume * settings.effects;
      const src = context.createBufferSource();
      src.buffer = buffer;
      src.connect(context.destination);
      src.start();
    },
    ambient(settings: Options, now: number, dx: number, dist: number) {
      if (now < last + 0.62) return;
      last = now;
      play(settings, [330, 392, 494, 587, 440, 392, 330, 294][note++ % 8], 1.2, 0, 0.059, true);
      if (dist < 5) play(settings, 81, 0.95, dx / 4, 0.16 / (1 + dist), false, "triangle");
    },
    close() {
      void context?.close();
    },
  };
}
