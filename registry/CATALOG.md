# Catalogue du registre `@rc`

Généré par `bun run catalog` depuis `registry.json` : ne pas éditer à la main.
Installer un élément : `bunx shadcn@latest add @rc/<nom>` (voir README.md).

| Nom | Type | Rôle | Dépendances @rc | Paquets npm |
| --- | --- | --- | --- | --- |
| `theme` | theme | Tokens sémantiques du contrat rules/ui.md (`@theme` Tailwind 4, valeurs neutres) et animations des composants (shimmer, fade-in, pop-in, rise, sheet-up). À importer puis surcharger dans le thème du projet. | — | — |
| `utils` | lib | `cn()` : fusion de classes clsx + tailwind-merge, importée par tous les composants depuis `@/lib/utils`. | — | `clsx`, `tailwind-merge` |
| `ui-labels` | lib | Textes et locale des composants partagés (français par défaut) et `UiLabelsProvider` pour brancher l'i18n du projet. | — | — |
| `calendar-days` | lib | Calcul sur des jours ISO `YYYY-MM-DD` sans décalage de fuseau : mois, semaines commençant le lundi, bornes, format `Intl`. | — | — |
| `use-online` | hook | Hook : connexion du navigateur (online/offline) via useSyncExternalStore. | — | — |
| `use-copy-to-clipboard` | hook | Hook : copie dans le presse-papiers, `copied` vrai deux secondes, toast d'erreur si refusé. | `ui-labels` | `sonner` |
| `use-stale-queries` | hook | Hook TanStack Query : requêtes affichées dont la dernière actualisation a échoué, avec `retry()`. | — | `@tanstack/react-query` |
| `avatar` | ui | Photo ronde ou initiales en repli (Base UI Avatar), tailles xs→xl, couleur choisie par la personne ; exporte aussi `initials()`. | `utils` | `@base-ui/react` |
| `avatar-stack` | ui | Quelques avatars superposés suivis d'un « +n » pour le reste. | `avatar`, `utils` | — |
| `back-link` | ui | Lien « ← Retour » au-dessus d'un en-tête de détail ; le lien du routeur se passe en `render`. | `utils` | `@base-ui/react`, `lucide-react` |
| `badge` | ui | Petite étiquette de statut à tons sémantiques (neutral, ink, accent, success, warn, danger). | `utils` | — |
| `button` | ui | Bouton à variantes (primary, ink, secondary, ghost, danger, destructive), tailles sm/md/lg, état `loading` ; exporte `buttonClassName()`. | `spinner`, `utils` | — |
| `callout` | ui | Encadré d'alerte ou d'information (danger, warn, success, info) avec titre, texte et action. | `utils` | `lucide-react` |
| `calendar` | ui | Grille de calendrier commune : navigation clavier, vue des mois, bornes `min` / `max`, aperçu d'une période au survol. | `calendar-days`, `icon-button`, `ui-labels`, `utils` | `lucide-react` |
| `calendar-popover` | ui | Champ déclencheur et popover d'un calendrier, en feuille basse sur mobile, focus posé sur le jour actif : la base de `date-picker` et `date-range-picker`. | `calendar`, `input`, `select`, `utils` | `@base-ui/react`, `lucide-react` |
| `card` | ui | Surface bordée avec en-tête optionnel (surtitre, titre, description, actions) et corps paddé ou `flush`. | `eyebrow`, `utils` | — |
| `character-counter` | ui | Jauge de longueur avec zone idéale (titres et meta descriptions SEO), statut court/idéal/long. | `utils` | — |
| `checkbox` | ui | Case à cocher Base UI avec libellé et aide cliquables sur toute la ligne ; `CheckboxBox` pour la case seule. | `field`, `utils` | `@base-ui/react`, `lucide-react` |
| `choice-cards` | ui | Choix unique parmi quelques options qui méritent une phrase : boutons radio en grandes cartes. | `checkbox`, `label`, `utils` | `lucide-react` |
| `color-tag` | ui | Pastille de couleur choisie par l'utilisateur devant un libellé (catégorie, équipe), en ligne ou en puce. | `utils` | — |
| `combobox` | ui | Champ texte libre avec suggestions groupées (Base UI Autocomplete), filtre insensible aux accents, correspondance surlignée. | `input`, `select`, `ui-labels`, `utils` | `@base-ui/react`, `lucide-react` |
| `confirm-button` | ui | Action destructive confirmée par un second clic dans les 4 s, sans boîte de dialogue ; texte ou icône seule. | `button`, `icon-button`, `tooltip`, `ui-labels`, `utils` | `lucide-react` |
| `confirm-dialog` | ui | Boîte de confirmation Base UI AlertDialog (danger ou neutre) qui attend un `onConfirm` asynchrone avant de se fermer. | `button`, `ui-labels`, `utils` | `@base-ui/react`, `lucide-react` |
| `copy-button` | ui | Copie une valeur dans le presse-papiers et l'indique deux secondes ; bouton texte ou icône seule. | `button`, `icon-button`, `ui-labels`, `use-copy-to-clipboard`, `utils` | `lucide-react` |
| `date-picker` | ui | Choix d'un jour dans le calendrier commun, valeur ISO, bornes `min` / `max`, effacement optionnel, feuille basse sur mobile. | `button`, `calendar`, `calendar-days`, `calendar-popover`, `ui-labels` | `lucide-react` |
| `date-range-picker` | ui | Choix d'une période dans le calendrier commun (`onValueChange`, valeur vide possible, nom accessible par `aria-label` ou `Field`), heures, fin ouverte et effacement optionnels, feuille basse sur mobile. | `button`, `calendar`, `calendar-days`, `calendar-popover`, `checkbox`, `date-picker`, `input`, `ui-labels` | `@base-ui/react`, `lucide-react` |
| `detail-header` | ui | En-tête de page de détail : surtitre, badges, titre, sous-titre, média et actions (deux par ligne sur mobile). | `eyebrow` | — |
| `detail-row` | ui | Ligne libellé / valeur alignée pour les faits d'une carte. | `utils` | — |
| `dialog` | ui | Modale centrée Base UI Dialog avec titre, description, corps défilant et pied d'actions. | `tooltip`, `ui-labels`, `utils` | `@base-ui/react`, `lucide-react` |
| `empty-state` | ui | État vide d'une liste : icône, titre, texte et actions, dans une carte ou encadré seul. | `utils` | `lucide-react` |
| `error-state` | ui | Lecture en échec expliquée simplement (hors ligne, 403, 404, erreur) avec bouton Réessayer ; `ErrorReadersProvider` pour lire les erreurs du projet, détails techniques en dev, ton sombre. | `retry-button`, `ui-labels`, `use-online`, `utils` | `lucide-react` |
| `eyebrow` | ui | Petite ligne en capitales au-dessus d'un titre ou d'une valeur. | `utils` | — |
| `fab` | ui | Bouton d'action principal flottant sous le pouce sur mobile, masqué à partir de `lg`. | `utils` | `lucide-react` |
| `field` | ui | Champ de formulaire : libellé, contrôle, aide et erreur reliés par `aria-describedby` via contexte (id généré si besoin), mise en évidence d'une valeur pré-remplie ; exporte `FieldGroup`, `FieldHint`, `joinIds`. | `field-error`, `label`, `utils` | — |
| `field-error` | ui | Message d'erreur de champ en `role=alert`, couleur danger et icône. | — | `lucide-react` |
| `field-grid` | ui | Grille de champs côte à côte qui aligne libellés, contrôles et aides (subgrid), 2 à 4 colonnes. | `utils` | — |
| `file-picker` | ui | Zone de dépôt / sélection de fichiers et liste des fichiers choisis, chacun retirable ; exporte `fileSizeLabel()`. | `tooltip`, `ui-labels`, `utils` | `lucide-react` |
| `filter-chips` | ui | Filtre à valeur unique en rangée de puces (compteur, pastille de couleur), défilante sur mobile. | `utils` | — |
| `form-section` | ui | Section titrée d'un formulaire long, avec description et action. | `utils` | — |
| `form-sheet` | ui | Sheet d'édition d'un enregistrement branchée sur react-hook-form : vrai formulaire, reset à l'ouverture, garde des modifications, pied standard. | `button`, `sheet`, `ui-labels` | `react-hook-form` |
| `icon-button` | ui | Bouton à icône seule dont le libellé obligatoire devient tooltip et nom accessible. | `button`, `spinner`, `tooltip`, `utils` | `lucide-react` |
| `input` | ui | Champ texte aux tokens du kit, unité optionnelle dans le champ (€, km), relié au `Field` ; exporte `CONTROL_CLASS_NAME`. | `field`, `utils` | — |
| `label` | ui | Libellé de champ avec marque obligatoire ou mention facultatif. | `ui-labels`, `utils` | — |
| `list-row` | ui | Liste `divide-y` et ligne type : média, titre, méta, actions. | `utils` | — |
| `loading-state` | ui | Indicateur de chargement en ligne (spinner + libellé) annoncé aux lecteurs d'écran. | `spinner`, `utils` | — |
| `localized-field` | ui | Un texte en plusieurs langues : langue de référence d'abord, autres derrière des onglets, traductions manquantes signalées. | `field`, `field-error`, `input`, `label`, `textarea`, `ui-labels`, `utils` | — |
| `markdown-text` | ui | Rendu sans HTML du petit markdown d'un assistant IA : titres, listes, gras. | `utils` | — |
| `menu` | ui | Menu d'actions Base UI derrière un bouton (actions de ligne, « plus »), groupes séparés, actions dangereuses. | `utils` | `@base-ui/react`, `lucide-react` |
| `money-input` | ui | Montant saisi en unités (« 12,50 ») et rendu en centimes, unité dans le champ ; exporte `parseCents()`. | `input` | — |
| `month-day-select` | ui | Jour de l'année sans année (MM-DD) en deux selects : début de saison, fermeture annuelle. | `select`, `ui-labels` | — |
| `numbered-step` | ui | Étape numérotée d'un long formulaire ou parcours, coche une fois faite. | `utils` | `lucide-react` |
| `page-actions` | ui | Portail qui laisse les routes enfants remplir les actions d'un en-tête monté par le layout. | — | — |
| `page-header` | ui | En-tête de page : surtitre, titre, description et zone d'actions. | `eyebrow` | — |
| `pending` | ui | Région de chargement annoncée une seule fois, squelettes masqués aux lecteurs d'écran. | `ui-labels` | — |
| `person-option` | ui | Fabrique d'options de Select pour une personne (avatar + nom) et pour « personne ». | `avatar`, `select` | `lucide-react` |
| `popover` | ui | Petit panneau flottant Base UI ancré à son déclencheur, titre et description accessibles. | `utils` | `@base-ui/react` |
| `progress-bar` | ui | Barre de progression accessible (`role=progressbar`, `aria-valuetext`) à tons sémantiques. | `utils` | — |
| `query-view` | ui | Affichage standard d'une requête TanStack Query : squelette, erreur avec réessai, hors ligne, vide, puis données. | `error-state`, `pending`, `skeleton` | `@tanstack/react-query` |
| `retry-button` | ui | Bouton « Réessayer » avec état en cours. | `button`, `ui-labels` | `lucide-react` |
| `rich-text-editor` | ui | Éditeur Tiptap restreint (paragraphes, listes, citation, gras, italique, souligné, liens sûrs ou validés par le projet) avec barre d'outils et popover de lien. | `button`, `field-error`, `icon-button`, `input`, `label`, `tooltip`, `ui-labels`, `utils` | `@base-ui/react`, `@tiptap/extensions`, `@tiptap/pm`, `@tiptap/react`, `@tiptap/starter-kit`, `lucide-react` |
| `save-bar` | ui | Barre sous un panneau édité : signale les modifications en attente, Annuler / Enregistrer. | `button`, `ui-labels`, `utils` | `lucide-react` |
| `search-input` | ui | Champ de recherche de liste avec icône et bouton d'effacement. | `icon-button`, `input`, `ui-labels`, `utils` | `lucide-react` |
| `search-select` | ui | Select long avec champ de recherche dans le popup (Base UI Combobox), options groupées et icônes. | `input`, `select`, `ui-labels`, `utils` | `@base-ui/react`, `lucide-react` |
| `section-tabs` | ui | Onglets de sous-pages (liens du routeur) en contrôle groupé ; état actif via `aria-current` ou `data-status`. | `utils` | — |
| `segmented` | ui | Choix unique parmi 2 à 5 options courtes, toutes visibles (radios en contrôle segmenté). | `label`, `utils` | — |
| `select` | ui | Liste déroulante Base UI Select pour une liste courte, feuille du bas sur mobile : options groupées, icônes, aides, contrôlée ou non ; exporte les classes partagées. | `field`, `input`, `utils` | `@base-ui/react`, `lucide-react` |
| `sheet` | ui | Panneau Base UI Dialog : feuille du bas sur mobile, panneau latéral sur desktop, icône de titre, garde des saisies non enregistrées. | `button`, `tooltip`, `ui-labels`, `utils` | `@base-ui/react`, `lucide-react` |
| `skeleton` | ui | Squelettes de chargement animés : texte, lignes, tuiles, carte, grille, en-tête de page, colonnes de détail. | `utils` | — |
| `spinner` | ui | Icône de chargement qui tourne. | `utils` | `lucide-react` |
| `stale-notice` | ui | Avis unique quand des actualisations échouent alors que les anciennes données restent affichées. | `retry-button`, `ui-labels`, `use-stale-queries`, `utils` | `lucide-react` |
| `stat-tile` | ui | Tuile de chiffre clé avec libellé, aide, icône, chargement et lien optionnel (`render`). | `eyebrow`, `skeleton`, `utils` | `@base-ui/react`, `lucide-react` |
| `stepper` | ui | Compteur avec grands boutons − / + (personnes, nuits, quantités). | `label`, `tooltip`, `ui-labels`, `utils` | `lucide-react` |
| `suggestion-strip` | ui | Bandeau de suggestion prête à appliquer en un clic (réponse IA, valeur proposée). | `eyebrow`, `utils` | `lucide-react` |
| `swatch-picker` | ui | Choix d'une couleur dans une palette fournie par le projet ; garde au besoin une couleur enregistrée hors palette. | `label`, `ui-labels`, `utils` | `lucide-react` |
| `switch` | ui | Interrupteur Base UI Switch avec libellé et aide, contrôlé ou non, ton clair ou sombre. | `checkbox`, `utils` | `@base-ui/react` |
| `tabs` | ui | Onglets Base UI Tabs pour des panneaux d'une même page, indicateur animé et compteurs ; panneaux cachés gardés montés au besoin (formulaires multilingues). | `utils` | `@base-ui/react` |
| `textarea` | ui | Zone de texte multiligne aux mêmes styles et liaisons que `Input`. | `input`, `utils` | — |
| `timezone-select` | ui | Tous les fuseaux IANA groupés par région avec décalage du jour, préférés en tête. | `search-select`, `select`, `ui-labels` | — |
| `toaster` | ui | Toaster sonner stylé aux tokens du kit, icônes Lucide et libellés de `ui-labels` ; `toast.success()` / `toast.error()` partout. | `ui-labels` | `lucide-react`, `sonner` |
| `tooltip` | ui | Infobulle Base UI Tooltip qui nomme aussi son déclencheur ; `TooltipProvider` à monter à la racine. | — | `@base-ui/react` |
| `weekday-picker` | ui | Choix de plusieurs jours de la semaine (ISO 1 = lundi), noms localisés. | `label`, `ui-labels`, `utils` | — |
| `yes-no` | ui | Booléen lisible sans couleur (✓ Oui / – Non) pour tableaux et fiches. | `ui-labels` | `lucide-react` |
| `dev-tools-contract` | lib | Contrat typé des routes `/api/dev/*` (environnement, boîte mail de dev) partagé par la barre de dev et le plugin Elysia. | — | — |
| `dev-toolbar` | block | Barre de dev flottante (local uniquement) : boîte mail de dev qui capture les e-mails, liens d'action en un clic, environnement, onglets de projet dans `project-dev-toolbar.tsx`, hors du build de production. | `dev-tools-contract`, `query-view`, `skeleton`, `spinner`, `tooltip`, `ui-labels`, `utils` | `@tanstack/react-query`, `lucide-react`, `sonner` |
| `dev-inbox-api` | lib | Côté serveur : plugin Elysia `devRoutes()` (404 hors ENVIRONMENT=local), boîte mail de dev sur R2 `dev-inbox/` et expéditeur qui capture les e-mails au lieu de les envoyer. | `dev-tools-contract` | `elysia` |
