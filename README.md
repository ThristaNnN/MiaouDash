# Miaou Dash

Prototype de jeu d’arcade mobile dans lequel Momo, un chat roux, court automatiquement sur les toits. L’application est une PWA responsive, utilisable au doigt en paysage ou en portrait.

## Contrôles

- **Toucher** : sauter.
- **Maintenir pendant le saut** : planer.
- **Relâcher après un appui long** : plonger.
- **Espace** ou **flèche haut** : mêmes actions au clavier.

Collecter les poissons remplit la jauge Turbo. Pendant le Turbo Miaou, Momo attire les poissons et détruit les obstacles. Le record, le réglage du son et le réglage des animations sont conservés localement.

## Fonctionnalités du prototype

- Cinq familles d’obstacles et difficulté progressive.
- Poissons, combos, bonus de frôlement, particules et Turbo Miaou.
- Tutoriel contextuel qui suit le geste en cours.
- Sons générés avec Web Audio et vibrations sur appareils compatibles.
- Pause automatique lorsque la page perd le focus.
- Mode animations réduites.
- Manifeste PWA et fonctionnement hors ligne après la première visite de la version de production.

## Commandes

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Les serveurs de développement et de prévisualisation écoutent uniquement sur `127.0.0.1`.

## Structure

- `src/core/game.ts` : simulation déterministe indépendante du navigateur.
- `src/render/renderer.ts` : dessin Canvas 2D, décors, personnage et particules.
- `src/main.ts` : boucle de jeu, entrées, interface et stockage local.
- `src/audio.ts` : effets sonores et vibrations.
- `tests/game.test.mjs` : tests du moteur avec le runner Node.js.
- `public/` : manifeste, icône et service worker.

Le prototype ne contient ni compte, ni publicité, ni classement en ligne, ni achat intégré.
