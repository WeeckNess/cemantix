# PédéTix

Jeu de déduction en français, sur ordinateur. Dans un salon privé de 12 places, chacun lit la même introduction masquée de Wikipédia. Trouver tous les mots du titre, dans n’importe quel ordre, suffit à terminer sa manche.

## Essayer en local

Avec Node.js 24 et npm, exécuter `npm ci` puis `npm start` à la racine du projet. Au premier lancement, le script prépare le modèle français dans `data/`. Ouvrir http://127.0.0.1:3000. Pour simuler deux amis sur un même ordinateur, utiliser deux profils de navigateur ou une fenêtre privée et une fenêtre normale. Une manche peut démarrer avec une seule personne pour les tests.

Sur ce Mac, si le jeu tourne déjà, `npm start` et `npm run lan` indiquent le mode actif et les liens sans lancer une deuxième instance. Pour redémarrer après une modification du code ou changer de mode, utiliser `npm stop && npm run lan` pour le Wi-Fi ou `npm stop && npm start` pour le Mac seul. Les joueurs déjà connectés seront brièvement déconnectés pendant ce redémarrage.

## Règles retenues

- L’hôte partage un code ou un lien. Il peut lancer une manche, l’arrêter pour tout le salon ou enchaîner les manches. Les arrivées en cours de jeu sont autorisées. Le chronomètre part du lancement commun, y compris pour les retardataires.
- Chaque manche tire au hasard une page de l’espace encyclopédique francophone. Seule l’introduction avant la première section est utilisée. Entre 100 et 500 mots, aucune catégorie ni sélection par popularité. Ponctuation visible, nombres à trouver, apostrophes et traits d’union séparateurs.
- Une proposition à la fois. Casse et accents ignorés. Genre, nombre, formes conjuguées et couple roi/reine acceptés. Chaque forme distincte compte dans l’historique. Une répétition remet les occurrences en évidence sans nouvel essai. Les pourcentages comptent les occurrences du corps de texte, le titre a son propre compteur.
- Les indices montrent la meilleure proposition proche de chaque mot caché. La graisse augmente avec la similarité. La valeur au survol est une similarité cosinus, pas une probabilité.
- Le serveur classe les joueurs dans l’ordre de résolution. Chacun peut continuer après le premier, sans limite de temps. La manche finit quand tous les joueurs actifs ont trouvé ou quand l’hôte l’arrête. Barème général initial proposé pour 12 places, de 12 points au premier à 1 au douzième. Aucun point sans titre complet.
- Après 20 minutes, tout joueur qui cherche encore peut lancer un vote de 30 secondes, soit pour un indice, soit pour passer l’article. Il faut la majorité absolue des joueurs connectés qui n’ont pas trouvé. Une abstention compte comme un non. Le lanceur vote oui. Un refus bloque le même vote pendant 2 minutes. L’indice, unique par manche, associe une catégorie et la description courte de Wikipédia. Les mots du titre en sont retirés. Sans description, une deuxième catégorie la remplace. Passer l’article révèle le titre, conserve les points et lance la manche suivante.
- Pseudo unique sur ce serveur, sans mot de passe. L’identité est liée au profil navigateur. Effacer le stockage local fait perdre l’accès à l’identité. Le lien du salon peut être partagé, le jeton personnel doit rester privé.

## Architecture et étapes

1. Moteur JavaScript côté serveur. Découpage Unicode, lexique morphologique, comparaison vectorielle et validation du titre. Aucune réponse complète transmise avant la résolution individuelle ou la fin de la manche.
2. Serveur Node, Express, Socket.IO et SQLite sur le Mac. Les propositions restent privées. Le classement, le nombre de mots trouvés et le temps sont visibles par le salon. Sauvegarde des salons et des performances sur disque.
3. Interface React et Vite pour ordinateur. Écran de création et d’invitation, jeu en trois colonnes, historique, classement, thèmes clair et sombre, sons et statistiques.
4. Vérifications du moteur, des échanges multijoueurs et des parcours navigateur. Ajuster les seuils sémantiques après essais entre amis.
5. Plus tard, étudier un hébergement gratuit avec Vercel pour l’interface et une solution persistante pour les salons, le temps réel et le modèle. Aucun déploiement prévu pendant les essais locaux. Solo dédié et coopération hors de cette version.

