# EduStar

Page d'accueil des révisions de collège : elle regroupe les cours et les jeux de révision.

Je fais ces outils pour aider mon fils, en 5e, à apprendre et à réviser. C'est loin d'être complet : juste quelques outils pour l'aider, pas un programme de cours.

- [Prépa dictée du brevet](https://tekio.org/prepa-dictee-brevet/) : cours pour préparer la dictée du brevet.
- [OrthoStar](https://tekio.org/orthostar/) : jeu d'orthographe (lexique, grammaire, conjugaison).
- [VerbStar](https://tekio.org/verbstar/) : jeu sur les verbes anglais.
- [AtlasStar](https://tekio.org/atlasstar/) : jeu d'histoire et géographie 5e, avec son [cours](https://tekio.org/prepa-histoire-geo/).
- [HablaStar](https://tekio.org/hablastar/) : jeu d'espagnol 5e, avec son [cours](https://tekio.org/prepa-espagnol/).
- [Bac : SVT, spécialité première](https://tekio.org/bac-premiere-spe-svt/) : cours de SVT, niveau lycée.

En ligne : https://tekio.org/edustar/

## Pages et menu

- `index.html` (Accueil) : la liste des jeux et des cours.
- `profil.html` : les joueurs de ce navigateur et leurs étoiles dans chaque jeu.
- `classement.html` : classement général, somme des étoiles de tous les jeux.
- Menu commun (`edustar.js`) : Accueil, Profil, Classement, puis un lien par jeu. Pour ajouter un jeu, l'ajouter à la liste `GAMES` de `edustar.js` et à l'accueil.

Les étoiles sont lues dans le stockage local du navigateur : chaque jeu y tient une entrée
`<jeu>:leaderboard:<joueur>` (nom, total d'étoiles), et les sites voisins de tekio.org partagent ce stockage. Un joueur
est reconnu par son nom, sans tenir compte de la casse. Rien n'est envoyé sur le réseau ; les classements de groupe, en
ligne, restent dans chaque jeu.

Un jeu absent du serveur de scores porte `online: false` dans `GAMES` : il figure dans le menu, le profil et le
classement local, pas dans le partage en ligne ni dans la sauvegarde.

Les liens vers les projets sont relatifs (`../orthostar/`…) : ils fonctionnent en ligne, où tous les sites sont voisins sur tekio.org, et en local quand les dépôts sont côte à côte. Chaque jeu renvoie vers EduStar par l'icône de sa barre du haut et par « Autres jeux ».

## Licence

MIT, voir `LICENCE`.
