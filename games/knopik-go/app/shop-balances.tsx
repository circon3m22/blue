import type { CSSProperties } from "react";
import { CoinArtwork, AuraCoinArtwork } from "./collectible-artwork";

export function ShopBalances({ vault, aura }: { vault: number; aura: number }) {
  const values = [vault, aura].map(amount => amount.toLocaleString("ru-RU"));
  const longest = Math.max(...values.map(value => value.length));
  return <div
    className="shop-balances"
    role="group"
    aria-label="Баланс магазина"
    style={{ "--shop-balance-fit": Math.max(4, longest * .65) } as CSSProperties}
  >
    {values.map((value, index) => {
      const isVault = index === 0;
      return <div
        key={isVault ? "kc" : "aura"}
        className={`shop-balance shop-balance-${isVault ? "kc" : "aura"}`}
        role="group"
        aria-label={isVault ? "Сейф · Кнопик Коин" : "AURA"}
        style={{ "--balance-em": Math.max(4, value.length * .56) } as CSSProperties}
      >
        <span className="shop-balance-label" aria-hidden="true">
          {isVault ? <CoinArtwork /> : <AuraCoinArtwork />}
          <small>{isVault ? "Кнопик Коин" : "AURA"}</small>
        </span>
        <strong title={value}>{value}</strong>
      </div>;
    })}
  </div>;
}
