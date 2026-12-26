# SteamTier 2026

Crée et partage facilement ta tier list des jeux Steam auxquels tu as joué en **2026** (compatible Steam Replay 2026 + bibliothèque Steam).

## Fonctionnalités

- **Connexion Steam officielle (OpenID)** ou saisie manuelle d'URL de profil / pseudo / SteamID64
- **Double source Steam** : utilise en priorité l'API **Steam Replay 2026** (`GetUserYearInReview`) si publique, avec fallback automatique sur **GetOwnedGames** filtré sur l'année choisie
- **Mode Démo intégré** pour tester immédiatement l'éditeur sans clé API Steam
- **Éditeur natif** : glisser-déposer fluide (`@dnd-kit`), classement rapide au clic, tiers personnalisables (noms, couleurs, ordre, modèles), formats de jaquettes (verticale, carrée, bannière), filtres par temps de jeu et recherche
- **Ajout manuel** : recherche dans tout le catalogue Steam + ajout de jeux personnalisés (hors Steam)
- **Export & Partage sans base de données** : export PNG haute résolution (téléchargement + copie presse-papiers pour Discord), lien partageable encodé dans l'URL, et export `.zip` des jaquettes pour TierMaker

## Lancer en local

1. Installer les dépendances :
   ```bash
   npm install
   ```

2. Créer un fichier `.env` à la racine (à partir de `.env.example`) avec ta clé Steam Web API gratuite (obtenue sur https://steamcommunity.com/dev/apikey) :
   ```env
   STEAM_API_KEY=TA_CLE_ICI
   ```
   *(Sans clé API, le **Mode Démo**, la recherche Steam et le proxy d'images fonctionnent déjà !)*

3. Démarrer le serveur de développement (Vite + émulation locale des Netlify Functions via `@netlify/vite-plugin`) :
   ```bash
   npm run dev
   ```

## Déployer gratuitement sur Netlify

1. Pousse ce dépôt sur GitHub / GitLab / Bitbucket.
2. Dans ton dashboard Netlify : **Add new project → Import an existing project** et sélectionne le dépôt.
   - Build command : `npm run build` *(détecté automatiquement via `netlify.toml`)*
   - Publish directory : `dist`
3. Dans **Project configuration → Environment variables**, ajoute :
   - Clé : `STEAM_API_KEY`
   - Valeur : ta clé Steam Web API *(coche "Contains secret values", scope **Functions**)*
4. Déclenche un redéploiement (**Trigger deploy**) pour que les fonctions prennent en compte la variable.
