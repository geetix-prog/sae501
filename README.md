# sae501

Monorepo pnpm.

```
apps/
├── web/            Site Next.js
│   ├── public/     Fichiers statiques
│   └── src/app/    Pages et layouts (App Router)
└── api/            Backend (à créer)
```

L'alias d'import `@/` pointe vers `apps/web/src/`.

## Démarrer

```bash
pnpm install
pnpm dev
```

Le site est accessible sur http://localhost:3000.

## Commandes (à la racine)

| Commande       | Effet                              |
| -------------- | ---------------------------------- |
| `pnpm dev`     | Lance toutes les applications      |
| `pnpm dev:web` | Lance uniquement le site           |
| `pnpm build`   | Compile toutes les applications    |
| `pnpm lint`    | Vérifie le code                    |

Ajouter une dépendance au site : `pnpm --filter web add <paquet>`.
