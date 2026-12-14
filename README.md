# La résidence — jeu-ville

Jeu de ville multijoueur dans le navigateur, tout public, gratuit. On entre dans les bâtiments,
on y discute, on décore son chez-soi. **Le premier morceau est le hall de la résidence** : c'est là
qu'on arrive, qu'on achète au comptoir, et qu'on attend son colis.

Le projet est né sur un serveur Colyseus (gabarit officiel `create-colyseus-app`, voir la structure
en bas de page).

## Ce que ce morceau sait faire

- On entre avec un pseudo dans l'adresse (`?pseudo=Mia`), sans compte ni mot de passe.
- On voit les autres joueurs présents, avec leur nom et une couleur.
- On se déplace aux flèches (ou Z Q S D) ou en cliquant une case voisine.
- Le **serveur** est le seul maître de l'état : il borne les déplacements (une case à la fois,
  dans le hall) et renvoie la position vraie à tout le monde. Impossible de se téléporter ou de
  sortir de la pièce en trichant.
- Si la connexion tombe, la page réessaie toute seule au bout de trois secondes.

## Comment ça tourne

- **Colyseus 0.18** (serveur autoritaire, MIT) + **Phaser 4** (affichage 2D, MIT).
- Un seul serveur Node sert la page **et** les connexions : une seule adresse, aucun souci de port
  ni de sécurité entre deux domaines.
- La salle s'appelle `hall`. La grille et le mobilier vivent dans `src/shared/hall.ts`, partagés
  entre le serveur (qui borne) et le client (qui dessine) — une seule vérité.

## Commandes

```bash
npm install          # installer
npm start            # développement (rechargement à chaud, tout sur un port)
npm test             # les preuves : deux joueurs se voient, l'un bouge, l'autre le voit
npm run build        # construire la page (dist/client) et le serveur (dist/server)
npm run loadtest     # connecter N clients simulés (@colyseus/loadtest)
NODE_ENV=production node dist/server/server.mjs
```

Le port vient de `.env.production` (2567). La page de santé est `/api/sante`.

## Structure

- `src/app.config.ts` — configuration du serveur : salles, routes, page servie
- `src/rooms/HallRoom.ts` — la salle du hall (arrivées, départs, déplacements)
- `src/rooms/schema/HallState.ts` — ce qui est synchronisé : les joueurs présents
- `src/shared/hall.ts` — dimensions du hall, mobilier, points d'apparition
- `src/client/index.ts` — l'affichage et les commandes
- `test/HallRoom.test.ts` — démarre le vrai serveur et connecte de vrais clients
- `loadtest/example.ts` — clients simulés

## Où on en est

Jalon 2 du plan : **deux joueurs se voient bouger dans une même pièce**. La suite, dans l'ordre :
le comptoir, les livraisons, les étages d'appartements, l'ascenseur, la piscine sur le toit.

## Licence

Distribué sous licence **MIT** — voir le fichier [LICENSE](LICENSE).
