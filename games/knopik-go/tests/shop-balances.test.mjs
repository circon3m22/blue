import './helpers/tsx-loader.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const { ShopBalances } = await import('../app/shop-balances.tsx');

test('shop balances keep full amounts and size both touch cards from the longest amount', () => {
  for (const [vault, aura] of [[0, 0], [999999999999, 9876543210], [8, 999999999999]]) {
    const markup = renderToStaticMarkup(createElement(ShopBalances, { vault, aura }));
    assert.match(markup, /role="group" aria-label="Баланс магазина"/);
    const amounts = [vault, aura].map(n => n.toLocaleString('ru-RU'));
    assert.ok(markup.includes(`--shop-balance-fit:${Math.max(4, Math.max(...amounts.map(n => n.length)) * .65)}`));
    const renderedAmounts = [...markup.matchAll(/<strong[^>]*>([^<]*)<\/strong>/g)].map(match => match[1]);
    assert.deepEqual(renderedAmounts, amounts);
  }
});
