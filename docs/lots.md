# Découpage de Pipeline en lots

Chaque lot est une chose que l'utilisateur fait de bout en bout, de l'écran à la base. [`INTENT.md`](INTENT.md) fait foi
pour le périmètre ; les lots se livrent dans l'ordre.

## Lot 1 · Ajouter une entreprise par son nom ou son SIREN

Sur l'écran, j'ouvre le formulaire d'ajout, je saisis un nom, un SIREN ou les deux, et je valide. L'entreprise
apparaît dans la liste à « À contacter », avec la marque « à compléter » et la provenance « Saisie manuelle ».
Elle est enregistrée dans la base locale.

- [ ] Étant donné une liste vide, quand j'ajoute « Courtage Exemple » sans SIREN, alors il apparaît dans la liste à « À contacter », marqué « à compléter », avec la provenance « Saisie manuelle ».
- [ ] Étant donné le formulaire d'ajout, quand je valide avec seulement un SIREN de 9 chiffres, alors une fiche est créée avec ce SIREN.
- [ ] Étant donné le formulaire d'ajout, quand je valide sans nom ni SIREN, ou avec un SIREN qui n'a pas 9 chiffres, alors l'ajout est refusé avec un message qui dit quoi corriger, et rien n'est enregistré.
- [ ] Étant donné un prospect au SIREN 123 456 789, quand j'ajoute ce même SIREN, alors aucune fiche n'est créée et l'écran me signale la fiche existante.
- [ ] Étant donné des prospects enregistrés, quand je redémarre le PC et rouvre l'écran, alors ils sont toujours là.

## Lot 2 · Suivre les prospects d'étape en étape

En haut de l'écran, je vois le nombre de prospects à chaque étape ; dessous, la liste triée de la plus avancée à
la moins avancée. Je déplie un prospect pour voir sa fiche complète sur place et je change son étape, y compris
en sautant une étape. Un prospect gagné porte sa date de démarrage.

- [ ] Étant donné des prospects à plusieurs étapes, quand j'ouvre l'écran, alors je vois en haut le nombre de prospects à chaque étape.
- [ ] Étant donné des prospects à plusieurs étapes, quand j'ouvre l'écran, alors je vois aussi leur nombre total (sans les opposés).
- [ ] Étant donné la liste complète, quand je clique sur le chiffre d'une étape, alors la liste ne montre plus que ses prospects ; un second clic, ou un clic sur le total, la remontre entière.
- [ ] Étant donné des prospects à toutes les étapes, quand j'ouvre l'écran, alors la liste va de Gagné à À contacter, avec en sommeil et perdus tout en bas.
- [ ] Étant donné la liste, quand je clique sur un prospect, alors sa fiche complète se déplie dans l'écran, sans changer de page.
- [ ] Étant donné un prospect à « Contacté », quand je le passe directement à « Démo faite », alors il change de place dans la liste et les compteurs se mettent à jour.
- [ ] Étant donné un prospect à « Proposition envoyée », quand je le passe à « Gagné », alors je saisis sa date de démarrage et sa fiche l'affiche.

## Lot 3 · Vérifier une entreprise par son SIREN

Quand une fiche a un SIREN, l'app interroge la source publique officielle des entreprises (gratuite) et affiche
sur la fiche l'état de l'entreprise et son CA. Cela vaut aussi pour une fiche saisie à la main, sans attendre
l'agent.

- [ ] Étant donné une fiche au SIREN d'une entreprise active qui publie son CA, quand je la déplie, alors je vois « Active » et son CA avec l'année.
- [ ] Étant donné une entreprise qui ne publie pas son CA, quand je déplie sa fiche, alors la case CA est vide, sans message d'erreur.
- [ ] Étant donné une entreprise fermée, quand je déplie sa fiche, alors je vois « Fermée ».
- [ ] Étant donné que j'ajoute une entreprise par son seul SIREN, quand la fiche apparaît, alors elle affiche son état et son CA sans attendre l'agent.
- [ ] Étant donné que la source publique ne répond pas, quand je déplie une fiche, alors la fiche s'affiche quand même et indique que l'état n'a pas pu être vérifié.

