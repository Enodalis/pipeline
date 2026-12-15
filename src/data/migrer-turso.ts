// Couche données : applique le schéma sur la base Turso. Lancé à la main par `pnpm --silent db:migrer`, qui lit
// les variables dans .env.turso (ignoré par git) : ni l'URL ni le jeton ne passent par la ligne de commande.
// Répond en JSON ; code de sortie 1 si une variable manque ou si la migration échoue.
import { migrerTurso } from "./turso-prospect-repository";

async function principal() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    throw new Error("TURSO_DATABASE_URL absente : la renseigner, avec TURSO_AUTH_TOKEN, dans .env.turso.");
  }
  const resultat = await migrerTurso({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  console.log(JSON.stringify(resultat));
}

principal().catch((erreur: unknown) => {
  console.log(JSON.stringify({ erreur: erreur instanceof Error ? erreur.message : String(erreur) }));
  process.exitCode = 1;
});
