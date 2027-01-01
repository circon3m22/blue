export const drinks = {
  mint: { name: "Мятный лёд", price: 20, game: "Поймай косточку", hint: "Нажми на косточку 8 раз за 10 секунд. После каждого попадания она меняет место.", steps: 8, reward: 45 },
  berry: { name: "Черничный шейк", price: 30, game: "По порядку", hint: "Нажимай числа от 1 до 9 по возрастанию. У тебя 12 секунд.", steps: 9, reward: 65 },
} as const;
export type Flavor = keyof typeof drinks;
export const duration = {mint: 10000, berry: 12000};

export function makePattern(flavor: Flavor, random = Math.random) {
  const pattern: number[] = [];
  if (flavor === "berry") {
    const cells = Array.from({length:9}, (_,i) => i);
    while (cells.length) pattern.push(...cells.splice(Math.floor(random()*cells.length),1));
    return pattern;
  }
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
