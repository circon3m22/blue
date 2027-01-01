import { useEffect, useRef, useState, type ReactNode } from "react";
import { GlassButton } from "../components/liquid-glass/glass-button";
import { drinks, duration, makePattern, prize, type Flavor } from "./arcade-rules";

type Round = { flavor: Flavor; pattern: number[]; deadline: number; practice: boolean };
type Props = {
  balance: number;
  wins: number;
  pay: (cost: number) => boolean;
  award: (coins: number, won: boolean) => void;
  children: ReactNode;
};

function Bone() {
  return <svg viewBox="0 0 48 48" width="46" aria-hidden="true">
    <path fill="currentColor" d="M7 16a6 6 0 1 1 7-8l2 5 19 18 5 2a6 6 0 1 1-7 8 6 6 0 1 1-7-8L13 20a6 6 0 1 1-6-4Z"/>
  </svg>;
}

export function Arcade({ balance, wins, pay, award, children }: Props) {
  const [round, setRound] = useState<Round | null>(null);
  const [hits, setHits] = useState(0);
  const [result, setResult] = useState("");
  const [seconds, setSeconds] = useState(0);
  const settled = useRef(true);
  const score = useRef(0);

  function start(flavor: Flavor, practice: boolean, now: number) {
    if (!settled.current || (!practice && !pay(drinks[flavor].price))) return;
    settled.current = false;
    score.current = 0;
    setHits(0);
    setSeconds(duration[flavor]/1000);
    setRound({ flavor, practice, pattern: makePattern(flavor), deadline: now + duration[flavor] });
  }

  function finish() {
    if (!round || settled.current) return;
    settled.current = true;
    const won = score.current === round.pattern.length;
    const coins = round.practice ? 0 : prize(round.flavor, score.current);
    if (coins) award(coins, won);
    setResult([won ? "Победа!" : "Время вышло", score.current + "/" + round.pattern.length,
      round.practice ? "Тренировка" : "+" + coins + " монет"].join(" · "));
    setRound(null);
  }

  const expire = useRef(() => {});
  useEffect(() => { expire.current = finish; });
  useEffect(() => {
    if (!round) return;
    const timer = setInterval(() => {
      const left = round.deadline - performance.now();
      if (left <= 0) expire.current();
      else setSeconds(Math.ceil(left/1000));
    }, 100);
    return () => clearInterval(timer);
  }, [round]);

  function press(cell: number, now: number) {
    if (!round || settled.current) return;
    if (now >= round.deadline) return finish();
    if (cell !== round.pattern[score.current]) return;
    setHits(++score.current);
    if (score.current === round.pattern.length) finish();
  }

  if (round) {
    const chase = round.flavor === "mint";
    return <section className="arcade play-board">
      <small>{round.practice ? "Тренировка" : "На монеты"} · {hits} из {round.pattern.length}</small>
      <h2>{chase ? "Лови косточку!" : "Нажми " + (hits+1)} · {seconds} с</h2>
      <div className="countdown" style={{animationDuration:duration[round.flavor]+"ms"}} />
      <div className="pads">{Array.from({ length: 9 }, (_, i) => {
        const number = round.pattern.indexOf(i)+1;
        const lit = chase && round.pattern[hits] === i;
        return <button key={i} disabled={!chase && number <= hits} aria-label={chase ? lit ? "Косточка" : "Пусто" : String(number)}
          className={lit ? "lit" : ""} onClick={() => press(i, performance.now())}>
          {chase ? lit ? <Bone/> : "·" : number <= hits ? "✓" : number}
        </button>;
      })}</div>
      <p>{chase ? "Нажимай на косточку, пока не закончится время." : "Найди следующее число на поле."}</p>
      {!round.practice && <small>При выходе стоимость напитка не возвращается.</small>}
    </section>;
  }
  return <section className="arcade">
    <header><h2>Игры</h2><b>{balance.toLocaleString("ru-RU")} KC</b></header>
    <p>Побед в аркадах · {wins}</p>
    {result && <output>{result}</output>}
    {(["mint","berry"] as const).map(key => {
      const drink = drinks[key];
      return <article key={key} className={key}>
        <div className="soda" aria-hidden="true">{key==="mint"? <Bone/> : "123"}</div>
        <small>{drink.name} · Приз {drink.reward} KC</small><h3>{drink.game}</h3>
        <p>{drink.hint}</p>
        <div className="play-actions">
          <GlassButton onClick={() => start(key,true,performance.now())}>Тренировка</GlassButton>
          <GlassButton material="tinted" disabled={balance < drink.price} onClick={() => start(key,false,performance.now())}>За {drink.price} KC</GlassButton>
        </div>
      </article>;
    })}
    <small>Тренировка бесплатная, без наград. В платном раунде вернём полцены, если до победы не хватит одного или двух попаданий.</small>
    {children}
  </section>;
}
