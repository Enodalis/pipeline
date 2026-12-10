// Couche données : seul endroit du code autorisé à parler à la base.
// Exemple vide, implémenté en mémoire tant qu'aucune base n'est choisie.

export type ExampleRecord = { id: string };

export interface ExampleRepository {
  list(): Promise<ExampleRecord[]>;
}

export function createInMemoryExampleRepository(
  initial: ExampleRecord[] = [],
): ExampleRepository {
  const records = [...initial];
  return {
    async list() {
      return [...records];
    },
  };
}
