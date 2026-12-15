// Couche présentation : mise en forme des valeurs affichées. Aucune règle métier.

/** « 123456789 » s'affiche « 123 456 789 ». */
export function formaterSiren(siren: string) {
  return siren.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
}

/** « 2027-01-05 » s'affiche « 5 janvier 2027 ». */
export function formaterDate(date: string) {
  const [annee, mois, jour] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    Date.UTC(annee, mois - 1, jour),
  );
}

/** 1240000 s'affiche « 1 240 000 € », avec des espaces simples comme le SIREN. */
export function formaterEuros(montant: number) {
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 })
    .format(montant)
    .replace(/[  ]/g, " ");
}
