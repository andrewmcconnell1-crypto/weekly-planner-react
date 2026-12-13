import { describe, it, expect } from "vitest";

import {
  normaliseInventoryItems,
  mergeSavedRecipes,
} from "./dataLoaders";
import { initialRecipes } from "../data/initialRecipes";

describe("normaliseInventoryItems", () => {
  it("migrates retired categories to Pantry", () => {
    const [item] = normaliseInventoryItems([
      { id: "x1", name: "Olive Oil", category: "Condiments" },
    ]);
    expect(item.category).toBe("Pantry");
  });

  it("keeps user items and defaults a missing category to Other", () => {
    const [item] = normaliseInventoryItems([{ id: "x2", name: "Mystery Jar" }]);
    expect(item.category).toBe("Other");
    expect(item.active).toBe(true);
  });

  it("drops starter items that are no longer in the bundled list", () => {
    const result = normaliseInventoryItems([
      { id: "starter-inventory-ghost", name: "Ghost Item" },
      { id: "x3", name: "Hand-added", category: "Dairy" },
    ]);
    expect(result.map((i) => i.name)).toEqual(["Hand-added"]);
  });
});

describe("mergeSavedRecipes", () => {
  it("appends any bundled recipes missing from the saved set", () => {
    const merged = mergeSavedRecipes([]);
    expect(merged).toHaveLength(initialRecipes.length);
  });

  it("applies recipe id aliases", () => {
    const merged = mergeSavedRecipes([
      { id: "spaghetti-bolognese", name: "Spag Bol", ingredients: [] },
    ]);
    expect(merged.some((r) => r.id === "bolognese")).toBe(true);
  });

  it("defaults serves, tags and timeMins for a user-created recipe", () => {
    const merged = mergeSavedRecipes([
      { id: "mine-1", name: "My Dinner", ingredients: [] },
    ]);
    const recipe = merged.find((r) => r.id === "mine-1");
    expect(recipe.serves).toBe(4);
    expect(recipe.tags).toEqual([]);
    expect(recipe.timeMins).toBeNull();
  });

  it("defaults course to dinner and preserves an explicit dessert course", () => {
    const merged = mergeSavedRecipes([
      { id: "mine-2", name: "No Course", ingredients: [] },
      { id: "mine-3", name: "A Cake", ingredients: [], course: "dessert" },
      { id: "mine-4", name: "Odd Course", ingredients: [], course: "brunch" },
    ]);
    expect(merged.find((r) => r.id === "mine-2").course).toBe("dinner");
    expect(merged.find((r) => r.id === "mine-3").course).toBe("dessert");
    // Unknown courses fall back to dinner.
    expect(merged.find((r) => r.id === "mine-4").course).toBe("dinner");
  });

  it("marks the bundled sweets as desserts; the rest read as dinners", () => {
    const merged = mergeSavedRecipes([]);
    const cake = merged.find((r) => r.id === "abc-french-yoghurt-cake");
    expect(cake.course).toBe("dessert");
    // Desserts are the explicitly sweet bundled recipes; every other bundled
    // recipe is treated as a dinner (course "dessert" is the sole marker,
    // anything else is a dinner). Order-independent so new sweets can be added.
    const desserts = merged.filter((r) => r.course === "dessert");
    expect(desserts.map((r) => r.id).sort()).toEqual(
      ["abc-french-yoghurt-cake", "golden-diner-pancakes"].sort()
    );
  });

  it("seeds the bundled recipes with metadata tags", () => {
    const merged = mergeSavedRecipes([]);
    expect(merged.every((r) => Array.isArray(r.tags))).toBe(true);
    expect(merged.some((r) => r.tags.length > 0)).toBe(true);
  });

  it("keeps edits to built-ins, but refreshes them on request", () => {
    const bundled = initialRecipes[0];
    const edited = [{ ...bundled, name: "EDITED NAME" }];

    const kept = mergeSavedRecipes(edited, false);
    expect(kept.find((r) => r.id === bundled.id).name).toBe("EDITED NAME");

    const refreshed = mergeSavedRecipes(edited, true);
    expect(refreshed.find((r) => r.id === bundled.id).name).toBe(bundled.name);
  });

  it("does not re-add a deleted built-in listed in the tombstones", () => {
    const deletedId = initialRecipes[0].id;

    const merged = mergeSavedRecipes([], false, [deletedId]);
    expect(merged.some((r) => r.id === deletedId)).toBe(false);
    expect(merged).toHaveLength(initialRecipes.length - 1);
  });

  it("keeps a deleted built-in out even on a version refresh", () => {
    const deletedId = initialRecipes[0].id;

    const merged = mergeSavedRecipes([], true, [deletedId]);
    expect(merged.some((r) => r.id === deletedId)).toBe(false);
  });

  it("strips retired built-ins out of saved data", () => {
    const retiredId = "teriyaki-beef-bowls";
    // The retired recipe is no longer in the bundle at all.
    expect(initialRecipes.some((r) => r.id === retiredId)).toBe(false);

    // An existing account that still has it saved loses it on merge.
    const merged = mergeSavedRecipes([
      { id: retiredId, name: "Teriyaki Beef Bowls", ingredients: [] },
      { id: "mine-1", name: "My Dinner", ingredients: [] },
    ]);
    expect(merged.some((r) => r.id === retiredId)).toBe(false);
    expect(merged.some((r) => r.id === "mine-1")).toBe(true);
  });
});
