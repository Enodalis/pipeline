// La date du jour, lue une seule fois ici. Les services la reçoivent en paramètre (container.ts) et ne lisent
// jamais l'horloge eux-mêmes : c'est ce qui rend les relances testables.

/** La date du jour sur le PC, au format AAAA-MM-JJ (heure locale). */
export function aujourdhuiLocal(): string {
  // Le format suédois écrit les dates en AAAA-MM-JJ.
  return new Date().toLocaleDateString("sv-SE");
}
