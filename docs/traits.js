// What makes a bot weaker or stronger. The host can set each trait; levels 1 to 5 are presets.
// At its highest value, every trait but style is as strong as the bot can be.
export const TRAITS = [
  // id, lowest, highest, step, then the value at each level
  ['straight', 0, 100, 5, [90, 95, 100, 100, 100]], // chance to notice a straight line
  ['diagonal', 0, 100, 5, [25, 45, 70, 90, 100]], // and one from corner to corner of the cube
  ['alert', 0, 100, 5, [35, 55, 70, 85, 100]], // how much of the rest is noticed once a line is one piece from done
  ['ahead', 1, 8, 1, [1, 2, 3, 4, 8]], // moves looked ahead; 8 is as many as time allows
  ['attack', 0, 8, 1, [0, 0, 2, 5, 8]], // length of forced attacks it can plan; 8 is as long as time allows
  ['precise', 0, 10, 1, [1, 4, 7, 9, 10]], // how close to its best move it plays
  ['swap', 0, 100, 5, [20, 40, 75, 100, 100]], // sense for the swap rule
  ['style', 0, 100, 5, [50, 50, 50, 50, 0]], // how far it leans to attacking or blocking; which one differs per bot
].map(([id, min, max, step, levels]) => ({ id, min, max, step, levels }));

export const preset = level => Object.fromEntries(TRAITS.map(x => [x.id, x.levels[level - 1]]));
// The level these values belong to, or 0 when they are custom.
export const levelOf = traits => [1, 2, 3, 4, 5].find(n => TRAITS.every(x => x.levels[n - 1] === traits[x.id])) ?? 0;
export const validTrait = (id, v) => TRAITS.some(x => x.id === id && Number.isInteger(v) && v >= x.min && v <= x.max && v % x.step === 0);
