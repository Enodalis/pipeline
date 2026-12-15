# Intention · CRM Enodalis

## Produit
Un CRM de prospection pour une seule personne, au service d'Enodalis.
Un agent trouve des entreprises pendant mes sessions de travail et les enregistre dans le CRM sans que je saisisse rien.
Je fais ensuite le suivi dans le CRM : je fais avancer chaque prospect d'étape en étape et je vois qui relancer.

Le premier segment testé est celui des courtiers en assurance auto. C'est un test, pas une cible arrêtée :
le CRM reste pertinent si je change de cible, le segment est une information du prospect.

Pour chaque prospect, le CRM garde : le nom de l'entreprise, son SIREN, le dirigeant, le téléphone, l'e-mail,
le site, la ville, la taille, le CA s'il est publié, l'endroit où l'agent l'a trouvé, la raison de le contacter
et le segment. Le SIREN permet de vérifier que l'entreprise est en activité et de récupérer son CA.

Étapes : À contacter → Contacté → Démo réservée → Démo faite → Proposition envoyée → Gagné / Perdu.
Un prospect peut sauter une étape (réserver la démo dès le premier contact).
Un prospect gagné porte sa date de démarrage.

La relance n'est pas une étape : c'est une date attachée au prospect, quelle que soit son étape.
Relances par défaut, toutes modifiables dans des réglages :
- après une proposition envoyée, plus resserrées au début puis espacées : J+3, J+7, J+14, J+21 ;
- aux autres étapes, une relance par semaine ;
- au bout de 4 relances sans réponse, le prospect est mis en sommeil, avec un rappel 3 mois plus tard
  pour revenir avec un nouvel angle. Il n'est pas supprimé.

À la date de relance prévue, l'étiquette « À relancer » apparaît d'elle-même sur le prospect.
Un bouton « Relancé » retire l'étiquette et calcule la prochaine date.

Un prospect qui s'est opposé à la prospection commerciale (mention publique du registre des entreprises)
est enregistré avec la marque « opposé », réduit à son nom et son SIREN, et n'est jamais contacté ni relancé.
Il sert à ce que l'agent ne le réévalue pas à chaque recherche.

Je peux aussi ajouter moi-même une entreprise depuis l'écran, en ne donnant que son nom ou son SIREN.
La fiche est créée à l'étape « À contacter » avec la marque « à compléter », et l'endroit où elle a été trouvée
vaut « Saisie manuelle ». « À compléter » n'est pas une étape : c'est une marque, comme « À relancer ».
L'app ne lance pas l'agent : à sa prochaine session, l'agent lit les fiches à compléter, fait sa recherche
et les complète, puis retire la marque. Tant qu'elle porte cette marque, une fiche ne reçoit pas de relance.
Si un SIREN saisi est déjà enregistré, aucune fiche n'est créée ; s'il est marqué « opposé », la saisie est refusée.
Une fiche saisie par son seul nom ne peut pas être dédoublonnée à la saisie : quand l'agent trouve son SIREN,
il vérifie qu'il n'est pas déjà enregistré et fusionne les deux fiches s'il l'est ; s'il découvre
que l'entreprise est opposée, la fiche est réduite à son nom et son SIREN comme tout prospect opposé.

L'écran : une interface web locale, ouverte sur le PC, un seul écran, simple.
En haut, les chiffres : le nombre total de prospects suivis et le nombre à chaque étape.
Un clic sur le chiffre d'une étape filtre la liste sur cette étape ; un clic sur le total la remontre entière.
Dessous, la liste complète, triée de l'étape la plus avancée à la moins avancée
(Gagné, Proposition envoyée, Démo faite, Démo réservée, Contacté, À contacter), en sommeil et perdus tout en bas.
Un tri fait remonter en tête les prospects à relancer.
La fiche complète d'un prospect s'ouvre dans ce même écran.

## Architecture
L'application tourne en local sur le PC ; elle sera ensuite déployée sur Vercel.
En production, les données vivent dans une base Turso (libSQL), hébergée en Europe.
En local, l'application garde une base SQLite sur le PC.
Les données de production sont sauvegardées sur le NAS.
Un agent peut ajouter, lire et mettre à jour les prospects sans passer par l'écran,
y compris lire la liste des prospects à relancer et enregistrer une relance faite,
et lire la liste des fiches à compléter pour les compléter.
Seule la couche données parle à la base.
Les règles de relance, de mise en sommeil et de traitement des prospects opposés ont des tests.

