'use strict';

// Mono samples are rendered once, then shared by all sources.
function makeSoundBank(ctx) {
  const hz = 32000, tau = Math.PI * 2;
  const { sin, exp, tanh, min, max } = Math;
  let seed = 19351;
  function noise() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  }

  function render(duration, sample) {
    const buf = ctx.createBuffer(1, Math.ceil(duration * hz), hz);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = sample(i / hz) * min(1, i / 12, (data.length - 1 - i) / 320);
    }
    return buf;
  }

  function burst(t, start, decay) {
    const x = t - start;
    return x < 0 ? 0 : min(1, x * 1800) * exp(-x / decay);
  }

  // Initial crack, low pressure wave, bolt and increasingly diffuse reflections.
  function shot(duration, bass, decay, snap, bolt, echoes) {
    let low = 0, mid = 0, phase = 0, air = 0;
    return render(duration, t => {
      const n = noise();
      mid += .32 * (n - mid);
      low += .042 * (mid - low);
      air += .008 * (low - air);
      const body = (low - air) * 11;
      const edge = n - mid;
      phase += tau / hz * (bass + 130 * exp(-t / .012) + 28 * exp(-t / .053));
      const punch = (sin(phase) + .36 * sin(phase * 2.04) + .16 * sin(phase * 3.2));
      let v = punch * 1.18 * exp(-t / decay);
      v += (body * .91 + mid * 1.3) * exp(-t / (decay * 1.4));
      v += (edge * snap + mid * 2.4) * exp(-t / .018);
      v += (edge + sin(tau * 1640 * t) * .38) *
        (.48 * burst(t, bolt, .009) + .34 * burst(t, bolt + .025, .006));
      for (let i = 0; i < echoes.length; i++) {
        const at = echoes[i][0], age = t - at;
        if (age <= 0) continue;
        const level = echoes[i][1] * min(1, age / (.001 + at * .12));
        v += level * ((body + mid) * exp(-age / (decay * .74)) + edge * exp(-age / .013));
      }
      return tanh(v * .85);
    });
  }

  function impact() {
    const modes = [[412, .58, .028], [807, .42, .052], [1361, .42, .094], [1375, .19, .09],
      [2374, .45, .082], [3462, .28, .056], [5090, .23, .052], [6337, .14, .026]];
    return render(.43, t => {
      let v = noise() * (1.7 * exp(-t / .009) + .42 * burst(t, .025, .018));
      for (let i = 0; i < modes.length; i++) {
        const m = modes[i];
        v += m[1] * sin(tau * m[0] * t) * exp(-t / m[2]);
      }
      const whine = tau * (1730 * t + 122 * (1 - exp(-t / .085)));
      v += .21 * sin(whine + 1.15 * sin(293 * t)) * burst(t, .022, .074);
      return tanh(v);
    });
  }

  function bodyHit() {
    let mid = 0, low = 0, thud = 0, wet = 0;
    return render(.30, t => {
      const n = noise();
      mid += .38 * (n - mid);
      low += .061 * (mid - low);
      thud += tau / hz * (61 + 135 * exp(-t / .017));
      wet += tau / hz * (390 + 310 * sin(190 * t) + n * 350);
      const slap = (.7 * n + 2.3 * mid) * exp(-t / .009);
      const weight = (1.3 * sin(thud) + 5.2 * low) * burst(t, .004, .052);
      const smack = burst(t, .012, .014) + .81 * burst(t, .035, .021) + .50 * burst(t, .068, .024);
      return tanh(slap + weight + smack * (2.1 * mid + .93 * sin(wet)));
    });
  }

  function energyHit() {
    let low = 0, phase = 0, arc = 0;
    return render(.39, t => {
      const n = noise();
      low += .125 * (n - low);
      phase += tau / hz * (174 + 1830 * exp(-t / .032));
      if (n > .966) arc = 1;
      arc *= .956;
      const zap = sin(phase + 2.4 * sin(phase * 1.53)) * exp(-t / .064);
      const crack = (n - low) * (1.8 * exp(-t / .012) + 1.6 * arc * exp(-t / .107));
      const shock = (4 * low + sin(tau * (76 * t + 1.3 * (1 - exp(-t / .02))))) * exp(-t / .071);
      return tanh(.87 * zap + crack + shock);
    });
  }

  function flyby() {
    let phase = 0, air = 0, rumble = 0;
    return render(.34, t => {
      const n = noise(), x = (t - .054) / .037;
      const shift = 1 / (1 + exp(x * 2));
      air += (.14 + .36 * shift) * (n - air);
      rumble += .058 * (air - rumble);
      phase += tau / hz * (480 + 1110 * shift + n * 125);
      const whistle = sin(phase + .34 * sin(phase * 2.08));
      const wind = 1.8 * (air - rumble) + 3.2 * rumble;
      return tanh((wind + .49 * whistle) / (1 + x * x * (t < .054 ? 1.9 : .39)));
    });
  }

  function servo(reverse) {
    let motor = 0, squeak = 0, hiss = 0;
    return render(.30, t => {
      const x = t / .30, env = sin(Math.PI * x);
      const ramp = reverse ? 1 - x : x;
      const n = noise();
      hiss += .22 * (n - hiss);
      motor += tau / hz * (90 + 102 * ramp + 70 * env + 3 * sin(146 * t));
      squeak += tau / hz * (1330 + ramp * 490 + 49 * sin(180 * t) + n * 82);
      const gears = sin(motor * 3 + .8 * sin(motor)) + .58 * sin(motor * 6.03);
      const friction = sin(squeak) * burst(t, reverse ? .18 : .054, .05);
      const clack = (n + 2 * hiss + sin(1020 * t)) * burst(t, .261, .012);
      return tanh(env * (.59 * gears + .51 * sin(motor) + 1.18 * hiss) + .49 * friction + .74 * clack);
    });
  }

  function modem() {
    const digits = [[770, 1336], [852, 1209], [697, 1477], [941, 1336]];
    let phase = 0, line = 0, hum = 0, spark = 0;
    return render(3.2, t => {
      const n = noise();
      line += .48 * (n - line);
      hum += .085 * (line - hum);
      // Dial tones, answer carrier, alternating data tones and line noise.
      let v = 0;
      if (t < .56) {
        const [a, b] = digits[Math.floor(t / .14)];
        const x = t % .14;
        v = .37 * (sin(tau * a * t) + sin(tau * b * t)) * max(0, min(1, x * 160, (.102 - x) * 140));
      } else if (t < .97) {
        v = .51 * sin(tau * 2100 * t) * (.85 + .15 * sin(tau * 15 * t)) *
          min(1, (t - .56) * 100, (.97 - t) * 60);
      } else {
        const bit = (Math.floor(t * (t < 1.57 ? 87 : 1200)) * 173) % 257;
        phase += tau / hz * (bit < 113 ? 1070 : bit < 190 ? 1270 : 2225);
        const data = t < 1.57 ? .49 * sin(phase) : .21 * sin(phase) + .87 * (line - hum);
        v = data * min(1, (t - .97) * 80, (3.2 - t) * 3) * (.76 + .24 * sin(33 * t));
      }
      if (n > .979) spark = 1;
      spark *= .976;
      const arcs = burst(t, .25, .048) + burst(t, .89, .115) + burst(t, 1.48, .135)
        + burst(t, 2.07, .065) + burst(t, 2.64, .22);
      return tanh(v + arcs * (2.1 * spark * n + .29 * sin(tau * 100 * t)));
    });
  }

  function footstep(duration, heelPitch, grit, reflection) {
    let low = 0, mid = 0, phase = 0;
    return render(duration, t => {
      const n = noise();
      mid += .23 * (n - mid);
      low += .061 * (mid - low);
      phase += tau / hz * (heelPitch + 92 * exp(-t / .011));
      const heel = (sin(phase) * .55 + low * 4.3 + mid * grit) * burst(t, 0, .027);
      const sole = (mid * 1.65 + n * .23) * burst(t, .031, .024);
      const tail = (low * 2.4 + mid * .72) * reflection *
        (burst(t, .052, .043) + .43 * burst(t, .081, .049));
      return tanh(heel + sole + tail);
    });
  }

  function clap() {
    let high = 0, mid = 0, low = 0;
    return render(.11, t => {
      const n = noise();
      high += .48 * (n - high);
      mid += .18 * (n - mid);
      low += .055 * (n - low);
      const snap = (3.4 * (high - mid) + 1.2 * (n - high)) * burst(t, 0, .0035);
      const palm = 3.9 * (mid - low) * (burst(t, .0009, .007) + .48 * burst(t, .0037, .008));
      const reflections = (high - low) * (.3 * burst(t, .018, .012) + .18 * burst(t, .033, .016));
      return tanh(snap + palm + reflections);
    });
  }

  // Толпа роботов. Голоса вступают вразнобой, меняют высоту и затихают вместе.
  function cheer() {
    const voices = Array.from({ length: 16 }, (_, i) => ({
      start: .04 + i * .056, length: .68 + .27 * noise() + (i % 3) * .21,
      pitch: 235 + 92 * noise(), phase: 0, vibrato: 28 + 9 * noise(),
    }));
    let air = 0, low = 0;
    return render(APPLAUSE_DURATION, t => {
      const n = noise();
      air += .34 * (n - air);
      low += .05 * (air - low);
      let value = .68 * (air - low);
      for (const voice of voices) {
        const x = (t - voice.start) / voice.length;
        if (x < 0 || x >= 1) continue;
        const sweep = sin(Math.PI * x ** .62);
        const f = voice.pitch * (.88 + .99 * sweep + .035 * sin(voice.vibrato * t));
        voice.phase += tau * f / hz;
        const p = voice.phase;
        const vowel = sin(p) + .6 * sin(2 * p) + .25 * sin(3 * p) + .12 * sin(6 * p);
        value += vowel * .15 * min(1, x * 12, (1 - x) * 4) * (.8 + .2 * n);
      }
      return tanh(value) * min(1, t * 7, (APPLAUSE_DURATION - t) * 3);
    });
  }

  function finisherImpact() {
    let mid = 0, bassPhase = 0, knockPhase = 0;
    return render(.34, t => {
      const n = noise();
      mid += .24 * (n - mid);
      bassPhase += tau / hz * (53 + 94 * exp(-t / .025));
      knockPhase += tau / hz * (265 + 85 * exp(-t / .014));
      const bass = 1.6 * sin(bassPhase) * exp(-t / .085);
      const knock = (sin(knockPhase) + .65 * sin(knockPhase * 1.65) +
        .3 * sin(knockPhase * 2.88)) * exp(-t / .06);
      const attack = (.85 * n + 1.8 * mid) * exp(-t / .012);
      return tanh(1.2 * (bass + knock + attack));
    });
  }

  return {
    rifle: shot(.31, 74, .049, 1.75, .066, [[.031, .44], [.072, .21]]),
    shotgun: shot(.61, 49, .104, 1.35, .218, [[.012, .94], [.047, .53], [.128, .36]]),
    sniper: shot(.89, 57, .086, 2.8, .318, [[.09, .54], [.194, .32], [.331, .18], [.48, .09]]),
    impact: impact(), forward: servo(false), reverse: servo(true), modem: modem(),
    bodyHit: bodyHit(), energyHit: energyHit(), flyby: flyby(),
    pistol: shot(.22, 105, .035, 1.9, .044, [[.028, .32], [.061, .12]]),
    tileStep: footstep(.17, 91, .88, .37),
    shopStep: footstep(.25, 78, 1.4, .75),
    liftStep: footstep(.2, 119, .55, .54),
    clap: clap(), cheer: cheer(),
    finisher: finisherImpact(),
    ...makeReloadSounds(render, burst, noise),
  };
}
