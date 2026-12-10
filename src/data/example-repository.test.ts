import { describe, expect, test } from "vitest";
import { createInMemoryExampleRepository } from "./example-repository";

describe("couche données : ExampleRepository en mémoire", () => {
  test("un dépôt vide renvoie une liste vide", async () => {
    const repo = createInMemoryExampleRepository();
    expect(await repo.list()).toEqual([]);
  });

  test("un dépôt initialisé renvoie ses éléments", async () => {
    const repo = createInMemoryExampleRepository([{ id: "a" }, { id: "b" }]);
    expect(await repo.list()).toEqual([{ id: "a" }, { id: "b" }]);
  });
});
