export const drinks = {
  mint: { name: "Мятный лёд", price: 20, game: "Импульс", hint: "За 5 секунд поймай 8 огоньков. Промах завершает раунд.", steps: 8, reward: 45 },
  berry: { name: "Черничный шейк", price: 30, game: "Эхо", hint: "Запомни 6 вспышек и повтори их по порядку.", steps: 6, reward: 70 },
} as const;

export type Flavor = keyof typeof drinks;
export const pulseDuration = 5000;

export function makePattern(flavor: Flavor, random = Math.random) {
  const pattern: number[] = [];
  while (pattern.length < drinks[flavor].steps) {
    const last = pattern.at(-1);
    let next = Math.floor(random() * (last === undefined ? 9 : 8));
    if (last !== undefined && next >= last) next++;
    pattern.push(next);
  }
  return pattern;
}

export function prize(flavor: Flavor, hits: number) {
  const { steps, price, reward } = drinks[flavor];
  if (hits === steps) return reward;
  return hits >= steps - 2 ? price / 2 : 0;
}
