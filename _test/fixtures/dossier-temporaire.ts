import { rmSync } from "node:fs";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";

/**
 * Supprime un dossier temporaire de test. Sous Windows, le driver libSQL ne relâche un fichier de base qu'au
 * passage du ramasse-miettes : ses requêtes préparées le gardent ouvert après close(). Si le fichier est encore
 * verrouillé, on déclenche le ramasse-miettes, on laisse passer ses finaliseurs, puis on réessaie.
 */
export async function supprimerDossier(dossier: string): Promise<void> {
  for (let essai = 0; ; essai++) {
    try {
      rmSync(dossier, { recursive: true, force: true });
      return;
    } catch (erreur) {
      const code = (erreur as NodeJS.ErrnoException).code;
      if ((code !== "EPERM" && code !== "EBUSY") || essai >= 5) throw erreur;
      ramasserLesMiettes();
      await new Promise((suite) => setTimeout(suite, 20));
    }
  }
}

/**
 * Enveloppe un dépôt libSQL pour que ses erreurs ne gardent pas le fichier de base verrouillé. Sous Windows,
 * une erreur du driver retient la requête native, donc le fichier, tant que sa pile n'est pas formatée ; un
 * test qui attend un rejet (SIREN en double) garde l'erreur et empêcherait la suppression du dossier.
 */
export function sansVerrouSurErreur<T extends object>(depot: T): T {
  return new Proxy(depot, {
    get(cible, nom, recepteur) {
      const valeur = Reflect.get(cible, nom, recepteur);
      if (typeof valeur !== "function") return valeur;
      return (...args: unknown[]) =>
        Promise.resolve(valeur.apply(cible, args)).catch((erreur: unknown) => {
          if (erreur instanceof Error) {
            void erreur.stack;
            if (erreur.cause instanceof Error) void erreur.cause.stack;
          }
          throw erreur;
        });
    },
  });
}

function ramasserLesMiettes() {
  setFlagsFromString("--expose-gc");
  (runInNewContext("gc") as () => void)();
}
