let seed = 20261223;

/** The same numbers in every game, for textures and anything else that should always look alike. */
export const seededRandom = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/** Seeded, like seededRandom. */
export const randomBetween = (min: number, max: number) => min + seededRandom() * (max - min);

/** Different in every game. */
export const pickRandom = <T>(options: readonly T[]) => options[(Math.random() * options.length) | 0];
