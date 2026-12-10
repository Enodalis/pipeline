import { describe, expect, test } from "vitest";
import { createInMemoryExampleRepository } from "@/data/example-repository";
import { createExampleService } from "./example-service";

describe("couche service : ExampleService", () => {
  test("list renvoie ce que contient le dépôt injecté", async () => {
    const service = createExampleService(
      createInMemoryExampleRepository([{ id: "a" }]),
    );
    expect(await service.list()).toEqual([{ id: "a" }]);
  });
});
