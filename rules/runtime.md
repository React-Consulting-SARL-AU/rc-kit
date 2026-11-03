## Pièges connus du runtime

- **Elysia sur workerd** : `new Elysia({ aot: false })`, workerd interdit `new Function` à la requête. Conséquence : un `t.UnionEnum` optionnel absent est rempli avec sa première valeur ; les filtres de query optionnels sont des chaînes validées à la main.
- **Prisma sur D1** : client généré pour Cloudflare (`@prisma/adapter-d1`), instancié par requête à partir du binding `DB`. Les migrations sont des fichiers SQL écrits par diff du schéma (`prisma migrate diff`) contre une base fantôme SQLite, puis appliqués par `wrangler d1 migrations apply`. Lectures publiques sur les réplicas (`withSession("first-unconstrained")`), écritures et back office sur le primaire.
- **E-mails en local** : avec `ENVIRONMENT=local`, rien ne part ; chaque e-mail est rangé dans la boîte de dev (R2 local, préfixe `dev-inbox/`) et lisible dans la barre de dev de l'admin (`/api/dev/*`, 404 hors local). Bloc `@rc/dev-toolbar`.
- **Workers AI** : le binding `ai` est toujours distant, même en local ; on passe toujours par l'AI Gateway du projet et les sorties du modèle sont filtrées avant d'atteindre un formulaire. Rien n'est enregistré sans action humaine.
- **Images** : redimensionnées en WebP dans le navigateur avant l'envoi ; R2 ne stocke que les variantes utiles, servies en cache immuable.
- **Turnstile** : clés publiques dans `packages/shared/src/edge/turnstile.ts`, secret `TURNSTILE_SECRET_KEY` côté admin, clés de test en local.
