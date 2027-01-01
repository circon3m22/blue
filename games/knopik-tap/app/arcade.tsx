import { useEffect, useRef, useState } from "react";
import { GlassButton } from "../components/liquid-glass/glass-button";
import { drinks, makePattern, prize, pulseDuration, type Flavor } from "./arcade-rules";

type Round = { flavor: Flavor; pattern: number[]; deadline: number };
type Props = {
  balance: number;
  wins: number;
  pay: (cost: number) => boolean;
  award: (coins: number, won: boolean) => void;
  close: () => void;
};

export function Arcade({ balance, wins, pay, award, close }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [flash, setFlash] = useState<number | null>(null);
  const [hits, setHits] = useState(0);
  const [result, setResult] = useState("");
  const settled = useRef(true);
  const score = useRef(0);

  useEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    return () => panel.close();
  }, []);

  function handleStart(flavor: Flavor, now: number) {
    if (!settled.current || !pay(drinks[flavor].price)) return;
    settled.current = false;
    score.current = 0;
    setHits(0);
    setFlash(flavor === "berry" ? -1 : null);
    setRound({ flavor, pattern: makePattern(flavor), deadline: now + pulseDuration });
  }

  function finish(reason: string) {
    if (!round || settled.current) return;
    settled.current = true;
    const coins = prize(round.flavor, score.current);
    if (coins) award(coins, score.current === round.pattern.length);
    setResult(reason + " · " + score.current + "/" + round.pattern.length + " · +" + coins + " монет");
    setRound(null);
  }

  const expire = useRef(() => {});
  useEffect(() => { expire.current = () => finish("Время вышло"); });
  useEffect(() => {
    if (!round) return;
    if (round.flavor === "mint") {
      const timer = setTimeout(() => expire.current(), Math.max(0, round.deadline - performance.now()));
      return () => clearTimeout(timer);
    }
    const timers = round.pattern.flatMap((cell, index) => [
      setTimeout(() => setFlash(cell), 450 + index * 700),
      setTimeout(() => setFlash(-1), 960 + index * 700),
    ]);
    timers.push(setTimeout(() => setFlash(null), 450 + round.pattern.length * 700));
    return () => timers.forEach(clearTimeout);
  }, [round]);

  function handlePress(cell: number, now: number) {
    if (!round || settled.current || flash !== null) return;
    if (round.flavor === "mint" && now >= round.deadline) return finish("Время вышло");
    if (cell !== round.pattern[score.current]) return finish("Промах");
    setHits(++score.current);
    if (score.current === round.pattern.length) finish("Победа!");
  }

  const target = round?.flavor === "mint" ? round.pattern[hits] : flash;
  return <dialog ref={dialog} className="arcade" aria-labelledby="arcade-title" onCancel={close}>
    <header>
      <div><small>КНОПИК ✦ {balance.toLocaleString("ru-RU")} KC · Побед {wins}</small>
        <h2 id="arcade-title">{round ? drinks[round.flavor].game : "Игровой бар"}</h2></div>
      <button aria-label="Закрыть" onClick={close}>×</button>
    </header>
    {round ? <>
      <p>{flash !== null ? "Запоминай…" : round.flavor === "mint" ? "Лови огоньки!" : "Твой ход"} · {hits}/{round.pattern.length}</p>
      {round.flavor === "mint" && <div className="countdown" style={{animationDuration: pulseDuration + "ms"}} />}
      <div className="pads">{Array.from({ length: 9 }, (_, i) =>
        <button key={i} disabled={flash !== null} className={target === i ? "lit" : ""} onClick={() => handlePress(i, performance.now())}>{target === i ? "✦" : i+1}</button>)}</div>
      <small>При выходе стоимость напитка не возвращается.</small>
    </> : <>
      {result && <output>{result}</output>}
      {(["mint","berry"] as const).map(key => {
        const drink = drinks[key];
        return <article key={key} className={key}>
          <div className="soda" aria-hidden="true">✦</div>
          <small>{drink.name}</small><h3>{drink.game}</h3>
          <p>{drink.hint}</p>
          <GlassButton surface="liquid" material="tinted" disabled={balance < drink.price} onClick={() => handleStart(key, performance.now())}>Играть за {drink.price} KC</GlassButton>
          <b>Приз {drink.reward} KC</b>
        </article>;
      })}
      <small>Напиток запускает один раунд. Если до победы не хватило одного или двух попаданий, вернём половину цены.</small>
    </>}
  </dialog>;
}
