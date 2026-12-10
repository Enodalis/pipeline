// Couche service : règles métier et orchestration, sans React ni accès direct à la base.
// Le dépôt est injecté : seul son type est importé, changer de base ne touche pas ce fichier.
import type { ExampleRecord, ExampleRepository } from "@/data/example-repository";

export type ExampleService = {
  list(): Promise<ExampleRecord[]>;
};

export function createExampleService(repo: ExampleRepository): ExampleService {
  return {
    list: () => repo.list(),
  };
}
