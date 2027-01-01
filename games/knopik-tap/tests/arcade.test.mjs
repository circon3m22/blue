import test from "node:test";
import assert from "node:assert/strict";
import { makePattern, prize, drinks } from "../app/arcade-rules.ts";
import { createDefaultSave, sanitizeSave } from "../app/game-logic.ts";

for (const [flavor, drink] of Object.entries(drinks)) {
  test(flavor + " has distinct consecutive targets and bounded payouts", () => {
    for (const value of [0, .5, .99999]) {
      const pattern = makePattern(flavor, () => value);
      assert.equal(pattern.length, drink.steps);
      if (flavor === "berry") assert.equal(new Set(pattern).size, 9);
      pattern.forEach((cell, i) => {
        assert.ok(cell >= 0 && cell < 9);
        assert.notEqual(cell, pattern[i - 1]);
      });
    }
    assert.equal(prize(flavor, drink.steps - 3), 0);
    assert.equal(prize(flavor, drink.steps - 2), drink.price / 2);
    assert.equal(prize(flavor, drink.steps - 1), drink.price / 2);
    assert.equal(prize(flavor, drink.steps), drink.reward);
  });
}
test("arcade wins survive reload and default to zero in existing saves", () => {
  const save = createDefaultSave();
  delete save.arcadeWins;
  assert.equal(sanitizeSave(save).arcadeWins, 0);
  assert.equal(sanitizeSave({...save, arcadeWins: 5}).arcadeWins, 5);
  assert.equal(sanitizeSave({...save, arcadeWins: -2}).arcadeWins, 0);
});
