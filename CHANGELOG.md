# Journal des versions de @react-consulting/rc-kit

# [0.20.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.19.0...v0.20.0) (2026-12-14)

### Features

* **devkit:** jetons CLI_* lus dans le projet Infisical partagé « React Consulting - Shared », passés à wrangler (secrets, deploy, D1) ; cliSecret exporté ([69689bd](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/69689bd2f0047342a82a27eef80b648bb58d9297))

# [0.19.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.18.0...v0.19.0) (2026-12-14)

### Features

* **devkit:** envAliases (un nom de framework tiré d'une seule clé Infisical, pour secrets:pull, secrets:push et projectSecrets) et variables de build Workers Builds écrites par rc secrets:push en production (build et apps.<app>.build : vars, public, secrets ; jeton CLOUDFLARE_API_TOKEN ou CLI_CLOUDFLARE_TOKEN d'Infisical, clés CLI_ jamais signalées) ; règle Turnstile : Infisical ne porte que TURNSTILE_SITE_KEY et TURNSTILE_SECRET_KEY ([3944dc4](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/3944dc48351f30f24eb03a2728b8c3013df52a77))

# [0.18.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.17.0...v0.18.0) (2026-12-10)

### Bug Fixes

* **secrets:** session Infisical reconnue par le profil actif de la CLI 0.45 ([efdc066](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/efdc06679b5bcb96577601d60a95d4e891b1874b))

### Features

* **devkit:** commandes de dépôt communes aux projets ([3c168eb](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/3c168eb33b3e6694e92edc1ea7249e6ddbfc77b9))
* **observability:** listes d'autorisation exportées, retrait des charges de modèle, options navigateur plus souples ([b0dd30c](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/b0dd30c2318ff7348028c1f5afa2a835181de7fb))

# [0.17.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.16.0...v0.17.0) (2026-12-07)

### Features

* **dev-ports:** ports de dev communs, routes et plage Pupitre d'abord ([1c38d5f](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/1c38d5f9e3de55b285644ab337992e458f9c6e89))

# [0.16.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.15.1...v0.16.0) (2026-12-07)

### Features

* **rules:** préfixe de langue obligatoire dans les URL, socle SEO et GEO du site public ([811555c](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/811555c1b796439e1d3b43db9f3b30230c0d418f))

## [0.15.1](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.15.0...v0.15.1) (2026-12-07)

### Bug Fixes

* **devkit:** sources exportées compatibles avec erasableSyntaxOnly ([6089036](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/60890365a3b5f4bd7a5c9941920000f021c164f0))

# [0.15.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.14.5...v0.15.0) (2026-12-07)

### Features

* **claude:** skill orchestrate et agents scout, implementer, git-shipper, plugin 0.9.0 ([3c0220c](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/3c0220c5917b4e3c5c0283ab19562c9f83284b5c))
* **secrets:** identité machine Infisical, export @react-consulting/rc-kit/secrets ([ef7fa66](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/ef7fa660866a15b76355f97eb1104f3e0d0b2a52))

## [0.14.5](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.14.4...v0.14.5) (2026-12-06)

### Bug Fixes

* **kit-migrate:** sentry-expo-upload-sourcemaps n'est pas l'ancien script ([ed393cd](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/ed393cd7d238b1fc28e17538da3459f7d0de593c))

## [0.14.4](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.14.3...v0.14.4) (2026-12-06)

### Bug Fixes

* **kit-migrate:** imports de scripts/lib/build-commit-sha vers @react-consulting/rc-kit/build ([3351347](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/3351347d1732560be28e7dae3271b76d7a25555d))

## [0.14.3](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.14.2...v0.14.3) (2026-12-06)

### Bug Fixes

* **sourcemaps:** un envoi refusé par Sentry n'arrête plus un build local ([1c4dd6a](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/1c4dd6add3490c4c4502a1bf43bf08270871e7e3))

## [0.14.2](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.14.1...v0.14.2) (2026-12-06)

### Bug Fixes

* **kit-migrate:** un ancien script cité seulement dans les listes d'exclusion est supprimé ([37c95e1](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/37c95e13aaac04a837780ceb788d996c62b8d359))

## [0.14.1](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.14.0...v0.14.1) (2026-12-06)

### Bug Fixes

* **kit-migrate:** les apps de rc.config.json hors workspaces sont migrées ([a7e1e64](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/a7e1e6474b894d80ddd0cbefc62197de506cd0eb))

# [0.14.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.13.4...v0.14.0) (2026-12-06)

### Features

* **build:** rc build:sha donne le commit du build à un --define Wrangler ([a38b0ed](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/a38b0ed4fc1c8feebbaffc1bf790a845ba4f25b7))

## [0.13.4](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.13.3...v0.13.4) (2026-12-06)

### Bug Fixes

* **kit-migrate:** bun run op:sync dans le code et les règles du projet ([c2e060e](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/c2e060e84dde2717acfbd5301e1fb517dbd61bd9))

## [0.13.3](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.13.2...v0.13.3) (2026-12-06)

### Bug Fixes

* **kit-migrate:** op:sync dans CLAUDE.md, AGENTS.md et les fichiers jsonc ([6d15724](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/6d1572446e11ebe267c6d5e53b686e646b1ffc92))

## [0.13.2](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.13.1...v0.13.2) (2026-12-06)

### Bug Fixes

* **kit-migrate:** actions GitHub, appels à op:sync dans le code et fichiers .example ([cb5614e](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/cb5614ef968c9906bb88bd9b8085ed896f74ede4))

## [0.13.1](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.13.0...v0.13.1) (2026-12-06)

### Bug Fixes

* **kit-migrate:** une seule note pour le script op:sync renommé ([57e3ff0](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/57e3ff07457945bc5385b0c57b904c78a17a680e))

# [0.13.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.12.1...v0.13.0) (2026-12-06)

### Bug Fixes

* **package:** exclure les artefacts locaux du paquet et recréer AGENTS.md dans rc new ([45a7331](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/45a73316d2af1d6da71d75863d14d3ec73a18d60))

### Features

* kit as a standalone npm package, new build commands and kit:migrate ([977b8b1](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/977b8b13f35d3b7438b6aa8a0a927fb41e2ae688))
* le paquet npm s'appelle @react-consulting/rc-kit ([d2433c6](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/d2433c619643a425e9ae3b61bd4841eb126d6091))

## [0.12.1](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.12.0...v0.12.1) (2026-12-06)

### Bug Fixes

* **release:** chemin du bin sans ./ pour que npm ne réécrive pas le paquet ([3fefba7](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/3fefba7772dc1531a2706d00e72bca888cb3c3c3))

# [0.12.0](https://github.com/React-Consulting-SARL-AU/rc-kit/compare/v0.11.0...v0.12.0) (2026-12-06)

### Bug Fixes

* **db:** ENVIRONMENT=production pour --production, règle des données de référence par migration ([fb6f763](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/fb6f763734e55298d5156de84ce535403cc3d81a))

### Features

* **release:** publication npm de @react-consulting/rc-kit par semantic-release ([b499647](https://github.com/React-Consulting-SARL-AU/rc-kit/commit/b4996473d81e84c95a0c8ec5d7e4b329014e4d81))
