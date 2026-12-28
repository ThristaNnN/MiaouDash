# Miaou Dash

Jeu d’arcade mobile dans lequel Momo, un chat roux, court automatiquement sur les toits. L’application est disponible en PWA responsive et dans une enveloppe Android Capacitor, utilisable au doigt en paysage ou en portrait.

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
- Projet Android natif avec icônes adaptatives et splash screen Momo.

## Commandes

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Les serveurs de développement et de prévisualisation écoutent uniquement sur `127.0.0.1`.

## Application Android

Prérequis : Node.js 22 ou supérieur, JDK 21 et Android SDK avec les packages `platforms;android-36` et `build-tools;36.0.0`.

```sh
npm run sync:android
npm run build:android
```

La commande de build produit l’APK debug dans `android/app/build/outputs/apk/debug/app-debug.apk`. Configurer `ANDROID_HOME` ou le fichier `android/local.properties` avec le chemin du SDK sur ta machine. La signature de release n’est pas configurée dans ce prototype.

## Structure

- `src/core/game.ts` : simulation déterministe indépendante du navigateur.
- `src/render/renderer.ts` : dessin Canvas 2D, décors, personnage et particules.
- `src/main.ts` : boucle de jeu, entrées, interface et stockage local.
- `src/audio.ts` : effets sonores et vibrations.
- `tests/game.test.mjs` : tests du moteur avec le runner Node.js.
- `public/` : manifeste, icônes et service worker.
- `android/` : application native Capacitor.
- `public/logo.svg` : logo transparent utilisé dans l’interface.
- `capacitor.config.ts` : configuration de l’enveloppe native.

Le prototype ne contient ni compte, ni publicité, ni classement en ligne, ni achat intégré.
