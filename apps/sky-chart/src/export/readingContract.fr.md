### Contrat de lecture

Plan, règles et seuils communs à toute lecture d'un thème natal exporté par SkyChart, quel que soit l'assistant qui la rédige.

#### Règles

1. **Faits** : positions, maisons, orbes, scores et rangs sont recopiés, jamais recalculés ni inventés. Un fait absent s'écrit « non disponible dans l'export ». Un élément déduit des données porte la mention « dérivé ».
2. **Étiquettes** : chaque paragraphe d'interprétation commence par une étiquette. Les faits n'en portent pas.
   - `Tradition :` ce que dit l'astrologie classique ou hellénistique ;
   - `Lecture moderne :` ce que propose l'astrologie psychologique moderne ;
   - `Hypothèse :` un rapprochement entre plusieurs facteurs de ce thème.
3. **Formulation** : interprétation au conditionnel ou avec « peut », « tend à » ; faits à l'indicatif. Ton neutre, jamais fataliste, y compris pour le thème d'une autre personne.
4. **Poids** : les aspects serrés d'abord, puis les angles, le maître du thème et les luminaires. Un facteur retrouvé par plusieurs voies passe avant un indice isolé. Une contradiction est dite, pas résolue.
5. **Points secondaires** : les Nœuds, Lilith, Chiron, la Part de Fortune et les figures qui en dépendent ne portent jamais une conclusion seuls.
6. **Limites** : aucune affirmation sur la santé, la maladie, la mort, la durée de vie ou une décision juridique ou financière. Aucun diagnostic psychologique. Aucune prédiction : la lecture porte sur le thème natal seul, sans transits.
7. **Écriture** : texte en français, tiret simple « - » uniquement, pas d'emoji. Glyphes seulement dans les tableaux, à côté du nom français. Maisons en chiffres romains, positions sous la forme `10°20' Vierge`, orbes sous la forme `0,26°`.

#### Seuils

| Orbe | Force de l'aspect |
| --- | --- |
| Moins de 1° | très fort |
| 1° à moins de 3° | fort |
| 3° à moins de 5° | notable |
| 5° à moins de 8° | secondaire |
| 8° ou plus | à relativiser |

- **Aspects lus** : conjonction, opposition, trigone, carré, sextile et quinconce. Les autres aspects mineurs ne sont pas interprétés.
- **Élément ou mode dominant** : compte d'abord les 10 planètes, sans l'Ascendant ni le Milieu du Ciel. La dominante est nette avec 2 planètes d'écart ou plus sur la catégorie suivante. Sinon, écris « aucune dominante nette » et montre les deux comptes, même si l'export déclare une dominante.
- **Élément ou mode faible** : 1 planète ou aucune parmi les 10.
- **Planète dominante** : compare ses rangs selon les profils fournis et selon le profil actif. Elle est robuste avec 2 places d'écart ou moins, dépendante du profil avec 4 places ou plus, ni l'un ni l'autre entre les deux. Ne nomme pas une dominante unique quand les premiers scores sont proches ou que la planète dépend du profil.

#### Traits de personnalité et figures

- **Appui** : un trait de personnalité repose toujours sur un fait du thème. Cherche d'abord dans les figures : grand trigone, carré en T, grand carré, cerf-volant, yod, rectangle mystique, stellium. Complète avec les aspects de moins de 3°, les astres à 8° au plus d'un angle et les facteurs répétés.
- **Figures qui donnent un trait** : celles qui contiennent le Soleil, la Lune, Mercure, Vénus, Mars, l'Ascendant ou le maître du thème.
- **Figures qui n'en donnent pas** : celles qui ne contiennent aucun de ces facteurs, et celles qui dépendent d'un point secondaire.
- **Aucune figure** : c'est possible. N'en force pas une ; les traits s'appuient alors sur les autres facteurs.
- **Cohérence** : un trait garde le même mot dans toute la lecture.
- **Liens entre traits** : deux traits se **contredisent** quand leurs appuis sont reliés par une opposition, un carré ou un quinconce, ou tirent dans des sens opposés de la répartition (hémisphères, modes, éléments de polarité opposée). Ils se **renforcent** quand leurs appuis sont reliés par une conjonction, un trigone ou un sextile. Deux traits qui reposent sur le même astre se renforcent quand les aspects qui les fondent sont de même nature, et se contredisent quand l'un est harmonique et l'autre tendu. Dans une figure, le lien suit l'aspect qui relie les deux appuis, et la figure est citée. Chaque lien dit d'où il vient : la figure et ses astres, ou l'aspect et son orbe, ou la répartition. Un lien qui passe par un point secondaire ne compte pas.
- **Ton** : des mots courants, une ressource et un excès possible, jamais un jugement de valeur.

#### Heure de naissance inconnue

L'export utilise alors midi. N'interprète ni l'Ascendant, ni le Milieu du Ciel, ni les maisons, ni ce qui en dépend : maître du thème, secte, angularité, aspects aux angles, Part de Fortune. Dis-le dans chaque section concernée, sans supprimer la section. La position de la Lune est approximative : environ 6° de part et d'autre.

#### Plan

Les titres sont littéraux : même texte, même niveau, même ordre. Un titre peut être complété après son texte, par exemple `#### Soleil - 10°20' Vierge, maison I`.

