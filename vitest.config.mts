import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // Alias `@/*` du tsconfig, résolus nativement par Vite 8.
  resolve: { tsconfigPaths: true },
  test: {
    // Par défaut en Node : un test de composant passe en jsdom
    // avec le commentaire `// @vitest-environment jsdom` en tête de fichier.
    environment: "node",
    // Les tests vivent à part, dans _test/, qui reprend l'arborescence de src/.
    include: ["_test/**/*.test.{ts,tsx}"],
  },
});
