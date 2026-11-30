# Mémoire projet — archives (BuzzControl)

> Sections d'état archivées, déplacées depuis `MEMORY.md` par /context-audit le 2026-10-15. Non chargées au démarrage de session ; consulter à la demande.


## Archivé le 2026-11-22 (depuis MEMORY.md)

### État précédent (2026-11-22) — v12.1.0 en PROD (archivé)

- **PROD = v12.1.0** « Roue de la Fortune — Extensions » livrée le 2026-11-22 : tag `v12.1.0`, main `fae364e2`, release https://github.com/CCoupel/BuzzMaster/releases/tag/v12.1.0. Milestone #22 clos (11 issues). Marketing : site gh-pages `d33cfefa`, notes `4cf87307`.
- **Contenu** : achat de voyelles (#147), case BONUS annonce puis nouveau tour (#308, remplacée en v12.2.0), composition de la roue par question (#309), correctifs QUALIF #310 à #315. 5 cycles QUALIF (12.1.0.1 à 12.1.0.5).
- **Leçons** : fixture écrite à la main en test → bug caché (#312) ; les agents n'ont pas de navigateur, les contrôles visuels passent par une page d'aperçu statique servie par launcher.local/files.

### État précédent (2026-11-17) — v12.0.0 en PROD (archivé)

- **PROD = v12.0.0** « Roue de la Fortune » livrée le 2026-11-17 : tag `v12.0.0`, main `7f09de4d` (bump `8dd4bfb9`, date du CHANGELOG), release https://github.com/CCoupel/BuzzMaster/releases/tag/v12.0.0, CI verte, govulncheck et npm audit propres. Milestone #21 clos (#144, #145 fermées), branche `milestone/v12.0.0` supprimée. CHANGELOG 12.0.0 final `cb234c78`, docs à jour `98b02865`, `f8490fdf`, `3177d63a`.
- **Marketing** : site publié (gh-pages `5c6576ac`, carte Roue avec la capture réelle de la TV) ; notes de version `docs/releases/v12.0.0/` (`15af0564`) ; posts et newsletter en brouillon, à diffuser par l'utilisateur.
- **Travail en cours** : aucun. Prochain milestone : v12.1 « Roue de la Fortune — Extensions » (#146 round bonus, #147 achat de voyelles, #148 round spécial), non démarré.
- **Décisions produit de la session (Roue)** :
  - équipes contrôlées au démarrage seulement (pas à chaque sélection) ;
  - roue et indice affichés sur la tablette, la roue remplace le bouton STOP, tap pour arrêter ;
  - montée en **1 tour** (`SPIN_UP_MS = 2 × période`) ;
  - arrêt possible seulement à pleine vitesse, pour tous : buzzer et tablette ignorés en silence, admin et animateur refusés `NOT_FULL_SPEED` ;
  - durée maximale comptée après la montée ;
  - freinage sans saut, depuis la croisière ; règle « durée d'arrêt ≥ durée d'un tour + 250 ms » dans le guide seulement ;
  - bouton « Tester » sur la carte Roue des réglages, qui anime les 2 aperçus existants ;
  - écho d'état ciblé (#248) toléré pour la tablette.
- **Leçons / points de contexte** :
  - QUALIF en 5 cycles (12.0.0.1, .2, .8, .11) ; les règles de montée ont changé 3 fois, et chaque changement de contrat a imposé de reprendre code et tests ;
  - un `<button>` / `<div>` qui change de type démonte la roue React (cause du freinage absent sur la tablette) ;
  - le serveur web du launcher (127.0.0.1:9999) est tombé une fois : l'appariement par l'URL `pair` l'a rétabli ;
  - économie de tokens : pas de cron d'avancement, rapports lus au verdict.
- **Backlog à proposer** : `StartImmediate` sans garde `participantsConform` (tous types, chemin test-only), à fermer ou réserver aux tests.

### État précédent (2026-11-12) — v11.8.0 en PROD (archivé)

- **PROD = v11.8.0** « Ambiance : définir ses propres scènes » (éditeur d'effets + import/export) : bump `7d495d9b` (5 emplacements à 11.8.0), merge `main` `f681ed0b`, tag `v11.8.0`, Release https://github.com/CCoupel/BuzzMaster/releases/tag/v11.8.0 (4 assets, description = notes), `release.yml` run 43226962934 vert. Notes `docs/releases/v11.8.0/release-notes.md` (`6b6e4165`), merge final `4cf41a35`. Site gh-pages `c33232f8`. Milestone #46 clos 2/2. Branche courante `main`, branche milestone supprimée.
- **Livré** : LOT-1 #305 (import multi-fichiers + conflit Remplacer / Garder les deux, télécharger, supprimer, revenir à l'origine, essai sur la salle avec choix de zone) ; LOT-2 #210 (éditeur pas à pas : grille à groupes réglables 6 par défaut / 12 max, dernière ligne `g*` ; variables en haut, « Avance régulière » / « Suite de groupes », expressions en `N` (division tronquée, rebouclage, suivre `gB: gA+1` / partir `gB: gA+1; +2`), 24 variables / 40 actions ; pinceaux avec info-bulles, roue chromatique maison, onglet Texte (commentaires conservés tant que la grille n'est pas modifiée) ; simulateur 1/3/6/12 + zones réelles pas à pas ; essai du brouillon par zone (`draft/try`) ; garde « modifications non enregistrées » (lien interne, Précédent, beforeunload)). QUALIF validées : 11.8.0.1 (LOT-1), 11.8.0.2 (LOT-1 + LOT-2).
- **Décisions techniques** : format effets révision 7 (contrat `contracts/light-effects.md`) — `g*` = dernier groupe, `gN` non déclarée **refusée** (BREAKING, fichiers utilisateur v11.7.0 seulement) ; voisins `gA±1` convertis en variables « suivre » à l'ouverture ; natifs en lecture seule (Dupliquer) ; fichier régénéré depuis la grille ; plafond des expressions ±1 000 000 en int64 (même rang 32/64 bits) ; un seul évaluateur côté serveur (le navigateur n'analyse ni YAML ni expression) ; rejeu à rebours (≈ 5-15 µs/appel pire cas ; cas O(tick) sans g0 documenté) ; golden des natifs v11.7.0 `internal/effects/testdata/natives_v1170_golden.json` **jamais régénéré** ; ids réservés (reload/try/draft/import) et noms Windows refusés à l'import / PUT / brouillon ; alias YAML refusés à l'import / PUT.

### Incidents / leçons (v11.8.0) — règles courtes
1. **Maquette itérée 4 fois au GATE 2** (voisins, variables en haut, g*, expressions, zone d'essai) : poser les questions de modèle par **exemple concret ASCII** dès le GATE 1.5 ; une question jugée « je ne comprends pas » doit être reformulée avec un exemple.
2. **Tests instables préexistants** (AmbiancePage.groups225 : clic sur nœud détaché par re-rendu `cfg-`→`inv-` ; « pont débranché » : assertion synchrone sur un état d'une 2e requête) : un premier correctif par timeout n'a rien changé → **instrumenter avant de corriger** (trace `isConnected`, reproduction suite complète sous `taskset -c 0,1`). QA = au moins une passe vitest complète sous 2 CPU.
3. **Doubles de test TDD non rapprochés** : 24 tests `TestTW305` rouges (double sans l'interface optionnelle `EffectsStore`) — test-writer rapproche ses adaptateurs des signatures réelles **avant** son DONE.
4. **Relecture factuelle des docs** : 4 + 7 + 1 erreurs trouvées sur 3 passes (dont une introduite par la relecture elle-même) — re-relecture après chaque correction maintenue.
5. **Push CI** : chaque push (y compris commit de version) suivi jusqu'au verdict ; aucun rouge non traité ce cycle.

### État précédent (2026-11-12) — v11.7.0 en PROD (archivé)

- **PROD = v11.7.0** « Ambiance lumière : nouveaux effets de salle » (tag `v11.7.0`, milestone #45 clôturé). Détail : historique git de ce fichier.

### État précédent (2026-11-11) — v11.6.0 en PROD (archivé)

- **PROD = v11.6.0** « Ambiance : portée étendue (son, types de question, manches) », tag `v11.6.0`, milestone #36 clôturé 5/5. Incident principal : 4 fichiers de version restés à 11.5.0 → job Checking en échec après le tag (suivi #304). Détail : historique git de ce fichier.

### État précédent (2026-11-09) — v11.5.0 en PROD (archivé)

- **PROD = v11.5.0** « Optimisation des tests » : merge `main` `6c826cd3`, tag `v11.5.0`, Release v11.5.0 (4 assets), milestone #44 clôturé 6/6. Notes + posts `6719d96b`. Détail : historique git de ce fichier.

#### Leçons conservées (v11.5.0)

##### Décisions techniques
- Conventions de timing des tests Go (durées par instance, barrière positive, cadences > 2 × pacing) : migrées dans `docs/TEST_PROCEDURE.md` §10.
- Cadences de production verrouillées par `TestFlashCadenceConstants_291`.
- `version.txt` : chaque BUILD commite la valeur candidate `X.Y.Z.a` ; la PROD pose `X.Y.Z` dans un commit séparé.
- Propriété de l'état : LED → l'`App` (partagé par pointeur) ; ambiance → le `Controller` (détails dans `docs/GO_SERVER.md`).

##### Incidents / leçons (v11.5.0)
1. Le partage `/share/MFS` a `core.fileMode=false` et perd le bit exécutable : un nouveau script passe par `git update-index --chmod=+x` (vérifier `git ls-tree`) et est appelé via `bash <script>`.
2. Ne jamais lier `node_modules` par symlink dans un worktree jetable : `git worktree remove --force` suit le lien et vide `server-go/web/node_modules` du dépôt principal (restauré par `npm ci`).
3. Pendant une QA dans le dépôt principal, les devs travaillent en worktree `tmp/*` puis cherry-pick après le verdict (appliqué 3 fois, sans incident).
4. Identité git : `.git/config` portait la coquille `user.mail` → les commits du milestone (mesure `8dc81b23..HEAD` : 43 commits, dont le tag `v11.5.0`) ont l'e-mail du conteneur (`ubuntu@…svc.cluster.local`). Corrigé en fin de session (`user.email` dans `PRIVATE/gitconfig`, inclus par `~/.gitconfig`) ; pas de réécriture d'historique.
5. Les reviewers et devs ne lancent pas de suite complète (règle rappelée à code-reviewer : son run vitest pendant la QA a faussé une mesure).
6. Label `ci` créé par deployer alors que `ci-cd` existait : doublon à fusionner un jour.
7. Documentation : la relecture factuelle a trouvé des erreurs à chaque passe (E1–E3 de la relecture finale : chiffres de baseline, décompte `t.Parallel`, description du job firmware) : re-relecture après chaque correction, comme prévu.

### État précédent (2026-11-06) — v11.4.0 en PROD (archivé)

- **PROD = v11.4.0** « RAFALE Alphabétique » : merge `main` `9b76ef61`, tag `v11.4.0`, Release https://github.com/CCoupel/BuzzMaster/releases/tag/v11.4.0, milestone #43 clôturé 7/7. Lots : popover ambiance, RAFALE alphabétique, son de décompte, catégories éditables (#282–#289). Détail : historique git de ce fichier (commit `2661dd56`).
- Leçons conservées : doc relue seulement en fin de milestone (7 erreurs trouvées) ; `TEST_PROCEDURE.md` §2.3 évite les tests Go à symboles absents.

### Sync template v3.28.0 → v4.2.0 (2026-11-03)

- **Template** : v4.2.0 (`b6626d60`), synchronisé en 4 commits poussés sur `origin/main` : `eb2465ff` (v4.1.0), `52be5d63` (context-audit post-sync), `fa139514` (v4.1.1), `bb744219` (v4.2.0). Teamleader `opus`/`medium` (`settings.json`). Registre des agents (16) et nouveau registre des contextes (14, `contexts.registry[]`) à v4.2.0.
- **v4 — cadrage par milestone** : `milestone.defaults` (patch léger, minor/major complet) ajouté à `project-config.json`. Spawn : `socle` = planner + deployer au `/start-session` ; `milestone` = dev-*, test-writer, code-reviewer, qa, doc-updater (team du milestone validée au GATE 2) ; `ponctuel` = security, infra, marketing. Table « Agents Disponibles » de CLAUDE.md réécrite en conséquence.
- **Agent marketing** : nom canonique `marketing` (fichier inchangé `marketing-release.template.md` + compagnon `marketing-release.md`).
- **Licence** (décision utilisateur 2026-11-03) : GPL-3.0-or-later, titulaire `ccoupel`, 2026. `LICENSE` créé, `license` dans `server-go/web/package.json` et `project-config.json`, section Licence du README remplacée (était « Projet privé - Tous droits réservés »). Dépôt GitHub public. Rappel : GPL-3.0 impose de pouvoir réinstaller un firmware modifié sur le buzzer.
- **PRIVATE/** (v4.2.0) : dossier gitignoré créé, section « Éléments privés » ajoutée en fin de CLAUDE.md. Étude : aucun secret réel tracké (clés IA vides ; Wi-Fi/AP par défaut des `config.json` conservés, choix utilisateur). `project-config.json` → `private.items` : `PRIVATE/GLOBAL/ACCES.md` attendu (rangement par portée depuis v5.3.0) (notes d'accès, à fournir).
- **Incident** : `.git/index.lock` orphelin (14:57, aucun process git) supprimé — deuxième occurrence après le 2026-10-27 ; à surveiller.
- **Écarts laissés** (context-audit) : liste « Nommage des Agents » du bloc TEAMLEADER_PROTOCOL contient `dev-plugin` et omet `marketing` → à corriger dans le dépôt du template (bloc écrasé à chaque sync) ; `.claude/agents/git-squash-merge.md` hors table Agents Disponibles (agent autonome, conservé).
- **Session** : sans team (pas de `/start-session`) ; tests/build non joués (aucun code applicatif touché). Aucune branche résiduelle (seules `main`, `gh-pages`). 18 stashes historiques toujours non relus.
- **Prochain** : choisir un milestone ouvert (v11.3, v12.0, v12.1, v13.0, v15.0...) ; backlog #259, #280, #281.

### État précédent (2026-10-16) — v11.2.3 en PROD (archivé)

- **PROD = v11.2.3** « Tests et sécurité » : merge `main` `46b7fdc8` (`--no-ff`), tag `v11.2.3`, Release https://github.com/CCoupel/BuzzMaster/releases/tag/v11.2.3 (4 assets), `release.yml` run 38784948251 vert. `main` = `6c325442` (notes + posts `docs/releases/v11.2.3/`). Milestone #41 clôturé 5/5, branche `milestone/v11.2.3` supprimée. Branche courante : `main`. Seules branches restantes : `main`, `gh-pages`.
- **Livré** (3 lots, chacun validé au GATE LOT, QUALIF 11.2.3.1 → .3) : LOT-1 #273 (vitest étape [2/7] de `scripts/ci.sh`, bloquant en CI ; 144 s en CI) + #274 (dials de test attendent l'inscription via `waitRegistered`, 40 `Sleep` retirés, `-race -count=20` sous hook 20 ms) ; LOT-2 #278 (`POST /questions` refusé → aucun dossier/fichier, son validé avant les médias, purge de secours, id libéré) + #275 (`NETWORK` dans `AdminOnlyGameFields` : TV/anim/VJoueur sans `NETWORK`, miroir `NETWORK_ONLY_LOCALHOST` diffusé à tous) ; LOT-3 #277 (react-router-dom 7.18.4, imports `react-router-dom` conservés, 0 fichier source, 2 tests adaptés à `startTransition`, procédure manuelle `tests/procedures/router-277.md` validée 8/8 par l'utilisateur).
- **Site gh-pages** : volontairement laissé en v11.2.2 (décision utilisateur, GATE 4d : pas de nouvelle fonctionnalité, pas de badge). Posts réseaux à publier par l'utilisateur.
- **Backlog créé** : #280 durée vitest en CI (`pool: vmThreads` à qualifier), #281 `ai_job.go` laisse un dossier vide après échec d'écriture (même garantie que #278 attendue). Backlog restant sans milestone : #259 (sécurité endpoints), #209 (WLED). Milestones ouverts sans échéance : v11.3 (#36), v12.0/v12.1, v13.0, v14.0, v15.0, vX (DNS), vx (scoring MEMORY).
- **Branches supprimées 2026-10-15** (décision utilisateur) : `chore/template-v3.8.0`, `spike/226-audio-bluetooth` (local + remote). Commits non mergés tracés dans le rapport de session ; le commit local `1335ba13` « Record spike #226 verdict and accepted Pi risk » n'était sur aucun remote, récupérable par SHA via reflog tant qu'il n'est pas purgé. 18 stashes historiques toujours non relus.
- **Template** : v4.2.0 (`b6626d60`, voir « Sync template v3.28.0 → v4.2.0 ») — modèle/effort résolus au spawn (`TEAMMATES_PROTOCOL.md` §7), `settings.json` teamleader `opus`/`medium`, code-reviewer et infra en `medium`, **doc-updater suit le template `haiku`/`low`** (écart `sonnet` levé après revalidation v11.2.2, note du compagnon réécrite `cf7adad5`) — aucun DONE oublié sous Haiku en v11.2.3. Audit contexte commité `1dec1870` (project-config version 11.2.2 → à passer à 11.2.3 au prochain audit ; MEMORY archives → `ARCHIVE.md`).
- **Environnement agents (permanent)** : conteneur Claude-Launcher (Linux, pas de `/mnt/c`) ; Go 1.26.11 et Node Linux v22.23.3 portés par `project-config.json` → `commands.env` (à évaluer avant toute commande `commands.*`) ; worktrees jetables sous `.claude/worktrees/<nom>` (`agents/context/COMMON.md` « Confinement ») ; `actionlint` absent. Mémoire auto `project_go_path_agents`.
- **Leçons v11.2.3 (permanentes)** :
  1. Un agent qui exécute `go test`/`scripts/ci.sh` dans le dépôt principal ramasse le travail non commité des autres (hook temporaire de la QA, http.go en cours) : pendant une QA/un build, les devs travaillent dans un worktree jetable (`.claude/worktrees/<nom>`) sur une branche `tmp/*`, puis cherry-pick après le verdict (fait pour le correctif #278, sans conflit).
  2. Label `DONE` dès QA validée, fermeture au GATE LOT + CI verte : j'avais retiré `EN QA` sans poser `DONE` (issue sans phase, signalé par l'utilisateur) — appliquer la règle telle qu'écrite.
  3. Le planner ne pose pas les labels de lot : deployer les pose à l'ouverture du cycle (`PRET` + `LOT-N`), avec la branche et la version `X.Y.Z.0` (seul `server-go/config.json` à l'ouverture ; les autres fichiers de version au bump PROD).
  4. Revue à chaque lot = valeur réelle : 2 majeurs trouvés (script de porte sous `/tmp`, refus `sound` après écriture des médias) et un test « exerçant la purge » prouvé RED en neutralisant la purge.
  5. test-writer doit compiler ses tests (RED compilable) : à la première livraison il ne trouvait pas `go` ; préciser le PATH dans chaque ordre.
  6. Durée vitest en CI : 176 s (LOT-1), 120 s, 144 s — variable, critère « ≤ 2 min » non tenu → #280.

### État précédent (2026-10-15) — v11.2.2 en PROD (archivé)

- **PROD = v11.2.2** : merge `main` `7d8f4fd8` (`--no-ff`), tag `v11.2.2`, Release https://github.com/CCoupel/BuzzMaster/releases/tag/v11.2.2 (4 assets), run `release.yml` 38731898818 vert — premier run avec les actions Node 24 (#276). `main` = `4ba9f401` (release notes cherry-pickées). Milestone v11.2.2 (#40) fermé 11/11, branche `milestone/v11.2.2` supprimée (local + remote). Branche courante : `main`. Installation PROD manuelle (DEPLOY PROD = no-op). Dernière QUALIF : 11.2.2.6 (`build/qualif_v11.2.2/`).
- **Livré en v11.2.2** (6 lots, tous validés manuellement par l'utilisateur en QUALIF) : LOT-1 #266 #268 #269 #271 #272 (tests/CI/deps), LOT-2 #270 (vite 8 / vitest 5, porte npm audit), LOT-3 #267 (alerte plein écran sans réseau), LOT-4 #221 (CategoryPicker / DifficultyPicker, 15 sites, garde #197 interne) + #276 (actions GitHub v7/v8, Go lu depuis `server-go/go.mod` + `GOTOOLCHAIN=local`, cache Go, runner `ubuntu-24.04`), LOT-5 #190 (POINTS_RULE par carte MEMOTION : Étoiles / Montant fixe / Par unité / Prorata / Étoiles pleines, validation 400 serveur, parité anim/admin, grilles anim/TV en ★ seules), LOT-6 #279 (cartes QCM MEMOTION sans indices : clés ignorées et retirées à l'enregistrement, moteur sans `QCM_HINT` en carte).
- **Décisions utilisateur 2026-10-15** (tracées `docs/mockup/DECISIONS.md` § admin_question_editor) : parité des montants limitée aux surfaces affichant déjà un montant ; principe « pas d'indice sans effet sur les points » → indices interdits sur les cartes (option « ignorer silencieusement », non BREAKING, contrat §7.1 `d554f017`).
- **Marketing** : site gh-pages `acf1ae35` (hero v11.2.2 + 2 cartes « Nouveau v11.2.2 »), validé a posteriori par l'utilisateur ; notes + posts `docs/releases/v11.2.2/` (sur main). Posts réseaux à publier par l'utilisateur. ⚠️ Écart de process : site publié sans aperçu ni GATE 4d (mémoire auto `feedback_marketing_gate_4d`) — ne plus fusionner PREPARE et PUBLISH.
- **Backlog créé** : #277 react-router 2 avis moderate (migration v6→v7, barrière PROD `high` non déclenchée), #278 `POST /questions` laisse un dossier vide après un 400 (préexistant). #259 (sécurité endpoints), #273, #274, #275 toujours en backlog sans milestone.
- **Gouvernance Go (#276)** : la CI n'installe plus automatiquement le dernier patch 1.26.x ; un correctif stdlib signalé par `govulncheck` impose un bump de la directive `go` dans `server-go/go.mod` (`docs/GO_SERVER.md` « Chaîne d'outils CI »). Prochain point d'attention : `ubuntu-latest` → Ubuntu 26 le 2026-10-19 n'affecte plus les workflows (runner épinglé).
- **Template** : v3.19.1 (`ab7561c0`), mod `milestone-panel` avec consommation du compte en tête du panneau. Audit contexte : `docs/TEST_PROCEDURE.md` §2.3 (tests RED en clone partagé) ajouté — commité ou non selon la décision de fin de session du 2026-10-15.
- **Branches distantes non mergées, conservées (à trancher)** : `origin/chore/template-v3.8.0`, `origin/spike/226-audio-bluetooth`. 18 stashes historiques (v2.x à v7.0.0), jamais relus.
- **Leçons v11.2.2 (permanentes)** :
  1. Index git partagé : `git commit -- <chemins>` obligatoire (incident test-writer / dev-frontend, rien perdu) — mémoire auto `feedback_commit_scoped_paths`.
  2. Relecture factuelle des docs par code-reviewer à chaque lot : 3 erreurs trouvées au LOT-4 (dont une affirmation produit fausse), 1 au LOT-6, 1 au CHANGELOG complet ; re-relecture après correction systématique.
  3. Tests Go de test-writer par la frontière HTTP uniquement (`docs/TEST_PROCEDURE.md` §2.3) : aucune casse de compilation sur 3 lots.
  4. Un test visuel reste à la charge de l'utilisateur ; lui transmettre binaire + procédure `tests/procedures/` à chaque GATE LOT.
  5. Modèle des agents : depuis le template v3.21.1, `model`/`effort` sont résolus au spawn (compagnon > template, `TEAMMATES_PROTOCOL.md` §7). Décision 2026-10-15 : doc-updater suit le template (`haiku`/`low`), l’override `model: sonnet` du compagnon a été retiré ; aucun DONE oublié en v11.2.2 sous Haiku.
### Sync template v3.17.0 (2026-10-12)

- **Template passé de v3.14.2 à v3.17.0** (commits locaux `65747c48` + `d32d9ddf`, aucun push). Nouveaux contextes `CDP_PHASES_{PLAN_DEV,RELEASE,REVIEW_QA}`, bloc `TEAMLEADER_PROTOCOL` à jour (section « Labels d'issues » : le teamleader fait poser les labels par `deployer`). `/context-audit` : seules des références mortes de ce fichier ont été retirées.
- **Mod `milestone-panel`** (`.claude/skills/milestone-panel/`, gitignoré, copié depuis `TEMPLATE_claude/mods/`) : `session.start` sans garde, donc chaque session qui le charge ouvre le panneau et lance un timer `gh` toutes les 300 s. **Problème ouvert** : l'utilisateur veut qu'il ne se charge que pour le teamleader ; l'API de `session.start` ne distingue pas un teammate (seulement `cwd`, `surface`, `isInteractive`). Le hook `tool.call` doit rester ouvert aux teammates (les `gh issue edit` passent par `deployer`). La correction doit être reportée dans le dépôt du template, `.claude/skills/` étant régénéré à chaque sync.
- **Mise à jour 2026-10-12** : template synchronisé en **v3.17.2** (`template_version` dans `project-config.json`, commit `cf03b5ce`) ; le mod `milestone-panel` détecte désormais les sessions teammate (variables d'env + flags de lancement) — le problème ci-dessus est traité côté template.

### Sync template v3.14.1 (2026-10-10)

- **Template passé de v3.9.1 à v3.14.1** (commits locaux `42094004` + audit), aucun push. Aucune vraie customisation de commande perdue ; `init-project.md` pris au tag. Bloc `TEAMLEADER_PROTOCOL` de CLAUDE.md à jour : ordres > 3 lignes via `_work/tasks/*.md`, questions utilisateur toujours via `AskUserQuestion`.
- **Adresse du teamleader = `team-lead`**, jamais `main` (rejeté). Corrigé côté template depuis v3.26.1 (`TEAMMATES_PROTOCOL.template.md` impose `to: "team-lead"`) ; l'ancien compagnon projet `.claude/agents/context/TEAMMATES_PROTOCOL.md` a été supprimé à cette sync.
- **Squelettes créés** : `docs/mockup/{INDEX,DECISIONS}.md` (les 19 maquettes historiques restent dans `docs/mockups/`, non indexées — choix utilisateur), `tests/INDEX.md`, `tests/METRICS.md`; `project-config.json` : `docs.mockup_dir` + défauts `testing.*`. `marketing-release` ajouté au tableau Agents de CLAUDE.md.
- **Gitignore** : ajout `_work/`, `.claude/worktrees/`, `build/`. Fichier `data/WEAPSwrd_Epee…wav` toujours non suivi (hors sujet).
- Aucun chantier ouvert ; prochain : choisir dans le backlog (v11.2 bruitages #231/#232/#235, ou bugs #189/#242).

## État précédent (2026-10-13) — v11.2.1 en PROD (archivé)

- **PROD = v11.2.1** : merge `main` `01e36339`, tag `v11.2.1`, Release https://github.com/CCoupel/BuzzMaster/releases/tag/v11.2.1 (exe Windows, linux-arm64, firmware merged, SHA256SUMS). Dernière QUALIF : 11.2.1.1 (`f97600c5`, `build/qualif_v11.2.1/`). Installation PROD manuelle (DEPLOY PROD = no-op). Milestone v11.2.1 (#39) fermé 8/8, branche `milestone/v11.2.1` supprimée (local + remote). Branche courante : `main`.
- **Livré** (toutes validées manuellement par l'utilisateur avant fermeture) : #261 arrêt idempotent (plus de panic `/shutdown`) ; #247 PAUSE seulement sur appui accepté, une seule fois, ARDOISE gardé par le moteur, écho ciblé sur buzz SPEEDY refusé d'un VJoueur ; #189 AnimAnswerZone en MEMOTION REVEAL ; #242 a11y navbar ; #188/#264 tests stabilisés ; #248 accusé + renvoi tablette (QCM, SPEEDY via `TIME`, retournement MEMORY/MEMOTION via `FLIP_ID` + `FLIP_MEMORY_CARD_ACK`, hook `useAckedSend`) ; #265 attribution multi-équipes en feu d'artifice par lots de 6, tablette calée sur la TV (`SCORE_CHANGE.GAINS`, module `pointsAwardLots.js`). Contrats : `contracts/game-state.md` (GAINS), `contracts/websocket-actions.md` (FLIP_ID/ACK). Maquettes validées : `docs/mockup/v11.2.1/ui/`.
- **Marketing** : site gh-pages `0164f3e0` (2 cartes « Nouveau v11.2.1 ») ; notes + posts `docs/releases/v11.2.1/` (commit `f071ef56` sur main). Posts réseaux à publier par l'utilisateur. Le worktree `MARKETING/` était cassé (`.git` vers un ancien chemin), recréé depuis `origin/gh-pages`. Le site n'a jamais reçu de communication v11.2.0 (rattrapage proposé, non décidé).
- **Commits locaux non poussés sur main** : `f071ef56`, `98a3cd8f` + `4406d42b` (promotion en `regression` des tests v11.2.0 restés en `feature`, oubli de la release précédente — plus aucune ligne `feature` dans `tests/INDEX.md`).
- **Branches distantes non mergées, conservées (à trancher par l'utilisateur)** : `origin/chore/template-v3.8.0` (2 commits), `origin/spike/226-audio-bluetooth` (3 commits).
- **Prochain : milestone v11.2.2 (#40, aucune branche)** : #267 alerte plein écran admin quand le serveur n'a pas de réseau (localhost seulement — l'utilisateur a demandé de ne PAS démarrer son dev, cadrage à faire), #266 fenêtres fixes restantes des tests `cmd/server`, #268 react-router (3 « high » `npm audit` non atteignables) + ajouter `npm audit` à `commands.audit`, #269 data race de test (timer résiduel `h246Setup` vu sur la CI de release), #221 composant catégorie/difficulté partagé, #190 barème `POINTS_RULE` par carte MEMOTION. #259 (sécurité endpoints) reste hors milestone.
- **Leçons v11.2.1 (permanentes)** :
  1. Au démarrage d'un milestone, faire cadrer par le planner les lots, dépendances et parallélisme AVANT tout dev, et poser un label `LOT-<entier>` par issue (demande utilisateur).
  2. Clone partagé : un agent ne fait jamais `git stash`/`checkout`/`reset` dans le dépôt principal (dev-backend et test-writer l'ont fait, rien perdu) ; comparaison = worktree jetable par chemin absolu. Un test Go qui référence un champ inexistant casse la compilation du paquet pour tous : écrire les tests RED via JSON/messages bruts, ou séparer les paquets entre agents.
  3. La relecture factuelle du CHANGELOG par code-reviewer a encore trouvé 7 erreurs (dont une introduite par la relecture elle-même) : la garder systématique, avec re-relecture.
  4. `npm audit` n'était pas dans les contrôles pré-PROD : ajouté via #268.
  5. Ne pas mettre une petite action (créer une issue, un milestone) en file derrière une tâche longue d'un agent : la lancer en parallèle (agent ponctuel).
  6. Une QA « validée » sans navigateur laisse le visuel à l'utilisateur : toujours lui fournir les procédures `tests/procedures/` avant de proposer la fermeture.

## État précédent (2026-10-12) — v11.2.0 en PROD (archivé)

- **PROD = v11.2.0** : merge `main` `9fdb7f62`, tag `v11.2.0`, Release https://github.com/CCoupel/BuzzMaster/releases/tag/v11.2.0, CI run 38250528708. Dernier candidat QUALIF : 11.2.0.9 (`build/qualif_v11.2.0/`). Milestone v11.2 clôturé (18 issues), branche `milestone/v11.2` supprimée. Branche courante : `main`.
- **Livré en v11.2** : #243, #244, #245 (manches, entractes), #246, #249 à #258, #233/#257 (tests Go stabilisés), #260 (govulncheck : Go 1.26.9, x/net v0.60.0, gorilla/websocket v1.5.3), #262/#263 (tests fragiles sur le runner CI).
- **À venir — milestone v11.2.1** (aucune branche créée) : #265 animation d'attribution de points à plusieurs équipes (cadrage et maquettes à faire) ; #264 et #188 tests instables ; #261 panic d'arrêt `close of closed channel` ; #247, #248, #189 bugs ; #242 a11y navbar. #259 (endpoints sans authentification) : milestone dédié ultérieur, non planifié.
- **Leçons de release (permanentes)** :
  1. Release PROD : `ci-branch.yml` doit être vert sur le commit exact avant tout merge dans `main` et tout tag ; `govulncheck` propre avant le tag (`docs/RELEASE_PROCEDURE.md` §9bis, `.claude/agents/environments/publish.prod.md`, `.claude/agents/qa.md`). Un tag ne sert jamais de test.
  2. Quatre tentatives pour 11.2.0 : govulncheck (Go 1.25.14), `TestLingerListener_SetsLinger`, `TestDNSServer_Start_UsesConfiguredPort`.
  3. Un revert de merge impose d'annuler le revert avant de re-merger.
  4. Go 1.26.9 minimum. `release.yml` ne publie que Windows, Linux arm64 et le firmware.
  5. Tests : pas de `time.Sleep` d'attente, pas de singleton `config` en parallèle, attentes par événement avec échéance large (`docs/DEV_COMMANDS.md`).
  6. L'utilisateur transmet lui-même aux templates la spécification « script CI unique, workflow de pré-validation, barrière du deployer » : à suivre côté dépôt des templates.
- **Environnements** : PROD = v11.2.0 ; QUALIF = 11.2.0.9.

## PROD v11.1.0 livrée (2026-09-25)

- **PROD déployée** : merge `9928dcb8` (`--no-ff`, `milestone/v11.1` → `main`), tag `v11.1.0`, CI verte (run 36152979273), release GitHub avec 3 assets. Milestone #37 « v11.1 — Question sonore » clos 7/7 : #219/#236/#237 (médias sonores par question SPEEDY/QCM/ARDOISE), #239 (logo BuzzControl A1, `BrandLogo`), #238 (Navbar : groupe « Préparation » + section Interface, « Config »→« Réglages » dans le menu du logo, libellés→icônes par paliers 1945/1855/1685/1495/1275/1095/955 px, badge 👥 <955 px, 🍿 ENTRACTE / 🎬 REPRISE, pastille Connecté toujours visible), #240 (forçage TV « Jeu » à la sélection, START, CONTINUE, cartes MEMOTION/RAFALE), #241 (doublon de #238, fermé).
- **Marketing** : site gh-pages `81c16bde` (carte « Question sonore », badge « Nouveau v11.1.0 », compteur 6) + notes de version `docs/releases/v11.1.0/release-notes.md` (main `f123e1e1`). Corps de la release GitHub laissé tel que généré par la CI ; posts réseaux et newsletter en brouillon, publication manuelle par l'utilisateur (copie des brouillons hors dépôt : `~/BuzzMaster-marketing-v11.1.0/`).
- **Règle badge « Nouveau »** (décision utilisateur) : le statut appartient à la majeure X ; tout Vx.y dans un Vx encore « Nouveau » hérite du badge et le perd avec Vx. Consignée dans `.claude/agents/marketing-release.md` (compagnon projet, prime sur le template).
- **Leçons** : (1) toute mesure de largeur/débordement se fait avec la police d'émojis Windows (Segoe) — mesuré sous Linux sans police d'émojis = faux de 100-140 px (noté dans `docs/REACT_INTERFACE.md`) ; (2) une maquette validée = dispatcher tout son périmètre, pas seulement l'issue nominale (le logo #239 a été livré seul alors que la maquette couvrait #238) ; (3) QUALIF : construire avec `-ldflags "-s -w -X main.Version=X.Y.Z.a"` (voir `deploy.md`) ; (4) doc-updater a encore produit des erreurs factuelles (mappings de seuils, numéros de build de validation) — toujours faire relire le CHANGELOG par code-reviewer avant PROD ; (5) le push de main pour la PROD a publié le commit local `7c5ea34d` (chore(memory) v11.0.0) jamais poussé.
- **Backlog** : #242 (a11y Navbar : aria-label « Fin d'entracte » vs « REPRISE » visible ; aria-label sur `div` sans rôle du Dropdown) ; liste Préparation rognée de 5 px à 700 px (sous 768) ; site « 6 types de questions » périmé (ENTRACTE = 7e, SPEEDY absent) ; v11.2 (#231/#232/#235), v12.0 Roue (#144/#145), v13.0 PICTIONARY, v15.0 éclairage, DNS #65, Scoring MEMORY #12, #188/#189/#190/#209/#221/#233.
- **Contexte-audit fin de session** : `TEAMMATES_PROTOCOL.md` n'existe qu'en `.template.md` et dit d'écrire à `"main"` alors que l'adresse du teamleader est `team-lead` (5 agents l'ont signalé, corrigé par eux) — bug récurrent des templates synchronisés, à traiter en amont dans le dépôt template ; `marketing` (spawn ponctuel) absent du tableau Agents de CLAUDE.md.

## PROD v11.0.0 livrée (2026-09-21) — archivé

- **PROD déployée** : merge `b8e8764a` (`--no-ff`, `milestone/v11.0` → `main`), tag `v11.0.0`, CI verte, release GitHub avec 3 assets (Windows, Raspberry Pi arm64, firmware BuzzClick mergé). Milestone GitHub #34 fermé (7/7 : #226-#230, #234). Marketing publié en parallèle du déploiement (release notes, posts sociaux, newsletter, site gh-pages avec nouvelle carte "Ambiance sonore") — commits `3ee4e515` (main) + `b89f62e5` (gh-pages).
- **CHANGELOG.md racine corrigé au passage** : l'entrée `[Unreleased]` était restée mal étiquetée depuis v9.0.0 (contenu v9.0.0 jamais renommé) — corrigé en `[9.0.0]`, entrée `[11.0.0]` ajoutée avec 2 erreurs factuelles trouvées et corrigées en relecture avant PROD (interrupteur par cue faussement dit absent de v11.0 ; détail inventé sur #219 alors que son corps GitHub est vide).
- **Validation manuelle complète avant PROD** : Windows ET Raspberry Pi (le point le plus incertain du chantier — hypothèse systemd/PipeWire tracée "par prudence, non vérifiée" en #228, confirmée fonctionnelle sur le vrai matériel par l'utilisateur).
- **Backlog résiduel réorganisé pendant ce chantier** : v11.1 — Question sonore (#219, milestone dédié créé le jour même), v11.2 — Extensions bruitages (#231 détail par type de question, #232 rééchantillonnage upload).
- **Chantier #218/#219 → v11.0 en synthèse** : spike (#226) → moteur abstrait (#227, 2 bugs réels trouvés par vérification planner/TDD avant merge : cue `depart` rejouée sur reprise pause, RAFALE_INVALIDATE dupliquant `depart`) → pilote réel (#228) → sons synthétisés déterministes sans `//go:embed` (#229, décision utilisateur : pas de fichiers internet, licence) → page admin intégrée à `/admin/ambiance` en onglets (#230, cycle REFUSÉ→corrigé sur un trou `handleConfig`/`sound`) → pastille Navbar (#234, corrigée une fois suite retour utilisateur). 4 cycles QUALIF dans la même session (v11.0.0.1→.4).
- **Prochain chantier attendu** : v11.1 — Question sonore (#219, milestone #37, aucune issue de cadrage encore écrite — corps vide).

## #234 ajoutée et validée, QUALIF v11.0.0.4 (2026-09-21)

- **#234 (pastille son Navbar)** demandée par l'utilisateur après validation de #230, développée/review/QA en une passe, PUIS corrigée une seconde fois suite retour utilisateur (capture d'écran) : la Navbar était correcte dès le premier coup (2 icônes distinctes), mais le bandeau de `/admin/ambiance` n'avait qu'une pastille dédiée à l'éclairage — incohérent avec le sous-titre "Éclairage et bruitages" déjà à 2 canaux depuis #230. Seconde pastille ajoutée + une collision de classe CSS trouvée au passage par code-reviewer (pastille interne de l'onglet Son partageait `.ambiance-status-badge` avec le bandeau éclairage) et corrigée. **Fermée avec validation manuelle utilisateur.**
- **Leçon de planning notée par le planner lui-même** : 2 erreurs similaires sur ce chantier (omission `handleConfig`/`sound` en #230, contradiction de handoff en #234) — même cause : raisonner sur la structure d'un fichier sans l'ouvrir jusqu'au bout / vérifier les simulations sans vérifier les assertions.
- **QUALIF poussée à v11.0.0.4** au fil des corrections (4 cycles BUILD+PUBLISH+DEPLOY dans la même session : 11.0.0.1 ad hoc → 11.0.0.2 milestone initial → 11.0.0.3 avec #234 v1 → 11.0.0.4 avec le correctif bandeau).

## #230 DONE — milestone v11.0 complet côté dev (2026-09-21)

- **#230 (page admin des sons) livrée** après un cycle REFUSÉ→corrigé : `handleConfig` (`POST /config.json`) n'avait aucune branche pour la clé `"sound"` (interrupteurs répondant 200 OK sans rien persister), et l'asymétrie du toggle général n'était pas câblée. Correctif `a778ea4d`, re-review APPROUVÉ, QA VALIDATED. **Les 5 issues de v11.0 (#226-#230) sont toutes DONE.**
- **Décisions produit actées pendant la maquette** (5 itérations avec l'utilisateur) : terminologie "défaut" (jamais "livré") ; interrupteur par cue en plus du toggle général (`CuesDisabled`, stocke ce qui est désactivé — pas l'inverse, pour un zéro-value sûr) ; toggle général asymétrique (extinction immédiate, allumage nécessite un redémarrage — contrainte dure du contexte audio unique de #228) ; bouton "Tester" unique ouvrant une modale à 2 écoutes (locale navigateur / enceinte serveur) avec verdict **manuel** ok/ko/pas-testé, jamais dérivé de la réponse serveur, jamais persisté ; pastille d'état simplifiée à 2 états (actif/inactif) après avoir découvert qu'aucune surveillance temps réel de la connexion Bluetooth n'existe.
- **Nouvelles issues ouvertes** : #232 (rééchantillonnage automatique à l'upload, v11.1, faisabilité confirmée ~150-250 lignes Go pur sans dépendance) ; #233 (race intermittente `TestSoundChain_*` sur `config.Get()` singleton + goroutine timer, confirmée antérieure à #230/#227, non bloquante).
- **`BackgroundsManager` volontairement écarté comme modèle** pour l'upload de sons : les 7 emplacements sont fixes (nom de fichier = la cue), pas une galerie libre — `SoundsManager.jsx` distinct plutôt qu'une généralisation forcée.
- **Fermeture GitHub des issues** : volontairement PAS fermées (juste labellées DONE) — règle projet "fermeture = validation manuelle utilisateur". #228/#229 validées à l'oreille sur Windows (fermables). #230 (page admin) pas encore testée manuellement par l'utilisateur — à faire avant fermeture et avant clôture du milestone #34.
- **Pi toujours non testé** — reste le seul point dur non levé avant une éventuelle PROD de v11.0.

## Validation manuelle Windows confirmée (2026-09-21)

- **Son entendu réellement sur Windows** (build candidat `11.0.0.1`, `build/candidate_v11.0.0/`) : `depart` et `reveal` confirmés sur un cycle de jeu normal — comportement attendu, les 5 autres cues (`gagne`/`temps-ecoule`/`perdu`/`entracte-*`) exigent des déclencheurs spécifiques non joués lors de ce test.
- **Piège de config rencontré et résolu** : `sound.enabled=false` par défaut (contrat §5.5, volontaire) — `server-go/config.json` n'avait pas de section `sound` du tout, donc aucun son ne sortait malgré un build correct. Ajouté `"sound": {"enabled": true}` dans `server-go/config.json` ET copié dans `build/candidate_v11.0.0/config.json` (le binaire lit `config.json` relatif à son répertoire de lancement, pas celui de `server-go/`).
- **Raspberry Pi toujours non testé** — l'hypothèse systemd/PipeWire (mitigation appliquée par prudence en #228, jamais vérifiée sur le vrai matériel) reste un risque ouvert. Ne bloque pas #230 (page admin, cross-plateforme, sans dépendance à ce risque) mais à faire avant toute PROD.

## #228 + #229 DONE — v11.0 (2026-09-21)

- **#228 (pilote de sortie audio, `oto/v3`, Windows+Linux/RPi) et #229 (sons par défaut synthétisés + restauration) toutes deux terminées** — review + QA validées sans réserve pour les deux. Commits #228 : `62754ba0`/`fd86bdc5`/`a91887a8`. Commits #229 : `072f7433`/`6d7c5d20`.
- **Trou de contrat trouvé et corrigé avant tout code #228** : `contracts/sound.md` disait "Play MAY block" — une implémentation non bloquante aurait été conforme et aurait reproduit exactement le bug du spike #226 (fermeture prématurée). Corrigé en "Play DOIT bloquer jusqu'à la fin réelle du rendu". Vérifié par lecture directe du code source d'`oto/v3` dans le cache de modules (pas seulement la doc).
- **Mitigation systemd appliquée** (non vérifiée sur Pi réel, tracée explicitement comme telle) : `XDG_RUNTIME_DIR`/`PULSE_SERVER` ajoutés à l'unité *system* existante (jamais d'unité utilisateur — le serveur écoute le port 80). Doc dans `docs/ADMIN_GUIDE.md`/`server-go/README.md`.
- **#229 sans `//go:embed`** (décision CDP, s'écarte du cadrage initial) : le générateur synthétise 7 WAV déterministes (aucun aléa/horodatage) au premier démarrage — la taille du binaire n'augmente pas, la restauration est idempotente par construction. Sons courts (<1s, contrainte liée au blocage de `Play`), enveloppe anti-clic. Reset des sons régénère immédiatement les défauts (choix délibéré, diffère de backgrounds/entracte qui restent vides).
- **Point utile pour #230** (relevé par code-reviewer sur #228) : aucune validation de durée à l'upload aujourd'hui, un `.wav` valide mais trop long serait tronqué silencieusement à 10s plutôt que rejeté — à couvrir dans le contrat d'upload de #230.
- **Validation matérielle utilisateur toujours en attente** (Windows + Raspberry Pi + Bluetooth + écoute des 7 sons) — différée jusqu'ici pour ne pas fausser l'impression avec le paravent de #227 seul, maintenant pertinente puisque #228+#229 sont là.
- **Prochaine étape** : #230 (page admin — upload/remplacement/test des sons) débloquée, dernière issue de la ligne globale v11.0. #231 (bruitages fins par type) reste en v11.1.

## #227 DONE — v11.0 (2026-09-21)

- **#227 (vocabulaire de bruitages, moteur abstrait, câblage) validée** — code-reviewer APPROUVÉ AVEC RÉSERVES (1 majeur doc uniquement, corrigé), QA VALIDATED (couverture 92.6% `internal/audio`/63.9% `cmd/server`, `-race` propre, non-régression lumineuse confirmée). Commits `9c25d9b4`→`e259711a` sur `milestone/v11.0`. Aucun son audible à ce stade — voulu, le pilote réel est #228.
- **Deux vrais bugs trouvés et corrigés pendant le dev** (avant même la review) : (1) planner a détecté que la cue `depart` se déclenchait aussi sur `Continue()` (reprise après pause) — sur une question SPEEDY à 5 buzz, aurait sonné 6 fois ; corrigé par une allowlist `previousPhase ∈ {COUNTDOWN,PREPARE,READY}` plutôt qu'une denylist ad hoc — plus robuste, couvre par construction tout futur réemploi de `OnStateChange(PhaseStarted)` comme rebroadcast (déjà 2 cas RAFALE identifiés). (2) test-writer a trouvé en TDD que RAFALE_INVALIDATE rejouait `depart` en plus de `perdu` via ce même mécanisme — corrigé par dev-backend dans le même correctif.
- **Prochaine étape** : #228 (pilote de sortie audio) et #229 (sons par défaut — décision : synthétisés, pas de fichiers internet) débloquées en parallèle, #230 (page admin) attend les deux.

## #227 en dev, décision sons par défaut (2026-09-21)

- **#227 (vocabulaire + moteur + câblage)** : Lot A livré (contrats `sound.md`/`lighting.md`/`http-endpoints.md`, config, bump toolchain go1.25 isolé, SHA `9c25d9b4`+`2f0612eb`). Piège trouvé par le planner en vérifiant le Lot B avant dispatch : la cue `depart` se déclenchait aussi sur `Continue()` (reprise après PAUSE), pas seulement au vrai départ — sur une question SPEEDY à 5 buzz (buzz→pause→statue→continue ×5), le son aurait joué 6 fois. Détection de front réduite au seul site `depart` (mémorisation de la phase précédente + mutex), les 6 autres cues restant des appels directs sans état. Lot B (dev-backend) + Lot C (test-writer) dispatchés en parallèle avec ce correctif.
- **Décision sons par défaut (#229)** : sons **synthétisés programmatiquement** (bips/carillons générés en code, comme les tons de test du spike #226), pas de recherche de fichiers `.wav` sur internet — évite les questions de licence, cohérent avec le principe "100% Go, aucune dépendance externe", et aucun agent ne peut vérifier à l'oreille la qualité d'un fichier téléchargé. Ce sont des placeholders fonctionnels de premier jet, remplaçables via l'upload de #230 dès que l'utilisateur a de vrais sons.

## Spike #226 clos, v11.0 dev débloqué (2026-09-21)

- **Verdict** : `github.com/ebitengine/oto/v3` v3.5.1, bump toolchain `go 1.24.0` → `go 1.25.0` (coût CI ~2 lignes, +1,19 Mo de binaire). `oto v3.4.1` (supposé "compatible sans bump" par la recherche préalable) ne compilait en fait **pas du tout** pour `linux/arm64` sous `CGO_ENABLED=0` — découverte du spike, pas un simple arbitrage.
- **Bug trouvé et corrigé pendant la validation utilisateur** : le programme de démo fermait le lecteur audio avant que la lecture n'ait réellement commencé (`BufferedSize()` légitimement à 0 juste après `Play()`, condition d'attente jamais vraie) — expliquait le silence total sur toutes les sorties (PC et Bluetooth), sans rapport avec le Bluetooth lui-même. Corrigé (`708a3295`), son confirmé audible sur Windows par l'utilisateur. Volume perçu faible expliqué : ton de test synthétique à 60% d'amplitude, sans rapport avec les futurs vrais sons (#229).
- **Risque accepté, non levé** : tâches 0.2/0.3 (Raspberry Pi) jamais vérifiées sur matériel réel — l'utilisateur n'a pas de Pi disponible et a choisi de poursuivre le développement malgré ce risque résiduel. Le point le plus sensible (service systemd *system* documenté dans `ADMIN_GUIDE.md`, probable absence de session PipeWire → repli silencieux vers la prise jack) reçoit une mitigation **proactive et non vérifiée** dans #228 (ajout `XDG_RUNTIME_DIR`/`PULSE_SERVER` à l'unité, ou passage en service utilisateur) — à confirmer/corriger dès qu'un Pi réel est disponible.
- **Décision produit** : upload de sons (#230) limité à **WAV uniquement**, aucune conversion MP3→WAV (ni serveur ni navigateur) — évite de réintroduire le risque du décodeur MP3 Go non maintenu déjà écarté pour la lecture.
- **#226 fermée**, #227-#230 débloquées. `planner` dispatché pour le plan de dev détaillé de #227 (vocabulaire + moteur + câblage).

## Chantier v11.0 lancé (2026-09-21)

- **Branche `milestone/v11.0` ouverte** (commit `ef74cb0a`, version serveur `11.0.0.0`). #218 "Bruitage d'événement" cadrée par `planner` puis décomposée en 6 issues GitHub, #218 fermée avec renvoi.
- **Issues créées** : #226 spike faisabilité audio+Bluetooth (Win+RPi, bloquant), #227 vocabulaire de bruitages + moteur abstrait + câblage événements, #228 pilote de sortie audio, #229 sons par défaut embarqués + restauration, #230 page admin des sons — toutes en v11.0. #231 "bruitages fins par type de question" reportée en **nouveau milestone v11.1 — Extensions** (#36), sur décision utilisateur (catalogue global d'abord, détail par type ensuite).
- **Constat technique clé du cadrage** : zéro ligne d'audio dans le projet aujourd'hui ; la CI compile en `CGO_ENABLED=0` + cross-compilation stricte (comme pour Hue) ; une seule bibliothèque Go (`ebitengine/oto/v3`) satisfait cette contrainte, et son backend PulseAudio (celui qui atteint proprement le Bluetooth) exige un bump de toolchain Go 1.24→1.25 — sinon repli sur ALSA seul, qui dégrade le scénario Bluetooth. Risque de repli silencieux vers la prise jack du Pi si le serveur ne joint pas `pipewire-pulse` (session utilisateur requise, `XDG_RUNTIME_DIR`).
- **Décisions GATE 2 validées (2026-09-21)** : (1) spike de faisabilité lancé (#226, calqué sur #204 qui avait fait abandonner le BLE pour Hue) ; (2) latence Bluetooth A2DP 150-250ms — piste de mitigation retenue à évaluer dans le spike : déclencher le son avant la LED avec un délai calibré sur la latence mesurée (pas un simple réordonnancement d'appels) ; (3) périmètre v11.0 = catalogue global seulement (`depart`/`temps-ecoule`/`gagne`/`perdu`/`reveal`/`entracte-debut`/`entracte-fin`), détail par type reporté en #231/v11.1 ; (4) « perdu » = mauvaise réponse, câblée uniquement où un signal serveur existe réellement (MEMORY paire ratée, RAFALE invalidation/timeout — jamais SPEEDY/ARDOISE qui n'ont aucun signal, jamais de point négatif en RAFALE dont le contrat l'interdit).
- **Écart de cadrage détecté et tracé** : le brief initial de #218 listait 5 déclencheurs ; un commentaire GitHub de l'utilisateur posté le 2026-09-21 sur #218 a élargi vers 11+ événements avec une dimension "par type de question" — c'est ce qui a justifié le découpage en 6 issues et le report d'#231 en v11.1 plutôt que de tout absorber dans un seul cycle.
- **Prochaine étape** : `planner` produit l'arbre d'exécution DEV du spike #226 seul (dev-backend, sans test-writer, branche de spike, livrable = verdict + programme jetable). Le dev de #227+ attend le verdict.

## Décision backlog (2026-09-21)

- **Réorganisation de priorité + renumérotation de 4 milestones**, décidée explicitement par l'utilisateur : `v10.1 — Éclairage ambiance — Extensions` (#32, 4 issues #210/#211/#223/#225) **postposée** (numéro inchangé, mais plus le prochain chantier à attaquer). `Ambiance de musique d'événement` (#34, #218/#219) promue **priorité immédiate**, renommée `v11.0 — Ambiance de musique d'événement`. Pour libérer ce numéro et résoudre au passage une collision préexistante (Roue de la Fortune et PICTIONARY partageaient déjà par erreur le même préfixe `v11.0`), **décalage par X** (pas par Y) des 3 initiatives déplacées, chacune restant une ligne majeure indépendante : `v11.0 — Roue de la Fortune` (#21) → `v12.0`, `v11.1 — Roue de la Fortune — Extensions` (#22) → `v12.1` (relation core/extensions préservée en Y), `v11.0 — PICTIONARY` (#30) → `v13.0`. `vX.0.x — DNS`, `vx.x.x — Scoring MEMORY` et `Jeu PYRAMIDE` (vide) non touchés.
- **Prochain chantier attendu** : `v11.0 — Ambiance de musique d'événement` — aucun milestone n'est encore branché/actif à ce jour (dernier travail en dev était v10.0.0, mergé).
- **Complément (même jour)** : `Jeu PYRAMIDE` (#35, vide) renommé `v14.0 — Jeu PYRAMIDE` ; `v10.1 — Éclairage ambiance — Extensions` (#32) décalée à son tour en `v15.0 — Éclairage ambiance — Extensions` (même contenu, #210/#211/#223/#225). Ordre final des lignes majeures backlog : v11 Ambiance sonore (priorité) → v12 Roue de la Fortune (+ v12.1 Extensions) → v13 PICTIONARY → v14 Jeu PYRAMIDE → v15 Éclairage ambiance Extensions.

## État du projet (2026-09-09)

- **PROD v10.0.0 déployée** (commit `0a6cfbf1 Release v10.0.0`, tag `v10.0.0`, release https://github.com/CCoupel/BuzzMaster/releases/tag/v10.0.0). Milestone GitHub #28 "v10.0.0 — Éclairage ambiance (Philips Hue)" fermé, 8/8 issues : #204 (spike faisabilité BLE — abandonné au profit de l'API REST), #205 (vocabulaire d'événements d'ambiance normalisé + driver abstrait), #206 (pilote Hue Bridge REST), #207 (page admin `/admin/ambiance`), #208 (conduite manuelle `/anim` + bout-en-bout), #212 (synchronisation sur le minuteur), #213 (éclairage différencié par équipe), #224 (groupes Hue natifs).
- **Contenu livré** : écosystème complet d'éclairage de salle réagissant aux événements de jeu — pilote Hue Bridge API v1 (découverte mDNS/SSDP, résolution par nom d'ampoule, SSRF guard sur l'enregistrement), page admin en 3 étapes (découverte/appui bouton/sélection ampoules), sélecteur tri-état ON/AUTO/OFF + Flash en Navbar (zone générale uniquement, ON/OFF tiennent indéfiniment tant que non repassés en AUTO), couleur d'équipe permanente façon buzzer (même RGB, intensité modulée selon la phase de jeu), zone générale pilotée par le thème de la question courante + pulsation synchronisée au chronomètre + effet SCORE proportionnel aux points marqués, groupes Hue natifs (gain ~30x en écriture multi-ampoules), extinction totale au `/shutdown`, resynchronisation automatique à la reconnexion du pont.
- **QUALIF en 9 rounds** (v10.0.0.10 → v10.0.0.18) : 5 cycles sur la résolution de nom d'ampoule, 2 cycles sur le contact/inventaire au démarrage, 1 cycle sur les couleurs preview/Flash (dernier correctif `1199eef0`, chrono-pulse instantané sur les 3 paliers).
- **Documentation livrée avec la release** : `contracts/lighting.md` (§10 tri-état + retour manuel), `contracts/hue-bridge.md` (§5+ architecture/conversions couleur/dégradation/groupes), `docs/ADMIN_GUIDE.md` (conduite en direct), `docs/SERVER_PARAMETERS.md` (section `lighting`), `docs/LED_SET_PROTOCOL.md` (distinction buzzers vs Hue). `CHANGELOG.md` correctement finalisé (`## [10.0.0] - 2026-09-09`, commit `58946572`) et release notes publiques committées (`a6a379f2`).
- **Backlog v10.1 réorganisé pendant le chantier, nouveaux milestones ouverts depuis** : `v10.1 — Éclairage ambiance — Extensions` (#210 éditeur de scènes, #211 effets multi-ampoules/rôles fins, #223 variante chenillard, #225 sous-groupes numérotés — #222 "zone d'abstraction" déjà clos, 1/5), `v11.0 — Roue de la Fortune` (#144/#145), `v11.1 — Roue — Extensions` (#146/#147/#148), `v11.0 — PICTIONARY` (#191-194), `Ambiance de musique d'événement` (#218/#219), `Jeu PYRAMIDE` (milestone créé, encore vide). Aucun de ces chantiers n'est démarré à cette date.
- **⚠️ Écart mémoire détecté et corrigé le 2026-09-21** : cette entrée n'avait jamais été écrite — le fichier était resté figé sur l'entrée du 2026-09-07 (v9.0.0) alors que tout le cycle v10.0.0 (9 rounds QUALIF, PROD, doc, release notes) avait bien été exécuté et correctement tracé ailleurs (CHANGELOG.md, tag git, milestone GitHub 8/8, release notes publiques). **Cause racine** : `.claude/memory/MEMORY.md` n'est mis à jour qu'à l'étape 3 (MÉMOIRE) de `/end-session`, seule étape du workflow CDP en exécution directe (sans délégation à `doc-updater`, qui ne maintient que CHANGELOG/README/docs techniques — jamais ce fichier, voir `CDP_WORKFLOWS.md` Phase Doc). Si la session se termine sans que `/end-session` soit explicitement lancé (fermeture du terminal, crash, reboot machine, ou enchaînement direct sur une session suivante sans clôture), cette étape est purement sautée et rien ne la rattrape ensuite — ni `/start-session` (lecture seule), ni les phases Doc de `/feature`/`/bugfix` (qui ne dispatchent que `doc-updater`). **À appliquer** : toujours lancer `/end-session` explicitement en fin de chantier, en particulier après une PROD — ne jamais considérer une release terminée tant que cette commande n'a pas tourné.

## État du projet (2026-09-07) — archivé, superseded par l'entrée 2026-09-09 ci-dessus

- **PROD v9.0.0 déployée** (merge `99117f48`, tag `v9.0.0`, CI verte, release https://github.com/CCoupel/BuzzMaster/releases/tag/v9.0.0). Milestone GitHub #33 "V9.0.0 - amelioration suite a macevache" fermé, 5/5 issues (#220, #215, #216, #214, #217) validées manuellement par l'utilisateur.
- **Contenu livré** : #220 démarrage HTTP bloquant/observable ; #215 page BACKSTAGE (config de partie en onglets) + page Quiz en 2 onglets (Questions/Rafale) ; #216 RAFALE multi-catégorie/multi-difficulté avec barème par niveau (BREAKING sur le format persisté) ; #214 ENTRACTE devient 7e type de question (second déclencheur du mécanisme existant #119, pauses programmées) ; #217 RAFALE nestable en carte MEMOTION (mode SOLO forcé, STARS_PRORATA).
- **Cycle de cadrage notable** : 3 des 5 issues revenaient sur des décisions récentes du projet (#214 sur #119, #216 sur #107) — confirmées explicitement par l'utilisateur après que planner les ait signalées, plutôt que d'être redéveloppées silencieusement.
- **Retour QUALIF critique** : après la QUALIF finale (v9.0.0.4), test manuel utilisateur a révélé 5 bugs réels ayant traversé review+QA sans être détectés (page READY RAFALE incorrecte — régression de #216 — chrono figé en carte MEMOTION, montant de points faux affiché à l'animateur, débordement CSS du sélecteur de type — préexistant depuis #214 —, corruption de données en cours au palmarès RAFALE). Tous corrigés en 2 batches supplémentaires (QUALIF v9.0.0.5), re-validés, puis PROD. #216 et #214 ont été rouverts puis reclos pour tracer correctement l'origine des régressions.
- **Analyse rétroactive faite sur demande utilisateur** : l'angle mort structurel identifié est l'absence de tests de rendu visuel réel (TV/anim) dans le mandat actuel de `code-reviewer`/`qa` — ils valident la logique et l'exécution automatisée, jamais le rendu visuel. Recommandations données (test de rendu systématique pour tout type nestable, checklist review, Chrome headless en QA) — pas encore appliquées aux templates d'agents.
- **Nouvelle issue backlog #221** : composant catégorie/difficulté partagé entre tous les types de jeu (RAFALE aligné en icônes/chips vs texte) — sorti du périmètre v9.0.0, non planifié.
- **Process gap CDP corrigé en session** : le teamleader a oublié de dispatcher `marketing` en parallèle du déploiement PROD (l'instruction `cdp.template.md` Phase 6 le demande explicitement) — rattrapé après coup, marketing publié (release notes + site gh-pages) après la PROD.
- **Site marketing (gh-pages)** mis à jour pour v9.0.0 : 3 cartes enrichies (RAFALE multi, MEMOTION+RAFALE, BACKSTAGE), pas de nouveau badge (aucun nouveau mode de jeu au sens strict).
- **Point signalé par marketing** : le milestone #33 n'avait pas les labels `feature`/`enhancement`/`breaking` attendus par sa procédure standard — à corriger sur les futurs milestones.
- **Backlog restant** : v10.0.0 Éclairage Hue (#28, en pause sur sa propre branche jamais mergée, 47 commits non synchronisés avec main depuis la PROD v9.0.0 — resynchronisation nécessaire au prochain démarrage de ce chantier), v11.0 Roue de la Fortune/PICSONARY, DNS, Scoring MEMORY avancé, Ambiance musicale, #221 (composant partagé), #188/#189/#190/#209 (issues sans milestone).

## État du projet (2026-09-02) — archivé

- **PROD** : v8.1.0 déployée (merge `f48cfabe`, tag `v8.1.0`, CI verte, release GitHub). Milestone GitHub #31 "v8.1.0 — Génération IA du pool RAFALE" fermé, issue #203 validée manuellement par l'utilisateur sur QUALIF v8.1.0.1 avant clôture.
- **Feature livrée — Génération IA du réservoir RAFALE** (#203) : endpoint dédié `POST /api/rafale/generate-questions`, modale séparée sur `/admin/rafale` (pas un 6ᵉ type dans la distribution Quiz — schéma plat, deux magasins distincts, budget tokens Groq), réutilise intégralement l'infrastructure IA existante (`aiJobRegistry`, lots, relances, backoff) sans modifier `runAIJob`. Paliers de volume fermés `{10,20,50,100,200}`, catégories choisies librement mais annotées de l'existant, rejet strict (jamais troncature) des questions hors plafond 100/40 runes. Contrat : `contracts/rafale-ai-generation.md`.
- **Plan révisé 2 fois au GATE 2** suite aux retours utilisateur sur la maquette : état "ajouté" supprimé (inutile, génération bloquée pendant une manche), composant modal généralisé (`AIJobModalShell` extrait et partagé) plutôt que dupliqué, paliers fermés plutôt que champ libre, catégories annotées de l'existant plutôt que restreintes.
- **Mécanisme de sous-reviewers (code-reviewer) utilisé pour la première fois avec succès** : délégation à 3 sous-reviewers (sécurité/qualité/tests) sur le diff #203 — a détecté 2 majeurs (lacunes de couverture : alignement Go↔JS des paliers, mapping `TARGET` non testé via le vrai parsing WebSocket) corrigés par test-writer avant merge.
- **Point différé (décision utilisateur explicite)** : la génération RAFALE bat par couple catégorie×difficulté (1 couple = 1 lot minimum), avec le délai inter-lots partagé avec Quiz (`inter_batch_delay_ms`, 60s par défaut) — un pool de 50 questions sur 9 couples prend ~9-15 minutes. Gardé tel quel pour cette version ; option identifiée pour une future optimisation : regrouper plusieurs couples par appel IA (le schéma LLM couvre déjà toute la requête, seul le prompt restreint aujourd'hui à un couple).
- **Fait utile pour RAFALE** : le tirage (`drawRafaleQuestionUnsafe`) est déjà aléatoire dans le pool filtré — l'ordre de génération n'a aucune incidence sur l'ordre de jeu.
- **Site marketing (`gh-pages`)** mis à jour : release notes publiques v8.1.0 + icône "IA intégrée" ajoutée à la ligne de features du Hero (édition ad-hoc hors cycle de release, commit `9f99238c`).
- **Backlog ouvert, aucun milestone démarré** : v9.0/v9.1 Roue de la Fortune (#144-148), v10.x Éclairage Hue (#182), v11.0 PICSONARY (#191-194), vX.0.x DNS (#65), scoring MEMORY avancé (#12), + issues sans milestone #188 (flakiness tests)/#189 (bug AnimAnswerZone+MEMOTION REVEAL)/#190 (contrôle UI POINTS_RULE).

## État du projet (2026-09-01) — archivé

- **PROD** : v8.0.0 déployée (merge `fab0e7ac`, tag `v8.0.0`, CI verte run #33504768446, release https://github.com/CCoupel/BuzzMaster/releases/tag/v8.0.0). Milestone GitHub #16 "v8.0.0 — Mode RAFALE" fermé, 7/7 issues validées manuellement par l'utilisateur (#107, #197, #198, #199, #200, #201, #202).
- **Feature livrée — Mode RAFALE** (#107/#197/#198/#199) : nouveau type de question portant une configuration de manche (pas un énoncé) — réservoir global dédié filtré par catégories/difficulté, ~3s/question, validation manuelle animateur, 4 modes (SOLO/CHACUN_SON_TOUR/TANT_QUE_JE_GAGNE/MAILLON_FAIBLE). Voir `contracts/rafale.md` pour le contrat complet.
- **#200 — saga de 7 cycles, 6 causes racines distinctes** pour le symptôme "START possible sans équipe sélectionnée" (MEMORY/MEMOTION, puis RAFALE) : (1) rejeu même question sans reset, (2) `Pause()`/`Continue()` sans garde de phase, (3) broadcast inconditionnel désynchronisant l'affichage, (4) rejeu START→STOP zéro-action, (5) équipe perdant son dernier buzzer (réassignation), (6) même bug via `DELETE_BUMPER` (aliasing de map). **Leçon méthodologique clé** : les 4 premiers cycles ont été statiquement corrects sur leur périmètre mais ont manqué la vraie cause car aucun test ne faisait de round-trip réel disque→WS→engine — un test de ce type (`memory_start_no_team_repro_200_test.go`) a comblé l'angle mort et doit être le réflexe pour toute future investigation similaire.
- **#201 — seuil SOLO/multi rationalisé** : nouveau helper partagé `participantsCountConform(mode, count)` (SOLO=exactement 1, multi=au moins 2) appliqué à MEMORY/MEMOTION/RAFALE — RAFALE SOLO n'exigeait auparavant aucune équipe, RAFALE et MEMOTION multi n'exigeaient qu'1.
- **#202 — pré-tirage RAFALE + zone "SUIVANTE" sur `/anim`** : le moteur pré-tire réellement la question suivante (pas un aperçu jetable) et la consomme au tick suivant ; diffusée via extension additive de `RAFALE_ANSWER` (admin+anim uniquement, jamais dans `GameState` — même régime que la réponse).
- **Site marketing (`gh-pages`, worktree `MARKETING/`)** mis à jour pour v8.0.0 : nouvelle carte RAFALE (6ᵉ mode), captures réelles produites via Chrome headless + vraies manches jouées côté serveur local, texte MEMOTION complété (nidification MEMORY v7.1.0). Bug annexe trouvé et corrigé : `.demo-item-large` sans largeur explicite se dimensionnait sur le texte de sa légende plutôt que la grille — le cadre Animateur (légende plus courte) apparaissait donc plus petit que les 3 autres. Le worktree `MARKETING/` fonctionne normalement (le souci de gitlink cassé semble résolu — à vérifier/mettre à jour cette mémoire si confirmé stable sur plusieurs sessions).

## État du projet (2026-08-09) — archivé

- **PROD** : v6.1.2 déployée (tag + release GitHub + CI verte : firmware BuzzClick, Linux ARM64, Windows), merge `main` SHA `0900f0b`, tag `v6.1.2`. Release : https://github.com/CCoupel/BuzzMaster/releases/tag/v6.1.2
- **Feature livrée** : validation de clé API IA par appel réel au fournisseur (issue #13, scope #141) — `POST /api/ai/validate-key` (gratuit, cooldown 2s), badges tri-état (vérifiée/non-vérifiée/aucune clé), dialogue de validation à l'enregistrement, sélecteur Claude/Groq toujours cliquable (plus d'auto-sélection silencieuse). Contrat loggé : `contracts/ai-key-validation.md`.
- **Process découvert — commit-hygiène pré-merge PROD** : avant ce déploiement, le working tree contenait des fichiers trackés modifiés hors scope (sync template `TEMPLATE_claude/*`/`CLAUDE.md` fait en session mais jamais committé, + fuite d'un run QUALIF local — `server.http_port` passé à `9090` dans `server-go/config.json` tracké). Le `deployer` a remonté les diffs suspects au CDP au lieu de deviner/committer à l'aveugle ; corrigés avant merge (`http_port` restauré à `8080`, seuls les champs légitimes `*_verified` committés). **Nouvelle pratique à reconduire** : toujours vérifier `git status` propre (fichiers trackés) avant `/deploy prod`, ne jamais laisser committer un diff d'origine non confirmée.
- **Issue #143 reconfirmée** : `server-go/internal/server/config.json` de nouveau pollué par un test Go (`/tmp/TestHTTPServer_Config_POST_APIKeyPreservation...`, `version: "2.0.0-test"`) au moment du pré-commit — toujours ouverte, non liée à cette release, restauré via `git checkout --`.
- **Site marketing (`gh-pages`)** : mis à jour en 2 passes après retour utilisateur direct. 1ère passe : carte "Clé API IA vérifiée en un clic" (angle jugé secondaire par l'utilisateur). 2e passe (commit `812d053`) : recentrée en "Génération de questions par IA" — IA au choix (Claude/Groq), thème, publics multiples (Junior/Ado/Adulte/Senior/Famille), difficultés multiples, volume (nombre/durée), génération tout-ou-partie par catégories, 5 types générables (SPEEDY/QCM/MEMORY/MEMOTION/ARDOISE) — capacités vérifiées dans `ai_generator.go`/`AIGenerateModal.jsx` avant rédaction, pas de contenu inventé. Badge recalé sur "Nouveau v6.1.0" (date réelle de la fonctionnalité, pas v6.1.2 qui ne concernait que la validation de clé). **Écart toujours non corrigé** : site `gh-pages` sans infrastructure bilingue FR/EN ni section Roadmap malgré la spec `/marketing` (issue #126 existante).
- **Aucun milestone `v6.1` ouvert** au moment du déploiement (matchs partiels seulement : `v6.1.x - amelioration visuelle`) → version calculée par repli arithmétique, pas de clôture de milestone.

## État du projet (2026-08-07) — archivé

- **PROD** : v6.1.1 déployée (tag + release GitHub + CI verte, squash-merge sécurisé), milestone `v6.0` — Générateur de Jeu IA (4 issues encore ouvertes : #8 parente, #138, #139, #140)
- **Chantier "Générateur de Jeu IA" (#137)** : dédoublonnage config partie / popup IA, publics/difficultés multiples, objectif de partie (jamais diffusé aux joueurs), visibilité TV par champ (`QUIZ_HIDDEN_FIELDS`), fix bug de fraîcheur `QuestionsPage`. Suivi de 4 correctifs post-QUALIF : bug critique #142 (génération Groq 100% cassée — schéma `anyOf` discriminator ambigu `CATEGORY`/`DIFFICULTY`/`TYPE`, résolu et validé en conditions réelles sur les 5 types), verbosité des erreurs IA (`ERROR_MESSAGE` admin-only), couleur des sliders MEMORY/ARDOISE, focus clavier (a11y), bouton "Nouvelle génération". QA finale VALIDATED sans réserve (Chrome headless piloté via CDP, extension navigateur `mcp__claude-in-chrome` indisponible dans cet environnement tout du long de la session).
- **Incident sécurité traité** : clé API Groq en clair détectée dans `server-go/config.json` tracké (repo public) juste avant le push PROD — jamais fuité (branche jamais poussée), remédiée par lecture via variable d'environnement (`BUZZCONTROL_GROQ_API_KEY`/`BUZZCONTROL_ANTHROPIC_API_KEY`) + squash-merge pour ne jamais exposer l'historique contaminé. **Clé à révoquer/régénérer par l'utilisateur côté console Groq — vérifier au démarrage de la prochaine session si pas encore fait.**
- **Versionnement harmonisé** : adoption du schéma `X.Y.Z.a` du template, avec une parité **inversée par rapport au template** assumée et documentée (`docs/RELEASE_PROCEDURE.md`) : **pair = dev/milestone, impair = release**. Milestone `#8` renommé `v6.0` en conséquence. Baseline dev actuelle : `6.0.1.0`. Écart avec `COMMON.md` §5 (qui dit l'inverse) signalé explicitement dans la doc — ne pas le "corriger" silencieusement lors d'un futur sync template.
- **Contexte-audit exécuté** (fin de session) : 5 références cassées corrigées (suffixe `.template.md` manquant sur `qa`/`code-reviewer`/`security`/`marketing-release`/`cdp` dans les commandes/agents — **bug récurrent, réintroduit à chaque sync car il vient de `TEMPLATE_claude/` lui-même**, déjà corrigé une fois le 2026-08-05), 7 règles migrées de `MEMORY.md` vers leurs docs source de vérité (`context/GITHUB.md`, `deploy.md`, `TEAMMATES_PROTOCOL.md`, `marketing.md` ×2, `docs/FIRMWARE_UPDATE.md`), 3 doublons retirés.
- **Backlog restant** : #138 (LLM local Windows, non traité), #139 (backoff 429/413 court-circuité, non traité), #140 (test flaky TempDir, non traité), #141 (persistance GameState, backlog volontaire), #143 (pollution récurrente du fixture `internal/server/config.json` par `go test` — **reproduite 3 fois sur cette session**, cause probable : `config.Get()` résout un chemin relatif au répertoire du paquet en test), #121 (race `TestE2E_GameStateMachine`, diagnostic précis fourni par dev-backend mais pas encore posté en commentaire GitHub).
- **Point d'attention nommage** : milestone `#19 "v6.1.x - amelioration visuelle"` coexiste maintenant avec le nouveau `v6.0` — pas de collision actuelle mais à surveiller si `v6.1.x` doit un jour être renommé selon la nouvelle convention.
- **Fichier mémoire non harmonisé signalé (non corrigé)** : `.claude/memory/feedback_version_reconciliation.md` mentionne encore "reset Z à 0 pour une release vX.Y.0", en tension avec le nouveau schéma.

## État du projet (2026-08-05) — archivé

- **PROD** : v5.10.0 déployée (tag + release GitHub + CI verte 5/5), milestone `v5.10.x - Stabilité VJoueur` fermé (5/5 : #127, #129, #130, #132, #134)
- **Chantier "Stabilité VJoueur"** (déconnexions résiduelles) : investigation multi-rounds partie d'une hypothèse initiale infirmée (JSON incomplet bloquant un ping) ayant mené à 4 causes racines réelles distinctes, toutes corrigées et déployées en v5.10.0 :
  - #127 : rafale de broadcasts non groupée à la transition PREPARE→READY (12→2 messages)
  - #129 : rafales hors PREPARE/READY (connexions/déconnexions en masse, saisie ARDOISE soutenue) — ciblage plutôt que filtrage/regroupement (0 message inutile + écho ciblé)
  - #130 : marge de tolérance ping/pong qui ne tolérait en réalité AUCUNE perte (pas juste "trop juste") — recalibrée (ping 2s, tolérance 2 pertes, seuil client transmis par le serveur via HEARTBEAT au lieu d'une constante dupliquée)
  - #134 : nouvelle fonctionnalité — élargir "Réinscription" pour évincer un joueur connecté et libérer sa place sans perdre le score (le bouton existant, #122, ne touchait jamais une session active)
  - #132 : audit préventif de 5 fonctions LED restantes avec le même motif de bug (broadcast non ciblé) — toutes corrigées
- **Backlog issu de ce chantier, encore ouvert** : #128 (fuite ARDOISE_ANSWERS côté VJoueur, désormais dans milestone v5.11.x), #131 (aucun `recover()` — une panique sur un client fait tomber tout le serveur, pas de milestone), #133 (race pré-existante `client.Type` sous `-race`, pas de milestone)
- **Milestone renommé** : `v5.10.x - amelioration visuelle` → `v5.11.x - amelioration visuelle` (#111, #114, #119, #121, #128) pour laisser la place au chantier stabilité sur le numéro 5.10
- **Backlog hors chantier** : #83, #101 (DONE, jamais fermée), #103 (DONE, jamais fermée), #108, #125, #126 — sans milestone, non traitées cette session
- **Audit de contexte** (fin de session, commit `054c19d`) : 5 références cassées corrigées (suffixe `.template.md` manquant sur `qa`/`code-reviewer`/`security`/`marketing-release`/`cdp` — cassait notamment les prompts de spawn de `/secu` et `/marketing`), 6 règles migrées de MEMORY.md vers `CLAUDE.md`/`context/GITHUB.md`/`context/CDP_WORKFLOWS.md`. `dev-buzzclick` passé de `permanent` à `ponctuel` (plus d'évolution active sur le firmware).
- **Site marketing** (`gh-pages`) : section Fonctionnalités réorganisée le 2026-08-02 (commits `dd5d5a1`, `26f4440`) — voir archive `.remember/` pour le détail, hors scope du chantier stabilité.
- **Pattern de session validé, confirmé sur ce chantier (5 cycles consécutifs)** : investigation→GATE2(plan détaillé, arbitrages explicites)→dev/test/review/QA parallèle→QUALIF cumulative("avec réserves", browser/hardware jamais dispo en sandbox)→validation manuelle utilisateur→PROD groupé en fin de milestone.

## v12.2.0 — état courant (archivé au RETEX v13.0.0, 2026-11-24)

- **PROD = v12.2.0** « Roue : BONUS sur case à points » livrée le 2026-11-22 : tag `v12.2.0`, main `3d353e71` (merge `--no-ff`), release https://github.com/CCoupel/BuzzMaster/releases/tag/v12.2.0 (CI 45043348860). Commit de version `d7142f35` ajouté avant merge (exigé par `release.yml` : 5 fichiers de version à X.Y.Z). Milestone #47 clos (2/2).
- **Marketing** : site publié (gh-pages `6d31290e`, carte Roue « voyelles, BONUS et roue sur mesure » mise à jour, badge Nouveau v12.2.0, pas de nouvelle carte), notes + posts dans main (`036c71f2`). Posts à publier par l'utilisateur.
- **Contenu v12.2.0** :
  - #316 : BONUS = marque 🎁 posée sur une case à points (le nombre de cases ne change pas) ; arrêt dessus = bandeau « BONUS ! case 800 » puis consonne (ou voyelle) au montant, **sans relance** ; `ROUE_PASS` refusé (`WRONG_SUBPHASE`).
    Case marquée : dorée + ruban, **🎁 seul** (montant sur le bandeau), aria-label « 800, BONUS ».
    BANQUEROUTE / PERDU gardent leurs positions v12.0 ; seuls les BONUS s'adaptent (hasard, répartition homogène,
    jamais voisins d'une case spéciale) ; max = min(4, place libre, « autant de cases à points normales que de spéciales ») ;
    trop de BONUS = refus `ROUE_BONUS_COUNT_INVALID` à l'enregistrement, réduction au départ.
  - #317 : mode **éphémère (défaut)** / permanent, global `wheel.bonus_mode` + par question `ROUE_BONUS_MODE` (🔗/✏️,
    interrupteur sous le compteur BONUS) ; éphémère : la marque disparaît à la lettre acceptée, fondu 600 ms (case et
    bandeau) ; permanent : marque conservée, bandeau retiré sans fondu.
  - Contrats : `roue.md` rév. 9.1 §17, `wheel-component.md` §9. Un seul lot, 1 cycle QUALIF (12.2.0.7).
- **Travail en cours** : aucun. Aucun milestone ouvert en développement ; prochains milestones ouverts : v13.0 PICTIONARY,
  vX.0.x DNS, vx.x.x Scoring MEMORY (non cadrés).
- **Décisions et leçons de la session** :
  - Le raccord Go → hook (leçon #312) a de nouveau attrapé un vrai bug : `useWebSocket` ne recopiait pas
    `ROUE_BONUS_MODE` — garder ce test de raccord pour tout nouveau champ GameState.
  - Correctifs de review pendant une QA : worktree jetable `tmp/*` puis cherry-pick séquentiel après le verdict (OK).
  - Relecture factuelle des docs : 1re passe KO (2 erreurs ADMIN_GUIDE « 64 cases »), 2e OK — la règle reste utile.
  - Maquette marketing au GATE 4d : à ouvrir dans Chrome via le launcher (`MARKETING/index.html`), pas seulement l'Artifact.
  - `.claude/workflow-state.json` : commité systématiquement en fin de session.
  - Les sous-agents signent leurs commits avec leur propre modèle (Sonnet / Haiku) : ne pas imposer « Opus » dans les ordres.
- **Backlog / points de vigilance** :
  - retouches doc optionnelles : `ADMIN_GUIDE.md` « proposé » → « actif » (section BONUS) ; accents de la ligne ROUE du README ;
    `contracts/roue.md` « case BONUS » (§15) ;
  - review M3 non traitée : mutation de ref pendant le rendu dans `Wheel.jsx` (`markedId`/`everMarked`), sans effet visible ;
  - refus « trop de BONUS » de `POST /game-config.json` en texte brut (pas JSON) ;
  - tests Go lents sous `-race` : `cmd/server` ~158 s, `internal/server` ~126 s, `internal/game` ~125 s (découpage à prévoir) ;
  - `gofmt -l` : 31 fichiers non conformes préexistants ;
  - pas de script lint npm ;
  - `StartImmediate` sans la garde `participantsConform` (proposé depuis v12.0, non traité) ;
  - stash : 18 entrées anciennes toujours non nettoyées.

## v13.0.0 — Picto (archive, RETEX 2026-11-26)

- Milestone #30 PICTO : type Picto (#191), manche jouable (#192, #193, #194), jeton de session des tablettes (#319),
  `gorilla/websocket` mis à jour (#320). QUALIF 13.0.0.30, CI verte ; PROD publiée par deployer.
- Décisions : une manche = un mot, sans passe ; mot saisi dans la question, sans réservoir ni IA (reportés en v13.1.0,
  #48 / #318) ; mode RAFALE de PICTO reporté en v13.1.0.
- Points de vigilance à l'époque : #259 (endpoints sans authentification), tests Go lents sous `-race`, `gofmt -l`,
  `StartImmediate` sans garde `participantsConform`, libellé « Reveal » dans `PictoPanel.jsx`.



## Archivé le 2026-11-29 (depuis MEMORY.md)

### État précédent (2026-11-26) — v13.1.0 « Picto Rafale » livré (archivé)

- **v13.1.0** (#48) livré en PROD le 2026-11-26 (tag `v13.1.0`, PR #328). Contenu : présélection des gagnants au crédit (#321),
  x/net v0.62.0 et x/sys v0.49.0 (#322), pool Picto sur le moteur de pool généralisé (#324), Rafale Picto (#318), décompte
  Picto sur la tablette du dessinateur (#326).
- Décisions : Rafale Picto est un type (pas un mode de PICTO) ; le pool Picto est une instance du moteur Speedy généralisé ;
  présélection du crédit à la révélation, sans nouvel envoi serveur.
- Documentation : `contracts/picto.md` §17, `picto-pool.md` rév. 3, `award-preselect.md` rév. 3.
