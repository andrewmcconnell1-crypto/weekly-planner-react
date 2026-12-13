// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

import RecipeEditorSheet from "./RecipeEditorSheet";
import { METHOD_NOTE } from "../utils/recipeUtils";

afterEach(cleanup);

const recipe = {
  id: "r1",
  name: "Test dish",
  category: "Other",
  ingredients: ["2 cups jasmine rice"],
  tags: [],
};

function renderSheet(overrides = {}) {
  const props = {
    recipe,
    updateRecipe: vi.fn(),
    addIngredientToRecipe: vi.fn(),
    deleteIngredientFromRecipe: vi.fn(),
    deleteRecipe: vi.fn(),
    ingredientGroups: {},
    availableGroups: ["rice", "cheese"],
    updateIngredientGroup: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<RecipeEditorSheet {...props} />);
  return props;
}

describe("RecipeEditorSheet — ingredient groups", () => {
  it("sets an ingredient's group from the recipe editor", () => {
    const props = renderSheet();

    fireEvent.click(screen.getByRole("button", { name: /Edit recipe/ }));

    const input = screen.getByLabelText("Group for 2 cups jasmine rice");
    fireEvent.change(input, { target: { value: "rice" } });
    fireEvent.blur(input);

    expect(props.updateIngredientGroup).toHaveBeenCalledWith(
      "2 cups jasmine rice",
      "rice"
    );
  });

  it("prefills the current group from the seed (no override needed)", () => {
    renderSheet({
      recipe: { ...recipe, ingredients: ["1/2 cup grated parmesan"] },
    });

    fireEvent.click(screen.getByRole("button", { name: /Edit recipe/ }));

    // Parmesan is seeded under "cheese".
    expect(
      screen.getByLabelText("Group for 1/2 cup grated parmesan").value
    ).toBe("cheese");
  });
});

describe("RecipeEditorSheet — method visibility", () => {
  it("shows a full method even when the recipe also has a source link", () => {
    renderSheet({
      recipe: {
        ...recipe,
        sourceUrl: "https://example.com/recipe",
        method: "1. Mix it all together.\n2. Bake until golden.",
      },
    });

    expect(screen.getByText(/Mix it all together/)).toBeTruthy();
    expect(screen.getByText(/Bake until golden/)).toBeTruthy();
  });

  it("does not render the link placeholder as a method", () => {
    renderSheet({
      recipe: {
        ...recipe,
        sourceUrl: "https://example.com/recipe",
        method: METHOD_NOTE,
      },
    });

    expect(screen.queryByText(METHOD_NOTE)).toBeNull();
  });
});

describe("RecipeEditorSheet — delete", () => {
  it("deletes from the recipe view in one tap, without entering edit mode", () => {
    const props = renderSheet();

    // The view opens in read mode (an "Edit recipe" button is present), and the
    // delete control is available right there rather than only inside Edit.
    expect(screen.getByRole("button", { name: /Edit recipe/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(props.deleteRecipe).toHaveBeenCalledWith("r1");
  });
});
