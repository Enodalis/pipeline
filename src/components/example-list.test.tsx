// @vitest-environment jsdom
import { describe, expect, test } from "vitest";
import { render, screen } from "@testing-library/react";
import { ExampleList } from "./example-list";

describe("couche présentation : ExampleList", () => {
  test("affiche « Aucun élément » quand la liste est vide", () => {
    render(<ExampleList items={[]} />);
    expect(screen.getByText("Aucun élément")).toBeDefined();
  });
});