## Lot 4 · Recevoir les prospects de l'agent

Pendant une session de travail, l'agent enregistre les entreprises qu'il trouve, complète les fiches « à
compléter » et marque les opposés, sans passer par l'écran. Quand j'ouvre l'écran, ses prospects sont dans la
liste. Prérequis : trancher le moyen d'accès de l'agent (API HTTP de Next ou accès direct par CLI/MCP).

- [ ] Étant donné l'écran fermé, quand l'agent ajoute un prospect complet, alors je le trouve dans la liste avec toutes ses informations en ouvrant l'écran.
- [ ] Étant donné un SIREN déjà enregistré, quand l'agent l'ajoute à nouveau, alors aucune fiche n'est créée en double.
- [ ] Étant donné des fiches « à compléter », quand l'agent lit leur liste et en complète une, alors elle porte toutes ses informations et la marque disparaît ; si le SIREN trouvé est déjà enregistré, il ne reste qu'une fiche.
- [ ] Étant donné une entreprise opposée à la prospection, quand l'agent l'enregistre, alors sa fiche ne garde que son nom et son SIREN, avec la marque « opposé ».
- [ ] Étant donné un SIREN marqué « opposé », quand je le saisis dans le formulaire d'ajout, alors l'ajout est refusé.

## Lot 5 · Relancer les prospects au bon moment

Chaque prospect porte une date de relance. À cette date, l'étiquette « À relancer » apparaît d'elle-même et un
tri met ces prospects en tête. Je relance, je clique « Relancé » : l'étiquette disparaît et la prochaine date est
calculée. L'agent peut lire la liste des prospects à relancer et enregistrer une relance faite.

- [ ] Étant donné un prospect dont la date de relance est aujourd'hui, quand j'ouvre l'écran, alors il porte « À relancer » sans action de ma part, et le tri « À relancer d'abord » le met en tête.
- [ ] Étant donné un prospect à relancer, quand je clique « Relancé », alors l'étiquette disparaît et la prochaine date de relance est calculée.
- [ ] Étant donné une proposition envoyée le 1er du mois, quand les relances se succèdent, alors elles tombent les 4, 8, 15 et 22 ; à toute autre étape, elles tombent une fois par semaine.
- [ ] Étant donné des prospects à relancer, quand l'agent lit leur liste et enregistre une relance faite, alors le résultat est le même qu'avec le bouton « Relancé ».
- [ ] Étant donné un prospect « opposé » ou « à compléter », quand sa date de relance passe, alors il ne reçoit jamais l'étiquette « À relancer ».

## Lot 6 · Mettre en sommeil et régler les relances

Après 4 relances sans réponse, le prospect passe en sommeil, descend en bas de la liste, avec un rappel 3 mois
plus tard pour revenir avec un nouvel angle. Dans un panneau de réglages ouvert sur le même écran, je modifie les
délais et le nombre de relances : les prochaines dates sont recalculées.

- [ ] Étant donné un prospect relancé 3 fois sans réponse, quand j'enregistre la 4e relance, alors il passe en sommeil, descend en bas de la liste, avec un rappel prévu 3 mois plus tard.
- [ ] Étant donné un prospect en sommeil, quand la date de son rappel arrive, alors l'étiquette « À relancer » réapparaît sur lui.
- [ ] Étant donné un prospect relancé 2 fois, quand il change d'étape, alors son compteur de relances repart de zéro.
- [ ] Étant donné des prospects avec des relances prévues, quand je modifie un délai ou le nombre de relances dans les réglages, alors leurs prochaines dates sont recalculées.

## Hors lots · Sauvegarder la base sur le NAS

Tâche technique à part, faite juste après le lot 1 : une copie planifiée du fichier de base vers le NAS.

- [ ] Les données sont sauvegardées sur le NAS.