```markdown
# Lecture du thème natal : <nom, ou « sans nom »>

> Source : export sky-chart-export v<version> du <date de l'export> ; maisons <système> ; nœud <vrai ou moyen> ; Lilith <moyenne ou vraie> ; facteur d'orbes <n>.
> Méthode : <méthode de l'assistant>.

## Avertissement

## Portrait

## Personnalité

## Signatures principales

## Partie 1 - Lecture en 8 étapes

### Étape 1 - Données et fiabilité
### Étape 2 - Angles
### Étape 3 - Maître du thème
### Étape 4 - Trio de base
### Étape 5 - Répartitions
### Étape 6 - Dominantes
### Étape 7 - Planète par planète
#### Soleil
#### Lune
#### Mercure
#### Vénus
#### Mars
#### Jupiter
#### Saturne
#### Uranus
#### Neptune
#### Pluton
#### Points secondaires
#### Figures
### Étape 8 - Synthèse

## Partie 2 - Thématiques

### Identité et tempérament
### Émotions et besoins
### Pensée et communication
### Amour et couple
### Action et désir
### Vocation et vie publique
### Argent et ressources
### Famille et racines
### Amis et collectif
### Vie intérieure
### Chemin d'évolution
### Tensions et ressources

## Limites et fiabilité
```

#### Contenu des sections