## Contraintes
Un seul utilisateur.
Le CRM ne recherche pas les prospects lui-même : il les reçoit de l'agent, ou de moi par un nom ou un SIREN
que l'agent complète ensuite. L'app n'appelle aucune IA. Ses seuls services hébergés sont Turso et Vercel ;
tout passage à une offre payante se décide avant.
L'état et le CA d'une entreprise viennent de la source publique officielle des entreprises, à partir du SIREN.
Le CA n'est publié que pour une partie des entreprises : son absence est un cas normal.
Plus tard, quand un agent enverra les relances, chaque lot de messages sera soumis à ma validation avant envoi.

## Hors périmètre
Un seul compte : pas de gestion de droits ni de multi-utilisateur.
L'application en ligne n'est accessible qu'après authentification.
Pas d'application mobile.
Pas d'envoi automatique des relances dans cette première version : l'étiquette seulement.
Pas de recherche de prospects dans l'application.
Un seul écran : pas de pages de statistiques, de rapports ni de tableaux de bord séparés.

## Critères d'acceptation
Entrée et données
- Un agent ajoute un prospect sans passer par l'écran, il apparaît dans la liste.
- Un agent qui ajoute un prospect au SIREN déjà enregistré ne crée pas de doublon.
- Après redémarrage du PC, mes prospects sont toujours là.
- À partir du SIREN, la fiche affiche l'état de l'entreprise (active ou fermée) et son CA ; un CA non publié laisse la case vide, sans erreur.
- Un prospect marqué « opposé » ne garde que son nom et son SIREN, et ne reçoit jamais l'étiquette « À relancer ».

Saisie manuelle
- Depuis l'écran, j'ajoute une entreprise avec seulement son nom ou seulement son SIREN ; sans l'un ni l'autre, l'ajout est refusé.
- La fiche apparaît à « À contacter » avec la marque « à compléter » et la provenance « Saisie manuelle ».
- Un SIREN saisi déjà enregistré ne crée pas de doublon ; un SIREN marqué « opposé » est refusé.
- Avec un SIREN saisi, la fiche affiche l'état de l'entreprise et son CA sans attendre l'agent.
- Un agent lit la liste des fiches à compléter, les complète et retire la marque, sans passer par l'écran.
- Quand l'agent trouve pour une fiche saisie par son nom un SIREN déjà enregistré, il ne reste qu'une fiche.
- Une fiche à compléter ne reçoit pas l'étiquette « À relancer ».

Écran
- En haut de l'écran, je vois le nombre total de prospects suivis et le nombre de prospects à chaque étape.
- Je clique sur le chiffre d'une étape : la liste ne montre plus que ses prospects ; un clic sur le total les remontre tous.
- La liste va de Gagné à À contacter ; en sommeil et perdus sont tout en bas.
- Je change l'étape d'un prospect depuis l'écran, y compris en sautant une étape : il change de place et les chiffres se mettent à jour.
- Je déplie un prospect et vois sa fiche complète sans quitter l'écran.
- Un prospect gagné affiche sa date de démarrage.

Relances
- À la date de relance prévue, l'étiquette « À relancer » apparaît sans action de ma part ; un tri fait remonter ces prospects en tête.
- Je clique sur « Relancé » : l'étiquette disparaît et la prochaine date de relance est calculée ; un agent peut faire la même chose sans passer par l'écran.
- Après une proposition envoyée, les relances tombent à J+3, J+7, J+14 et J+21 ; aux autres étapes, une par semaine.
- Après 4 relances sans réponse, le prospect passe en sommeil, avec un rappel prévu 3 mois plus tard.
- Quand un prospect change d'étape, son compteur de relances repart de zéro.
- Si je modifie le délai ou le nombre de relances dans les réglages, les prochaines dates sont recalculées.

Architecture
- Les données sont sauvegardées sur le NAS.
- Passer à une autre base de données ne modifie que la couche données.
