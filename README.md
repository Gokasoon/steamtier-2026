# SteamTier 2026

> Crée, personnalise et partage facilement la tier list des jeux Steam auxquels tu as joué en **2026** — 100 % natif, gratuit et sans base de données.

🌐 **Démo en ligne :** [steamtier-2026.netlify.app](https://steamtier-2026.netlify.app)

---

## Fonctionnalités

- **Connexion Steam sans friction** :
  - Authentification officielle **Steam OpenID 2.0** (*« Se connecter avec Steam »*), sans mot de passe ni accès au compte.
  - Saisie rapide d'une URL de profil Steam, d'un pseudo personnalisé (*vanity URL*) ou d'un `SteamID64`.
  - **Mode Démo** intégré (18 jeux Steam réels) pour tester immédiatement l'éditeur.
- **Import automatique des jeux joués** :
  - Filtrage par année (`2026`, `2025`, `2024` ou toute la bibliothèque).
  - Résolution automatique des jaquettes modernes Steam (y compris les URLs hashées 2025–2026 via `IStoreBrowseService`).
  - Ajout manuel de jeux via la recherche en direct du catalogue Steam ou création de cartes personnalisées (jeux console / Game Pass / hors Steam avec upload d'image locale).
- **Éditeur de tier list natif** :
  - Drag & drop fluide souris, clavier et tactile (`@dnd-kit`), plus menu de classement rapide au clic.
  - Tiers entièrement personnalisables : noms, couleurs (palette + sélecteur libre), ordre, ajout/suppression et modèles prêts à l'emploi (*Classique S→F*, *Rétrospective 2026*, *Compact*).
  - Options d'affichage : format de carte (*Jaquette 2:3*, *Carré 1:1*, *Bannière 16:9*), taille (`S / M / L`), affichage/masquage des titres et du temps de jeu.
  - Filtres sur les jeux à classer : recherche instantanée, seuil de temps de jeu minimum, tri et masquage/restauration.
- **Export & Partage sans base de données** :
  - **Export PNG haute résolution (2×)** : téléchargement direct ou copie dans le presse-papiers pour Discord.
  - **Lien de partage** (`?share=...`) : tout le classement est compressé dans l'URL (`lz-string`) avec vue lecture seule et bouton *« Cloner & modifier »*.
  - **Export `.zip` bonus** : télécharge toutes les jaquettes pour ceux qui souhaitent les réutiliser sur TierMaker.
  - **Sauvegarde locale automatique** dans le navigateur (`localStorage`).

---

## Architecture

L'application repose sur une **SPA React/Vite** couplée à des **Netlify Functions** serverless, le tout hébergé sur un unique site Netlify gratuit, sans serveur persistant ni base de données.

```mermaid
flowchart LR
    subgraph Client["Navigateur (SPA React + Vite)"]
        UI["Éditeur Tier List\n(@dnd-kit + Tailwind CSS)"]
        LS["Persistance locale\n(localStorage)"]
        Export["Export PNG / ZIP\n(html-to-image + JSZip)"]
        Share["Partage par URL\n(lz-string ?share=...)"]
    end

    subgraph Netlify["Netlify (CDN + Serverless Functions)"]
        Auth["/api/auth/steam\n/api/auth/steam/callback"]
        Games["/api/steam/games"]
        Search["/api/steam/search"]
        Img["/api/steam/image\n(Proxy + Cache CDN)"]
    end

    subgraph Steam["Écosystème Steam"]
        OpenID["Steam OpenID 2.0"]
        WebAPI["Steam Web API\n(ISteamUser, IPlayerService)"]
        StoreAPI["Steam Store API\n(IStoreBrowseService, storesearch)"]
        CDN["Steam Static CDN\n(Jaquettes & Avatars)"]
    end

    UI <--> LS
    UI <--> Share
    UI --> Export
    UI --> Auth --> OpenID
    UI --> Games --> WebAPI
    Games --> StoreAPI
    UI --> Search --> StoreAPI
    UI --> Img --> CDN
    Img -. fallback URLs hashées .-> StoreAPI
```

### Pourquoi un backend serverless (Netlify Functions) ?

1. **Sécurité de la clé API** : `STEAM_API_KEY` est stockée uniquement côté serveur (variable d'environnement Netlify, jamais préfixée `VITE_`) et n'est jamais exposée dans le navigateur.
2. **Authentification Steam OpenID 2.0** : les fonctions `/api/auth/steam` et `/api/auth/steam/callback` gèrent la redirection vers Steam et la vérification cryptographique (`openid.mode=check_authentication`).
3. **Export PNG sans erreur CORS (*tainted canvas*)** : le navigateur interdit d'exporter un `<canvas>` contenant des images provenant d'un domaine tiers sans en-têtes CORS adaptés. Le proxy `/api/steam/image` sert les jaquettes depuis la **même origine** avec un cache CDN Netlify longue durée (`Netlify-CDN-Cache-Control: durable`), tout en validant strictement les paramètres (`appid` numérique, chemin d'asset ou hash d'avatar) pour empêcher tout abus SSRF.
4. **Compatibilité jaquettes Steam 2025–2026** : depuis fin 2024, Steam héberge les jaquettes des jeux récents sous des chemins contenant un hash de 40 caractères (ex. `.../apps/<appid>/<hash>/library_capsule.jpg`). `/api/steam/games` interroge `IStoreBrowseService/GetItems/v1` par lots de 50 jeux pour récupérer les chemins exacts, et `/api/steam/image` dispose d'un fallback automatique si un lien partagé ne contient pas ce chemin.

### Zéro base de données

- L'état de l'éditeur (jeux importés, tiers, ordre, préférences) est persisté automatiquement dans `localStorage`.
- Le partage encode un payload JSON compact (titre, tiers, couleurs, `appid`, noms et temps de jeu) compressé avec `lz-string` dans le paramètre `?share=...` de l'URL.

---

## Endpoints API (`netlify/functions/`)

| Endpoint | Fichier | Rôle |
| --- | --- | --- |
| `GET /api/auth/steam` | `steam-auth.mts` | Redirige l'utilisateur vers la page de connexion Steam OpenID 2.0 |
| `GET /api/auth/steam/callback` | `steam-auth-callback.mts` | Vérifie la signature OpenID auprès de Steam et renvoie le `SteamID64` au front |
| `GET /api/steam/games` | `steam-games.mts` | Résout un profil Steam, récupère les jeux joués sur l'année demandée et enrichit les chemins de jaquettes en lot |
| `GET /api/steam/search` | `steam-search.mts` | Recherche en direct dans le magasin Steam (`storesearch`) pour l'ajout manuel |
| `GET /api/steam/image` | `steam-image.mts` | Proxy sécurisé et mis en cache CDN des jaquettes et avatars Steam |

---

## Structure du projet

```text
tierlist/
├── netlify/
│   └── functions/
│       ├── steam-auth.mts           # Initiation Steam OpenID
│       ├── steam-auth-callback.mts  # Vérification callback Steam OpenID
│       ├── steam-games.mts          # Import profil + jeux + jaquettes (batch)
│       ├── steam-image.mts          # Proxy d'images Steam + cache CDN
│       └── steam-search.mts         # Recherche catalogue Steam
├── src/
│   ├── components/
│   │   ├── AddGameModal.tsx         # Ajout manuel (Steam + jeu personnalisé)
│   │   ├── ConnectPanel.tsx         # Connexion Steam, saisie profil & mode démo
│   │   ├── GameCard.tsx             # Carte draggable + menu de classement rapide
│   │   ├── GamePool.tsx             # Liste des jeux non classés + filtres/tri
│   │   ├── Header.tsx               # Barre supérieure + actions & vue partagée
│   │   ├── ShareModal.tsx           # Export PNG, copie Discord, lien & ZIP
│   │   ├── TierRowComponent.tsx     # Ligne de tier éditable + color picker
│   │   └── Toolbar.tsx              # Format/taille des cartes, presets, toggles
│   ├── data/
│   │   └── demoGames.ts             # Jeu de données pour le mode démo
│   ├── utils/
│   │   ├── export.ts                # Export PNG, presse-papiers et archive ZIP
│   │   ├── share.ts                 # Encodage/décodage URL compressée (lz-string)
│   │   └── storage.ts               # Presets, localStorage et helpers d'URLs
│   ├── App.tsx                      # Orchestration état global & DndContext
│   ├── types.ts                     # Types TypeScript partagés
│   └── index.css                    # Styles globaux & Tailwind CSS v4
├── netlify.toml                     # Configuration build, functions et SPA fallback
├── vite.config.ts                   # Vite + @netlify/vite-plugin + chargement .env local
└── .env.example                     # Modèle de configuration locale
```

---

## Stack technique

| Couche | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons |
| **Drag & Drop** | `@dnd-kit/core`, `@dnd-kit/sortable` |
| **Export & Partage** | `html-to-image`, `jszip`, `lz-string` |
| **Backend & Hébergement** | Netlify Functions (TypeScript `.mts`), `@netlify/vite-plugin`, Netlify CDN |

---

## Développement local

### Prérequis

- **Node.js 20+**
- Une clé **Steam Web API** gratuite (à générer sur [steamcommunity.com/dev/apikey](https://steamcommunity.com/dev/apikey))

### Installation

```bash
git clone <url-de-ton-repo>
cd tierlist
npm install
```

Copie `.env.example` en `.env` et renseigne ta clé Steam :

```env
STEAM_API_KEY=TA_CLE_STEAM_ICI
```

> **Note :** même sans `.env`, le **Mode Démo**, la recherche Steam et le proxy de jaquettes fonctionnent localement.

Lance le serveur de développement (Vite + émulation locale des Netlify Functions grâce à `@netlify/vite-plugin`) :

```bash
npm run dev
```

Build de production :

```bash
npm run build
```

---

## Déploiement sur Netlify

1. Pousse le dépôt sur GitHub (`.env` et `.netlify/` sont ignorés via `.gitignore`).
2. Sur Netlify : **Add new project → Import an existing project** et sélectionne le dépôt (`netlify.toml` configure automatiquement `npm run build`, le dossier `dist` et `netlify/functions`).
3. Dans **Project configuration → Environment variables**, ajoute `STEAM_API_KEY` (sans préfixe `VITE_`), puis lance un déploiement.
4. Assure-toi que l'accès visiteur du projet est en mode **Public** si tu souhaites partager le site avec tes amis.

---

## Limites connues

- **Confidentialité Steam** : pour qu'un profil soit lisible par l'API Steam, l'utilisateur doit passer *« Détails des jeux »* sur **Public** dans ses [paramètres de confidentialité Steam](https://steamcommunity.com/my/edit/settings).
- **Heures affichées** : l'API Steam Web publique (`GetOwnedGames`) ne fournit que le temps de jeu total (`playtime_forever`) et la date de dernière session (`rtime_last_played`), pas le détail d'heures isolé sur une seule année. Le bouton **Temps** dans la barre d'outils permet de masquer les durées avant l'export PNG si souhaité.