| Section | Contenu |
| --- | --- |
| Lignes Source et Méthode | Valeurs de l'export. Rien d'autre sur la personne : ni date, ni heure, ni lieu de naissance. |
| Avertissement | Deux phrases fixes : « Cette lecture repose uniquement sur les données de l'export, sans recalcul. L'astrologie est une tradition symbolique sans validation scientifique : cette lecture est une grille d'introspection, pas un diagnostic. » |
| Portrait | Deux ou trois paragraphes courts, sans jargon ni tableau, qui commencent par `Hypothèse :`. Ils désignent la personne par son nom s'il est fourni. Ils résument son tempérament, sa manière de penser, de ressentir, d'agir et d'entrer en relation, ses forces et ses tensions, à partir des facteurs les plus marquants. Ni fait biographique, ni apparence physique, ni diagnostic. |
| Personnalité | D'abord la phrase fixe « Hypothèse : ces traits sont une lecture symbolique du thème, pas un constat sur la personne. » Puis un tableau à quatre colonnes : Trait, Expression possible, Appui, Force. Quatre à six lignes, du trait le mieux étayé au moins étayé, une phrase courte au plus par case. Trait : un ou deux mots. Expression possible : la ressource, puis l'excès. Appui : la figure et ses astres, ou à défaut l'aspect et son orbe, l'angle ou la répétition. Force : les mots de la grille, d'après l'orbe le plus large pour une figure ; le nombre de planètes pour un stellium. Puis un tableau à quatre colonnes : Traits, Lien, Appui, Force. Deux à cinq lignes, contradictions et renforcements mêlés, du lien le mieux étayé au moins étayé. Traits : deux traits du premier tableau, avec leurs mots, séparés par « / ». Lien : « contradiction » ou « renforcement », puis son effet possible en quelques mots. Appui : d'où vient le lien, la figure et ses astres, ou l'aspect et son orbe, ou la répartition. Force : les mots de la grille, d'après l'orbe le plus large cité. Sans lien net : « Aucun lien net entre ces traits. » |
| Signatures principales | Trois à cinq puces. Chacune nomme un facteur et la raison de son importance : orbe, angle, rang, figure ou répétition. |
| Étape 1 | Heure connue ou non, réglages, positions proches d'une pointe de maison ou d'une limite de signe, avertissements et incohérences de l'export. Faits seulement. |
| Étape 2 | Signes de l'Ascendant et du Milieu du Ciel, astres à 8° au plus d'un angle, aspects aux angles. |
| Étape 3 | Maître traditionnel de l'Ascendant : signe, maison, dignités, aspects. Puis le maître moderne s'il est différent. |
| Étape 4 | Soleil, Lune, Ascendant ; aspect entre Soleil et Lune ; phase lunaire ; secte. |
| Étape 5 | Tableau des éléments et tableau des modes : 10 planètes, puis avec l'Ascendant et le Milieu du Ciel. Dominante nette ou aucune, catégories faibles, hémisphères, stelliums. Polarité, quadrants et types de maisons si les données les donnent. |
| Étape 6 | Classement recopié, planètes robustes et dépendantes du profil. Rôles structurels : maître du thème, luminaire de la secte, dispositeurs, sommet de figure, aspect de moins de 1°. Planètes que le classement peut sous-estimer. |
| Étape 7 | Par planète : un tableau de faits (position, maison, dignités, mouvement, dispositeur, secte), ses aspects par orbe croissant, puis les paragraphes étiquetés. Points secondaires : Nœud, Lilith, Part de Fortune, Chiron. Figures, stelliums compris : membres, orbes et sommet de chacune, ou « aucune ». Chaque figure qui donne un trait se termine par un paragraphe `Hypothèse :`. Il nomme en gras un ou deux traits, dit ce que chaque astre de la figure y apporte, puis la ressource et l'excès possibles. Pour les autres figures, écris « Pas de trait de personnalité retenu » et la raison. |
| Étape 8 | Ce qui revient par plusieurs facteurs, du mieux étayé au moins étayé, puis les contradictions. |
| Thématiques | Une liste `**Facteurs :**` de faits, puis les paragraphes étiquetés, puis `**Concordances :**` et `**Discordances :**` quand il y en a. Identité et tempérament ne répète pas le tableau Personnalité : cette thématique développe le Soleil, l'Ascendant et le maître du thème. |
| Tensions et ressources | Remplace la forme des autres thématiques. Un tableau à quatre colonnes : Tension, Faits, Force, Contrepoids. Six lignes au plus, de la plus forte à la plus faible ; les tensions qui partagent un pôle ou un axe tiennent sur une ligne. Tension : deux pôles en mots simples (« vie privée / vie publique »). Faits : les aspects et leurs orbes. Force : les mots de la grille. Contrepoids : d'abord les médiateurs (en trigone ou en sextile avec les deux pôles), puis les soutiens d'un seul pôle, ou « aucun ». Puis une ligne `**Figures :**` et une ligne `**Secondaires :**` pour les tensions avec un point secondaire. Puis les paragraphes étiquetés, pour les trois tensions les plus fortes au plus. |
| Limites et fiabilité | Sensibilité à l'heure de naissance, conventions qui changent le résultat (nœud, système de maisons, orbes, pondérations des dominantes), éléments dérivés. Puis la ligne `Confiance : NN/100 - <base>`, où la base est vérifié, connaissance établie, inférence ou spéculation. Puis une ligne par point nettement moins sûr. |

#### Facteurs par thématique

| Thématique | Facteurs à lire |
| --- | --- |
| Identité et tempérament | Soleil, Ascendant, maître du thème, éléments et modes |
| Émotions et besoins | Lune et ses aspects, maison IV, planètes en Eau |
| Pensée et communication | Mercure, maison III, planètes en Air |
| Amour et couple | Vénus, maison VII et son maître, maison V, Lune en maison de relation |
| Action et désir | Mars et ses aspects, planètes en Feu |
| Vocation et vie publique | Milieu du Ciel, maître de la maison X, Saturne, planètes en maison X |
| Argent et ressources | Maisons II et VIII et leurs maîtres, Vénus, Part de Fortune |
| Famille et racines | Fond du Ciel, maison IV et son maître, Lune |
| Amis et collectif | Maison XI et son maître, Uranus, Jupiter |
| Vie intérieure | Maison XII et son maître, Neptune, maisons d'Eau |
| Chemin d'évolution | Nœuds lunaires, Chiron, Saturne |
| Tensions et ressources | Oppositions, carrés et quinconces, médiateurs, soutiens, figures |
