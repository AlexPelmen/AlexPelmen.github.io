'use strict';

// Сухие удары защёлки, скольжение магазина и глухой стук корпуса.
function makeReloadSounds(render, burst, noise) {
  function mechanism(duration, contacts, slide) {
    let high = 0, mid = 0, low = 0, bass = 0;
    return render(duration, t => {
      const n = noise();
      high += .34 * (n - high);
      mid += .13 * (n - mid);
      low += .043 * (n - low);
      bass += .014 * (n - bass);
      const friction = (high - low) * slide * Math.sin(Math.PI * t / duration) ** 2;
      let value = friction;
      for (const [at, level, weight] of contacts) {
        const snap = (2.8 * (high - mid) + .55 * (n - high)) * burst(t, at, .0028);
        const clack = 5.8 * (mid - low) * (burst(t, at + .0007, .007) + .45 * burst(t, at + .004, .006));
        const thud = 9.5 * (low - bass) * weight * burst(t, at + .0013, .017);
        value += level * (snap + clack + thud);
      }
      return Math.tanh(value * .84);
    });
  }

  return {
    reloadRattle: mechanism(.18, [[0, .46, .55], [.036, .35, .8], [.082, .42, .65], [.118, .22, .6]], .20),
    reloadRemove: mechanism(.18, [[.004, .91, .65], [.067, .53, 1.05], [.085, .34, .7]], .55),
    reloadInsert: mechanism(.17, [[.008, .42, .7], [.046, 1.17, 1.45], [.059, .46, .85]], .32),
  };
}
