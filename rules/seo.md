## Site public : URLs, SEO et GEO

### Préfixe de langue

- **Toute URL de page commence par son préfixe de langue** (`/fr/…`, `/en/…`), langue par défaut comprise, même sur un site qui n'a encore qu'une langue. Seuls les fichiers techniques restent à la racine : `/robots.txt`, `/sitemap.xml`, `/llms.txt`, favicons, manifest, images Open Graph, `/api/*`, `/media/*`.
- `/` n'est pas une page : le Worker répond par une redirection 302 vers l'accueil de la langue préférée du navigateur (`Accept-Language`, sinon la langue par défaut), avec `Vary: Accept-Language` et `Cache-Control: private, no-store`. Une ancienne URL sans préfixe redirige en 301 vers sa nouvelle adresse.
- Astro : `i18n.routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false }` et `trailingSlash: "always"`. Le chemin de chaque page, par langue, vit dans une seule table (`pagePath(page, locale)`) que liens, sélecteur de langue, canonical, sitemap et `llms.txt` lisent. Les slugs traduits sont permis (`/fr/mentions-legales/`, `/en/legal-notice/`).

### SEO

- Chaque page déclare `<html lang>`, un `<link rel="canonical">` absolu, un `alternate hreflang` par langue plus `x-default` (`/` pour l'accueil, la langue par défaut ailleurs), `meta robots`, et les balises Open Graph et Twitter (image 1200 × 630 par langue, avec son texte alternatif).
- `sitemap.xml`, `robots.txt` (avec sa ligne `Sitemap:`) et `llms.txt` sont des routes Astro pré-rendues, générées depuis les mêmes contenus que les pages : jamais un fichier écrit à la main dans `public/`.
- Données structurées : un seul `@graph` JSON-LD par page (`Organization`, `WebSite`, `WebPage`, puis `Person`, `SoftwareApplication`, `FAQPage` ou `BreadcrumbList` selon la page), relié par des `@id` et construit depuis le contenu affiché. Aucun fait absent de la page.
- Une page 404 dans la langue du préfixe, servie avec le statut 404 et `noindex`.

### GEO (moteurs génératifs)

- Le contenu visible répond en phrases factuelles et autonomes à qui, quoi, où, pour qui et comment contacter ; une FAQ courte quand elle reprend des faits déjà présents sur le site.
- `llms.txt` (format llmstxt.org) résume l'entité, ses produits, ses personnes, sa FAQ et liste les pages de chaque langue.
- `robots.txt` déclare ses `Content-Signal` et n'exclut pas les robots d'IA sans décision explicite du projet. Vérifier aussi la zone Cloudflare (*AI Crawl Control*, *Bot Fight Mode*), qui peut les bloquer avant le Worker.