## Données

- [Wikipédia en français](https://fr.wikipedia.org/) et ses contributeurs, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Extraits nettoyés et masqués pour le jeu. Lien de l’article révélé à la résolution.
- Lexique des formes fléchies du français [Lefff](https://github.com/Poyoman39/node-lefff), Sagot (2010), via node-lefff. Licence du lexique dans node_modules/node-lefff/src/lefff-3.4.mlex/LICENSE.
- [fastText français](https://fasttext.cc/docs/en/crawl-vectors.html), Grave et al., *Learning Word Vectors for 157 Languages* (2018), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Extrait des 200 000 premières formes alphabétiques d’au moins trois lettres, quantifié sur 8 bits par composante. Ce fichier dérivé reste sous la même licence.

## Essai à plusieurs sur le même Wi-Fi

Par défaut, le jeu écoute uniquement sur le Mac. Pour utiliser plusieurs ordinateurs sur un réseau de confiance, lancer `npm stop` puis `npm run lan` dans le dossier du projet. Sur le Mac, continuer à utiliser http://127.0.0.1:3000 pour conserver son pseudo. Le bouton « Copier le lien » propose l’adresse de la première interface réseau Ethernet ou Wi-Fi détectée. En cas de doute, communiquer aux amis l’adresse correspondant au Wi-Fi affichée dans le terminal à la ligne « Réseau local » ainsi que le code du salon. Chaque ami doit être sur le même réseau. Cette option écoute sur toutes les interfaces IPv4 du Mac, en HTTP. Ne pas exposer ce serveur de test à Internet. Arrêt avec Ctrl+C dans le terminal qui l’a lancé.

## Vérification

- `npm test` vérifie le moteur linguistique, la confidentialité, la capacité du salon, les arrivées en cours de jeu, la reconnexion après redémarrage, les résultats et le classement.
- `npm run test:browser` utilise Chrome installé sur le Mac et des profils temporaires. Relancer avec `WIKI=1 npm run test:browser` pour faire le tirage sur Wikipédia. Ces essais utilisent une base distincte en mémoire.
- Le serveur conserve ses données dans `data/game.sqlite`. Les fichiers de ce répertoire sont privés et ignorés par Git. Une connexion à Wikipédia est nécessaire pour alimenter les nouveaux tirages. Le modèle fastText est réutilisé localement. Un mot rare ou un nom propre absent du modèle peut toujours être trouvé par saisie directe. Les homographes peuvent révéler plusieurs sens ou formes d’un même mot.

## Lecture et saisie

- Le zoom automatique ajuste le titre et le texte à la zone disponible. Les boutons − et + le remplacent par un zoom manuel. Cliquer sur le pourcentage réactive l’ajustement automatique.
- Faire glisser les deux séparateurs ou utiliser les flèches gauche et droite après les avoir sélectionnés au clavier. Double-clic ou Entrée pour réinitialiser une largeur. Les boutons de la barre de jeu masquent chaque panneau. Ces préférences restent dans le navigateur.
- 🟩 indique les correspondances dans le titre et le corps, y compris les flexions. 🟨 compte les masques qui reçoivent un premier indice ou un meilleur indice. Ces deux valeurs décrivent l’essai au moment de la saisie. Elles sont privées. Le pourcentage de progression ne compte que les occurrences distinctes révélées dans le corps.
- ↑ et ↓ parcourent les propositions de l’onglet, y compris les refus et les doublons. Après rechargement, seules les propositions acceptées restent accessibles. Une proposition refusée ne compte pas comme un essai.
- Les formes de l’article et les nombres sont toujours jouables. Le serveur vérifie les autres mots avec Lefff et [an-array-of-french-words](https://github.com/words/an-array-of-french-words) (Zeke Sikelianos, MIT). En cas d’absence, il envoie le mot et ses variantes de casse à [l’API du Wiktionnaire](https://fr.wiktionary.org/wiki/Spécial:ApiSandbox) pour rechercher des entrées en français. Aucune identité ni information de salon n’est envoyée. Une erreur de connexion est signalée séparément.
- Les nouveaux tirages conservent les indices et les exposants de Wikipédia. Par exemple, « XXᵉ » donne deux masques pour « XX » et « e ». Les anciens tirages conservent leur découpage enregistré pour préserver la progression des joueurs.
