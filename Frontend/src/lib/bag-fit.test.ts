import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { planBag } from "@/lib/bag-fit";

const item = (id: string) => ({ productId: id, quantity: 1 });
const ids = (items: ReadonlyArray<{ productId: string }>) => items.map((line) => line.productId).join("");
const fits = (items: readonly unknown[]) => items.length <= 3;

describe("bag size limit", () => {
  it("keeps what fits in the browser and the whole bag for the account", () => {
    const plan = planBag({ next: ["a", "b", "c", "d", "e"].map(item), previous: [], saved: [], fits });
    assert.deepEqual([ids(plan.kept), ids(plan.all)], ["abc", "abcde"]);
  });

  it("never drops the account's other lines on a later change, and brings them in when there is room", () => {
    const saved = ["a", "b", "c", "d", "e"].map(item);
    const previous = ["a", "b", "c"].map(item);
    const removed = planBag({ next: ["a", "c"].map(item), previous, saved, fits });
    assert.deepEqual([ids(removed.kept), ids(removed.all)], ["acd", "acde"]);
    const ordered = planBag({ next: [], previous, saved, fits });
    assert.deepEqual([ids(ordered.kept), ids(ordered.all)], ["de", "de"]);
  });

  it("never exceeds the number of lines checkout accepts", () => {
    const many = Array.from({ length: 60 }, (_, index) => item(`p${index}`));
    assert.equal(planBag({ next: many, previous: [], saved: [], fits: () => true }).kept.length, 50);
  });
});
