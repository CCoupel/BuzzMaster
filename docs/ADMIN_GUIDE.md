# Guide d'Administration - BuzzControl

Ce document decrit les fonctionnalites d'administration du systeme BuzzControl.

## Table des matieres

- [Persistance des donnees](#persistance-des-donnees)
- [Sauvegarde et restauration](#sauvegarde-et-restauration)
- [Reinitialisation selective](#reinitialisation-selective)
- [Gestion des scores](#gestion-des-scores)
- [Historique des evenements](#historique-des-evenements)
- [Joueurs Virtuels (VPlayer)](#joueurs-virtuels-vplayer)
- [Configuration Effet Neon](#configuration-effet-neon)
- [Mises a jour automatiques](#mises-a-jour-automatiques)
- [Mise a jour firmware OTA des buzzers](#mise-a-jour-firmware-ota-des-buzzers-v310)
- [Configuration WiFi des buzzers](#configuration-wifi-des-buzzers-v310)
- [Roue de la Fortune](#roue-de-la-fortune-v1200-144-145)
- [Jeu Memory - Modes multi-equipes](#jeu-memory---modes-multi-equipes)
- [Filtres categories dans GamePage](#filtres-categories-dans-gamepage-v370)
- [Double QR code enrollment TV](#double-qr-code-enrollment-tv-v370)
- [Catégories personnalisées](#catégories-personnalisées-v570)
- [Palette de 16 couleurs d'équipes](#palette-de-16-couleurs-déquipes-v5725)
- [Générateur de questions via IA](#générateur-de-questions-via-ia-v600)
- [Générateur du réservoir RAFALE via IA](#générateur-du-réservoir-rafale-via-ia-v810)
- [Configuration Éclairage d'Ambiance Philips Hue](#configuration-éclairage-dambiance-philips-hue-v1000)
- [Configuration Sonore (Bruitage d'Événement)](#configuration-sonore-bruitage-dévénement-v1100)
- [Le serveur n'a pas de réseau disponible (alerte admin)](#le-serveur-na-pas-de-réseau-disponible-alerte-admin-v1122-267)

---

## Le serveur n'a pas de réseau disponible (alerte admin, v11.2.2, #267)

Quand le serveur n'a plus d'adresse réseau utilisable, un écran s'affiche sur toutes les pages d'administration. Sans adresse réseau, aucun buzzer, aucune tablette, ni la TV ni l'animateur ne peuvent se connecter.

**Ce que vous voyez :**
- Un écran « Le serveur n'a pas de réseau disponible » qui couvre la page. Il indique les adresses détectées (« aucune — seulement 127.0.0.1 » tant qu'aucune adresse n'est trouvée) et, le cas échéant, les interfaces ignorées (adaptateurs virtuels, par exemple WSL ou Hyper-V, qui ne sont pas joignables par les appareils).
- Depuis quand la perte est détectée (« Perte détectée il y a N s », puis « N min »), et le rythme du contrôle automatique (toutes les 30 secondes). Cet horodatage est celui du dernier changement d'état du réseau : il n'avance pas à chaque contrôle.

**Ce que vous pouvez faire :**
- **Rétablir la connexion** : branchez le câble réseau ou reconnectez le WiFi de ce poste. L'écran disparaît de lui-même dès qu'une adresse réseau est détectée.
- **« Continuer quand même »** (ou la touche Échap) : l'écran se replie en bandeau rouge persistant sous la barre de navigation, qui reste visible tant que le réseau manque. Le bouton « Détails » du bandeau rouvre l'écran.

**Retour du réseau :** l'écran et le bandeau disparaissent, et un message « ✅ Réseau rétabli — <adresse> » s'affiche quelques secondes.

**Nouvelle perte :** si le réseau tombe à nouveau après un retour, l'écran se rouvre, même si vous l'aviez replié.

Le même événement est inscrit dans le journal du serveur (`NETWORK_LOST`, `NETWORK_RESTORED`, `NETWORK_IPS_CHANGED`). Si le serveur ne peut pas lister ses interfaces, l'écran ne s'ouvre pas à tort : l'état précédent est conservé et `NETWORK_LISTING_FAILED` est journalisé.

> La liste des interfaces virtuelles reconnues est une aide au diagnostic, non exhaustive : un adaptateur non reconnu peut être compté comme réseau.

---

## Persistance des donnees

### Fichiers de configuration

Les donnees sont automatiquement sauvegardees dans le dossier `data/config/` :

| Fichier | Contenu |
|---------|---------|
| `teams.json` | Equipes avec scores et TeamPoints |
| `bumpers.json` | Joueurs avec scores et assignations |
| `history.json` | Historique des evenements (source de verite) |

### Auto-save

Chaque modification declenche une sauvegarde asynchrone :
- Modification d'equipe ou joueur
- Attribution de points
- Remise a zero des scores

### Chargement au demarrage

Au demarrage du serveur :
1. Les fichiers `teams.json` et `bumpers.json` sont charges
2. Si les fichiers existent et contiennent des donnees, les donnees de test ne sont pas initialisees
3. Les scores peuvent etre recalcules depuis l'historique

### Persistance des metadata de quiz (v6.0.x, #141)

**Nouveau depuis v6.0.x** : les métadonnées du quiz (nom, thème, notes, publics, difficultés, objectifs, langue, champs masqués TV) sont automatiquement sauvegardées dans `data/config/game_state.json` et **survivent au redémarrage du serveur**.

Au redémarrage :
1. Les métadonnées sont restaurées — le quiz retrouve son nom, thème, notes, etc.
2. Le nouvel état du jeu (phase, question en cours, scores) commence vide (comportement inchangé)
3. Les réglages TV masqués (ex: réponses cachées) sont **oubliés entre deux sessions** — c'est intentionnel pour éviter les fuites accidentelles

**Impact utilisateur** : plus besoin de re-remplir la fiche "Quiz" après un redémarrage. Les joueurs qui reviennent jouent sur la même partie avec les mêmes métadonnées de contexte.

---

### Migration configuration système / jeu (v6.0.x, #150)

**Changement structurel** : les réglages de jeu (délai par défaut, effet néon) sont désormais sauvegardés dans un fichier séparé (`data/config/game-config.json`), indépendant de la configuration système (clés API, identifiants WiFi, etc.).

**Migration automatique au démarrage** (une seule fois) :

- Si vous aviez un `config.json` au format ancien (sections `game` et `neon_effect` présentes)
- Au premier démarrage de v6.0.x, ces sections sont **extraites** vers `game-config.json`
- Aucune action de votre part — tout est transparent
- La migration est **idempotente** : démarrage suivant = pas de re-migration

**Impact utilisateur** : aucun ! Les réglages de jeu (délai, effet néon) restent disponibles au même endroit dans l'interface admin.

**Avantage interne** : les réglages de jeu sont maintenant inclus dans les sauvegardes/restaurations de partie (via `/backup-select` ou `/fs-backup`), séparé des clés API qui ne doivent jamais être sauvegardées.

---

## Sauvegarde et restauration

### Page Configuration (`/admin/settings`)

La section **Sauvegarde** permet de choisir quoi inclure dans l'archive :

| Option | Description |
|--------|-------------|
| Questions | Dossiers questions avec medias |
| Equipes | Fichier `teams.json` |
| Joueurs | Fichier `bumpers.json` |
| Historique | Fichier `history.json` |
| Fonds | Images de fond d'ecran |
| Réglages de jeu | Réglages de jeu (délai par défaut, effet néon) et **effets lumière personnalisés** : les fichiers de `data/files/effects/`, sans le dossier `natifs/` (copie de référence des effets livrés) |

**Effets lumière dans les sauvegardes (v11.8.0)** :

- Les effets personnalisés partent avec la case **Réglages de jeu** de la sauvegarde sélective, et **toujours** avec la sauvegarde complète (`/fs-backup`, `/backup`) et la sauvegarde « partie » (`/game-backup`).
- La case **Questions** seule exporte les manches, mais **sans** les fichiers d'effets qu'elles citent : cochez aussi **Réglages de jeu** pour les joindre.
- À la **restauration**, les effets de l'archive sont **ajoutés** : un fichier de même nom remplace le fichier existant, les autres effets déjà présents sont conservés. Le catalogue est rechargé aussitôt.
- **Limites** : le choix global des effets (quel effet et quelle vitesse, par zone et par moment : Ambiance › Lumière › Effets) n'est dans aucune sauvegarde. À la restauration, deux fichiers de noms différents portant le même identifiant : le second est écarté, sans question posée. Un effet cité mais absent joue sa valeur par défaut.

### Endpoints API

#### Sauvegarde selective

```
GET /backup-select?questions=true&teams=true&bumpers=true&history=true&medias=true&ambiance=true
```

Retourne un fichier TAR contenant uniquement les elements selectionnes.

**Parametres disponibles** :
- `questions` — questions du quiz
- `teams` — configuration des equipes
- `bumpers` — configuration des joueurs
- `history` — historique des parties
- `medias` — images de fond / ressources
- `ambiance` — case « Réglages de jeu » : `game-config.json` (délai par défaut, effet néon) et fichiers des effets lumière personnalisés — independant de `history`

#### Sauvegarde complete (legacy)

```
GET /backup
```

Retourne un fichier TAR complet (toutes les donnees).

#### Restauration intelligente

```
POST /restore
Content-Type: multipart/form-data
Body: file=<archive.tar>
```

Le serveur detecte automatiquement le contenu de l'archive et restaure uniquement les elements presents :
- Detecte les dossiers `questions/`
- Detecte les fichiers `teams.json`, `bumpers.json`, `history.json`
- Detecte les fichiers `medias/`
- Detecte les fichiers `ambiance/` (configuration ambiance — independante de `history`)

Apres restauration, les donnees sont rechargees en memoire.

---

## Reinitialisation selective

### Page Configuration (`/admin/settings`)

La section **Reinitialisation** permet de choisir quoi remettre a zero :

| Option | Action |
|--------|--------|
| Questions | Supprime tous les dossiers questions |
| Equipes | Vide la liste des equipes |
| Joueurs | Vide la liste des joueurs |
| Historique | Efface l'historique des evenements |
| Fonds | Supprime les images de fond |
| Configuration Ambiance | Reinitialise les reglages d'ambiance (fonds d'ecran, musique, effets) — independant de l'Historique |

### Endpoint API

```
POST /reset-select?questions=true&teams=true&bumpers=true&history=true&medias=true&ambiance=true
```

Reinitialise uniquement les elements selectionnes.

**Parametres disponibles** : memes que `/backup-select` ci-dessus.

### Remise a zero des scores uniquement

Action WebSocket `RAZ` : Remet tous les scores a zero sans supprimer les equipes/joueurs.

---

## Gestion des scores

### Architecture des scores

```
Score total equipe = TeamPoints + sum(scores joueurs)
```

| Champ | Description |
|-------|-------------|
| `Team.TeamPoints` | Points attribues directement a l'equipe |
| `Team.Score` | Score total calcule (TeamPoints + joueurs) |
| `Bumper.Score` | Points individuels du joueur |

### Attribution des points

#### Via l'interface admin (GamePage)

- **Clic sur l'en-tete d'equipe** : Ajoute des points a l'equipe (TeamPoints)
- **Clic sur la ligne joueur** : Ajoute des points au joueur

#### Via WebSocket

```json
// Points equipe
{ "ACTION": "TEAM_POINTS", "MSG": { "TEAM": "Les Rouges", "POINTS": 10 } }

// Points joueur
{ "ACTION": "BUMPER_POINTS", "MSG": { "ID": "AA:BB:CC:DD:EE:FF", "POINTS": 5 } }
```

### Attribuer les points après REVEAL (v11.2, #244/#251, #254)

Une fois la réponse révélée, la page de jeu (`/admin`) attribue les points à plusieurs équipes ou à plusieurs joueurs
d'un coup.

- **Niveau selon le type de question** :
  - **Équipe** : cases à cocher dans l'en-tête de chaque carte d'équipe. Pour MEMORY, MEMOTION et RAFALE, toujours.
    Pour QCM et ARDOISE, selon le réglage « Points : équipe / joueur » de la question (défaut : équipe).
  - **Joueur** : cases à cocher sur les lignes de joueurs des cartes. Pour SPEEDY, selon le même réglage (défaut : joueur).
  - Une ancienne question ARDOISE sans réglage crédite désormais **l'équipe** (auparavant le joueur).
- **Présélection (v13.1.0, #321)** : à l'entrée en REVEALED, la page coche d'office les équipes ou les joueurs gagnants
  selon la question (Picto, Mémoire, Rafale, QCM, Speedy, Ardoise ; voir `contracts/award-preselect.md` §2). Une unité
  déjà créditée ou dont le montant est nul ou négatif n'est pas cochée. Rien n'est attribué avant « Attribuer les points » :
  décochez ou cochez à la main avant de valider. Pour SPEEDY, décochez si la réponse du premier buzzeur était fausse.
  En-tête de carte équipe, une chip « +N pts » (fond rouge avec halo si pénalité) indique le montant réellement attribué
  de chaque équipe cochée et non encore créditée, champ « Points » pris en compte. Elle passe avant les chips Mémoire, QCM
  et Rafale ; une équipe non cochée garde sa chip habituelle. Le niveau équipe n'affiche plus de petit « +N ».
- **Memotion (v13.1.0, #321)** : le gagnant de carte est présélectionné sur l'équipe qui a la main ; l'autre choix
  reste possible : « Perdu » sur l'admin, « PERSONNE » sur l'anim. Validez avec **Valider** (sur l'anim, le geste est en deux temps : choix puis VALIDER).
- **Champ « Points »** : le montant vient du champ « Points » de la page, en tête de la colonne Équipes. Il est éditable
  après le REVEAL. Sa **base** est la valeur qu'il a à l'entrée en REVEALED. Une modification faite après le REVEAL est
  « modifiée à la main ».
- **Commutateur « Tenir compte des indices »** : visible seulement pour un QCM avec indices, quand au moins un indice a
  été révélé et que le montant est positif. Il est **activé par défaut**, et revient activé à chaque question ou phase.
  Un clic sur une réponse ou une saisie ne le change pas.
  - Activé : chaque équipe ou joueur reçoit la base multipliée par son coefficient d'indices : `QCM_PENALTY_1` (0,67 par défaut) pour un indice révélé, `QCM_PENALTY_2` (0,33 par défaut) pour deux indices ou plus. Résultat : au moins 1 point. Pour une équipe, le coefficient vient du meilleur joueur de l'équipe qui a la
    bonne couleur ; pour un joueur, des indices au moment de son buzz.
  - Désactivé : montant uniforme pour toute la sélection.
- **Autres montants** : MEMORY (score des paires) et RAFALE (compteur de l'équipe) donnent un montant par équipe, tant que
  le champ n'est pas modifié à la main. SPEEDY, ARDOISE, MEMOTION, et un QCM sans indice révélé donnent la valeur du champ.
- **Montant négatif** : uniforme, quel que soit le commutateur. **Les indices n'ont aucun effet sur une pénalité** : une
  mauvaise réponse est pénalisée de la même façon, avant ou après un indice.
- **Ligne 1 du bloc** : elle indique la source du montant. Exemples : « barème de la question, ajusté selon les indices de
  chaque équipe » (commutateur activé), « montant uniforme » (désactivé), « montant saisi, ajusté selon les indices de chaque
  équipe » (valeur saisie à la main), « mauvaise réponse : pénalité de la question, uniforme (indices sans effet) ».
- **Ligne 2** : « Tout sélectionner » et « Tout désélectionner » (icônes), puis le bouton d'attribution.
  - **« Attribuer les points (N) »** si le montant est positif.
  - **« Appliquer les pénalités (N) »**, en rouge, si le montant est négatif, ou nul après un clic sur une mauvaise réponse.
  - Désactivé quand N = 0, pendant l'envoi, ou quand le montant est 0. Un lot à 0 n'est jamais envoyé.
- **Clic sur une réponse QCM** :
  - **Bonne réponse** : sélectionne les équipes ou joueurs qui ont **réellement répondu** à la question (#255 : une couleur
    assignée sans réponse ne suffit plus), hors ceux déjà crédités. Le champ
    reprend la base.
  - **Mauvaise réponse** : désélectionne tout, puis sélectionne les équipes ou joueurs de cette réponse. Le champ prend la
    **pénalité de la question**.
  - Si la question n'a **pas de pénalité** (0), le champ passe à 0 et le bouton est désactivé avec la raison « Aucune
    pénalité définie pour cette question ». Une valeur saisie à la main réactive le bouton.
- **Pénalité de la question** : se règle dans l'éditeur de question QCM, champ « Pénalité mauvaise réponse ». Il accepte 0
  à 100, le signe − étant appliqué. **0 = aucune pénalité** (valeur par défaut). Les anciennes questions valent 0.
- **Une équipe dans plusieurs réponses** : si ses joueurs ont répondu des couleurs différentes, elle figure dans plusieurs
  réponses QCM. Le **dernier clic** décide alors du montant. Vérifiez-le avant d'attribuer.
- **Déjà créditée** : une équipe déjà créditée est grisée (« ✓ déjà créditée »). Un joueur déjà crédité à titre individuel
  affiche « ✓ déjà crédité », avec son montant. Un joueur d'une équipe créditée au niveau équipe est grisé (« ✓ équipe déjà créditée »). Le serveur ignore ces cas, donc il n'y a pas de
  double crédit.
- **Résultat** : « K joueur(s) déjà crédité(s) ignoré(s). » (`ALREADY_AWARDED`) ou « K joueur(s) ignoré(s) (équipe déjà créditée) »
  (`TEAM_ALREADY_AWARDED`) pour un lot joueurs, et « K équipe(s) déjà créditée(s) ignorée(s) » pour un lot équipes.
- **Tablettes de l'animateur** : l'admin n'envoie jamais de valeur nulle ou négative pour le champ « Points ». Le bouton de
  crédit des tablettes garde donc la dernière valeur positive.
- **Limites** :
  - Le montant d'une correction (−999 à 999) est contrôlé par l'interface. Le serveur ne vérifie pas cette borne sur les
    attributions unitaires.
  - Le commutateur est un état de la page : il n'est pas enregistré.

- **Garde de 8 s** : sans réponse du serveur, le bouton se réactive avec « Pas de réponse du serveur — réessayez. ».
  Si la réponse arrive ensuite, elle est traitée normalement (résultat affiché, sélection réinitialisée si acceptée).
- Si la connexion est perdue au moment de l'envoi : « Connexion perdue — réessayez. ».

### Page Scores : montant libre et correction cachée (v11.2, #252)

- **Montant libre** : entier de −999 à 999 (non nul), saisi à côté des présélections 1, 2, 5 et 10. Une saisie hors
  bornes affiche « Entier de −999 à 999 » et désactive les boutons. Les présélections vident le champ libre.
  Le signe se choisit avec − et +. Une valeur négative saisie revient au même.
- **Équipes et joueurs** : le montant libre s'applique aux deux listes.
- **Interrupteur « 📺 Afficher sur la TV »** : activé à **chaque ouverture** de la page (il n'est pas mémorisé).
  Désactivé, l'attribution est une **correction cachée** :
  - Rien n'est animé, ni son, ni LED, sur aucun écran (TV, tablettes, animateur).
  - Le classement change sans animation.
  - Une bannière rappelle le mode : « 🔇 Correction cachée : les points sont enregistrés sans animation, sans son ni LED. Le classement de la TV est mis à jour sans animation. » (libellé validé le 2026-10-11).
  - Une marque 🔇 apparaît sur les boutons, dans « Dernières attributions » (5 plus récentes) et dans la page Historique.
- **Effet sur « déjà créditée »** : une correction cachée ne grise pas l'équipe. Elle n'empêche pas un crédit normal
  pour la même question, ni une attribution groupée (#244/#251).
- **Clic à 0** : un clic admin à montant 0 n'est plus enregistré (ni historique, ni verrou pour l'animateur).
  Le geste « 0 pt » de l'animateur reste enregistré et verrouille l'équipe.
- **Animateur** : il ne peut pas cacher une correction. Un `DISPLAY: false` venant de `/anim` est ignoré et journalisé.

**Limites** :
- La borne −999 à 999 est contrôlée par l'interface, **pas par le serveur**.
- Une vue TV qui ne tourne pas au moment de la correction cachée traite cette correction plus tard. Elle peut alors
  retarder un changement de rang visible accumulé le même jour. Cas étroit : changement de vue juste après une
  correction cachée.

### POINTS_TARGET sur les questions

Chaque question definit a qui les points sont attribues :

| Valeur | Description | Defaut pour |
|--------|-------------|-------------|
| `PLAYER` | Points au joueur qui repond | Questions SPEEDY |
| `TEAM` | Points a l'equipe | Questions QCM |

---

## Historique des evenements

### Modele GameEvent

```json
{
  "TIMESTAMP": 1234567890123,
  "QUESTION_ID": "1",
  "EVENT_TYPE": "POINTS_AWARDED",
  "TEAM_NAME": "Les Rouges",
  "TEAM_COLOR": "#ef4444",
  "PLAYER_NAME": "Alice",
  "PLAYER_COLOR": "#22c55e",
  "WINNER_TYPE": "PLAYER",
  "POINTS": 10,
  "REACTION_TIME": 1234567
}
```

### Page Historique (`/history-page`)

Affiche les evenements groupes par question :
- Vue reduite : Badges resume par equipe/joueur
- Vue detaillee : Tableau avec heure, equipe, joueur, temps, points
- Boutons "Tout ouvrir" / "Tout fermer"

### Endpoint API

```
GET /history
```

Retourne la liste des `GameEvent` en JSON.

### Event Sourcing

L'historique est la **source de verite** pour les scores :
- Fonction `RecalculateScoresFromHistory()` recalcule tous les scores
- Permet de reconstruire l'etat a tout moment
- Garantit la coherence des donnees

---

## Équipes : renommer et supprimer (v11.2, #249)

### Pendant une question

Dès qu'une question est sélectionnée, les équipes ne peuvent plus être renommées ni supprimées :
le champ de nom et le bouton ✕ sont désactivés, avec un bandeau. Le serveur refuse aussi l'envoi. Ajouter
une équipe, changer sa couleur et déplacer des joueurs restent possibles.

Le verrou est levé au **REVEAL** de la question, ou par **« Nouvelle partie »**.

**Limite** : une question sélectionnée par erreur (PREPARE ou READY) bloque donc renommage et suppression
jusqu'à son REVEAL ou jusqu'à « Nouvelle partie ». Il n'existe pas encore d'action pour annuler la sélection.
Pour débloquer sans tout remettre à zéro, il faut jouer la question puis la révéler.

### Renommer une équipe (hors question)

- Le nom affiché est la clé de l'équipe. Les réponses ARDOISE, les compteurs MEMORY et RAFALE, et l'historique
  des points suivent le nouveau nom, y compris après le REVEAL.
- **Limite** : si, dans le même envoi, vous supprimez l'équipe Y, ajoutez l'équipe X et déplacez **tous** les
  joueurs de Y vers X, le serveur reconnaît un renommage Y → X. X hérite alors des états de Y (réponses
  ARDOISE, crédits historiques). Vérifiez ce cas avant de l'enregistrer.
- **Limite** : renommer une équipe vers le **nom d'une équipe déjà supprimée** (réutilisation du nom) peut faire
  perdre le verrou « déjà créditée » de la question révélée pour l'équipe renommée : une double attribution
  devient possible. Cas rare : évitez-le.
- **Limite** : une équipe sans joueur ne peut pas être « renommée ». Elle est traitée comme supprimée puis
  ajoutée : ses états de jeu sont effacés.

### Supprimer une équipe (hors question)

Les réponses et compteurs de jeu de l'équipe sont effacés. L'historique des points est conservé (piste d'audit).
Une équipe recréée sous le même nom ne reprend pas les points déjà attribués à l'ancienne. Elle peut être créditée
sur la question révélée.

### Fichier `teams.json.bak` et normalisation au démarrage

Au démarrage, le serveur vérifie que le nom de chaque équipe (`NAME`) est égal à sa clé. Si ce n'est pas le
cas, il corrige le nom et réécrit `data/config/teams.json`. Avant cette réécriture, il copie le fichier d'origine
dans **`data/config/teams.json.bak`**.

- Le `.bak` est créé à la **première** normalisation seulement. S'il existe déjà, il n'est pas remplacé : il
  garde la version d'avant la première correction.
- Aucune copie si rien n'a été corrigé.
- Le journal contient une ligne `WARN TEAM_NAME_NORMALIZED key="…" old_name="…" source=load` par équipe corrigée.

**Si une normalisation vous surprend** :

1. Lisez le journal (`WARN TEAM_NAME_NORMALIZED`) : il donne la clé et l'ancien nom.
2. Comparez `teams.json.bak` et `teams.json` pour retrouver le nom d'origine.
3. Ne remettez pas le `.bak` à la place de `teams.json` : au démarrage suivant, la même correction serait rejouée.
4. Pour changer le nom d'une équipe, utilisez la page **Équipes** (hors question), pas le fichier.

La page Historique n'affiche pas les suppressions d'équipe (`TEAM_DELETED`). Elles restent dans `history.json`.

#### Verrou de la popup « Lancer la partie » (v11.2, #253)

Tant que la popup est ouverte sur un poste admin, **les actions de jeu sont suspendues pour tous les postes**, y
compris le poste qui a ouvert la popup :

- **Conduite** : START, STOP, PAUSE, CONTINUE, REVEAL, sélection de question, actions MEMORY, MEMOTION et RAFALE, et le son.
- **Points** : tous les crédits (équipe, joueur, lot), la remise à zéro des scores (`RAZ`).
- **Phases** : affichage et masquage du QR code, rechargement des écrans (`RESET`).
- **Équipes et joueurs** : modification de la liste, suppression ou libération d'un joueur.

Ne sont **pas** suspendus : le lancement lui-même (poste propriétaire), la modification des questions, les réglages (dont la limite de VJoueurs,
`SET_VIRTUAL_PLAYER_LIMIT`, et `REBOOT`, qui est seulement journalisé), et les actions des joueurs (buzz, réponses ARDOISE).

- **Autres postes** : un bandeau « 🔒 Lancement d'une nouvelle partie en cours sur un autre poste : actions de jeu
  suspendues. » apparaît, et les commandes de jeu sont désactivées avec le motif.
- **Renouvellement** : le poste propriétaire renouvelle le verrou toutes les 15 s.
- **Libération** : la popup est annulée (« Annuler », Échap), le lancement réussit, le poste se déconnecte (onglet
  fermé, rechargement, coupure), ou 45 s passent sans renouvellement.
- **Refus d'ouverture** : si une autre fenêtre « Lancer la partie » est déjà ouverte, ou si une entracte est active,
  la popup ne s'ouvre pas. Le message dit pourquoi. Si le verrou est tenu sur un autre poste, l'entrée du menu est
  grisée avec une infobulle.

**Si un poste reste bloqué** (commandes désactivées sur les autres postes) :
1. Fermer la popup sur le poste qui l'a ouverte, ou fermer son onglet : le verrou tombe immédiatement.
2. Sinon, attendre 45 s au plus : le verrou expire seul après la coupure ou l'abandon de la popup.
3. Ne pas rouvrir la popup sur deux postes à la fois : la deuxième est refusée.

Si la popup était restée ouverte pendant une coupure, elle affiche « La fenêtre a expiré (plus de 45 s sans signe de vie
de ce poste) : rouvrez « Lancer la partie » » et le bouton de lancement est désactivé.

### Équipes et lancement de partie

L'option **Équipes** du lancement supprime toutes les équipes, par le même chemin que la suppression d'une
équipe (voir ci-dessus) : les états de jeu sont effacés et l'historique reçoit un événement `TEAM_DELETED`.
Les joueurs conservés deviennent sans équipe : les buzzers repassent en LED « sans équipe », et les tablettes
restent inscrites et attendent une affectation.

## Joueurs Virtuels (VPlayer)

### Presentation

La fonctionnalite VPlayer permet aux joueurs de buzzer depuis leur smartphone en scannant un QR Code. Les joueurs virtuels fonctionnent exactement comme des buzzers physiques une fois inscrits.

### Workflow d'inscription

1. **Ouvrir les inscriptions**
   - Aller sur la page Joueurs (`/admin/teams`)
   - Section "Inscriptions" en haut de la page
   - Cliquer sur "Lancer Inscriptions"

2. **Affichage du QR Code**
   - Le QR Code s'affiche automatiquement sur l'affichage TV (`/tv`)
   - Les joueurs scannent le QR Code avec leur smartphone
   - Barre de progression : Inscrits X/Y (Y = limite max)

3. **Inscription joueur**
   - Le joueur arrive sur la page d'inscription (`/`)
   - Il saisit un pseudo (2-20 caracteres)
   - Clic sur "Rejoindre" → redirection automatique vers `/player`

4. **Fermer les inscriptions**
   - Retour sur `/admin/teams`
   - Cliquer sur "Fin Inscriptions"
   - Le QR Code disparait de l'affichage TV

### Page joueur (`/player`)

L'interface joueur affiche :
- **Badges permanents** : Nom du joueur (gauche), Équipe (droite)
- **Affichage TV** : Vue synchronisee du jeu en cours
- **Zone media cliquable** : Cliquer sur l'image pour buzzer (76% de largeur)
- **Bouton BUZZ** : États visuels selon la phase du jeu

#### États du bouton BUZZ

| Phase du jeu | Texte affiché | État | Couleur |
|--------------|---------------|------|---------|
| Pas d'équipe | "En attente..." | Désactivé | Gris |
| STOPPED | "En attente de question" | Désactivé | Gris |
| PREPARE | "Préparation..." | Désactivé | Orange |
| READY / COUNTDOWN | "Prêt !" | Désactivé | Cyan |
| STARTED | "BUZZ !" | Actif | Vert pulsant |
| PAUSED | "Déjà buzzé" | Désactivé | Bleu |

#### Feedback au buzz

Quand le joueur clique pour buzzer :
- **Vibration haptique** (100ms, si supporté)
- **Overlay vert** avec checkmark géant
- **Texte "BUZZÉ !"** avec glow vert
- Disparition automatique après 1.5 secondes

### Gestion des joueurs virtuels

#### Assignation à une équipe

Les joueurs virtuels apparaissent dans la colonne "Joueurs non assignés" :
- Utiliser le drag & drop pour assigner à une équipe
- Les joueurs assignés peuvent buzzer normalement

#### Tablette qui a perdu son jeton (v13.0.0, #319)

Chaque tablette reçoit un jeton de session à son enrôlement. Elle doit le présenter pour reprendre sa place. Une tablette
qui a perdu son jeton (stockage du navigateur effacé, autre appareil) est refusée avec le message « Cette place est déjà
liée à un autre appareil ».

Pour la débloquer :
1. L'animateur libère la place (#134).
2. Le joueur se reconnecte avec son **nom** : sa place et son score sont conservés.

**Première connexion après la mise à jour** : les places créées avant v13.0.0 n'ont pas de jeton. Elles sont reprises par
la **première tablette qui se connecte** avec leur ID. Le serveur redémarre à la mise à jour : relancer les tablettes
rapidement pour que chaque joueur retrouve sa place avant un inconnu.

**Reprise par le nom pendant l'autorisation** : après une libération ou une demande de reprise, la reprise par le nom reste
possible pendant 5 minutes. Quiconque connaît le nom affiché sur la TV peut alors prendre la place. Ne libérer une place
que lorsque son propriétaire est prêt à se reconnecter.

**Restauration d'une sauvegarde** : une sauvegarde faite avant v13.0.0, ou une sauvegarde sans le fichier des empreintes
(`vplayer_sessions.json`), remet toutes les places en « premier arrivé ». Le journal affiche alors un avertissement. Après
une restauration, laisser les tablettes se reconnecter rapidement.

Le même avertissement apparaît au démarrage du serveur si le fichier est illisible ou corrompu, ou s'il reste des places
sans empreinte. Il indique le **nombre** de places concernées, sans jamais afficher d'ID ni de jeton. Un fichier absent
seul ne produit pas d'avertissement : sur une installation neuve, il n'y a pas de place à avertir.

**Deux joueurs sur le même navigateur** : l'inscription d'un second joueur est refusée tant que la place du premier est
mémorisée dans ce navigateur, que son onglet soit ouvert ou fermé, et que la place existe encore. Le message est « Un joueur
est déjà inscrit sur ce navigateur. Faites libérer sa place par l’animateur pour inscrire un autre joueur. » Pour inscrire
un autre joueur, l'animateur libère la place. Un second onglet du même navigateur peut en revanche reprendre la place du
premier avec « Reprendre ici » : c'est voulu.

#### Suppression d'un joueur

Pour supprimer un joueur virtuel :
1. S'assurer qu'il n'est **pas assigné** à une équipe (drag vers colonne droite si besoin)
2. Cliquer sur le bouton × en haut à droite de la carte joueur
3. Confirmer la suppression

**Comportement après suppression** : Le joueur est automatiquement déconnecté et redirigé vers la page d'inscription avec un bandeau explicite « Joueur supprimé ». Il peut immédiatement se réinscrire avec le même pseudo (v5.9.0+, #120).

#### Relancer une partie : « Lancer la partie » (v11.2, #243)

L'entrée **« 🚀 Lancer la partie »** du menu **Préparation** (#253) remplace « NOUVELLE PARTIE ». Elle est disponible dans toutes les phases. Elle ouvre une popup
où vous choisissez ce qui est effacé avant de commencer. **Rien n'est effacé sans confirmation.**

| Option | Par défaut | Effet |
|--------|------------|-------|
| **Scores** | cochée | Remet à 0 les scores des équipes et des joueurs, et efface l'historique des points. Les verrous « déjà créditée » sont libérés. |
| **Questions** | cochée | Remet toutes les questions « à jouer ». Décochée : les questions déjà jouées le restent. |
| **Joueurs des tablettes** | décochée | Supprime les joueurs inscrits sur tablette. Ils reçoivent le motif « Partie réinitialisée » et doivent se réinscrire. Les buzzers physiques ne sont pas concernés. |
| **Équipes** | décochée | Supprime toutes les équipes. Les joueurs conservés (buzzers et tablettes) restent inscrits, **sans équipe** : il faut recréer les équipes et y affecter les joueurs. |

- **Combinaison refusée** : « Joueurs des tablettes » sans « Scores » est impossible. Cocher « Joueurs des
  tablettes » coche et verrouille « Scores ». Si le serveur reçoit quand même cette combinaison, il refuse le
  lancement (« Lancement refusé : supprimer les joueurs des tablettes exige de remettre les scores à zéro. »).
- **Aucune option cochée** : le bouton devient « Lancer sans rien effacer ». La partie repart sans purge.
- **Dans tous les cas**, la question en cours s'arrête et tous les minuteurs (question, décompte, son de question)
  sont arrêtés. Si une question est en cours, la popup le signale.
- **Changement par rapport à « Nouvelle partie »** : l'ancien bouton supprimait toujours les joueurs des
  tablettes. Cette suppression est maintenant une option, décochée par défaut. Pour la retrouver, cochez
  « Joueurs des tablettes ».
- **Clients sans options** (anciens scripts) : un `NEW_GAME` sans option garde le comportement v11.1. Les
  joueurs et les scores sont purgés, les équipes sont conservées, les questions repassent « à jouer ».
- Le lancement est journalisé (`WARN NEW_GAME_PURGE`, avec le nombre de joueurs et d'équipes supprimés).
- **Question en cours** : sans « Questions », la question interrompue repasse « à jouer » si elle n'a jamais été
  lancée ; si elle était lancée (en cours ou en pause), elle est marquée jouée et interrompue. Une question déjà
  STOPPED ou REVEALED garde son statut.
- **Entracte** : « Lancer la partie » est refusé pendant une entracte, avec le message « Impossible pendant une
  entracte : sortez d'abord de l'entracte ». Sortez de l'entracte, puis relancez.
- **Pas de réponse** : si le serveur ne confirme pas le lancement sous 5 s, la popup affiche « Pas de réponse du
  serveur — réessayez. » et redevient utilisable. Si la connexion est perdue au moment de l'envoi : « Connexion
  perdue — réessayez. ». La popup se ferme seule quand le lancement est observé (la phase passe à NEW_GAME).
- **LED et ambiance** : après tout lancement, les buzzers reprennent leur état de repos (« sans équipe » si
  « Équipes » est coché), et l'ambiance est mise à jour.

#### Retrait d'un VJoueur — Réinscription vs. Suppression totale (v5.9.3+, étendu en v5.10.x #134)

Chaque fiche VJoueur (y compris dans la liste des équipiers) affiche un bouton **×** qui ouvre un dialogue de confirmation. Ce dialogue propose deux actions selon la situation du joueur :

**Le bouton × propose par défaut** :
- Si le joueur a une **équipe** → **Réinscription** (conserve score + équipe)
- Si le joueur est **sans équipe** → **Suppression totale** (libère la place)

**L'autre action reste toujours accessible** dans le même dialogue (juste en dessous, pas besoin de fermer et de cliquer ailleurs).

**Détail des deux actions** :

| Action | Joueur déconnecté | Joueur connecté (v5.10.x #134) | Score | Équipe | Reprise possible |
|---|---|---|---|---|---|
| **Réinscription** | Accorde autorisation ~5 min | Libère place immédiatement + invalide session | Conservé | Conservée | Oui, même pseudo autorisé |
| **Suppression totale** | Supprime définitivement | Supprime définitivement | Perdu | Perdue | Oui (nouvel enregistrement à zéro si inscriptions ouvertes) |

**Réinscription** :
- Accorde une autorisation **valide ~5 minutes** au joueur pour reprendre sa place
- Valable que le joueur soit déconnecté (perdu son ID local) ou connecté (session active)
- Pour un joueur connecté : place libérée et session invalidée immédiatement ; le joueur peut se réinscrire avec le même pseudo dans la fenêtre d'autorisation
- Pour un joueur déconnecté : autorisation temporaire accordée ; il dispose de cette fenêtre pour se reconnecter sans son ancien ID (même s'il l'a perdu)
- Son score et son équipe sont **intégralement conservés** lors de la reprise
- L'autorisation est à **usage unique** (une seule reconnexion/reprise réussit)
- Utilité : joueur bloqué temporairement (changement d'appareil, cache vidé, connexion perte), ou jugeur connecté dont on veut faire la place mais avec possibilité de reprise

**Suppression totale** :
- Libère complètement la place — pseudonyme, score, assignation équipe
- Pour un joueur connecté : suppression immédiate, session fermée, redirection avec motif « Joueur supprimé »
- Pour un joueur déconnecté : suppression du compte, inaccessible
- **⚠️ Piège important** : cette suppression ne libère vraiment la place **que si les inscriptions sont ouvertes**
- Si les inscriptions sont **fermées**, le joueur ne pourra pas revenir du tout (ni se réinscrire, ni reprendre sa place)
- L'avertissement « Inscriptions fermées : {nom} ne pourra pas revenir après une suppression totale » s'affiche dans le dialogue pour vous rappeler ce piège

**Conseil d'utilisation** :
- **Joueur bloqué après changement d'appareil ou perte de connexion ?** Cliquez sur le bouton ×, sélectionnez Réinscription — il conservera son score et pourra revenir dans les 5 minutes avec le même pseudo.
- **Joueur connecté dont vous voulez faire la place pour un autre, mais lui conserver son score ?** Cliquez sur le bouton ×, sélectionnez Réinscription (c'est l'action par défaut si assigné à une équipe). Sa place est libérée immédiatement, mais il peut revenir avec son score intégré.
- **Joueur qui abandonne la partie définitivement ?** Cliquez sur le bouton ×, vérifiez d'abord que les inscriptions sont ouvertes, puis sélectionnez Suppression totale. S'ils veulent revenir plus tard, elles devront être réouvertes et ils s'enregistreront à zéro.
- **Joueur sans équipe dont vous ne voulez plus ?** L'action par défaut est Suppression totale — c'est généralement ce qu'il faut pour libérer la place rapidement.

#### Compteurs

Dans la section "Inscriptions" :
- **Places max** : Nombre maximum de joueurs virtuels (configurable)
- **Inscrits** : X/Y avec distinction 🎮 physiques / 📱 virtuels

### Interface QCM tactile multicolore (v2.53.0)

#### Présentation

Les VJoueurs disposent d'une interface spéciale pour répondre aux questions QCM : ils peuvent toucher directement une des 4 couleurs (Rouge, Vert, Jaune, Bleu) sur leur écran au lieu d'utiliser un buzzer physique.

#### Identification visuelle

Les VJoueurs sont identifiés par un **badge multicolore** (4 quartiers colorés) affiché dans leur carte joueur sur l'interface admin :
- Ce badge remplace le point de couleur unique des buzzers physiques
- Il apparaît dans la colonne "Joueurs non assignés" et dans les cartes d'équipe

#### Comportement en QCM

Quand une question QCM est active (phase STARTED) :

**Pour le VJoueur** :
- 4 gros boutons colorés apparaissent sur son écran (`/player`)
- Chaque bouton correspond à une réponse (Rouge, Vert, Jaune, Bleu)
- Un seul clic suffit pour répondre (pas besoin de buzzer d'abord)
- Feedback haptique + overlay vert "BUZZÉ !"

**Pour les buzzers physiques de l'équipe** :
- Si l'équipe possède un VJoueur actif, les buzzers physiques sont **automatiquement invalidés** pour cette question QCM
- Les autres joueurs de l'équipe ne peuvent plus buzzer avec leur buzzer physique
- Sur l'interface admin, les buzzers physiques apparaissent **grisés** avec l'indication "VJoueur actif"

#### Pourquoi cette invalidation

Cette limitation évite les conflits entre :
- Un joueur qui buzz avec son buzzer physique (sans couleur)
- Un VJoueur qui répond avec une couleur précise

Seul le VJoueur peut répondre pour l'équipe en mode QCM, garantissant une réponse colorée valide.

#### Comportement normal

L'invalidation des buzzers physiques est **limitée au mode QCM** :
- Pour les questions SPEEDY, les buzzers physiques fonctionnent normalement
- Le VJoueur peut aussi buzzer sur les questions SPEEDY via son bouton "BUZZ !"
- Pour les questions MEMORY, le VJoueur et les buzzers physiques sont tous deux bloqués (contrôle admin uniquement)

### Restrictions

#### Questions MEMORY

Les joueurs virtuels **ne peuvent pas** buzzer sur les questions de type MEMORY :
- Le contrôle du jeu reste exclusif à l'admin
- Le buzz est bloqué côté serveur
- Aucun feedback visuel n'est affiché

#### Session et reconnexion

- Session stockée dans localStorage (24h)
- Si le joueur ferme puis rouvre `/player` → reconnexion automatique
- Si l'admin supprime le joueur → redirection automatique vers `/`

### Bonnes pratiques

1. **Limite de joueurs** : Définir une limite réaliste selon le nombre d'équipes
2. **Fermer les inscriptions** : Toujours fermer avant de commencer le jeu
3. **Assignation rapide** : Assigner les joueurs aux équipes dès leur inscription
4. **Suppression prudente** : Ne supprimer un joueur que s'il ne participe plus

---

## Réponses ARDOISE : attente, forçage et journal (v11.2, #246)

### Attendre les tablettes avant de révéler

En question ARDOISE, la réponse d'une équipe n'est considérée comme **définitive** qu'une fois confirmée par sa tablette, au STOP (ou à la PAUSE). Le texte s'affiche en direct pendant la question, mais le REVEAL attend la confirmation de chaque équipe. Dans `/admin` et `/anim` :

- Une icône de réception à gauche du texte de chaque équipe (✓ reçue, ⏳ en attente, ⚠ hors ligne), et un
  compteur `n/N reçues`. Une équipe est en attente tant que sa tablette n'a pas confirmé. Une tablette
  hors ligne bloque aussi, et est signalée comme telle. La légende des icônes s'affiche hors `STARTED`.
- **REPONSE** reste désactivée tant qu'une équipe est en attente.
- Si une tablette a été rechargée **après** le STOP, elle n'envoie rien, même si elle réaffiche son texte :
  son équipe reste « en attente ». Utiliser « Révéler quand même… » (ci-dessous). Même chose pour une
  tablette rechargée ou rejointe en cours de question sur laquelle personne n'a rien écrit.
- **« Révéler quand même… »** ouvre une confirmation (« Attendre » / « Révéler quand même »). Les
  équipes non confirmées sont révélées avec leur dernier texte reçu ; leur icône passe en glyphe grisé,
  avec le libellé « Non confirmée » dans l'infobulle.

### Mise à jour : recharger les tablettes

Après une mise à jour du serveur, recharger chaque tablette (page joueur). Une tablette restée sur
l'ancienne version n'envoie pas la liaison attendue, et ses réponses sont refusées.

Une tablette rechargée pendant la partie retrouve le texte qu'elle affichait, sauf si la question a
changé entre-temps (le brouillon est conservé dans l'onglet).

### Journal persistant

Le serveur écrit les avertissements sur disque dans `data/logs/buzzcontrol.log` (niveau `WARN` par
défaut). Le fichier tourne à 10 Mo, en gardant 5 fichiers : `buzzcontrol.log.1`, `.2`, …

Réglages dans `server-go/config.json`, section `logging` (`file_enabled`, `file_path`,
`file_min_level`, `file_max_size_mb`, `file_max_files`). Sans section `logging`, les valeurs par défaut
s'appliquent.

Pour une analyse après partie, chercher :

```bash
grep -E "ARDOISE_(CLEARED|STATE_DIVERGED|REVEAL_FORCED)|VPLAYER_DUPLICATE|PLAYER_(FOREIGN_ID|ACTION_UNBOUND)" data/logs/buzzcontrol.log
```

Le catalogue des événements et leur lecture sont dans `contracts/logging.md` (§3 et §4).

## Configuration Effet Neon

### Presentation

L'effet néon affiche une bordure lumineuse animée autour de l'écran TV (`/tv`) et de l'interface VPlayer (`/player`). La couleur s'adapte automatiquement à la catégorie de la question en cours.

### Accès à la configuration

1. Ouvrir la page Configuration (`/admin/settings`)
2. Section "Effet Néon" en bas de la page
3. Toggle pour activer/désactiver
4. Deux onglets : **Structure** et **Glow**

### Modes d'affichage

L'effet néon propose 2 modes visuels :

| Mode | Description | Cas d'usage |
|------|-------------|-------------|
| **bar** (défaut) | Tube lumineux fin avec centre blanc et arc rotatif | Effet moderne et subtil |
| **halo** | Bordure lumineuse large type néon classique | Effet spectaculaire et immersif |

**Mode "bar" - Composition visuelle** :
- Tube fixe avec 3 couches (externe floutée, centrale précise, centre blanc)
- Arc rotatif au centre du tube avec hotspot blanc brillant
- Proportions équilibrées : 1/3 par couche

### Paramètres disponibles

**Onglet Structure** :

| Paramètre | Plage | Défaut | Description |
|-----------|-------|--------|-------------|
| **Activé** | On/Off | Off | Active ou désactive l'effet néon |
| **Mode** | bar / halo | bar | Type d'effet visuel |
| **Largeur arc** | 30-180° | 60° | Largeur de l'arc lumineux en degrés |
| **Écart intensité** | 0-100% | 80% | Écart d'intensité (opacité zone sombre) |
| **Vitesse rotation** | 1-10s | 4s | Vitesse de rotation de l'arc (en secondes) |
| **Distance bord** | 10-100px | 20px | Distance du tube par rapport au bord (mode bar) |
| **Épaisseur tube** | 2-20px | 4px | Épaisseur du tube lumineux (mode bar) |
| **Flou arc** | 0-200% | 100% | Flou de l'arc (% de épaisseur tube, mode bar) |

**Onglet Glow** :

| Paramètre | Plage | Défaut | Description |
|-----------|-------|--------|-------------|
| **Vitesse pulsation** | 0.5-5s | 2s | Vitesse de pulsation du glow |
| **Opacité min** | 0-100% | 30% | Opacité minimale du glow pulsant |
| **Opacité max** | 0-100% | 50% | Opacité maximale du glow pulsant |

### Comment utiliser

#### Activer l'effet

1. Cocher la case "Activer l'effet néon"
2. Ajuster les sliders selon vos préférences
3. Cliquer sur "Enregistrer la configuration"
4. L'effet s'applique **immédiatement** sur tous les écrans connectés

#### Phases actives

L'effet néon s'affiche uniquement pendant les phases de jeu suivantes :
- **READY** : Question prête à démarrer
- **COUNTDOWN** : Décompte avant le timer
- **STARTED** : Question en cours
- **PAUSED** : Jeu en pause après un buzz

L'effet **disparaît** pendant les phases :
- **STOPPED** : Jeu arrêté
- **REVEALED** : Réponse affichée

#### Couleur automatique

La couleur de la bordure correspond à la catégorie de la question active :
- **GEOGRAPHY** : Vert (#22c55e)
- **ENTERTAINMENT** : Magenta (#d946ef)
- **HISTORY** : Orange (#f59e0b)
- **SCIENCE** : Bleu (#3b82f6)
- **SPORTS** : Rouge (#ef4444)
- **ARTS** : Violet (#a855f7)
- **CULTURE** : Cyan (#06b6d4)
- **OTHER** : Gris (#6b7280)

### Conseils d'utilisation

#### Choix du mode

- **Mode "bar"** : Préférer pour un affichage discret et moderne. Le tube fin ne prend pas trop d'espace à l'écran.
- **Mode "halo"** : Préférer pour un affichage spectaculaire et immersif. La bordure large est très visible.

#### Largeur de l'arc (30-180°)

- **30-60°** : Arc fin et discret
- **90°** : Arc moyen (un quart de cercle)
- **120-180°** : Arc large et spectaculaire

**Recommandation** : Commencer à 60° pour un équilibre entre visibilité et discrétion.

#### Écart d'intensité (0-100%)

Contrôle la différence d'opacité entre le point le plus lumineux et le point le moins lumineux :
- **0%** : Pas de dégradé (arc uniforme)
- **50%** : Dégradé modéré
- **80%** : Dégradé marqué (recommandé)
- **100%** : Dégradé maximal (fade complet)

**Recommandation** : 80% pour un effet néon réaliste avec dégradé visible.

#### Vitesse de rotation (1-10s)

- **1-2s** : Rotation rapide (dynamique)
- **4s** : Vitesse modérée (recommandé)
- **8-10s** : Rotation lente (ambiance)

**Recommandation** : 4s pour un effet fluide sans distraction.

#### Distance du bord (10-100px, mode bar)

Contrôle la distance entre le tube et le bord de l'écran :
- **10-20px** : Tube proche du bord (recommandé)
- **30-50px** : Tube plus éloigné
- **60-100px** : Tube très éloigné (pour grands écrans)

**Recommandation** : 20px pour un effet bien cadré sans chevaucher le contenu.

#### Épaisseur du tube (2-20px, mode bar)

- **2-4px** : Tube très fin (discret, recommandé)
- **6-10px** : Tube moyen
- **12-20px** : Tube épais (très visible)

**Recommandation** : 4px pour un bon équilibre entre visibilité et discrétion.

#### Flou de l'arc (0-200%, mode bar)

Contrôle le flou de l'arc rotatif (en % de l'épaisseur du tube) :
- **0-50%** : Arc net et précis
- **100%** : Arc flou modéré (recommandé)
- **150-200%** : Arc très flou (effet glow intense)

**Recommandation** : 100% pour un effet lumineux réaliste.

#### Vitesse de pulsation (0.5-5s)

- **0.5-1s** : Pulsation rapide
- **2s** : Pulsation modérée (recommandé)
- **3-5s** : Pulsation lente (ambiance)

**Recommandation** : 2s pour une pulsation visible mais pas trop rapide.

#### Opacité du glow pulsant (0-100%)

Définit la plage d'opacité du glow pulsant :
- **Min 30% / Max 50%** : Pulsation subtile (recommandé)
- **Min 10% / Max 90%** : Pulsation très marquée
- **Min 40% / Max 60%** : Pulsation discrète

**Recommandation** : Min 30% / Max 50% pour une pulsation visible sans distraction.

### Diffusion en temps réel

Quand vous modifiez la configuration :
- Les changements sont **broadcastés instantanément** via WebSocket
- Tous les écrans connectés reçoivent la mise à jour (ACTION: CONFIG_UPDATE)
- Pas besoin de rafraîchir les pages

### Désactivation

Pour désactiver complètement l'effet :
1. Décocher "Activer l'effet néon"
2. Cliquer sur "Enregistrer la configuration"
3. La bordure disparaît immédiatement de tous les écrans

### Fichier de configuration

Les paramètres sont sauvegardés dans `server-go/config.json` :

```json
{
  "neon_effect": {
    "enabled": false,
    "mode": "bar",
    "arc_width": 60,
    "intensity_gap": 80,
    "rotation_speed": 4,
    "bar_offset": 20,
    "bar_thickness": 4,
    "arc_blur": 100,
    "glow_pulse_speed": 2,
    "glow_pulse_min": 30,
    "glow_pulse_max": 50
  }
}
```

Ces paramètres sont chargés au démarrage du serveur et peuvent être modifiés via l'interface admin.

---

## Mises a jour automatiques

### Presentation

BuzzControl peut vérifier et installer automatiquement les nouvelles versions depuis GitHub Releases. Cette fonctionnalité permet de garder votre installation à jour sans intervention manuelle complexe.

### Accès à la page de mise à jour

1. Cliquer sur le logo abeille (🐝) dans la navbar
2. Sélectionner "Mises à jour" dans le menu déroulant
3. La page `/admin/updates` s'affiche

**Notification automatique** :
- Un badge rouge avec icône apparaît sur le logo abeille si une mise à jour est disponible
- La vérification se fait automatiquement au démarrage du serveur (si `auto_check_updates: true`)

### Vérifier les mises à jour

Sur la page de mise à jour, vous verrez :
- **Version actuelle** : Version installée de BuzzControl
- **Dernière version** : Dernière version disponible sur GitHub
- **Statut** : À jour, mise à jour disponible, vérification en cours, etc.

Pour vérifier manuellement :
1. Cliquer sur "Vérifier maintenant"
2. Le serveur interroge GitHub Releases API
3. Le résultat s'affiche en quelques secondes

### Télécharger une mise à jour

Si une mise à jour est disponible :
1. Le bouton "Télécharger" devient actif
2. Le changelog de la nouvelle version s'affiche automatiquement
3. Cliquer sur "Télécharger"
4. La progression du téléchargement s'affiche (statut "Téléchargement...")
5. Une fois terminé, le bouton "Installer et redémarrer" devient actif

**Vérifications automatiques** :
- Détection automatique de la plateforme (Windows, Linux x64, Linux ARM64)
- Vérification de la taille du fichier (minimum 40 MB)
- Téléchargement dans le dossier du serveur

### Installer la mise à jour

Après téléchargement :
1. Cliquer sur "Installer et redémarrer"
2. Le serveur effectue les opérations suivantes :
   - Sauvegarde de l'ancien exécutable (suffixe `.backup`)
   - Remplacement par la nouvelle version
   - Redémarrage automatique du serveur
3. L'interface affiche "Installation en cours..."
4. Reconnexion automatique après redémarrage (polling toutes les 2 secondes)

**Durée estimée** :
- Installation : 2-5 secondes
- Redémarrage : 5-10 secondes
- Reconnexion : 2-4 secondes

### Que se passe-t-il pendant le redémarrage

Pendant la mise à jour :
1. **Backup** : L'ancien exécutable est sauvegardé avec l'extension `.backup`
2. **Remplacement** : Le nouveau fichier remplace l'ancien
3. **Redémarrage** : Le serveur redémarre automatiquement
4. **Reconnexion** : L'interface tente de se reconnecter toutes les 2 secondes (10 tentatives max)

**Important** :
- Ne fermez pas la page pendant la mise à jour
- Les connexions WebSocket seront temporairement coupées
- Les joueurs virtuels devront se reconnecter après le redémarrage

### Rollback automatique

En cas d'échec du redémarrage :
- Le serveur détecte que la nouvelle version ne démarre pas correctement
- Il restaure automatiquement l'ancien exécutable depuis `.backup`
- Un message d'erreur s'affiche dans l'interface

**Rollback manuel** :
Si le serveur ne redémarre pas du tout :
1. Arrêter le processus serveur (Ctrl+C ou kill)
2. Renommer `server.exe.backup` en `server.exe` (Windows)
3. Ou renommer `server.backup` en `server` (Linux)
4. Relancer le serveur normalement

### Vérifier que la mise à jour a réussi

Après reconnexion :
1. La page de mise à jour affiche la nouvelle version actuelle
2. Le statut passe à "À jour"
3. Le badge de notification disparaît de la navbar
4. Vérifier les logs pour confirmer le bon démarrage

### Configuration automatique

Dans `config.json` :

```json
{
  "server": {
    "auto_check_updates": true
  }
}
```

| Paramètre | Défaut | Description |
|-----------|--------|-------------|
| `auto_check_updates` | true | Vérifier les mises à jour au démarrage |

**Recommandation** : Laisser à `true` pour être notifié des nouvelles versions.

### Cache GitHub API

Pour éviter le rate limiting GitHub (60 requêtes/heure pour IP publique) :
- Le serveur met en cache la réponse pendant 1 heure
- Les vérifications fréquentes utilisent le cache
- Le cache se rafraîchit automatiquement après expiration

### Bonnes pratiques

1. **Sauvegarder avant mise à jour** : Effectuer une sauvegarde complète via `/admin/backup`
2. **Lire le changelog** : Vérifier les changements de la nouvelle version
3. **Tester après mise à jour** : Vérifier que toutes les fonctionnalités marchent
4. **Garder le .backup** : Ne supprimez pas le fichier `.backup` immédiatement après mise à jour

### Dépannage

#### La vérification échoue

**Erreur : "Failed to check for updates"**
- Vérifier la connexion Internet
- GitHub API peut être temporairement indisponible
- Rate limit GitHub atteint (attendre 1 heure)

#### Le téléchargement échoue

**Erreur : "Failed to download update"**
- Vérifier l'espace disque disponible (minimum 100 MB)
- Vérifier les permissions d'écriture dans le dossier du serveur
- Le fichier téléchargé est trop petit (< 40 MB) - relancer le téléchargement

#### Le redémarrage échoue

**Erreur : "Server did not restart"**
- Le serveur tente un rollback automatique
- Vérifier les logs pour identifier le problème
- Effectuer un rollback manuel si nécessaire (voir section Rollback)

#### L'interface ne se reconnecte pas

**Après 10 tentatives, toujours "Reconnexion..."**
- Rafraîchir la page manuellement (F5)
- Vérifier que le serveur est bien démarré (logs)
- Vérifier le port 80 disponible

### Limites connues

- **Plateforme** : Mise à jour disponible uniquement pour Windows, Linux x64 et Linux ARM64
- **Permissions** : Le serveur doit avoir les droits d'écriture sur son propre exécutable
- **Session** : Les joueurs virtuels doivent se reconnecter après mise à jour
- **État du jeu** : La partie en cours est interrompue pendant la mise à jour

---

## Mise a jour firmware OTA des buzzers (v3.1.0)

### Presentation

La fonctionnalite OTA (Over-The-Air) permet de mettre a jour le firmware des buzzers BuzzClick directement depuis l'interface admin, sans cable USB. Le serveur stocke un firmware de reference et peut le deployer sur tous les buzzers connectes en WiFi.

### Acces a la gestion firmware

1. Ouvrir la page Configuration (`/admin/config`)
2. Section "Gestion Firmware" en bas de la page
3. Le serveur affiche la version de reference actuellement stockee

### Etape 1 : Uploader le firmware de reference

1. Dans la section "Gestion Firmware", cliquer sur "Choisir un fichier"
2. Selectionner le fichier `.bin` (ex : `buzzclick-v3.1.0.bin`)
3. Cliquer sur "Uploader"
4. Le serveur valide le fichier (taille 200 KB - 2 MB, extension .bin)
5. La version de reference s'affiche apres upload

**Nommage recommande** : `buzzclick-vX.Y.Z.bin` — la version est extraite automatiquement du nom de fichier.

### Etape 2 : Identifier les buzzers obsoletes

Sur la page Jeu (`/admin/game`), les buzzers dont le firmware est plus ancien que la reference affichent un badge rouge :

```
fw: 3.0.8   ← rouge = obsolete, clic pour mettre a jour
fw: 3.1.0   ← gris = a jour
```

### Etape 3a : Mettre a jour un buzzer individuel

1. Cliquer sur le badge rouge du buzzer
2. Une modal s'ouvre avec la version actuelle et la version de reference
3. Cliquer sur "Lancer la mise a jour OTA"
4. Le statut s'affiche en direct : `downloading → flashing → done`
5. Le buzzer redemarrera automatiquement apres le flash

### Etape 3b : Mettre a jour tous les buzzers obsoletes

1. Dans la section "Gestion Firmware" de ConfigPage
2. Cliquer sur "Mettre a jour tous"
3. Confirmer la mise a jour en masse
4. L'interface affiche le nombre de buzzers declenches / ignores

**Important** : Seuls les buzzers connectes via WebSocket peuvent recevoir l'OTA. Les buzzers TCP (ancien firmware) ne sont pas eligibles.

### Duree et indicateurs

| Phase | Duree estimee | Indicateur |
|-------|---------------|------------|
| Telechargement | 10-30 secondes | `downloading` (pourcentage) |
| Flash | 10-20 secondes | `flashing` |
| Redemarrage | 5-10 secondes | Deconnexion puis reconnexion |
| Succes | - | Badge `fw: X.Y.Z` gris |
| Echec | - | Badge `error` rouge |

### Flash firmware via USB (v3.1.2)

En alternative a l'OTA WiFi, vous pouvez flasher le firmware via cable USB depuis la modale USB unifiee. Cette modale regroupe la configuration WiFi AT et le flash firmware dans une seule interface.

**Acces depuis ConfigPage** :
1. Aller dans la section "Gestion Firmware" de ConfigPage (`/admin/config`)
2. Cliquer sur "Flash via USB" (bouton au meme niveau que "Uploader le firmware" et "Mettre a jour les buzzers")
3. La modale USB s'ouvre — selectionner le port serie du buzzer
4. Aller dans l'onglet "Flash Firmware"
5. Cliquer sur "Flash"
6. La barre de progression et les logs s'affichent en temps reel

**Acces depuis l'icone USB** :
1. Cliquer sur l'icone USB dans l'interface
2. Selectionner le port serie du buzzer
3. L'onglet "Config WiFi" ou "Flash Firmware" selon l'operation souhaitee

**Avantage v3.1.2** : Le port USB est selectionne une seule fois dans la modale, quel que soit l'onglet utilise (config AT ou flash). Plus besoin de gerer deux points d'entree distincts.

**Prerequis** : Chrome ou Edge 89+, navigateur sur localhost, firmware uploade au prealable sur le serveur.

### Rollback automatique

Le firmware ESP32-C3 dispose d'un mecanisme de rollback automatique :
- Si le nouveau firmware ne demarre pas correctement, l'ESP32 restaure automatiquement l'ancienne version
- En cas d'erreur OTA, le buzzer reste operationnel avec son ancien firmware

---

## Configuration WiFi des buzzers (v3.1.0)

### Presentation

La fonctionnalite de diffusion WiFi permet d'envoyer la configuration reseau (SSID, mot de passe, IP serveur) a tous les buzzers connectes simultanement, sans repasser par la configuration USB individuelle.

### Acces a la configuration WiFi

1. Ouvrir la page Configuration (`/admin/config`)
2. Section "Configuration WiFi par defaut"
3. Les champs affichent la configuration actuellement sauvegardee

### Parametres disponibles

| Champ | Description |
|-------|-------------|
| **SSID** | Nom du reseau WiFi principal |
| **Mot de passe** | Mot de passe du reseau WiFi principal |
| **SSID 2** | Nom du reseau WiFi de secours (optionnel) |
| **Mot de passe 2** | Mot de passe du reseau WiFi de secours (optionnel) |
| **IP du serveur** | Adresse IP du serveur BuzzControl |
| **Port** | Port du serveur (defaut : 80) |

### Diffuser la configuration

1. Remplir les champs de configuration WiFi
2. Cliquer sur "Enregistrer la configuration" pour sauvegarder
3. Cliquer sur "Diffuser config WiFi" pour envoyer aux buzzers connectes

**Comportement sur le buzzer** :
- Si la configuration a change : sauvegarde en NVS + redemarrage automatique dans 3 secondes
- Si la configuration est identique : aucune action (pas de redemarrage inutile)

### Auto-sync a la connexion

Chaque fois qu'un buzzer se connecte via WebSocket, le serveur lui envoie automatiquement la configuration WiFi de reference. Cela garantit que les buzzers sont toujours synchronises avec la configuration serveur apres un redemarrage.

### Reseau de secours (SSID2)

Le champ SSID2/Mot de passe 2 permet de configurer un reseau WiFi de secours :
- Le buzzer tentera de se connecter au SSID principal en priorite
- En cas d'echec, il basculera automatiquement sur le SSID2
- Utile pour les installations avec deux points d'acces WiFi

---

## Resume des endpoints admin

| Methode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/backup` | Sauvegarde complete |
| GET | `/backup-select?...` | Sauvegarde selective |
| POST | `/restore` | Restauration intelligente |
| POST | `/reset-select?...` | Reinitialisation selective |
| GET | `/history` | Liste des evenements |
| GET | `/version` | Version du serveur |
| GET | `/config.json` | Configuration (incluant effet néon) |
| POST | `/config.json` | Modifier configuration (incluant effet néon) |
| GET | `/api/updates/check` | Vérifier les mises à jour disponibles |
| POST | `/api/updates/download` | Télécharger une mise à jour |
| POST | `/api/updates/apply` | Installer et redémarrer |
| GET | `/api/firmware/buzzclick/version` | Info firmware de reference (v3.1.0) |
| GET | `/api/firmware/buzzclick/latest.bin` | Telechargement firmware (v3.1.0) |
| POST | `/api/firmware/buzzclick/upload` | Upload firmware .bin (v3.1.0) |
| POST | `/api/buzzer/{mac}/update` | OTA individuelle par MAC (v3.1.0) |
| POST | `/api/buzzer/update-all` | OTA en masse buzzers obsoletes (v3.1.0) |
| POST | `/api/buzzer/wifi-config` | Broadcast config WiFi aux buzzers (v3.1.0) |

---

## Question Picto (v13.0.0, #191)

Le type **✏️ Picto** dessine un mot sur une tablette, pour que l'équipe le devine à l'oral. Cette section décrit
l'éditeur de la question, la préparation, le dessin, puis la fin de manche et la révélation.

### Créer une question Picto

1. Page **Questions** → nouvelle question → type **✏️ Picto**.
2. **Titre** (liste des questions) : obligatoire.
3. **Mots** : saisir un mot par ligne (1 à 20 mots). Un mot doit faire 1 à 40 caractères : lettres (accents compris),
   chiffres, espace, apostrophe ou tiret. Deux mots identiques, accents et majuscules ignorés, sont refusés
   (« Éléphant » et « elephant » font un doublon). Les mots refusés sont signalés dans l'éditeur ; le serveur a le
   dernier mot.
4. **Durée** : de 30 à 300 secondes, 90 par défaut.
5. **Points** : points proposés au crédit de l'équipe quand le mot est trouvé, ajustables (crédit manuel).
6. **Catégorie** : une seule ; elle est affichée en indice sur la TV pendant la manche.
7. Vérifier le résumé, puis enregistrer.

> Les mots sont enregistrés avec la question et sauvegardés avec elle.

### Préparer une manche Picto

1. Sélectionner la question Picto. La manche passe en préparation.
2. **Équipe** : choisir l'équipe qui dessine. Changer d'équipe efface le dessinateur s'il n'en fait pas partie.
3. **Dessinateur** : choisir un joueur connecté de l'équipe dans la liste, ou cliquer sur **🎲 Au hasard**. Le tirage peut
   être refait tant que la manche n'a pas démarré. Seul un joueur qui a une tablette (VJoueur) connectée peut dessiner.
4. **START** (admin) / **Lancer** (animateur) reste grisé tant que le dessinateur n'est pas désigné et connecté. Le mot est tiré au lancement, parmi les
   mots de la question, et il est envoyé seulement au dessinateur, à l'admin et à l'animateur.
5. Pendant la manche, le dessin apparaît en direct sur la TV, sur cet écran et sur l'écran de l'animateur. La tablette
   du dessinateur retrouve sa feuille et son mot à la reconnexion.

### Terminer une manche Picto

- **« Trouvé ! »** (admin ou animateur) : l'équipe a trouvé le mot. La manche s'arrête et le mot est révélé. Une ligne de crédit
  est proposée à l'équipe, pré-remplie aux points de la question. Ajustez-la si besoin, puis validez : c'est un crédit manuel.
  Sur l'animateur, le bouton est « ✅ Trouvé ! » ; si la réponse arrive sur le gong, « ✅ Trouvé (sur le gong) ».
- **Temps écoulé** : la manche s'arrête, et le mot n'est **pas** encore affiché. La tablette du dessinateur affiche
  « ⏰ Temps écoulé » sur sa feuille verrouillée. L'animateur voit « ⏰ Temps écoulé — le mot n'est pas encore affiché ».
  Si la réponse arrive sur le gong, « Trouvé (sur le gong) » crédite encore l'équipe. Sinon, « 👁 Révéler le mot » (animateur)
  montre le mot à tous, sans points.
- **Arrêt** (STOP) : la manche s'arrête. La tablette du dessinateur affiche « ⏹ Manche arrêtée » sur sa feuille verrouillée.
  Le mot se révèle ensuite avec « 👁 Révéler le mot » (animateur), sans points.
- **Sans mot** : si la question n'a plus de mot au lancement, la manche s'arrête aussitôt, sans rien envoyer au dessinateur.
- **Révélation** : le titre reprend l'issue réelle de la manche. Exemple après « Trouvé » : sur l'animateur,
  « ✅ Trouvé — le mot est affiché sur la TV » ; sur l'admin, « ✏️ Picto — révélé · ✅ Trouvé ». Après « Temps écoulé » ou
  un arrêt, le titre affiche l'issue correspondante, par exemple « ⏰ Temps écoulé — le mot est affiché sur la TV ». La TV et les
  tablettes n'affichent que le **mot**. Le crédit de l'équipe se voit par l'animation de points commune, sans mention « Trouvé par ».
- **Bouton de révélation** : sur l'admin, le bouton **REPONSE** de la page Jeu (le même que pour les autres types) ; sur
  l'animateur, « 👁 Révéler le mot ».

**Relancer la question** : si le dessinateur décroche ou si la manche est mal partie, sélectionnez de nouveau la question.
Elle revient en préparation, avec la même équipe et le même dessinateur (modifiables), et une feuille vierge au lancement
suivant. Le mot est tiré à nouveau au lancement, et il peut ressortir.

**Dessinateur déconnecté** : la manche continue, le chronomètre ne s'arrête pas. Une alerte s'affiche sur l'admin et l'animateur.
Si le dessinateur revient avec sa tablette, il retrouve sa feuille et son mot.

### Sécurité — à lire avant un événement

- Les mots sont **lisibles** par toute personne qui peut ouvrir la liste des questions ou les pages admin et animateur,
  qui ne demandent pas encore d'authentification.
- **Conseil** : isoler les tablettes joueurs du réseau d'administration, et ne pas exposer la page de l'animateur ou de
  l'admin hors du réseau de confiance. La correction est prévue avec #259.

## Roue de la Fortune (v12.0.0, #144, #145)

> Fonctionnalité livrée dans la v12.0.0.

Une question **Roue** fait jouer une phrase à deviner. Les équipes tournent la roue, proposent une consonne, puis
proposent la réponse. Une phrase = une manche. Depuis la v12.1.0, elles peuvent aussi acheter des voyelles et tomber
sur des marques BONUS (voir « Voyelles achetables et case BONUS » ci-dessous).

### Créer une question Roue

1. Dans l'éditeur de questions, choisir le type **Roue** (🎡).
2. Saisir la **phrase à deviner** (lettres, chiffres, espaces, apostrophes, tirets, `. , ! ? :`). L'aperçu du plateau
   se met à jour et montre le placement exact de la TV (phrase centrée verticalement et horizontalement) ; la phrase tient sur 4 lignes de 14 caractères, mots non coupés. Un mot de plus de 14 caractères
   ou une phrase trop longue est refusée avec un message.
3. Choisir la **catégorie** (comme une autre question) et, facultatif, la **présentation** : un indice public affiché
   à côté de la catégorie (80 caractères au plus). La présentation ne peut pas contenir la phrase.
4. Choisir le **mode de rotation** : `SOLO`, `CHACUN_SON_TOUR` ou `TANT_QUE_JE_GAGNE` (défaut).
5. Choisir la **règle des gains** : seule l'équipe gagnante reçoit sa cagnotte (défaut), ou toutes les équipes.
6. Choisir la **forme de la roue** sur la TV (cartes « Bandeau », défaut, ou « Arc », chacune avec titre et description) et si les **lettres déjà proposées** s'affichent
   sur la TV et les tablettes (défaut : oui).

Une voyelle ne se propose pas comme une consonne : elle s'**achète** quand l'achat est activé sur la question (v12.1.0, voir ci-dessous).

### Voyelles achetables et case BONUS (v12.1.0)

Réglages par question, dans l'éditeur de question Roue : la section « Voyelles » et la section « 🎡 Roue — composition » (dont le nombre de marques BONUS).

**Voyelles** (activées par défaut, y compris pour les questions déjà créées) :

1. **Interrupteur « Autoriser l'achat de voyelles »** : désactivé, la manche se joue comme en v12.0. Les autres réglages sont gardés
   pour une réactivation.
2. **Moment de l'achat** :
   - « Avant de tourner » (défaut, comportement des questions existantes) : au début du tour, l'équipe achète une voyelle
     avant de lancer la roue ;
   - « Après l'arrêt de la roue » : la voyelle **remplace la consonne** de la case tirée, qui n'est alors pas jouée ;
   - « Les deux ».
3. **Nombre de voyelles**, un réglage par moment : « 1 voyelle » ou « Plusieurs voyelles » (défaut : plusieurs).
   « Plusieurs » : l'équipe enchaîne tant que sa cagnotte le permet et que chaque voyelle est présente. Le réglage
   « avant de tourner » est grisé si le moment ne l'utilise pas, et de même pour « après l'arrêt ».
4. **Prix** d'une voyelle, en points de cagnotte de manche (1 à 1 000 000, défaut 250).
5. **Gain d'une voyelle présente**, 3 options :
   - « Sans gain » (défaut) : la voyelle est révélée, rien n'est ajouté ;
   - « Mise remboursée » : le prix est recrédité à la cagnotte ;
   - « Prix × nombre de lettres » : par exemple 3 E à 250 rapportent 750.

Dans tous les cas, la voyelle est **payée** à l'achat, sur la cagnotte de manche. Une voyelle **absente** est payée
quand même et **fait perdre le tour**. Une voyelle déjà proposée ne se rachète pas (refus, sans débit). Quand toutes les
voyelles sont dites, le bouton « Plus de voyelle à trouver » est grisé.

**Case BONUS** : nombre de marques BONUS, de 0 à 4, réglé dans la section « 🎡 Roue — composition » de la question (voir
ci-dessous). Par défaut, il suit le réglage global (0). Les marques se posent sur des cases à points (v12.2.0 : elles ne
s'ajoutent pas à la roue).

- Arrêt sur BONUS : la TV et les tablettes affichent « 🎁 BONUS ! ». Le système **ne calcule aucun gain** et l'équipe
  ne relance pas la roue : elle joue la case comme une case à points (v12.2.0, voir ci-dessous).
- Le cadeau est **géré hors système** par l'animateur. Si l'équipe doit recevoir des points, utiliser l'attribution
  manuelle des scores.
- Une roue de plus de 64 cases (valeurs, Banqueroute et Perdu) est refusée à l'enregistrement. Si les paramètres
  changent après l'enregistrement, le nombre de BONUS est réduit au lancement au maximum que la roue peut accueillir
  (un message le signale dans le journal).

### BONUS sur case à points et mode éphémère (v12.2.0)

Contrat : `contracts/roue.md` §17. Les cases BONUS ne sont plus des cases de la roue : une case BONUS est une **marque 🎁
posée sur une case à points**. La roue ne grossit pas : les BONUS ne comptent pas dans les 64 cases.

- **Arrêt sur une case marquée** : l'équipe joue la case comme une case à points, au montant de la case (consonne, ou
  voyelle après l'arrêt si le réglage le permet). Elle ne relance pas la roue. Le bandeau « 🎁 BONUS ! case … » reste à
  l'écran jusqu'au choix de la lettre. Le cadeau reste géré par l'animateur ; aucun point n'est attribué au BONUS.
- **Pas de « Passer la main » après un arrêt sur BONUS** : le tour est déjà à l'étape lettre ; le bouton « ⏭ Passer la main » n'est proposé qu'au début du tour (étape 1), et `ROUE_PASS` est refusé `WRONG_SUBPHASE` ensuite.
- **Placement** : les marques sont tirées au hasard à chaque lancement de manche, réparties entre les cases spéciales
  (Banqueroute, Tour perdu) et jamais voisines d'elles ou d'une autre marque. Banqueroute et Tour perdu ne bougent pas.
- **Mode éphémère (défaut)** : après le choix de la lettre ou de la voyelle, la marque disparaît et la case redevient une
  case à points normale, avec un fondu, jusqu'à la fin de la manche. La manche suivante tire une nouvelle roue.
- **Mode permanent** : la marque reste ; chaque arrêt sur la case redonne le même effet.
- **Maximum de BONUS** : 4 au plus, et au plus le nombre que la roue peut accueillir sans coller les BONUS aux cases
  spéciales (exemple : roue par défaut, 4 ; roue 1000 / 100 avec 2 Banqueroutes et 1 Perdu, 2). Au-delà,
  l'enregistrement est refusé avec le message « Trop de BONUS » ; au lancement, le nombre est réduit (un message le
  signale dans le journal). Le départ n'est jamais refusé.

### Composition de la roue par question (v12.1.0)

Dans l'éditeur de question Roue, la section « 🎡 Roue — composition » règle les 5 paramètres de la roue de la question :
Points maximum, Pas, 💸 Banqueroute, ⏭ Perdu et 🎁 BONUS.

- Chaque paramètre affiche soit **🔗 global** (il suit le réglage global, dont la valeur est indiquée), soit
  **personnalisé**.
- Le bouton ✏️ (« Personnaliser ») passe le paramètre en personnalisé ; le bouton 🔗 (« Revenir au global ») le remet
  au global. Une valeur personnalisée égale au global reste personnalisée.
- Les durées de la roue restent globales.
- Le pas est corrigé au diviseur le plus proche du maximum à l'enregistrement, comme dans les réglages globaux.
- Le mode du BONUS (v12.2.0) se règle sous le nombre de BONUS : l'interrupteur « une seule fois par manche » (activé =
  éphémère, défaut). Il est grisé tant que le nombre de BONUS effectif vaut 0 et tant que le mode n'est pas personnalisé ;
  le bouton ✏️ le personnalise, 🔗 le remet au global.
- L'aperçu de la roue affiche la composition effective.
- Une composition refusée (par exemple plus de 64 cases) n'est pas enregistrée : « Roue refusée » s'affiche avec le
  motif, et la question n'est pas enregistrée.
- Si un réglage global change après l'enregistrement et rend la composition invalide, l'éditeur le signale à la
  réouverture de la question. Au lancement, le nombre de BONUS est réduit au maximum que la roue peut accueillir ; si la composition
  (sans BONUS) reste invalide, la roue globale entière est utilisée, avec un message dans le journal. **Le départ n'est jamais refusé.**

### Régler la roue

La roue **globale** est **générée** à partir de 5 paramètres, dans `/admin/settings` (carte « Roue », en deux groupes :
**Points** et **Cases spéciales**). Ces réglages sont les défauts des questions : chaque question peut en personnaliser
un ou plusieurs.

| Paramètre | Groupe | Rôle | Défaut |
|---|---|---|---|
| Points maximum | Points | Valeur de la meilleure case (1 000 000 au plus) | 1000 |
| Pas | Points | Écart entre deux valeurs | 50 |
| Banqueroute | Cases spéciales | Nombre de cases BANQUEROUTE | 2 |
| Tour perdu | Cases spéciales | Nombre de cases TOUR PERDU (placée à mi-tour) | 1 |
| 🎁 BONUS | Cases spéciales | Nombre de marques BONUS, 0 à 4, posées sur des cases à points (cadeau géré par l'animateur, aucun point) | 0 |
| 🎁 BONUS, mode | Cases spéciales | Interrupteur « une seule fois par manche » : activé = éphémère (la marque disparaît après son premier tirage, jusqu'à la fin de la manche) ; désactivé = permanent | Éphémère |

- Le total est de 64 cases au plus (les BONUS ne s'y ajoutent pas). Au-delà, l'enregistrement est refusé et rien n'est modifié.
- **Pas corrigé** : si le pas ne divise pas le maximum, il est ramené au diviseur le plus proche (par exemple 30 → 25
  pour un maximum de 100). L'interface affiche « Pas ajusté à … ».
- L'aperçu de la roue se calcule sur le serveur ; il se met à jour au fil de la saisie.
- « Roue par défaut » rétablit 1000 / 50 / 2 / 1 / 0 (22 cases) et le mode éphémère.
- Une modification ne touche pas une manche en cours : la roue est figée au lancement de la manche.

**Durées de la roue** (carte « Roue », en secondes) : durée d'un tour de roue (1 à 6 s), durée maximale de rotation (3 à
30 s), durée du freinage (1,5 à 8 s).

- **Règle de réglage** : la durée du freinage doit être au moins égale à **la durée d'un tour + 250 ms**, pour un freinage
  sans à-coup. Avec le défaut (tour de 2,5 s, freinage de 4 s), la règle est respectée. En deçà, la roue peut ne pas
  trouver de freinage continu : son arrêt devient moins régulier.
- La **montée** dure un tour : `2 × la durée d'un tour` (5 s avec le défaut). Elle n'a pas de réglage séparé.
- **Tester** (carte « Roue ») : anime la roue avec les valeurs saisies, sans rien enregistrer,
  pour régler la vitesse et les durées sans lancer de manche. Le déroulé suit le jeu : montée, pleine vitesse, puis
  **Arrêter** (actif à pleine vitesse) ou arrêt automatique, freinage, arrêt sur une case tirée au hasard. Le bandeau
  « Sur la TV » et la vue circulaire s'animent ensemble. Modifier un réglage ou quitter la page interrompt l'essai. Le
  bouton est grisé si l'aperçu n'est pas valide.

### Conduire une manche

**Côté admin** (`/admin`, panneau de la manche) :

1. Choisir les équipes participantes (`SOLO` : une seule équipe ; les autres modes : deux au moins), puis **Démarrer**.
   Le nombre n'est vérifié qu'au passage en READY : pendant la sélection, toute combinaison d'équipes existantes est acceptée, et la manche ne peut démarrer qu'avec une sélection conforme au mode.
   Si la sélection ne convient pas, le motif d'attente affiché en `PREPARE` le dit : en `SOLO`, « sélectionnez une seule équipe » quand plus d'une équipe est cochée, « sélectionnez une équipe » sinon ; dans les autres modes, « sélectionnez au moins deux équipes participantes ». Une équipe inconnue ou cochée deux fois est refusée avec « Équipe inconnue ou en double ».
2. **Lancer la roue** (étape 1). La roue tourne sur la TV et sur la tablette joueur. Elle accélère pendant **1 tour** (5 s par défaut) :
   pendant cette montée, **personne ne peut l'arrêter**, ni l'équipe qui a la main, ni l'admin (« Forcer l'arrêt » est grisé),
   ni l'animateur. Un appui pendant la montée est ignoré. La roue s'arrête ensuite :
   - au **buzz** de l'équipe qui a la main (buzzer ou tablette), une fois la pleine vitesse atteinte ;
   - sur **Forcer l'arrêt** (à partir de la pleine vitesse) ;
   - ou d'elle-même à la durée maximale de rotation, **comptée après la montée**.
   Le tirage est fait par le serveur, au moment de l'arrêt demandé.
3. La case tirée s'affiche :
   - **Valeur** : l'équipe annonce une consonne à voix haute, puis l'admin la saisit (étape 4). Si elle est présente,
     ses cases s'éclairent. Un bouton **Retourner les cases** (étape 5) les retourne une à une.
   - **Banqueroute** : la cagnotte de l'équipe tombe à 0, le tour se termine.
   - **Tour perdu** : le tour se termine sans consonne.
4. **Réponse validée** (étape 6) : l'équipe a trouvé la phrase. Un seul bouton, la réponse est un bonus : une réponse
   fausse ou absente se termine par l'étape 7 sans bouton « réponse fausse ».
5. **Fin du tour** (étape 7) : deux boutons.
   - **Tour suivant** : la même équipe rejoue.
   - **Équipe suivante** : la main passe à l'équipe suivante.
   Un bouton est mis en avant comme conseillé, selon le mode et le résultat du tour :

   | Mode | Une lettre trouvée | Pas de lettre trouvée |
   |---|---|---|
   | `SOLO` | Tour suivant (seul bouton) | Tour suivant (seul bouton) |
   | `CHACUN_SON_TOUR` | Équipe suivante | Équipe suivante |
   | `TANT_QUE_JE_GAGNE` | Tour suivant | Équipe suivante |

   Le choix reste à l'admin : les deux boutons restent utilisables, sauf en `SOLO`.

Autres commandes :

- **Passer la main** : au début du tour, avant de lancer la roue, l'équipe qui a la main cède son tour immédiatement ; sa cagnotte est conservée (hors `SOLO`).
- **Dévoiler la phrase** : la phrase s'affiche sur toutes les tablettes et la TV, sans gagnant et sans crédit. Une
  confirmation en deux clics est demandée.
- Les gains sont crédités à la résolution, sur les **points d'équipe** (historique « Points attribués » avec la
  catégorie). Les corrections se font dans la page Scores. Les scores par joueur ne sont pas concernés.

**Côté animateur** (tablette `/anim`) : l'animateur a les mêmes sept étapes (lancer, forcer l'arrêt, consonne, retourner,
réponse validée, tour suivant, équipe suivante). Il ne peut pas choisir les équipes, passer la main ni dévoiler la
phrase : ces actions restent à l'admin. Si l'admin et l'animateur agissent en même temps, la première action valable
s'applique et la seconde est refusée sans effet.

**Côté joueurs** : sur la TV, la roue reste affichée pendant toute la manche. Sur une tablette, la roue remplace le bouton STOP ; la mise en page est celle des autres jeux (comme la question SPEEDY) :
la catégorie en haut (en portrait, dans la carte de l'indice quand la question a une présentation), l'indice dans une carte quand il y en a un, puis le plateau, la roue et la cagnotte de l'équipe en bas. Un appui de l'équipe qui a la main arrête la roue, une fois la pleine vitesse
atteinte (pendant la montée, la roue n'est pas tapable). Les autres appuis sont ignorés.

### Points d'attention

- **Ne pas recharger la TV après l'arrêt de la manche.** L'arrêt efface toutes les données de la manche Roue : une TV
  rechargée après l'arrêt n'a plus d'écran de fin à afficher. Montrer le résultat **avant** d'arrêter la manche.
- Pendant une **pause**, toutes les minuteries (rotation, freinage, retournement) sont suspendues, puis reprennent à la
  reprise. Les actions de manche sont refusées pendant la pause.
- Pendant un **entracte**, les actions de la roue sont refusées.
- Un **arrêt** (`STOP`) met fin à la manche ; **Nouvelle partie** annule toutes les minuteries.

## Jeu Memory - Modes multi-équipes

### Sélection du mode de jeu

Dans l'éditeur de question Memory (page Questions), vous pouvez choisir parmi 3 modes :

1. **SOLO** (par défaut) : Une seule équipe joue, comportement classique
2. **CHACUN SON TOUR** : Les équipes jouent à tour de rôle, rotation après chaque paire
3. **TANT QUE JE GAGNE** : L'équipe continue tant qu'elle trouve des paires valides

### Sélection des équipes participantes

Pour les modes multi-équipes :
1. En phase PREPARE, une interface de sélection apparaît
2. Cochez les équipes qui participent (minimum 2)
3. Cliquez sur "Valider équipes" avant de démarrer

### Affichage TV

- Badge "Au tour de : [Équipe]" en haut de la grille
- Tableau des scores par équipe sous le badge
- L'équipe active est mise en évidence (bordure dorée)

### Modes de jeu détaillés

#### Mode SOLO
- Une seule équipe joue
- Tous les joueurs de l'équipe peuvent retourner les cartes
- Points attribués à l'équipe à la fin du jeu

#### Mode CHACUN SON TOUR
- Multi-équipes en rotation stricte
- On change d'équipe à chaque retournement de paire (2 cartes)
- Que la paire soit valide ou non, on passe à l'équipe suivante
- Rotation : Équipe 1 → Équipe 2 → Équipe 3 → ... → Équipe 1
- Chaque équipe accumule ses propres paires trouvées
- Points par paire attribués à l'équipe qui la trouve

#### Mode TANT QUE JE GAGNE
- Multi-équipes avec garde de la main
- Une équipe continue de jouer tant qu'elle trouve des paires valides
- Dès qu'une paire n'est pas valide (non-match), on passe à l'équipe suivante
- Chaque équipe accumule ses propres paires trouvées
- Mode "hot potato" : celui qui se trompe perd la main

---

## Bonnes pratiques

1. **Sauvegardes regulieres** : Effectuer une sauvegarde avant chaque session de jeu
2. **Historique intact** : Ne pas reinitialiser l'historique sauf si necessaire
3. **Restauration** : Toujours verifier le contenu de l'archive avant restauration
4. **Scores** : Utiliser POINTS_TARGET adapte au type de question

---

## Filtres categories dans GamePage (v3.7.0)

### Presentation

Sur la page de jeu (`/admin/game`), la barre d'equilibre des categories affiche les categories disponibles dans votre banque de questions. Depuis la v3.7.0, ces categories sont **cliquables** pour filtrer les questions affichees.

### Utilisation

1. Dans `GamePage`, reperer la barre d'equilibre des categories en haut
2. Cliquer sur une categorie pour l'activer comme filtre — seules les questions de cette categorie s'affichent
3. Cliquer sur plusieurs categories pour cumuler les filtres (multi-selection)
4. Cliquer sur une categorie active pour la desactiver

### Indicateurs visuels

- **Categorie inactive** : apparence normale
- **Categorie active (filtre)** : surlignage visuel (badge colore)
- **Aucun filtre actif** : toutes les questions sont affichees (comportement par defaut)

### Cas d'usage

- Preparer une manche thematique (ex : uniquement les questions Geographie)
- Equilibrer le jeu en alternant les categories manuellement
- Masquer temporairement des categories deja jouees

---

## Catégories personnalisées (v5.7.0)

### Présentation

Depuis la v5.7.0, vous pouvez créer vos propres catégories de questions en déposant des images dans le dossier `data/files/categories/`. Ces catégories apparaissent dans le sélecteur de l'éditeur de questions et sur les badges des QuestionCard.

### Workflow

1. Préparer une image (PNG, JPG, JPEG ou WEBP) représentant la catégorie
2. La nommer de manière descriptive : ex. `Sport Extreme.png`
3. La déposer dans `data/files/categories/` (créer le dossier si absent)
4. La catégorie apparaît automatiquement dans l'interface (pas de redémarrage requis)

### Convention de nommage

Le nom du fichier devient la clé de la catégorie :

| Fichier | Clé générée |
|---------|-------------|
| `Sport Extreme.png` | `SPORT_EXTREME` |
| `Cinéma-Classique.jpg` | `CINÉMA-CLASSIQUE` |
| `sciences.webp` | `SCIENCES` |

La transformation appliquée : espaces → `_`, tout en majuscules, extension supprimée.

### Catégories hardcodées

Les catégories standard restent disponibles même sans fichier image :
`GEOGRAPHY`, `ENTERTAINMENT`, `HISTORY`, `SCIENCE`, `SPORTS`, `ARTS`, `CULTURE`, `OTHER`

### Endpoint API

```
GET /api/categories
```

Retourne la liste fusionnée (hardcodées + custom) avec `"custom": true` pour les catégories personnalisées.

### Backup / Restore

Les catégories personnalisées sont incluses dans le backup/restore via le flag `medias` :
```
GET /backup-select?medias=true
POST /restore  (archive contenant files/categories/)
```

---

## Double QR code enrollment TV (v3.7.0)

### Presentation

Lors de la phase d'inscription VJoueur, l'affichage TV (`/tv`) montre desormais **deux QR codes cote a cote** pour faciliter la connexion des joueurs depuis leur smartphone.

### Les deux QR codes

| QR code | Contenu | Usage |
|---------|---------|-------|
| **WiFi** | SSID + mot de passe du reseau | Le joueur se connecte d'abord au bon reseau WiFi |
| **VJoueur** | URL d'inscription (`http://[host]/`) | Le joueur scanne pour rejoindre la partie |

### Workflow recommande

1. Lancer les inscriptions depuis `/admin/teams` (bouton "Lancer Inscriptions")
2. L'affichage TV passe en vue enrollment avec les deux QR codes
3. Les joueurs commencent par scanner le **QR WiFi** pour rejoindre le bon reseau
4. Puis ils scannent le **QR VJoueur** pour s'inscrire avec leur pseudo
5. Une fois tous inscrits, fermer les inscriptions depuis `/admin/teams`

### Note

Le QR code WiFi utilise la configuration WiFi enregistree dans `config.json` (SSID principal). Si aucun SSID n'est configure, seul le QR code VJoueur s'affiche.

---

## Palette de 16 couleurs d'équipes (v5.7.25, #113)

### Présentation

Depuis v5.7.25, la palette d'équipe passe de 8 à 16 couleurs pour une meilleure distinctivité. Les 16 couleurs combinent 8 teintes déclinées en deux tons : **ton vif** (saturation 100%, luminosité ~55%) et **ton profond** (saturation 100%, luminosité ~35%).

### Les 16 couleurs de palette

| Rang | Nom (Vif) | Nom (Profond) | Teinte |
|------|-----------|---------------|--------|
| 1/9 | Rouge | Grenat | 0° (Rouge) |
| 2/10 | Orange | Ambre | 28° |
| 3/11 | Jaune | Or | 50° |
| 4/12 | Vert | Émeraude | 135° |
| 5/13 | Cyan | Turquoise | 185° |
| 6/14 | Bleu | Marine | 222° |
| 7/15 | Violet | Indigo | 275° |
| 8/16 | Rose | Magenta | 325° |

Voir `contracts/models.md` § « Palette d'équipes » pour les valeurs RGB exactes.

### Attribution automatique des couleurs

La création d'une nouvelle équipe attribue automatiquement :
1. **Rangs 1-8** : tons vifs (si disponibles) — couleurs claires, visibles sur toutes les surfaces
2. **Rangs 9-16** : tons profonds (si rangs 1-8 épuisés) — couleurs sombres, moins consommateur d'énergie

### Au-delà de 16 équipes

Une fois les 16 couleurs épuisées, l'attribution **recycle au rang 1** (Rouge vif). Cet exemple montre un comportement de deux équipes "Les Rouges" (rang 1) et "Les Rouges 2" (rang 17 → rang 1 après recyclage) avec la même couleur.

**Note** : en pratique, les quiz dépassent rarement 16 équipes. Pour les cas hors norme, la page Équipes affiche explicitement le marquage « déjà prise » sur les couleurs en conflit.

### Sélecteur de couleurs — page Équipes

#### Grille 8×2

La sélection manuelle de couleur s'effectue via une grille de 16 pastilles :
- **2 rangées** : rang 1-8 (première rangée, tons vifs), rang 9-16 (deuxième rangée, tons profonds)
- **8 colonnes** : une teinte par colonne (rouge, orange, jaune, vert, cyan, bleu, violet, rose)

#### Marquage « déjà prise »

Une couleur est marquée « **déjà prise** » avec des hachures si elle est **déjà assignée à une autre équipe**. Cette équipe peut néanmoins réassigner la couleur d'une autre équipe (décision volontaire). La pastille reste cliquable.

#### Navigation clavier

Focus visible sur chaque pastille via `:focus-visible` (cadre/bordure explicite). Tabulation entre pastilles avec direction Left/Right/Up/Down supportée.

### Persistance et LED buzzer

Le champ `Team.COLOR_NAME` (ex: `"rouge"`, `"bleu-profond"`) est écrit à chaque:
- **Attribution automatique** : création d'équipe
- **Changement manuel** : sélection via grille

**Impact LED** : le buzzer physique d'une équipe affiche désormais la **couleur exacte** (via `COLOR_NAME`) au lieu d'une approximation par teinte. Rétrocompatibilité garantie : équipes antérieures à v5.7.25 restent jouables (fallback par teinte).

### Invariant d'affichage

Les 16 couleurs de palette sont **invariantes par le filtre CSS `boostTeamColor()`** (déjà à 100% de saturation, luminosité déjà dans [35%, 65%]). Ainsi :
- RGB stocké en base = RGB affiché à l'écran
- Aucune distorsion ou arrondissement lors du rendu

**Important** : ne jamais ajouter de nouvelle couleur à la palette sans vérifier cette propriété d'invariance.

---

## Générateur de questions via IA (v6.0.0)

### Présentation

Le **Générateur de questions via IA** permet de créer automatiquement des questions pour compléter votre quiz en envoyant une demande à l'API Claude (Anthropic). Contrairement à la création manuelle, vous définissez les paramètres (population cible, difficulté, thème, catégories) et l'IA génère les questions directement.

**Important** : Cette fonctionnalité nécessite une **clé API Claude personnelle**. Vous devez la configurer dans les Paramètres avant de pouvoir utiliser le générateur. Les coûts d'utilisation de l'API sont **facturés sur votre compte Anthropic** — ce n'est pas inclus dans BuzzControl.

### Configuration préalable : Choisir un provider et configurer la clé API

Deux providers LLM sont disponibles. Choisissez celui qui correspond à vos besoins :

| Provider | Coût | Format clé | Configuration | Vitesse | Notes |
|----------|------|-----------|----------------|---------|-------|
| **Claude (Anthropic)** | Payant (BYOK) | `sk-ant-...` | Console Anthropic | 1–3 min (200q) | Qualité et vitesse optimales |
| **Groq** | **Gratuit** | `gsk_...` | Console Groq | ~10 min (200q) | Gratuit, plus lent, quota journalier limité |

#### Accès à la configuration

1. Ouvrir la page **Configuration** (`/admin/settings` ou lien "⚙️ Paramètres" en haut à droite)
2. Aller à la section **IA** (nouvelle section en bas de la page)
3. **Sélectionner le Provider** : Cliquer sur le bouton "Claude (Anthropic)" ou "Groq" pour basculer entre les deux. Seule la carte du fournisseur sélectionné s'affiche — l'autre est masquée.
4. **Remplir la clé API** du provider sélectionné (voir ci-dessous)

**Popup d'aide "?" sur la carte du provider** : Un bouton "?" en haut à droite de la carte vous guide pas à pas pour créer un compte et générer une clé auprès du fournisseur sélectionné. Valable uniquement pour les nouveaux comptes ou si vous avez oublié comment accéder à votre clé.

#### Option 1 : Claude (Payant, Anthropic)

**Format attendu** : `sk-ant-...` (commence par `sk-ant-`, suivie de caractères alphanumériques)

**Où trouver votre clé ?**
- Console Anthropic : https://console.anthropic.com/account/keys
- Créer une nouvelle clé si nécessaire (remplacer une clé exposée publiquement)
- Nécessite une **méthode de paiement** (carte de crédit, débit mensuel)

**Modèle utilisé** : Claude Opus 5 (le plus capable, recommandé pour la qualité)

#### Option 2 : Groq (Gratuit, Tier gratuit)

**Format attendu** : `gsk_...` (commence par `gsk_`, suivie de caractères)

**Où trouver votre clé ?**
- Console Groq : https://console.groq.com/keys
- Créer un compte **gratuit** (aucune CB requise)
- Nouvelle clé générée automatiquement

**Limitations du tier gratuit** :
- **Quota journalier** : 1 000 requêtes, 200 000 tokens/jour
- **Débit** : 8 000 tokens/minute
- **Modèle** : `openai/gpt-oss-120b` (open-source, qualité variable)

**Temps de génération** :
- 200 questions → ~10 minutes (contre 1–3 min avec Claude)
- Les questions **apparaissent au fur et à mesure** dans QuestionsPage (non pas tout à la fin)
- Vous pouvez **arrêter la génération entre les lots** et conserver les questions générées jusqu'à présent

**Important** : La qualité du français de `gpt-oss-120b` n'est pas garantie. Après génération, **relisez et corrigez** les questions avant de les utiliser en partie publique.

#### Validation et Sauvegarde à l'enregistrement

Quand vous cliquez sur "Enregistrer" (après avoir changé la clé ou laissé le champ vide si une clé est stockée), le serveur **valide la clé auprès du fournisseur réel** en effectuant un appel authentifié. Trois cas :

**✅ Clé valide** :
- La clé a été vérifiée auprès du fournisseur
- Badge affiché : **"✅ Clé vérifiée"** (vert)
- Clé sauvegardée avec statut `verified: true`
- Toast de confirmation : "Clé vérifiée auprès de Claude et enregistrée."

**⚠️ Clé refusée** (le fournisseur rejette la clé) :
- Dialogue modal apparaît : **"Claude a refusé cette clé"** ou **"Groq a refusé cette clé"**
- Message : *"La clé a bien été transmise, mais le fournisseur ne la reconnaît pas. Vérifiez que vous l'avez copiée en entier et qu'elle n'a pas été révoquée."*
- Deux options :
  - **[Corriger]** — rejette la sauvegarde, le champ reste en bordure rouge. Vous pouvez modifier la clé et réessayer.
  - **[Enregistrer quand même]** — enregistre la clé sans vérification (rare, utile si la clé n'est pas encore active côté fournisseur). Badge : **"⚠️ Clé non vérifiée"** (orange). Toast : "Clé enregistrée sans vérification — testez-la plus tard."

**⚠️ Fournisseur injoignable** (réseau, timeout, ou autre erreur) :
- Dialogue modal : **"Impossible de joindre Claude"** ou **"Impossible de joindre Groq"**
- Message : *"La clé n'a pas pu être vérifiée — elle n'est ni confirmée ni refusée. Si ce serveur est hors ligne, vous pouvez l'enregistrer telle quelle et vérifier plus tard."*
- Trois options :
  - **[Réessayer]** — relance la validation après quelques secondes (utile si dérangement temporaire)
  - **[Corriger]** — rejette la sauvegarde comme ci-dessus
  - **[Enregistrer quand même]** — enregistre la clé. Badge : **"⚠️ Clé non vérifiée"** (orange). Toast : "Clé enregistrée sans vérification — testez-la plus tard."

**Champ vide + clé stockée** :
- Si vous laissez le champ vide mais qu'une clé est déjà enregistrée pour ce fournisseur, cliquer "Enregistrer" valide la clé stockée (utile pour mettre à jour le badge de vérification après un rechargement de page, ou pour vérifier une clé issue d'une variable d'environnement PROD).

**Affichage des clés** :
- Les clés valides sont **toujours masquées** en affichage (jamais exposées en clair dans la page ou les logs), qu'elles soient vérifiées ou non.

### Configurer les clés API IA en production (recommandé)

> **Contexte** : `server-go/config.json` est un fichier de configuration classique, potentiellement
> suivi par git (comme dans ce dépôt) — une clé saisie via la page Paramètres y est écrite en
> clair sur disque. Sur un poste personnel ou un dépôt privé, ce n'est pas un problème. Sur un
> déploiement dont le dépôt est **public** ou partagé, une clé écrite dans `config.json` finit
> tôt ou tard commitée et exposée (c'est exactement ce qui s'est produit lors du développement de
> cette fonctionnalité, cf. `contracts/CHANGELOG.md` [20260807]).

Pour un déploiement en production, configurez la clé via **variable d'environnement** plutôt que
via la page Paramètres — elle n'est alors **jamais écrite sur disque**.

| Provider | Variable d'environnement |
|---|---|
| Claude (Anthropic) | `BUZZCONTROL_ANTHROPIC_API_KEY` |
| Groq | `BUZZCONTROL_GROQ_API_KEY` |

**Exemple (Linux/systemd)** :
```ini
# /etc/systemd/system/buzzcontrol.service
[Service]
Environment="BUZZCONTROL_GROQ_API_KEY=gsk_votre_cle_ici"
ExecStart=/opt/buzzcontrol/server
```

**Exemple (lancement manuel)** :
```bash
BUZZCONTROL_GROQ_API_KEY=gsk_votre_cle_ici ./server
```

**Règles de priorité** :
- La variable d'environnement, si définie, est **toujours prioritaire** sur la valeur de
  `config.json` — y compris si une clé (différente ou identique) est déjà enregistrée dans le
  fichier.
- Si la variable n'est **pas** définie, le comportement est inchangé : la clé enregistrée via la
  page Paramètres (`config.json`) continue de fonctionner normalement — pratique pour un usage
  local/dev qui accepte ce risque en connaissance de cause.
- La page Paramètres affiche **"clé configurée"** dès qu'une clé est disponible **par l'une ou
  l'autre voie** — vous n'avez pas besoin de laisser un champ vide dans l'UI pour que la variable
  d'environnement soit prise en compte, mais dans ce cas laissez-le vide justement pour ne rien
  écrire sur disque.
- La clé fournie par variable d'environnement n'est **jamais** écrite dans `config.json` par le
  serveur, quelle que soit l'action effectuée par la suite dans la page Paramètres (modifier un
  autre réglage IA, changer de provider, etc.) — les deux mécanismes sont indépendants.

**Recommandation** : sur un déploiement PROD, laissez `anthropic_api_key`/`groq_api_key` **vides**
dans `config.json` et utilisez exclusivement les variables d'environnement ci-dessus.

### Utilisation : Générer des questions (Workflow asynchrone)

#### Accès au formulaire

1. Aller à la page **Questions** (`/admin/questions` ou lien "❓ Questions")
2. Localiser le bouton **"✨ Générer via IA"** dans le bloc "Nouvelle Question" (carte grise à gauche)
3. Cliquer sur le bouton → ouverture d'une modale de génération

**Note** : Si le bouton est grisé, cela signifie que **aucune clé API n'est configurée**. Configurez-la d'abord dans les Paramètres (voir section ci-dessus).

**Important (v6.1.0+)** : **Une seule génération à la fois** est possible. Si une génération est en cours, le bouton affiche un message `"Génération en cours..."` et est désactivé. Une autre tentative renvoie une erreur `409 Génération déjà en cours`.

#### Formulaire de génération

La modale affiche deux blocs :

**Bloc 1 — Paramètres du Quiz (pré-remplis, informatif)** :
- Thème global de votre quiz
- Population cible
- Langue
- Difficultés (Facile, Moyen, Difficile, Expert — une ou plusieurs)
- Objectif

Ces valeurs viennent de la section "Quiz" en haut de QuestionsPage. Elles sont **affichées à titre informatif** et ne sont **pas modifiables** dans le formulaire de génération.

**Bloc 2 — Cette génération (éditable)** :
- **Précisions pour cette génération** (optionnel) : Texte libre décrivant le contexte (ex: "révision scolaire", "ambiance conviviale") ou des contraintes spéciales (ex: "éviter les questions sur la politique").
- **Catégories cibles** : Sélectionner une ou plusieurs catégories existantes. L'IA génère des questions **uniquement** dans ces catégories (elle ne crée jamais de nouvelle catégorie).
- **Volume** : 
  - **Mode "Nombre"** : indiquer combien de questions générer (ex: 20)
  - **Mode "Durée"** : indiquer la durée cible de la partie en minutes (ex: 30 min) — l'IA calcule le nombre de questions et le temps de réponse pour approcher cette durée
- **Répartition par type** : Quatre sliders (SPEEDY, QCM, MEMORY, MEMOTION) fixant le pourcentage de chaque type. Les sliders se **rééquilibrent automatiquement** quand vous en bougez un. Vous pouvez **désactiver complètement** un type en cliquant sur le toggle (remis à 0%, exclu du rééquilibrage).

#### Lancer la génération

1. Remplir les champs du bloc "Cette génération"
2. Cliquer sur le bouton **"Générer"** en bas à droite de la modale
3. La génération démarre **en arrière-plan** :
   - La modale **ne se ferme pas** et affiche une **barre de progression**
   - Les questions apparaissent **par lots** au fur et à mesure dans QuestionsPage (refresh temps réel)
   - Le temps total dépend du provider (Claude 1–3 min, Groq ~10 min pour 200 questions)

**Pendant la génération** :
- **Modale non-bloquante** : Vous pouvez continuer à éditer d'autres questions, naviguer, etc.
- **Progression visible** : Barre montrant le nombre de lots générés (ex: "Lot 3/5")
- **Questions en direct** : Chaque lot de questions terminé s'affiche immédiatement dans QuestionsPage sans attendre la fin

#### Résultat et gestion des erreurs

**✅ Succès complet** :
- Modale affiche "Génération terminée"
- Bouton "Fermer" pour quitter
- Les **nouvelles questions sont visibles dans QuestionsPage**
- Vous pouvez les **éditer, supprimer ou télécharger des images** comme des questions manuelles

**⚠️ Succès partiel** (certains lots échouent, d'autres réussissent) :
- Les questions **déjà générées sont conservées**
- Message indiquant combien de questions ont été créées et combien d'erreurs rencontrées
- Possibilité de **relancer une génération** pour compléter (sans duplication)

**❌ Erreur (avant ou pendant la génération)** :
- Message d'erreur explicite :
  - `Clé API invalide` — vérifiez le format dans Paramètres
  - `Clé API refusée` — la clé a été révoquée ou n'est pas reconnue par le provider
  - `Quota dépassé` — quota journalier épuisé (surtout Groq : 1 000 requêtes/jour)
  - `Erreur réseau/provider` — réponse HTTP 500, timeout, ou erreur structurelle du provider
- Bouton **"Réessayer"** conservant votre saisie — corrigez la clé (si besoin) et relancez
- **Panneau "Détail technique"** (repliable, nouveau v6.1.1) : Message d'erreur réel du provider
  - Affiché en complément du message générique
  - Exemple Groq #142 (avant correction) : `"discriminator: multiple candidate properties CATEGORY, DIFFICULTY, TYPE [discriminator_multiple_candidates]"` — permet un diagnostic immédiat
  - Masque les clés API par sécurité (filtre automatique)
  - Admin-only — jamais visible en TV ou interface VPlayer

**Aucune question n'a été créée en cas d'erreur initiale** — la génération est atomique jusqu'au premier lot réussi.

#### Après une génération terminée : relancer

Après que une génération soit **terminée avec succès (DONE)** ou **arrêtée (CANCELLED)** :

1. La modale affiche un **panneau résumé** :
   - DONE : nombre de questions créées, aucun message d'erreur
   - CANCELLED : nombre de questions créées avant l'arrêt

2. Deux boutons sont présents :
   - **"Fermer"** (variant secondaire) → Ferme la modale, conserve les questions générées
   - **"Nouvelle génération"** (variant primary, nouveau v6.1.1) → Réinitialise le formulaire à l'intérieur de la modale (Bloc 2 "Cette génération" — catégories, volume, distribution reprennent les dernières valeurs) et remet le curseur dans le formulaire. Permet de relancer une génération sans fermer/rouvrir la modale.

**Bon à savoir** :
- Fermer la modale puis recliquer sur "✨ Générer via IA" affiche le même résultat (modale conserve l'état du dernier job).
- Cliquer "Nouvelle génération" sans fermer reste dans la modale — gain de temps pour un deuxième lot.
- Les questions de la première génération restent intactes dans QuestionsPage, quelle que soit votre choix (Fermer ou Nouvelle génération).

### ⚠️ Note de sécurité

#### Génération de questions (`POST /api/generate-questions`)

L'endpoint de génération **n'a aucune authentification**, exactement comme le reste du serveur BuzzControl. Cela signifie :

- **Toute personne sur le réseau LAN** peut déclencher une génération
- **Chaque génération est facturée** sur le compte Anthropic de l'opérateur (celui dont la clé API est configurée)
- Si votre serveur est exposé sur un réseau non maîtrisé (WiFi public, réseau d'entreprise ouvert), des tiers peuvent vous facturer involontairement des appels API

**Recommandation** :
- **Ne pas exposer ce serveur** sur un réseau public ou non maîtrisé tant qu'il n'y a pas d'authentification globale
- **Limiter l'accès** via un pare-feu réseau ou un reverse proxy authentifiant
- **Surveiller votre compte Anthropic** pour détecter toute utilisation anormale

Cette limitation a été **acceptée explicitement** au GATE 2 du chantier comme un risque connu et managé par l'opérateur (voir contrats/CHANGELOG.md pour le détail).

#### Validation de clé API (`POST /api/ai/validate-key`)

Depuis v6.0.2 (bugfix/config-api-key-help), une **nouvelle vérification de clé** valide votre clé API auprès du fournisseur au moment de l'enregistrement. Deux points de sécurité supplémentaires à connaître :

**1. Coût d'abus gratuit pour tester une clé déjà obtenue**

Auparavant, tester une clé valait via `POST /api/generate-questions` consommait des tokens facturés sur votre compte Anthropic — un frein naturel aux abus. Désormais, `POST /api/ai/validate-key` est **gratuit et illimité** (juste un cooldown de 2 secondes entre deux validations). Cela signifie qu'un utilisateur du LAN peut tester une clé capturée ou trouvée sans coût financier.

**C'est la même classe de risque que `/api/generate-questions`** (accès LAN non authentifié) — pas une nouvelle vulnérabilité — mais la nature du frein change (financier → technique seulement). Si votre serveur est exposé en production à un réseau non contrôlé, surveillez votre compte Anthropic/Groq pour détecter des taux anormalement élevés d'authentifications échouées.

**2. Le badge "✅ Clé vérifiée" est indicatif, pas une garantie cryptographique**

Le badge marque que **la clé a été acceptée par le fournisseur une fois dans le passé** — généralement juste après l'enregistrement. Il ne garantit **jamais** que :
- La clé est encore valide à ce moment (elle peut avoir été révoquée entre-temps)
- La génération de questions réelle va aboutir (une clé valide peut échouer en génération pour une autre raison — modèle indisponible, quota dépassé, problème de schéma)
- Quelqu'un d'autre n'a pas découvert/utilisé votre clé depuis

Le badge est un **rappel visuel** (pour l'opérateur : "cette clé a été testée") et une **aide au diagnostic** (certaines erreurs de génération viennent d'une clé bien formée mais invalide — ce badge vous dit qu'on l'a vérifiée au moins une fois). C'est tout.

**Recommandation** :
- Gardez votre clé API **confidentielle** — ne la partagez jamais
- Si vous pensez qu'une clé a été exposée, **révoquez-la immédiatement** dans la console du fournisseur et générez-en une nouvelle
- Testez une clé neuve via "Enregistrer" dans les Paramètres (qui valide), pas en la laissant dans un historique ou un fichier de configuration checké en git

### Arrêt et reprise de la génération

**Pendant une génération en cours** :
- Bouton **"Arrêter"** dans la modale (visible pendant la progression)
- L'arrêt prend effet **entre deux lots** — jamais au milieu d'un appel au fournisseur
- Les questions **déjà générées sont conservées** (vous n'avez rien perdu)
- État sauvegardé : vous pouvez relancer une nouvelle génération après, ou éditer les questions existantes

**Exemple** :
- Génération de 200 questions prévue en 5 lots de 40
- Vous arrêtez après le lot 2 (80 questions générées)
- 80 questions restent dans QuestionsPage
- Vous pouvez les éditer, ou relancer une génération pour compléter

### Assurance qualité : Relecture obligatoire

**Important** : Le contenu généré par l'IA est une **aide à la création**, pas une finalité. Avant d'utiliser les questions en partie publique :

1. **Relisez chaque question** — même Claude peut contenir des typos ou imprécisions
2. **Vérifiez la pertinence** — l'IA peut générer des questions hors contexte ou trop évidentes
3. **Corrigez les défauts** — changez les valeurs de points, ajoutez une image, reformulez si besoin
4. **Testez en partie réelle** — voir comment les questions jouent en situation réelle

**Surtout avec Groq (gratuit)** : La qualité du français n'est pas garantie, expect corriger plus de typos et reformulations que Claude.

### Régénération

Si vous êtes insatisfait des questions générées :
1. **Supprimer** les questions du lot (sélectionner et cliquer le bouton ×)
2. **Relancer** la génération avec des paramètres ajustés (autre difficulté, autres catégories, autre thème, etc.)
3. L'IA tiendra compte du nouvel état (les questions supprimées ne seront **pas régénérées identiques**)

**Note** : Il n'existe **pas de bouton "Annuler"** pour une génération passée — la suppression manuelle sert de mécanisme de correction. Pour arrêter une génération **en cours**, utilisez le bouton "Arrêter" (voir section ci-dessus).

---

## Générateur du réservoir RAFALE via IA (v8.1.0, #203)

### Présentation

Le **réservoir RAFALE** est un stock global de questions pour le mode de jeu RAFALE (questions en rafale avec ~3 secondes par réponse). Contrairement aux questions Quiz stockées individuellement, le réservoir est unique et alimenté par générations successives via IA.

Cette section décrit comment **générer en masse** des questions pour le réservoir RAFALE. Pour **éditer manuellement** des questions existantes, voir la page dédiée `/admin/rafale` (onglet Éditeur du réservoir).

**Prérequis** : Une **clé API IA configurée** dans les Paramètres (Claude ou Groq, comme pour la génération Quiz). Voir section "Générateur de questions via IA" ci-dessus pour les détails.

### Contrainte de brièveté — crucial pour RAFALE

Une manche RAFALE laisse **~3 secondes** par question. Les énoncés ou réponses trop longs sont **silencieusement tronqués** par les surfaces d'affichage — ce qui produit des données fausses.

**Règle fondamentale** : les questions générées **et** manuelles sont rejetées si :
- **Énoncé** > **100 caractères** (en runes, après suppression espaces début/fin)
- **Réponse** > **40 caractères** (en runes)

Une question trop longue est **écartée** (comptée dans `SKIPPED_COUNT`), **jamais tronquée**. Une réponse trop longue serait fausse (l'animateur validerait la réponse raccourcie contre la réponse correcte d'un joueur — faux négatif indétectable).

**Conséquence** : À la fin d'une génération, le compteur montre `CREATED_COUNT` questions réussies + `SKIPPED_COUNT` rejetées. L'UI affiche aussi le nouveau total du réservoir.

### Utilisation : Générer pour le réservoir RAFALE

#### Accès au formulaire

1. Aller à la page **RAFALE** (`/admin/rafale` ou lien "🏃 RAFALE" en haut)
2. Localiser le bouton **"✨ Générer via IA"** en haut de la modale de génération
3. Cliquer → ouverture du formulaire de génération RAFALE

#### Formulaire de génération RAFALE

| Champ | Type | Obligatoire | Domaine | Notes |
|-------|------|-------------|---------|-------|
| **Thème** | Texte | ✅ | ≤ 200 car. | Sujet général (ex: "Culture générale — France") |
| **Populations** | Cases à cocher | ✅ | 1+ parmi (Junior, Ado, Adulte, Senior, Famille) | Cibles (ado, adulte, etc.) |
| **Langue** | Liste déroulante | ✅ | Français, Anglais, Allemand… | Langue des questions |
| **Instructions** | Texte optionnel | ❌ | ≤ 2000 car. | Consignes supplémentaires au modèle (ex: "Éviter l'actualité récente"), jamais stockées |
| **Catégories** | Pastilles multiples | ✅ | 1+ parmi toutes les catégories connues | Pas restreint à l'existant (voir ci-dessous) |
| **Difficultés** | Pastilles multiples (★) | ✅ | 1+ parmi (1 ⭐, 2 ⭐⭐, 3 ⭐⭐⭐) | Niveaux de difficulté (entiers 1..3, pas de libellés) |
| **Volume** | Boutons segmentés | ✅ | `{10, 20, 50, 100, 200}` | Paliers fermés — on remplit par lots, pas à la question près |

**Annotation des catégories** : Chaque catégorie affiche le **nombre de questions déjà présentes** dans le réservoir pour les difficultés sélectionnées, et la **répartition finale** `existant → après génération`.

> **Pourquoi les catégories ne sont pas restreintes à l'existant** : Laisser l'IA amorcer une nouvelle catégorie vide (ex: "Littérature Japonaise") sans être obligé de saisir manuellement la première question. C'est précisément le travail que ce générateur existe pour éviter.

#### Workflow asynchrone

1. **Cliquer "Générer"** → le serveur crée un **job asynchrone** (réponse `202 Accepté`, pas `200 OK`)
2. **Barre de progression** affiche nombre de questions créées et rejetées en temps réel
3. **Trois états finaux** :
   - **✅ Succès** : X questions créées, Y rejetées (hors plafond). Panneau résumé : nouveau total du réservoir
   - **❌ Erreur** : Le fournisseur a refusé (quota épuisé, clé invalide, etc.). Détail du message d'erreur en panneau repliable
   - **⏹️ Arrêt manuel** : Vous avez cliqué le bouton "Arrêter" → questions générées jusqu'à présent sont conservées

#### Implication : Une seule génération à la fois

Une génération Quiz et une génération RAFALE ne peuvent **pas** tourner en parallèle — elles partagent l'infrastructure globale de job.

- Si une génération est en cours, tous les boutons "Générer" (Quiz et RAFALE) affichent `"Génération en cours..."` et sont désactivés
- Une tentative retourne `409 Génération déjà en cours`
- Pendant une **manche RAFALE active**, le serveur refuse les générations avec `409 Manche RAFALE en cours` (injecter des questions au milieu invaliderait l'estimation de besoin calculée au lancement)

### Répartition du volume

Les `count` questions sont réparties uniformément sur les `len(catégories) × len(difficultés)` couples.

**Exemple** :
- Catégories : Histoire, Géographie (2)
- Difficultés : 1 ⭐, 2 ⭐⭐ (2)
- Volume demandé : 50
- → 4 couples (`Histoire×1`, `Histoire×2`, `Géographie×1`, `Géographie×2`)
- → `50 ÷ 4 = 12 par couple` + `2 restantes`
- → Distribution : 13, 13, 12, 12 (les 2 premières couples reçoivent le reste)

Le répartition est **affichée avant lancement** sous la forme d'une matrice `existant → après`.

### Après la génération

**Révision fortement recommandée** (surtout avec Groq gratuit) :

1. Allez à `/admin/rafale`
2. Lisez les dernières questions générées
3. **Supprimez** les aberrantes (cliquer le bouton ×)
4. **Modifiez** celles avec typos ou formulations bizarres
5. Testez en partie réelle (`NEW_GAME` → mode RAFALE)

**Conservation automatique** : Les questions générées ne portent **pas de marquage spécial** — elles sont indiscernables des questions saisies manuellement.

---

## Workflow Admin v6.1.0 — Publics/Difficultés multiples, Objectifs, Filtres TV (Batch 2b #137)

### Sélection multiple populations et difficultés

Depuis v6.1.0, l'admin peut spécifier **plusieurs populations cibles et difficultés** pour une même partie.

#### Accès et interface

1. Ouvrir la page **Questions** (`/admin/questions`)
2. Localiser la section **"Quiz"** en haut de page (bloc gris)
3. **Populations cibles** : Passage de champ texte unique à **checkboxes multiples**
   - Cochez une ou plusieurs : Junior (6-12), Ado (13-17), Adulte (18-64), Senior (65+), Famille
   - Aucune sélection → tableau vide `[]` (défaut)
4. **Difficultés visées** : Passage de champ texte unique à **checkboxes multiples**
   - Cochez une ou plusieurs : Facile, Moyen, Difficile, Expert
   - Aucune sélection → tableau vide `[]` (défaut)

#### Impact sur la génération IA

Les sélections globales Population/Difficulté pré-remplissent automatiquement la modale "Générer via IA" :
- **Bloc informatif** (non-modifiable) : Affiche les valeurs globales du Quiz
- **Bloc "Cette génération"** (éditable) : Les checkboxes héritent les sélections globales, mais restent modifiables (permet une génération différente sans affecter le global)

**Exemple** :
- Quiz global : Populations = `["Adulte", "Senior"]`, Difficultés = `["Moyen"]`
- Modale génération : Les checkboxes affichent "Adulte" ✓ "Senior" ✓ et "Moyen" ✓
- Vous pouvez décocher "Senior" et cocher "Facile" pour générer un lot "Adulte + Facile" sans changer le global

#### Affichage sur l'écran TV NEW_GAME

Les populations et difficultés sélectionnées s'affichent sur la TV en **ligne compacte de badges** :
- Badges "Junior", "Ado", "Adulte", "Senior", "Famille" (si sélectionnés)
- Badges "Facile", "Moyen", "Difficile", "Expert" (si sélectionnés)
- **Uniquement si non-vides** — tableau vide `[]` n'affiche rien

**Contraintes TV statique** : `overflow: hidden`, unités viewport (`vh`, `vw`), `flex` avec `min-height: 0` — les badges s'affichent sans déborder.

---

### Objectif pédagogique de partie (QUIZ_OBJECTIVES)

Nouveau champ texte libre permettant de documenter l'objectif ou le thème pédagogique de la partie.

#### Accès et interface

1. Page **Questions**, section **"Quiz"**
2. Nouveau champ **"Objectif de partie"** (texte libre, multi-ligne)
   - Exemple : "Révision scolaire sur la Seconde Guerre mondiale"
   - Exemple : "Team-building ambiance conviviale sans enjeu"
   - Optionnel — laisser vide si non applicable

#### Confidentialité — Jamais visible aux joueurs

- **`/ws/admin`** : Reçoit `QUIZ_OBJECTIVES` dans le GameState complet
- **`/ws/tv` (écran TV)** : N'reçoit **pas** `QUIZ_OBJECTIVES` (masqué par le serveur)
- **`/ws/player` (interface VPlayer)** : N'reçoit **pas** `QUIZ_OBJECTIVES` (masqué par le serveur)

**Cas d'usage** : L'admin peut documenter que la partie vise la "révision" ou "team-building", sans que les joueurs voient cet objectif (garantit l'impartialité pédagogique).

---

### Filtres affichage TV par champ (QUIZ_HIDDEN_FIELDS)

Interface **interrupteurs "Afficher sur la TV"** permettant de masquer certains champs question lors de l'affichage sur l'écran TV.

#### Accès et interface

1. Page **Questions**, section **"Quiz"**
2. Nouvelle zone **"Visibilité TV"** avec liste de toggles :
   - ☑️ **Réponse** — affiche/masque le champ `ANSWER` en phase REVEALED
   - ☑️ **Image question** — affiche/masque `MEDIA` (image de la question)
   - ☑️ **Image réponse** — affiche/masque `MEDIA_ANSWER` (image de la réponse)
   - (Autres champs selon évolution future)

#### Comportement et diffusion

- **Stockage** : Les toggles coché/décochés sont sauvegardés dans `QUIZ_HIDDEN_FIELDS` (tableau de strings, ex: `["ANSWER"]`)
- **Diffusion WebSocket** :
  - **Tous endpoints web** (`/ws/admin`, `/ws/tv`, `/ws/player`) reçoivent `QUIZ_HIDDEN_FIELDS` dans le GameState
  - Le **serveur ne filtre pas** — il envoie la liste complète des champs masqués
  - **Le client applique le filtrage côté rendu** (frontend)

#### Exemple concret

**Scénario** : Vous voulez masquer la réponse sur la TV avant qu'elle ne soit révélée.

1. Cochez le toggle **"Réponse"** → `QUIZ_HIDDEN_FIELDS = ["ANSWER"]`
2. En phase STARTED : La réponse n'apparaît pas à l'écran TV
3. En phase REVEALED : La réponse s'affiche (le frontend applique le masquage intelligemment selon la phase)

**Cas d'usage courant** : Masquer l'image réponse pendant le jeu pour plus de suspense — l'image apparaît seulement après la révélation.

#### Rétrocompatibilité

- Ancien quiz sans toggles → `QUIZ_HIDDEN_FIELDS = []` (affiche tout par défaut)
- Aucune modification retroactive sur les questions existantes

---

## Mode ENTRACTE — Pause Globale

### Qu'est-ce que c'est ?

L'entracte est une **pause globale** de la partie (pause déjeuner, changement de salle, 
annonce spéciale). Pendant une pause :

- La **TV et l'écran joueur** affichent un panneau estompé au-dessus du contenu actuel.
- L'**admin et l'animateur** voient leur interface estompée (l'admin garde un bouton 
  de contrôle visible).
- **Aucune action de jeu n'est possible** — pas de lancement, arrêt, scoring, rien.
- Les **LEDs des buzzers s'éteignent**.
- La question sélectionnée avant la pause **reste intacte** — à la reprise, on continue 
  où on s'était arrêté.

### Déclencher une pause

1. Arrêtez la question courante (bouton **STOP** ou attendez la révélation).
2. Attendez une phase sans manche active (`STOPPED`, `PREPARE`, `READY`, `NEW_GAME`, 
   `REVEALED`).
3. Cliquez le bouton **ENTRACTE** (navbar ou panel de contrôle).
4. Le bouton devient **FIN D'ENTRACTE** (rouge avec halo).

### Mettre fin à la pause

Cliquez le bouton **FIN D'ENTRACTE** — tout revient à la normale, la question 
précédente est prête à continuer.

> **Note** : vous pouvez sortir de l'entracte **à n'importe quel moment**, même si le 
> serveur avait refusé l'entrée (cas rare : une manche a démarré pendant que vous 
> remplissiez le formulaire de config).

### Configuration du panneau

Dans la **Page Quiz** (`/admin/quiz`), section **ENTRACTE** (ou bouton dédié dans la zone Quiz) :

| Champ | Défaut | Portée |
|-------|--------|--------|
| **Titre** | `ENTRACTE` | Texte grand affiché sur TV et écran joueur |
| **Sous-titre** | `Retour dans 20mn` | Texte secondaire (ex. horaire de reprise) |
| **Image de fond** | (aucune) | Image optionnelle (ex. logo, photo, pause café) |
| **Taille du panneau** | 65% | Pourcentage de l'écran (20–100) — affecte TV et écran joueur identiquement |
| **Vitesse du mouvement** | 10s | Durée d'un cycle d'animation (2–30 secondes) |
| **Amplitude du mouvement** | 20 | Force de l'animation (0–100 ; **0 = animation désactivée**) |

### Gel de la configuration à l'activation

**Point important** : dès que vous cliquez le bouton **ENTRACTE**, la configuration courante 
(titre, sous-titre, image, taille, animation) est **sauvegardée et gelée** — elle ne change 
plus pendant toute la durée de la pause, même si vous modifiez les réglages.

Les modifications apportées pendant un entracte actif **prennent effet au prochain cycle** 
(après sortie puis nouvelle entrée en entracte). C'est un mécanisme de sécurité pour que le 
panneau affiché reste stable pendant une pause prolongée.

**Exemple** : vous lancez une pause avec le titre « DÉJEUNER » et l'animation 
à 20. Pendant la pause, vous changez le titre en « RETOUR IMMINENT » et l'animation en 0. 
Quand vous cliquez « FIN D'ENTRACTE » et que vous relancez une pause 10 minutes plus tard, 
c'est le nouveau titre et la nouvelle animation qui s'afficheront.

### Animation du panneau

Le panneau anime un **respiration douce** : zoom oscillant combiné avec balancement 
(oscillation de rotation). Cet effet subtil rend le panneau plus vivant pendant une 
pause prolongée.

- **Augmentez l'amplitude** (ex. 50) pour une respiration plus prononcée — utile pour 
  une pause brève et attirer l'attention.
- **Diminuez l'amplitude** (ex. 5) ou mettez à **0** pour un panneau fixe — préférable 
  pour une pause longue (déjeuner).
- **Respecte `prefers-reduced-motion`** : les utilisateurs qui ont activé ce réglage 
  système voient un panneau fixe, quel que soit votre paramétrage — c'est une 
  accessibilité, pas une préférence esthétique.

### Image de fond

1. Cliquez **Choisir une image** dans la section Entracte de la page Quiz.
2. Sélectionnez un fichier depuis votre ordinateur (PNG, JPG, etc.).
3. L'image s'affiche immédiatement derrière le titre et le sous-titre (le changement prend 
   effet au prochain entracte si un est en cours).

Pour **supprimer l'image**, cliquez **Supprimer image** — le panneau reste lisible 
sans image de fond.

> **Note** : l'image est stockée côté serveur et persiste après un redémarrage (elle 
> est sauvegardée dans votre sauvegarde de partie si vous cochez « historique » lors 
> de la sauvegarde).

### Exigences de sécurité

- Seule l'**interface admin** peut déclencher / arrêter une pause.
- L'**interface animateur** voit quand une pause est active, mais ne peut pas la 
  commander (bouton grisé).
- Le **serveur bloque tout clic malveillant** — même si quelqu'un essaie de scorer ou 
  lancer une question depuis un navigateur hostile, le serveur refuse.

### Cas d'usage

1. **Pause déjeuner** : titre `"DÉJEUNER"`, sous-titre `"Retour à 14h"`, animation 
   très douce ou désactivée, durée 60 minutes.
2. **Changement de salle** : titre `"EN DÉPLACEMENT"`, animation rapide (vitesse 5s) 
   pour signaler du changement, image de logo.
3. **Annonce spéciale** : titre customisé (ex. `"TIRAGE AU SORT"`), image pertinente, 
   animation moyenne pour garder l'attention.

### Workflow complet — étapes recommandées

1. **Ouvrir la page Questions** (`/admin/questions`)
2. **Bloc Quiz** :
   - Saisir Nom, Thème, Notes (existant)
   - ✨ **Nouveau** : Sélectionner Populations (checkboxes multiples)
   - ✨ **Nouveau** : Sélectionner Difficultés (checkboxes multiples)
   - ✨ **Nouveau** : Remplir Objectif de partie (texte, optionnel)
   - ✨ **Nouveau** : Cocher les toggles Visibilité TV (ex: masquer Réponse)
   - Choisir Langue
3. **Générer via IA** (si applicable) :
   - Les selections Population/Difficulté pré-remplissent la modale
   - Ajuster si besoin pour cette génération
4. **Sauvegarder** → Les paramètres sont persistés
5. **Affichage TV** :
   - Les badges Population/Difficulté s'affichent (s'il non-vides)
   - L'Objectif n'est pas visible (masqué au serveur)
   - Les champs cochés "Afficher TV" s'affichent selon la phase

---

## Mode RAFALE — Guide Animateur (v8.0.0, #16)

### Vue d'ensemble

RAFALE est un mode de jeu « questions en rafale » : sur une manche de ~2 minutes, des questions s'enchaînent automatiquement avec ~3 secondes par question. **L'animateur valide ou invalide chaque réponse via deux gros boutons tactiles** sur sa tablette (`/anim`). Les points sont attribués manuellement en fin de manche.

### Configuration de manche

Sur l'écran admin (`/admin`) :

1. **Créer/éditer une question de type RAFALE**
   - Cliquer « Question de type RAFALE »
   - Réglages : durée manche (~120 s), barème de manche (points par bonne réponse)

2. **Filtrer le réservoir**
   - Sélectionner une ou plusieurs **catégories**
   - Choisir une **difficulté unique** (1–3)
   - Voir le nombre de questions **disponibles** et **utilisées**

3. **Pré-validations automatiques**
   - 🔴 **Bloquant** : aucune question disponible → démarrage refusé
   - 🟠 **Avertissement** : trop peu de questions → risque fin anticipée
   - ✅ **OK** : assez de questions → aucun avertissement

4. **Sélectionner les équipes** (si mode multi)
   - Ordre = ordre de rotation

### Pendant la manche

Sur la tablette animateur (`/anim`, en grand écran) — v8.0.0 (mockups §9/§3) :

**Encart question** (haut, coloré aux couleurs équipe active) :
```
┌─────────────────────────────────────────────┐
│ Team Red                                    │
│ Capitale de l'Italie ?                      │
│                                              │
│ ⏱ Manche: 01:45 | Question: 2.3s            │
└─────────────────────────────────────────────┘
```
- Nom équipe + couleur de fond (`RAFALE_CURRENT_TEAM_COLOR`)
- Question courante (gros texte, lisible de loin)
- Double timer (haut, bar long + bar courte)
- **Réponse attendue : visible** (animateur doit juger)

**Panneau équipes** (bas, l'équipe active en évidence) — v8.0.0 (mockups §3) :
Pour chaque équipe, afficher :
- Nom + couleur badge
- Bonnes réponses (cumulatif `RAFALE_TEAM_COUNTERS`)
- Mauvaises réponses (cumulatif `RAFALE_TEAM_ERRORS`)
- Série en cours (courant `RAFALE_TEAM_STREAK`)

**Boutons validation** (L2, gros, tactiles) :
```
┌─────────────────────┬─────────────────────┐
│  ✓ RÉPONSE VALIDE   │  ✗ RÉPONSE INVALIDE │
│     (vert)          │       (rouge)        │
└─────────────────────┴─────────────────────┘
```

**Actions** :
- **Appuyer RÉPONSE VALIDE** → série++, compteur++ (règle mode-dependent), équipe garde/perd main, nouvelle question
- **Appuyer RÉPONSE INVALIDE** → série=0, erreurs++, rotation/perte main, nouvelle question
- **Timer question expire (0 s)** → équivalent à RÉPONSE INVALIDE
- **Attendre fin manche** (timer global à 0 ou pool épuisée)

### Modes de jeu

| Mode | Règle | Animation Utile |
|------|-------|-----------------|
| **SOLO** | Une équipe joue seule, aucune rotation | Compteur équipe visible |
| **CHACUN SON TOUR** | Bonne OU mauvaise → équipe suivante | Nom équipe change tout le temps |
| **TANT QUE JE GAGNE** | Bonne → garde la main ; Mauvaise → suivante | Équipe peut rester longtemps |
| **MAILLON FAIBLE** | Idem CHACUN, mais compteur → 0 sur mauvaise (meilleur mémorisé) | Affichage meilleur compteur, pas compteur courant |

### Fin de manche

Sous-phase `ROUND_END` : écran affiche les compteurs finaux et un tableau d'attribution :

```
Compteurs finaux :
  Red:   12 points
  Blue:  8  points
  Green: 10 points

Attribution des points (cliquer une équipe) :
  [ Red (12 × 5 = 60 pts suggérés) ]
  [ Blue (8 × 5 = 40 pts) ]
  [ Green (10 × 5 = 50 pts) ]
```

**À l'admin (ou l'animateur s'il a accès) :
1. Cliquer une équipe → valeur pré-remplie = compteur × barème
2. Ajuster si souhaité (ex: attribuer au seul gagnant, ou répartir)
3. Valider → fin manche, retour à STOPPED

**Important** : aucun point n'est attribué pendant la manche, seuls les compteurs visibles. L'attribution manuelle en fin de manche est **l'étape décisive**.

### Rafale Picto — conduire une manche (v13.1.0, #318)

« Rafale Picto » (🖍️) est un type de question : une équipe fait deviner **le plus de mots possible** pendant le temps
de la question, avec le même dessinateur du début à la fin. Le mot passe au suivant à chaque « Trouvé » ou « Passer ».

**Réglages de la question** (éditeur Picto) :
- **Source des mots** : les mots saisis dans la question, ou le Pool Picto (voir ci-dessous). Pour Rafale Picto avec le Pool Picto, les catégories et difficultés se choisissent en sélection multiple ; la catégorie du crédit est la première catégorie du filtre ;
- **Passes** : coût de 0 à 100 points par passe (0 = gratuite), et **1 passe** ou **illimitées** ;
- **Fin de pool** : **🔁 reboucle** (les mots passés reviennent, par ordre d'ancienneté) ou **⏹ fin à la dernière**
  (la manche s'arrête quand il ne reste plus de mot). Un mot trouvé ne revient jamais.
- **Points** : valeur d'un mot trouvé. **Temps** : durée de la manche, 30 à 300 s.
- **Mise en page** : pour Rafale Picto, les cartes Mots, Passes et Temps / points sont empilées, une par ligne ; Picto (un mot) garde deux colonnes.

**Conduite pendant la manche** (page Jeu ou anim) :
1. Préparer comme un Picto : équipe, puis dessinateur (choix ou tirage parmi les joueurs connectés). Le lancement exige un dessinateur connecté.
2. **START** : le premier mot part au dessinateur (sa tablette) ; le chrono global démarre.
3. Le dessinateur dessine. Quand l'équipe trouve : **✅ Trouvé** (le mot suivant arrive, la TV affiche le mot 1 s).
4. Quand le dessinateur **annonce une passe à voix haute** : **⏭ Passer** (le coût est affiché sur le bouton s'il est supérieur à 0). Le mot passé
   ne réapparaîtra qu'avec le rebouclage. Le bouton est désactivé quand la passe est épuisée, et hors de la manche en cours (pause, arrêt).
5. Au temps écoulé, la manche s'arrête (`STOPPED`). Si le mot en cours a été donné sur le gong, **Trouvé sur le gong** (une seule fois) le compte et révèle ; sinon, **Révéler**.
6. **Fin** : la révélation montre le mot en cours (s'il n'a pas été trouvé), en pastille jaune. Les mots passés ne sont jamais montrés. Si le pool est épuisé, la zone affiche « Plus aucun mot dans le pool : la manche est terminée » avec Révéler ; à la révélation, « Fin de pool », et « crédit nul : rien n'est coché » si le crédit est 0.

**Crédit** : le champ « Points » est pré-rempli à `mots trouvés × points − passes × coût`, sans descendre sous 0.
L'équipe est présélectionnée. Vous pouvez modifier le montant avant « Attribuer les points ». Les passes ne débitent
jamais le score : elles réduisent seulement le montant suggéré.

> ℹ️ En haut de la zone, le bandeau donne l'état, les compteurs et le crédit suggéré ; la formule est en info-bulle sur le crédit. Le fil regroupe les passes (« Lion ×5 »).
>
> Le dessinateur ne voit jamais de bouton « Passer » : c'est vous ou l'animateur qui déclenchez la passe. Si l'admin
> et l'anim cliquent en même temps, un seul mot avance : le second geste, daté d'un mot déjà remplacé, est refusé.

### Pool Picto — réservoir de mots (v13.1.0, #324)

Le **Pool Picto** est un réservoir de mots pour le type de question Picto. Il se gère dans la page Questions, onglet
**Pool Picto** (`/admin/quiz?tab=picto`). Il a la même présentation que le **Pool Speedy** (onglet « Pool Speedy »,
ex-« Rafale »).

- **Ajouter un mot** : « Un mot » (une saisie) ou « Une liste » (collage de 1 à 200 mots, une par ligne). Les lignes valides
  sont créées ; chaque refus est listé avec sa raison (`WORD_INVALID`, `DUPLICATE`, `POOL_FULL`). Un mot doit faire 1 à 40
  caractères, sans doublon dans la même catégorie (casse et accents ignorés).
- **Générer via IA** : « ✨ Générer via IA » propose 10, 20 ou 50 mots, à choisir par catégorie et difficulté. Les mots
  doivent être dessinables (3 mots au plus, ni nom propre ni marque). Une seule génération à la fois.
- **Utiliser le Pool Picto dans une question** : dans l'éditeur Picto, la source « Pool Picto » tire un mot du pool, filtré par
  catégories et difficultés. Une nouvelle question prend cette source par défaut. Les questions Picto déjà créées gardent
  leurs mots saisis.
- **Un mot tiré est marqué « utilisé »**, comme pour le Pool Speedy. « Remettre tout disponible » remet les mots
  utilisés à l'état disponible.
- **Pendant une manche Picto**, le Pool Picto est verrouillé : ajout, remise à zéro, génération et lecture de la liste
  sont refusés (`409 picto_round_in_progress`). La page affiche « Pool indisponible pendant une manche Picto ».
  La page ne se recharge pas seule à la fin de la manche : rouvrez l'onglet.
- **Sauvegarde** : la catégorie « Pools » de la sauvegarde et de la réinitialisation contient « Pool Speedy » et
  « Pool Picto ». Une archive antérieure à v13.1.0 se restaure à l'identique.
- **Indice** : la catégorie du mot en cours s'affiche sur la TV et sur l'anim. Le mot tiré n'est envoyé qu'au dessinateur,
  à l'admin et à l'anim, jamais à la TV avant la révélation (il s'affiche sur la TV en `REVEALED`).

> ⚠️ Les routes `/api/picto/*` n'ont pas encore d'authentification (dette #259) : la liste des mots reste lisible par qui peut
> joindre le serveur hors manche ; refusée en `409` pendant `STARTED`/`PAUSED`. Gardez le serveur sur un réseau d'administration isolé.

### Gestion du réservoir (`/admin/rafale`)

**Avant les premières manches** :

1. Créer des questions en RAFALE (`/admin/rafale`)
2. Chaque question = énoncé + réponse + catégorie + difficulté
3. Sauvegarder

**Entre les manches** :

- Les questions utilisées sont marquées **"Utilisée"**
- Elles ne réapparaissent plus dans la même manche (même après arrêt/redémarrage serveur)
- Ajouter de nouvelles questions ou réinitialiser le flag (commande admin `/reset` sélectif) pour relancer

**Réinitialisation sélective** (`/admin/backup`) :

- Checkbox « Questions RAFALE » permet de réinitialiser le flag uniquement (garde le réservoir intact)
- Permet de rejouer les mêmes questions sans les re-créer

**Boutons de reset dans l'éditeur** (`/admin/rafale`) — v8.0.0 :

La page d'édition du réservoir inclut deux boutons :

1. **Reset question individuelle** (petit bouton ↻ à côté de chaque question "Utilisée")
   - Remet une seule question à l'état disponible
   - Utile pour rejouer une question précise sans réinitialiser tout le pool
   - Action : `POST /api/rafale/questions/{id}/reset`

2. **Reset pool global** (gros bouton « Réinitialiser tout le pool » en haut)
   - Remet toutes les questions à l'état disponible (vide le flag)
   - **Nécessite confirmation** : clic → dialog "Êtes-vous sûr ?" → validation
   - Utile entre deux séries de manches pour repartir avec un pool frais
   - Action : `POST /api/rafale/questions/reset-all`

**Note** : ces boutons ne **suppriment jamais** de questions — ils ne font que remettre à zéro le flag « déjà utilisée ». Le réservoir (les questions elles-mêmes) reste intègre.

### Affichages

**Sur la TV (`/tv`)** :
- Question courante (gros texte)
- Double timer (manche + question)
- Équipe active (si mode multi)
- **Jamais la réponse** (seulement l'animateur la voit)

**Sur les VJoueurs (`/player`)** :
- Indicateur « C'est ton tour ! » (si équipe active, mode multi)
- Aucun bouton tactile pendant RAFALE (tous les contrôles sont sur l'interface animateur)

**Sur les LED buzzers** :
- Équipe active : couleur pleine
- Équipe suivante : couleur atténuée
- Autres : très atténuées ou éteintes

---

## Configuration Éclairage d'Ambiance Philips Hue (v10.0.0)

L'éclairage d'ambiance de la salle réagit aux mêmes événements de jeu que les LED des buzzers : démarrage d'une manche, buzz, révélation, changement d'équipe active, attributions de points. La configuration se fait via une page dédiée (`/admin/ambiance`, accessible depuis le menu admin via l'icône **🐝**).

### Prérequis

- Un **Philips Hue Bridge v2** ou compatible (modèles BSB002, BSB001, etc.) sur le même réseau local
- Ampoules Hue associées au bridge (noms lisibles, ex. "Salle", "Entrée", etc.)
- Pas d'IP fixe requise : BuzzControl découvre le bridge automatiquement via **mDNS** (détection instantanée, 0,2 s)

### Procédure d'association

**Étape 1 : Découverte du bridge**

1. Naviguez vers `/admin` → icône 🐝 (ou lien direct `/admin/ambiance`)
2. Cliquez sur « Découvrir le pont »
3. BuzzControl cherche le bridge automatiquement (mDNS, puis SSDP en repli)
4. Si trouvé : affichage de l'adresse IP et de l'identifiant du pont
5. Si non trouvé : champ de saisie manuel pour entrer l'IP du bridge (ex. `192.168.1.50`)

**Étape 2 : Appui sur le bouton du bridge**

1. BuzzControl affiche : « **Appuyez sur le bouton du bridge** »
2. Compteur à rebours **45 secondes** (si dépassé, recommencez)
3. **Appuyez physiquement sur le bouton situé sur le dessus du bridge** (petit bouton circulaire)
4. BuzzControl réessaye toutes les 2 secondes
5. Une fois le bouton pressé, le pont génère une clé d'accès (aucune saisie manuelle)

**Étape 3 : Sélection des ampoules**

1. BuzzControl affiche la liste de **toutes les ampoules** trouvées sur le pont
2. Cochez les ampoules que vous souhaitez piloter (tout coché par défaut)
3. Chaque ampoule désélectionnée reste allumée normalement et ne réagira pas aux événements de jeu
4. Cliquez « Enregistrer » pour valider la configuration

### Barre d'état

Un badge dans le coin supérieur de la page affiche l'état du pont :

| État | Icône | Signification | Action |
|------|-------|---|---|
| **Connecté** | ✅ vert | Bridge joignable et associé | — |
| **Injoignable** | 🔴 rouge | Bridge ne répond pas (éteint, débranché, WiFi perte) | Rebranchez-le et attendez 10 s |
| **Association refusée** | 🟠 orange | Clé d'accès invalide ou supprimée du pont | Cliquez « Ré-associer » et répétez l'étape 2 |
| **Non configuré** | ⚪ gris | Aucun pont configuré | Suivez la procédure d'association ci-dessus |

### Récupération après erreur

**Le bridge ne répond pas**

- Vérifiez qu'il est allumé et branché
- Vérifiez la connexion WiFi du bridge (LED bleue)
- Attendez 10 secondes et rechargez la page
- Si la liste des ampoules reste figée, vous pouvez l'actualiser : cliquez « Actualiser l'inventaire »

**Erreur « Association refusée »**

- La clé d'accès a peut-être été supprimée du bridge (ou le bridge a été réinitialisé)
- Cliquez « Ré-associer » et suivez l'étape 2 à nouveau

**Ampoule renommée ou supprimée du bridge**

- Si vous renommez une ampoule dans l'application Philips Hue : BuzzControl détecte le changement au redémarrage (rafraîchissement automatique toutes les 5 min)
- Si une ampoule disparaît : elle s'affiche comme « (introuvable) » dans la configuration — elle peut rester sélectionnée, mais n'aura aucun effet

### Homonymes interdits

Si deux ampoules portent le **même nom** sur le bridge, BuzzControl les refuse explicitement dans la configuration :

- Vous verrez un message « Ambiguïté détectée »
- Renommez une des deux ampoules dans l'application Philips Hue
- Rafraîchissez la page

### Sauvegarde de la configuration

La configuration du pont (IP, identifiant, liste d'ampoules) est automatiquement sauvegardée dans `data/config/config.json` section `lighting`.

**Lors d'une sauvegarde de partie** (`/admin/backup`) :

- Checkbox « Réglages de jeu » inclut la configuration d'ambiance (bridge, ampoules sélectionnées)
- La clé d'accès n'est **jamais** sauvegardée ou journalisée (sécurité)
- À la restauration : la configuration du bridge est restaurée, mais vous devrez ré-associer si le pont a changé d'identifiant

### Conduite en direct — sélecteur tri-état (régie en séance)

Une fois le pont configuré, la page `/admin/ambiance` affiche un **sélecteur à trois positions** qui permet à la régie de prendre la main sur l'éclairage **pendant une partie en cours** :

| Position | Effet sur la salle | Utilisé pour |
|---|---|---|
| **ON** | Salle allumée en blanc neutre, pleine intensité | Moment fort du jeu, besoin de clarté maximale |
| **AUTO** *(position normale)* | Salle suit **l'état du jeu** — dérive automatiquement depuis les événements (changement d'équipe, buzz, révélation, etc.) | Mode de fonctionnement standard, pas d'intervention |
| **OFF** | Salle complètement éteinte | Pause de suspense, moment dramatique |

#### ⚠️ Règle critique — ON/OFF tiennent indéfiniment

- Une fois que vous engagez **ON** ou **OFF**, la salle **conserve cet état même pendant une partie en cours**.
- Aucun événement de jeu (buzz, changement d'équipe, etc.) ne lever ces modes — ils ne cèdent qu'au geste **manuel** de retour sur **AUTO**.
- C'est un instrument de **conduite en direct par la régie**, utilisé pendant le jeu pour souligner un moment, et vous devez explicitement revenir à AUTO pour relâcher la main.

#### ⚠️ Bandeau d'avertissement

Lorsque ON ou OFF est engagé, un **bandeau jaune permanent** apparaît en haut de `/admin/ambiance` :
```
⚠️ Mode manuel engagé — cliquez AUTO pour revenir au pilotage automatique
```

Ce bandeau reste visible tant que le mode n'est pas désactivé — c'est votre seul rappel visuel sur la page elle-même.

#### Ampoules d'équipe (v10.0.0 + #213)

Le sélecteur ON/AUTO/OFF ne contrôle **que la zone générale** (ampoules de salle). Une ampoule peut être affectée à une équipe spécifique (rôle « équipe ») : ces ampoules **restent toujours pilotées par le jeu** (couleur de l'équipe active), jamais éteintes ou forcées par le sélecteur général.

**Exemple** : vous avez 2 ampoules salle (zone générale) et 1 ampoule rouge dédiée à l'équipe « Les Rouges »
- Mode OFF : les 2 ampoules salle s'éteignent
- Les Rouges jouent : l'ampoule rouge reste allumée en couleur rouge (équipe active)
- Au retour sur AUTO : les 2 ampoules salle reprennent leur scène de jeu

### Groupes d'ampoules et trois zones (v11.7.0, #225)

Le sous-onglet **Groupes** de `/admin/ambiance` › **Lumière** range les ampoules générales en **groupes**, répartis en **trois zones** :

| Zone | Qui elle éclaire | Groupes |
|------|------------------|---------|
| **Ambiance** | la salle | jusqu'à **12** groupes |
| **Animateur** | le pupitre, la régie | jusqu'à **12** groupes |
| **Public** | le public | jusqu'à **12** groupes |

- Les groupes sont numérotés **par zone** : « Groupe 1 », « Groupe 2 »… Ils **n'ont pas de nom**. Le numéro est le rang du groupe dans sa zone ; un groupe vide garde son numéro.
- Une ampoule ne peut être que dans **un seul** groupe. Les ampoules qui ne sont dans aucun groupe restent sur la scène de salle ordinaire.
- La zone **Ambiance** existe toujours (les ampoules hors groupe en font partie). Les zones **Animateur** et **Public** n'existent que si elles ont au moins un groupe non vide : sans groupe, elles n'apparaissent pas dans les réglages.
- **Enregistrement** : les modifications ne prennent effet qu'après **Enregistrer**. Chaque groupe garde son identifiant à l'enregistrement, même après un déplacement. Une ampoule groupée qui passe en rôle équipe est retirée de son groupe automatiquement.
- **Glisser-déposer** : une ampoule se déplace d'un groupe à l'autre, ou d'une zone à l'autre ; un groupe se réordonne dans sa zone.
- **Essai** : le bouton d'essai d'un groupe enregistré joue une **séquence visible de 6 secondes** sur ses ampoules : éteint, blanc à 50 %, blanc à 100 %, rouge, vert, bleu, un pas par seconde. Le groupe revient ensuite à son état de jeu. « Arrêter l'essai » l'interrompt. Un nouvel essai remplace celui qui tourne. L'essai est indisponible si le brouillon n'est pas enregistré, si le groupe est vide, si l'éclairage est désactivé ou si le pont est injoignable ; une infobulle indique la raison.

#### Zone Animateur

La zone **Animateur** éclaire l'animateur (pupitre, régie) :

- Sans effet choisi, ses ampoules restent en **blanc fixe** dès que l'éclairage est actif.
- **Les réglages de la salle ne l'atteignent pas** : ni ON, ni OFF, ni le Flash.
- Elle s'éteint seulement par l'**interrupteur général** « Éclairage d'ambiance activé » et par l'**arrêt du serveur**.

#### Zone Public

La zone **Public** est pilotée seulement si un effet y est choisi :

- **Sans effet pour le moment vivant, BuzzControl n'envoie rien** à ces ampoules : ni scène de salle, ni blanc fixe. Elles gardent leur état, réglé à la main ou laissé par le dernier effet.
- Au **démarrage** du serveur, rien n'est envoyé à la zone Public.
- ON, OFF et Flash ne la modifient pas.
- Elle s'éteint à l'**interrupteur général** et à l'**arrêt du serveur**, comme les autres ampoules assignées.
- À la **fin d'un moment** joué sur cette zone, l'état « fin » de l'effet (`post`) reste affiché s'il existe ; sinon les ampoules gardent le dernier état.
- Après un **essai** (de groupe ou d'effet) sur cette zone, l'état des ampoules est relu sur le pont avant l'essai, puis réécrit à la fin. Si la lecture est impossible, elles sont éteintes à la fin de l'essai.

#### Ce qu'éteint chaque commande

| Commande | Zone Ambiance | Zone Animateur | Zone Public |
|----------|---------------|----------------|-------------|
| Sélecteur ON / AUTO / OFF | Oui | Non | Non |
| Flash | Oui | Non | Non |
| Interrupteur général « Éclairage d'ambiance activé » | Oui (éteint) | Oui (éteint) | Oui (éteint) |
| Arrêt du serveur | Oui | Oui | Oui |

### Sous-onglet Effets (v11.7.0, #223)

Le sous-onglet **Effets** choisit, pour chaque **zone** et chaque **moment**, l'effet joué et sa **vitesse** :

| Moment | Quand il s'applique |
|--------|---------------------|
| **Chronomètre** (`chrono`) | Pendant le décompte d'une question |
| **Calme** (`calm`) | Attente, pause et entracte |
| **Score** (`score`) | Pendant l'attribution des points |

- **Effet** : `Aucun effet`, ou un effet du catalogue qui déclare le moment. Le choix par défaut de la salle au chronomètre est la **pulsation** ; l'option « (actuel) » marque la valeur par défaut.
- **Vitesse** : `0.5`, `0.75`, `1`, `1.5` ou `2`. Une vitesse plus rapide est plafonnée quand la durée d'un tick descendrait sous 250 ms ; l'interface l'indique.
- **Bouton « Tester »** : joue l'effet sur sa zone, à la vitesse réglée, pendant la durée par défaut du serveur (10 secondes, 5 secondes pour un effet de score seul ; la durée est lue dans la réponse). « Arrêter » l'interrompt. Il est grisé (avec une infobulle) quand aucun effet n'est choisi, quand l'effet ne s'applique pas à la zone, quand l'éclairage est désactivé, quand le pont est injoignable, et **pendant une question en cours** (toute phase autre qu'arrêt, nouvelle partie ou inscription). Pour la zone Ambiance seulement, il est aussi grisé quand le mode est forcé (ON, OFF) ou que le Flash est actif. Le serveur refuse quand même l'essai pendant une question (409 `game`), par sécurité.
- Un effet qui ne peut pas jouer sur une zone (par exemple un effet qui demande 3 groupes, dans une zone qui n'en a que 2) reste grisé avec sa raison.
- Le réglage s'enregistre à chaque changement. Il se règle aussi **par manche** (dialogue « Ambiance de la manche », valeur « Hérité » pour suivre le réglage global).
- Les effets sont des fichiers `.yaml` du dossier `data/files/effects/` ; un fichier modifié est rechargé en 2 secondes, sans redémarrer le serveur. Un fichier invalide est écarté et son erreur (fichier, ligne, message) est signalée. Les effets livrés se trouvent dans `data/files/effects/natifs/` : ce dossier est une copie de référence à ne pas modifier. Pour écrire un effet, voir `docs/LIGHT_EFFECTS.md`.
- Effets livrés à ce jour : **pulsation**, **chenillard**, **chenillard avec traînée** (à partir de 5 groupes), **couleur d'équipe** (score) et **dégradé** (calme).

#### Catalogue des effets (v11.7.0, #299)

Sous les réglages du sous-onglet Effets, le **catalogue** liste chaque effet disponible, sous forme de carte :

- **Étiquette d'origine** : « natif », « personnalisé » (fichier de l'utilisateur) ou « natif modifié » (fichier qui remplace un effet livré, avec la mention « remplace natifs/… »).
- **Moments** et **description** de l'effet, et la ligne **Fichier** : nombre de pas (« 2 pas »), durée d'un tick, nombre de groupes demandé.
- **« utilisé : zone, moment »** : où l'effet est choisi dans les réglages **globaux** (zones existantes seulement), avec la vitesse si elle n'est pas ×1 (par exemple « utilisé : Animateur, chronomètre (×1,5) »). Les manches ne sont pas listées.
- **Fichiers en erreur** : un bandeau affiche chaque fichier invalide, sa ligne et la cause. Les autres effets restent utilisables.
- **↻ Recharger les fichiers** : demande au serveur de relire le dossier `data/files/effects/` sans redémarrer. Le serveur relit déjà le dossier toutes les 2 secondes, mais l'écran ne se met à jour qu'à l'ouverture du sous-onglet ou au clic sur ↻ : il n'y a pas de rafraîchissement automatique de l'écran.
- **▶ Aperçu** : rejoue l'effet tel qu'il serait joué, sur des ampoules dessinées g1, g2… (une par groupe). Sous les ampoules s'affichent le **numéro du tick** et le **pas joué** : « PRE », « pas 0 », « pas 1 », « dernier ». Le compte à rebours simulé (20 s pour le chronomètre) est affiché. Un seul aperçu tourne à la fois. Si l'effet ne s'applique pas à assez de groupes, l'aperçu est calculé avec le nombre de groupes choisi et l'indique (« simulation avec N groupes »). Un groupe que l'effet n'a jamais peint est affiché en blanc atténué : c'est la scène ordinaire.
- **💡 Essayer sur la salle** : une liste accolée au bouton demande la **zone** (Ambiance est toujours proposée ; Animateur et Public seulement s'ils ont au moins un groupe). L'essai joue l'effet sur les vraies ampoules de cette zone, à la vitesse ×1, pendant la durée par défaut du serveur (10 secondes, 5 secondes pour un effet qui ne sert qu'au score), puis l'éclairage revient à son état normal. « ■ Arrêter l'essai » l'interrompt. La zone choisie est retenue pour les autres cartes de ce navigateur. Le dernier essai lancé remplace l'autre : un essai du catalogue et un « Tester » des réglages ne tournent jamais ensemble.
- Si l'effet demande plus de groupes que la zone n'en a, le bouton est grisé avec la raison (« Demande 5 groupes ; la zone Animateur en a 3 »).
- Le bouton d'essai est grisé avec une infobulle quand l'effet est inapplicable à la zone choisie, quand le pont est injoignable, quand l'éclairage est désactivé, quand le mode est forcé (ON, OFF) ou que le Flash est actif (ces deux derniers cas pour la zone Ambiance seulement), et pendant une question en cours.
- Depuis les réglages, le lien **« Voir l'aperçu »** d'un effet choisi fait défiler la page jusqu'à sa carte du catalogue.

#### Créer et modifier un effet — éditeur (v11.8.0, #210)

Le catalogue propose **＋ Nouvel effet**, **✎ Modifier** (effet à vous), **👁 Ouvrir** (effet livré : lecture seule) et
**⧉ Dupliquer** (copie `<id>-copie`, pour modifier un effet livré). L'éditeur remplace les réglages le temps de l'édition.

- **Grille** : une colonne par pas (PRE, pas 1…n, DERNIER, POST), une ligne par groupe (`g1`…, avec **`g*`** en dernière
  ligne = le dernier groupe de la zone), les variables en haut. **Ajouter un groupe** / **Retirer un groupe** changent le
  nombre de lignes (12 au plus).
- **Variables** : jusqu'à 24, avec un départ et un pas (expressions : `1`, `N/2`, `gA+1`…). La bulle « ? » montre la suite
  obtenue pour 1, 3, 6 et 12 groupes.
- **Onglet Texte** : le fichier YAML. Passer de la grille au texte régénère le fichier et **supprime les commentaires**
  (avertissement affiché) ; passer du texte à la grille est impossible si le texte contient une erreur.
- **Simulateur** : aperçu pas à pas sur 1, 3, 6, 12 groupes et sur les zones réelles ; **Essayer sur la salle** joue le
  brouillon sur une zone, sans l'enregistrer.
- **Enregistrer** : disponible sans redémarrage. Impossible tant que le brouillon contient des erreurs.
- Détail (règles des pas, expressions, ordre d'écriture) : `docs/LIGHT_EFFECTS.md`, §7 et §16.

> **Attention (v11.8.0)** : `gN` ne désigne plus le dernier groupe. Un fichier écrit à la main en v11.7.0 qui emploie
> `gN` sans variable `gN` est refusé avec le message « … écrivez g* ». Remplacez `gN` par `g*`. Aucun effet livré n'est
> concerné.

#### Importer, télécharger et supprimer des effets (v11.8.0, #305)

- **⭱ Importer…** (ou glisser-déposer sur le catalogue) : un ou plusieurs fichiers `.yaml` / `.yml`, 20 au plus, 64 Ko chacun. Le panneau de résultat indique pour chaque fichier **importé**, **remplacé**, **gardé en double** ou **refusé**, avec la ligne et la cause. Un fichier refusé n'est jamais écrit et n'empêche pas les autres.
- **Même identifiant qu'un effet à vous** : fenêtre **Remplacer / Garder les deux / Annuler**, posée fichier par fichier. « Garder les deux » importe sous un identifiant suffixé sans toucher au reste du fichier.
- **Identifiant d'un effet livré** : refusé avec un message clair ; aucun fichier n'est écrit.
- **Règle d'identifiant** : l'`id` sert de nom de fichier. Il ne peut pas être un mot réservé du serveur (`reload`, `try`, `draft`, `import`) ni un nom réservé par Windows (`con`, `prn`, `aux`, `nul`, `com1` à `com9`, `lpt1` à `lpt9`) ; un fichier qui en porte un est refusé à l'import.
- **⭳ Télécharger** : donne le fichier `<id>.yaml` de tout effet, livrés compris (identique au fichier du serveur). Si le stockage des effets n'est pas disponible, le serveur répond « stockage des effets indisponible » (503) au lieu du fichier.
- **🗑 Supprimer** (effet à vous) : après confirmation, la fenêtre cite où l'effet est utilisé (« utilisé : … ») et propose de télécharger le fichier avant. **↺ Revenir à l'effet d'origine** (natif modifié) : même confirmation, le natif reprend. Un effet livré n'a ni l'un ni l'autre.
- Un effet importé ou supprimé apparaît ou disparaît aussitôt dans le catalogue et dans les sélecteurs des réglages.
- Le détail des règles (formats refusés, alias YAML, identifiants réservés) est dans `docs/LIGHT_EFFECTS.md`, §15.

### Comportement à l'arrêt du serveur

À l'arrêt du serveur BuzzControl, **l'éclairage de salle s'éteint complètement** (ampoules générales + ampoules d'équipe). À la relance, un nouvel état de jeu redémarre depuis zéro — aucun mode manuel n'est persisté entre redémarrages.

### Perte de connexion au pont

**Cas : le pont Hue devient injoignable** (débranché, WiFi coupée, etc.)

- **Affichage** : le badge de statut passe à 🔴 **Injoignable** (reste en place)
- **Sélecteur tri-état** : reste à sa position précédente (aucun changement visible)
- **Ampoules** : gardent leur dernier état — elles ne basculent pas, ne clignotent pas, ne changent rien
- **Sélecteur en ON** : ampoules restent ON (blanc neutre)
- **Sélecteur en OFF** : ampoules restent OFF
- **Sélecteur en AUTO** : ampoules figées à la couleur qu'elles avaient au moment de la perte de connexion

**Reconnexion automatique** : dès que le pont redevient joignable, BuzzControl **resynchronise automatiquement** l'éclairage sur l'état courant du jeu :
- Si sélecteur en AUTO : dérives nouvelles depuis l'état actuel
- Si sélecteur en ON/OFF : resync vers la couleur/intensité du mode engagé

### Dissociation

Pour arrêter complètement de piloter les ampoules :

1. Naviguez vers `/admin/ambiance`
2. Cliquez « Dissocier » en bas de la page
3. La configuration du pont est supprimée, les ampoules reviennent à leur état normal
4. Les futures attributions de points n'affecteront plus la salle

### Pour en savoir plus

Consultez le **contrat technique** `contracts/lighting.md` pour les détails de l'implémentation, les politiques de débit, et la sûreté d'accès concurrent.

---

## Configuration Sonore (Bruitage d'Événement) (v11.0)

BuzzControl peut produire des sons pour souligner les événements clés d'une partie : démarrage du jeu, temps écoulé, révélation de réponses, etc.

### Prérequis système

La sortie audio repose sur la configuration systemd et l'accès à la session utilisateur :

#### 1. Vérifier le UID de l'utilisateur

Pour déterminer le UID de l'utilisateur qui exécute BuzzControl, ouvrez un terminal et tapez :

```bash
id -u
```

Notez la valeur (ex: `1000`).

#### 2. Configuration de systemd — Variables d'environnement

Le service systemd qui lance BuzzControl **sur Raspberry Pi ou Linux** doit inclure deux variables d'environnement pour accéder à la sortie audio. Éditez l'unité systemd existante :

```bash
sudo systemctl edit buzzcontrol
```

Ajoutez les lignes suivantes dans la section `[Service]`, en **remplaçant `1000` par votre UID réel** :

```ini
[Service]
Environment="XDG_RUNTIME_DIR=/run/user/1000"
Environment="PULSE_SERVER=unix:/run/user/1000/pulse/native"
ExecStart=/opt/buzzcontrol/server
```

**Exemple complet** :

```ini
[Unit]
Description=BuzzControl - Wireless Buzzer System
After=network.target

[Service]
Type=simple
User=buzzcontrol
WorkingDirectory=/opt/buzzcontrol
Environment="XDG_RUNTIME_DIR=/run/user/1000"
Environment="PULSE_SERVER=unix:/run/user/1000/pulse/native"
ExecStart=/opt/buzzcontrol/server
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

**⚠️ Important** : remplacez `1000` par le UID réel de l'utilisateur dont la session PipeWire/PulseAudio tourne. En cas de doute, demandez à l'administrateur système.

#### 3. Activer la persistence de session — `loginctl enable-linger`

Sans cette étape, la session utilisateur `/run/user/<uid>/` **ne persiste pas après un redémarrage si aucune session interactive n'est ouverte**. Le son sera indisponible au démarrage automatique du serveur.

Exécutez une seule fois :

```bash
loginctl enable-linger buzzcontrol
```

(Remplacez `buzzcontrol` par le nom réel de l'utilisateur qui exécute le serveur.)

Vérifiez que c'est activé :

```bash
loginctl show-user buzzcontrol | grep Linger
```

Vous devez voir :

```
Linger=yes
```

### Page de Configuration — `/admin/ambiance`

La page `/admin/ambiance` combine deux canaux d'ambiance dans une seule interface à **deux onglets** :

| Onglet | Contenu |
|---|---|
| **Lumière** | Configuration de l'éclairage Philips Hue (voir section précédente) |
| **Son** | Gestion des 15 bruitages d'événement, répartis en onglets par type de jeu (voir ci-dessous) |

#### Écran Son à onglets (v11.6.0, #231)

L'onglet **Son** est organisé en cinq onglets : **Global**, **QCM**, **MEMORY**, **MEMOTION**, **RAFALE**. Chaque onglet affiche un **compteur** (le nombre de bruitages de l'onglet). L'onglet **Global** regroupe les sept bruitages généraux et les sons longs (décompte) ; les autres onglets regroupent les bruitages propres à leur type de jeu.

Le fichier du décompte se remplace depuis la ligne « Sons longs » de l'onglet Global ; ses réglages (actif, lecture) sont dans la section « Décompte » du panneau.

#### Structure des bruitages — 15 emplacements fixes, pas une galerie

Les bruitages d'événement du jeu portent des noms normalisés (cues), chacun correspondant à un **événement précis**. Le nom affiché est celui de la colonne « Bruitage » :

**Onglet Global**

| Nom affiché | Cue | Moment où il sonne |
|---|---|---|
| Départ | `depart` | Le chronomètre démarre (entrée en question, pas une reprise après pause) |
| Temps écoulé | `temps-ecoule` | Le chronomètre global arrive à zéro |
| Points gagnés | `gagne` | La régie crédite une équipe (y compris la carte MEMOTION avec gagnant) |
| Erreur | `perdu` | Paire ratée en MEMORY |
| Révélation | `reveal` | La réponse est dévoilée |
| Début d'entracte | `entracte-debut` | La pause commence |
| Fin d'entracte | `entracte-fin` | La partie reprend |

**Onglet QCM**

| Nom affiché | Cue | Moment où il sonne |
|---|---|---|
| Indice révélé | `qcm-indice` | Un indice barre une réponse |

**Onglet MEMORY**

| Nom affiché | Cue | Moment où il sonne |
|---|---|---|
| Carte retournée | `memory-carte` | Une carte est retournée (face visible), hors paire trouvée |
| Paire trouvée | `memory-paire` | Les deux cartes retournées forment une paire |

**Onglet MEMOTION**

| Nom affiché | Cue | Moment où il sonne |
|---|---|---|
| Carte choisie | `memotion-selection` | L'équipe sélectionne une carte de la grille |
| Fin de carte | `memotion-fin-carte` | La carte est fermée sans gagnant (ou avec 0 point) |

**Onglet RAFALE**

| Nom affiché | Cue | Moment où il sonne |
|---|---|---|
| Bonne réponse | `rafale-bonne` | L'animateur valide la réponse |
| Mauvaise réponse | `rafale-mauvaise` | L'animateur invalide ou passe la réponse, ou le chrono de la question expire (RAFALE classique) |
| Fin de lot | `rafale-fin-lot` | Le réservoir est épuisé ou le nombre maximal de questions est atteint |

**Limite connue** : sur une carte RAFALE (MEMOTION), l'expiration du chrono de la question ne joue pas « Mauvaise réponse » ; « Fin de lot » sonne si cette expiration termine le lot.

#### Un bruitage par événement — enchaînements réels

Chaque événement joue **un seul** bruitage. Quelques enchaînements observés :

- **Paire ratée en MEMORY** : « Carte retournée », puis « Carte retournée » (la deuxième carte), puis « Erreur » après le délai de retournement.
- **Paire trouvée en MEMORY** : « Carte retournée » (la première carte), puis « Paire trouvée » (la deuxième).
- **Dernière bonne réponse RAFALE** : « Bonne réponse », puis « Fin de lot ».
- **Dernière mauvaise réponse RAFALE** : « Mauvaise réponse », puis « Fin de lot ».
- **Temps écoulé** : « Temps écoulé » seulement. Le chrono global qui expire ne joue jamais « Fin de lot ».

#### Désactiver, remplacer, restaurer un bruitage

Chaque bruitage est un **emplacement fixe** : vous pouvez le **désactiver**, le **remplacer** par votre fichier, ou le **restaurer au défaut**, mais pas le supprimer. Le bouton **Tester** joue le son une fois, même s'il est désactivé.

Un bruitage désactivé reste muet dans le déroulé de la partie ; l'interrupteur général `sound.enabled` reste prioritaire (voir « Configuration Sonore »). Une manche peut aussi désactiver un bruitage pour sa durée (voir « Réglages d'ambiance par manche »).

#### Format accepté

« WAV PCM ou flottant 32 bits, mono ou stéréo, 8 000 à 192 000 Hz — ramené automatiquement à 44 100 Hz, stéréo, 16 bits à l'envoi — 5 secondes au maximum (30 secondes pour les sons longs). »

Les détails de la conversion sont dans « Formats acceptés » plus bas.

#### Sons par défaut vs. sons personnalisés

- **Son par défaut** : le son synthétisé à la livraison de cette version du logiciel
- **Son personnalisé** : un son que vous avez téléversé pour remplacer le défaut

L'interface affiche clairement lequel des deux est actif pour chaque cue. Un bouton **Restaurer** n'apparaît que sur les cues personnalisées.

#### Diagnostic de la sortie audio (v11.6.0, #283)

Le haut de l'onglet **Son** indique l'état de la sortie audio. L'état est figé au démarrage du serveur, sauf pour l'interrupteur général (voir ci-dessous) :

| Affichage | État (`output`) | Signification | Que faire |
|---|---|---|---|
| Pastille **Son actif** | `ok` | La sortie audio est prête ; les bruitages sont joués | Rien |
| **Enceinte indisponible.** + cause | `unavailable` | Aucun périphérique de sortie n'a répondu au démarrage. La cause (`reason`) est affichée sous la pastille | Vérifier la session audio (section « Prérequis système » ci-dessus) puis redémarrer le serveur |
| **Bruitages désactivés** dans `config.json` | `disabled` | `sound.enabled = false` au démarrage : aucun son n'est joué | Mettre `sound.enabled` à `true` dans `config.json`, puis redémarrer |
| **Redémarrage requis.** | `restart_required` | L'interrupteur `sound.enabled` a changé depuis le lancement du serveur | Éteindre prend effet immédiatement (le serveur reste muet). Rallumer n'a d'effet qu'après un redémarrage. La bannière s'affiche dans les deux sens |

La ligne de démarrage `AUDIO` du journal donne le même diagnostic :

```
sound: enabled=true output=ok reason="" device=default format=44100Hz/2ch/16bit (config: /chemin/absolu/config.json)
```

Elle est écrite en `ERROR` si `output=unavailable`, en `INFO` sinon. Le champ `(config: …)` indique le fichier de configuration réellement lu.

### Remplacer un son

**Procédure** :

1. Allez à la page `/admin/ambiance` et sélectionnez l'onglet **Son**
2. Localisez la cue que vous souhaitez remplacer (ex: `depart`)
3. Cliquez sur **Téléverser** — une boîte de dialogue s'ouvre
4. Choisissez un fichier `.wav` correspondant aux spécifications ci-dessous
5. Le serveur **valide instantanément** le fichier :
   - ✅ Accepté → le son est remplacé **immédiatement**, aucun redémarrage
   - ⚠️ Avertissement → fichier accepté, mais sa durée pourrait gêner la fluidité du jeu (ex: > 2 s)
   - ❌ Refusé → format non accepté (MP3, M4A, fichier qui n'est pas un WAV), durée trop longue (> 5 s) ou fichier trop volumineux — le message d'erreur explique pourquoi

### Formats acceptés — conversion automatique à l'upload (v11.6.0, #232)

**Obligatoire** : fichier **`.wav`**. Les formats compressés (MP3, M4A, etc.) sont **refusés**.

Un WAV qui n'est pas dans le format canonique n'est plus refusé : le serveur le **convertit une fois, à l'upload**, puis stocke et joue uniquement le résultat converti. Le format joué reste toujours le même, car les sons de BuzzControl partagent un seul contexte audio par processus (contrainte d'architecture) :

| Paramètre | Accepté à l'upload | Stocké et joué |
|---|---|---|
| Extension | **`.wav`** seulement | `.wav` |
| Conteneur | **RIFF/WAVE valide** | RIFF/WAVE |
| Codec | **PCM** 8, 16, 24 ou 32 bits, ou **flottant 32 bits** (y compris `WAVE_FORMAT_EXTENSIBLE` avec ces formats) | **PCM 16 bits** |
| Fréquence | **8 000 à 192 000 Hz** | **44 100 Hz** (rééchantillonnage) |
| Canaux | **1 (mono) ou 2 (stéréo)** | **Stéréo** (un mono est dupliqué sur les deux voies) |
| Durée | **Maximum 5 s** ; avertissement au-delà de 2 s | Inchangée |
| Taille | Fichier brut jusqu'à **4 fois** la taille du format stocké (soit 8 Mio pour un bruitage, 24 Mio pour un son de question) | **Maximum 2 Mio** pour un bruitage, **6 Mio** pour un son de question |

Points à connaître :

- **Un WAV déjà au format stocké** (44 100 Hz, stéréo, 16 bits) n'est pas converti : il est ré-enregistré à l'identique, seuls les blocs annexes (métadonnées type `LIST`/`INFO`) étant retirés.
- La conversion est indiquée à l'écran : le message de remplacement affiche « converti depuis » suivi du format d'origine (par exemple `48000Hz/2ch/24bit`).
- Un fichier trop volumineux avant conversion est refusé (`413`) ; un fichier dont la durée dépasse la limite est refusé, sans conversion.

**Convertir un fichier compressé en WAV** (obligatoire pour un MP3 ou un M4A, qui sont refusés ; exemple depuis M4A) :

```bash
# Avec ffmpeg (Windows/macOS/Linux)
ffmpeg -i votre_chanson.m4a \
  -acodec pcm_s16le -ar 44100 -ac 2 \
  -af "asoftvolume=volume=0.8:precision=fixed" \
  votre_son.wav
```

**Vérifier un fichier existant** :

```bash
ffprobe -v error -show_entries format=sample_rate,channels,duration \
  -of default=noprint_wrappers=1 votre_son.wav
```

Résultat attendu : `sample_rate=44100, channels=2, duration=0.50` (exemple pour un son d'une demi-seconde).

**Enveloppe anti-clic — obligatoire pour un son « propre »** :

Les sons qui démarrent ou s'arrêtent à amplitude maximale produisent un **clic** audible, désagréable. Ajoutez un **fondu d'attaque et d'extinction** (quelques millisecondes suffit) :

```bash
# ffmpeg : fondu d'attaque/extinction automatique (10 ms chaque)
ffmpeg -i votre_son.wav \
  -af "afade=t=in:st=0:d=0.01,afade=t=out:st=$DURATION-0.01:d=0.01" \
  -acodec pcm_s16le -ar 44100 -ac 2 \
  votre_son_clean.wav
```

### Deux actions d'écoute distinctes — Comprendre la différence

Deux boutons coexistent dans l'interface pour tester un son, mais ils ont des rôles **opposés** :

#### 1️⃣ Écouter ici (navigateur)

| Aspect | Détail |
|---|---|
| **Bouton** | « Écouter ici » |
| **Où ça joue** | Sur **votre ordinateur**, dans le navigateur (haut-parleur/casque connectés à votre écran admin) |
| **Utilité** | Vérifier le **contenu** d'un fichier (décodage, durée, qualité perçue sur votre appareil) |
| **Limitation** | Aucune vérification du serveur, du chemin réseau ni de l'enceinte cible |
| **Latence** | Instantanée — le son joue immédiatement |

**Cas d'usage** : Vous êtes en salle de contrôle admin, loin de l'enceinte. Vous avez téléversé un son pour `depart` depuis votre ordinateur portable. Avant de le valider, vous cliquez « Écouter ici » pour entendre ce que vous aviez préparé — aucune dépendance à la liaison réseau ni à l'enceinte.

#### 2️⃣ Tester sur l'enceinte (serveur)

| Aspect | Détail |
|---|---|
| **Bouton** | « Tester sur l'enceinte » |
| **Où ça joue** | Sur **l'enceinte reliée au serveur** (sortie audio du Raspberry Pi ou du serveur Linux/Windows) |
| **Utilité** | Valider la **chaîne complète** : serveur → sortie audio → enceinte réelle |
| **Limitation** | Aucun son n'est entendu si l'enceinte est éteinte, déconnectée ou indisponible — l'interface le signale clairement |
| **Latence** | Peut être significative (quelques centaines de ms) si l'enceinte est distante |

**Résultat du test — trois possibilités** :

| Résultat | Signification | Prochaine étape |
|---|---|---|
| ✅ **Son envoyé à l'enceinte** | Le serveur a accepté le son et l'a confié à la sortie. **Cela ne garantit pas que vous l'ayez entendu.** | Allez vérifier près de l'enceinte, ou écoutez attentivement. Si aucun son n'est entendu malgré ce message : l'enceinte est peut-être éteinte ou trop loin. |
| ⚠️ **Bruitages désactivés** | L'interrupteur général du son (en haut de l'onglet) est **éteint**. Aucun son ne sortira. | Cliquez l'interrupteur pour activer le son. Le serveur doit **redémarrer** pour appliquer le changement — patientez quelques secondes. |
| ❌ **Enceinte indisponible** | L'interrupteur est actif, mais le serveur n'a pas pu ouvrir une sortie audio au démarrage (enceinte absente, driver manquant, permissions insuffisantes). | Vérifiez que l'enceinte est allumée et branchée. Puis **redémarrez le serveur** (le test se relancera automatiquement si vous le réactivez). |

**⚠️ Point critique** : le système **ne peut jamais être sûr qu'un son a été entendu**. Le test ne fait que vérifier que le son a **quitté le serveur**. Si vous ne l'entendez pas :

1. Vérifiez d'abord que l'enceinte fonctionne (testez-la avec une autre source)
2. Rapprochez-vous de l'enceinte
3. Vérifiez l'état de la connexion réseau (si l'enceinte est distante)
4. Redémarrez le serveur pour réinitialiser la sortie audio

### Activation et désactivation du son — Interrupteur général

La barre de statut en haut de l'onglet Son affiche un **interrupteur à deux positions**, « Bruitages activés » (`sound.enabled`). Il est distinct du réglage **Son** ON / Coupé du panneau (`sound.muted`), qui peut être imposé par une manche :

#### 🔊 Bouton ON (Activation)

**Comportement** : Quand vous cliquez ON :
- L'interrupteur passe immédiatement au vert
- **Le serveur doit redémarrer** pour appliquer le changement — c'est une opération système
- Patientez 5–10 secondes le temps que le serveur se redémarre

**Pourquoi un redémarrage** : Le contexte audio du serveur est créé **une seule fois** au démarrage. Changer l'interrupteur en cours de jeu n'aurait aucun effet immédiat — seul un redémarrage l'actualise.

**Note** : Pendant un jeu, un redémarrage stoppe la partie. Prévoyez cette action en pause ou avant une partie.

#### 🔇 Bouton OFF (Désactivation)

**Comportement** : Quand vous cliquez OFF :
- L'interrupteur passe immédiatement au rouge
- Les bruitages s'arrêtent **instantanément** — aucun redémarrage requis
- Tout test ou jeu en cours ne produit plus aucun son

C'est l'asymétrie du système : OFF est immédiat (le moteur ignore les cues), ON demande un redémarrage (initialiser le contexte audio matériel).

### Restaurer un son

#### Bouton Restaurer (par cue)

Apparaît uniquement sur les cues personnalisées. Cliquez-le pour **revenir au son par défaut** de cette cue :

```
[  Restaurer  ]  ← visible si la cue est personnalisée
```

**Effet** : Le son par défaut de cette cue est régénéré et remplace immédiatement le fichier personnalisé. **Aucun redémarrage requis.**

#### Bouton Restaurer tous les sons livrés (global)

En bas de l'onglet Son, un bouton :

```
[ ↺ Restaurer tous les sons par défaut ]
```

Cliquez-le pour **restaurer les 15 bruitages et le décompte par défaut** en une seule action. Les sons personnalisés sont écrasés. **Cette action est définitive** — les fichiers personnalisés sont perdus.

**Utilité** : Après avoir testé plusieurs sons personnalisés, ramener rapidement la salle à une configuration « neuve ».

### Note de traçabilité — Hypothèse non vérifiée

La configuration systemd proposée ci-dessus a été adoptée **par prudence** pour garantir l'accès au socket PulseAudio sur Raspberry Pi. À ce jour, **cette configuration n'a jamais pu être validée sur un Raspberry Pi réel** — le matériel n'était pas disponible lors du développement (#228, spike #226).

Si, une fois un Pi disponible, cette approche s'avère incorrecte ou inadaptée :

1. La correction reste confinée au **pilote audio** (`internal/audio/output*.go`) et à cette documentation
2. Aucun autre code ne sera affecté — la dégradation silencieuse garantit que l'absence de son n'impacte pas le jeu

**En cas de problème de son sur Raspberry Pi**, signalez-le avec la sortie exacte des commandes ci-dessous :

```bash
# Test d'accès au socket
ls -la /run/user/1000/pulse/native

# État de la session
loginctl show-user buzzcontrol

# Logs du serveur
journalctl -u buzzcontrol -n 50
```

---

## Manches de questions et entractes (v11.2, #245)

### Créer et organiser les manches

- Dans l'éditeur de questions, une **manche** regroupe des questions. Créez-la avec un nom (1 à 60 caractères). La case
  **entractes** est cochée par défaut : elle crée deux entractes, « Début de la manche <NOM> » et « Fin de la manche <NOM> ».
  Décochez-la pour une manche sans entractes. Ces entractes se modifient, se déplacent et se suppriment comme toute entracte.
- Les manches se **replient** et se **déplient**. Le repli est mémorisé par navigateur. « Tout replier » ferme toutes les manches.
- Réordonnez les manches et les questions avec ▲▼, « Déplacer vers… », ou par glisser-déposer. Renommer une manche ne renomme pas ses entractes.
- **« Sans manche »** est toujours en premier. Il contient les questions qui n'appartiennent à aucune manche.
- Une question créée avec le formulaire, champ « Manche » laissé sur « Sans manche », est ajoutée à la fin de « Sans manche ».
- « + Question », en pied de chaque manche, ajoute la question à la fin de cette manche.

### Supprimer une manche

Une fenêtre propose deux choix :
- **Conserver** : les questions de la manche, entractes comprises, passent en fin de « Sans manche ». C'est le choix initial (focus).
- **Supprimer aussi** : les questions de la manche, entractes comprises, sont supprimées définitivement, avec leurs médias.

Pour une manche vide, seul « Supprimer la manche » est proposé. « Supprimer aussi » est refusé si la question en cours fait partie
des questions à supprimer, pendant la préparation, la lecture, le compte à rebours, la question en cours ou la pause.

### Jouer les manches

- Les questions se jouent dans l'ordre : « Sans manche » d'abord, puis les manches, puis leur ordre interne.
- « À suivre » propose **toutes les entractes**, y compris celles de manche.
- Sur l'écran de l'animateur, « Manche suivante : nom » apparaît quand la question suivante ouvre une autre manche.
  « Lancer l'entracte » sélectionne l'entracte comme toute entrée du déroulé. « Terminer l'entracte » la termine.
- **L'animateur ne peut pas déclencher une entracte manuelle** : ce geste reste réservé à l'admin. Il peut seulement la terminer.
- Sur la TV, un titre de manche s'affiche pendant la phase « prêt » de la première question d'une manche, et une pastille indique la manche.
  Une entracte n'affiche pas de pastille.

### Sauvegarde et restauration

Le fichier `rounds.json` (liste des manches) est dans le dossier des questions. La sauvegarde « questions » l'emporte donc.
Si `rounds.json` est illisible, le serveur le traite comme « aucune manche » (ordre sans manches), en garde une copie `rounds.json.corrupt` et refuse toute modification de manches (`ROUNDS_FILE_UNREADABLE`) ; restaurez une sauvegarde ou corrigez le fichier.

Les questions créées avant les manches restent « Sans manche » : aucune conversion automatique n'est faite.

## Son Attaché à une Question (v11.1.0, #219)

En plus des bruitages d'événement du jeu (v11.0, puis par type de jeu en v11.6.0), vous pouvez attacher un **son personnel à une question individuelle**. Ce son joue au lancement de la question et peut configurer le chronomètre de réponse. Les types concernés sont SPEEDY, QCM, ARDOISE ; depuis v11.6.0, aussi MEMORY, MEMOTION (son de manche et sons de carte) et ENTRACTE (voir « Son par type de question » plus bas).

### Attacher un son à une question

**Procédure** :

1. Allez à `/admin/quiz` et sélectionnez une question SPEEDY, QCM, ARDOISE, MEMORY, MEMOTION ou ENTRACTE
2. Faites défiler jusqu'au bloc **« Son »** (onglet Questions, dans le formulaire de la question ; son libellé dépend du type, voir plus bas)
3. Cliquez **« Choisir un fichier »** et sélectionnez un fichier `.wav`
4. Le serveur **valide instantanément** le fichier selon les spécifications ci-dessous
5. Une fois accepté, le bouton affiche **« Son attaché »** (pastille verte)
6. *(Optionnel)* Activez la case **« Démarrer le chrono à la fin du son »** si le chronomètre doit attendre la fin du son avant de commencer

### Formats acceptés — Spécifications strictes

**Important** : le son d'une question suit les **mêmes règles que les bruitages d'événement** (v11.0), avec des plafonds légèrement différents pour permettre des contenus plus longs.

| Paramètre | Valeur | Raison |
|---|---|---|
| Extension | **`.wav`** seulement | Décision utilisateur. Les formats compressés (MP3, M4A) sont refusés |
| Conteneur | **RIFF/WAVE valide** | Sinon, fichier rejeté au téléversement |
| Codec à l'upload | **PCM** 8, 16, 24 ou 32 bits, ou **flottant 32 bits** | Converti à l'upload (#232) ; le fichier stocké est toujours PCM 16 bits |
| Fréquence à l'upload | **8 000 à 192 000 Hz** | Rééchantillonné à **44 100 Hz** (un seul contexte audio pour toute l'application) |
| Canaux à l'upload | **Stéréo (2 canaux)** ou mono (1 canal) | Un mono est dupliqué sur les deux voies ; le fichier stocké est stéréo |
| Profondeur stockée | **16 bits** | Qualité CD standard, équilibre taille/qualité |
| Durée | **Maximum 30 s** ; aucun avertissement | Permet des introductions musicales, enregistrements vocal, vidéos silencieuses avec son |
| Taille fichier | **Maximum 6 Mio** après conversion ; **24 Mio** avant conversion | Un son de 30 s pèse ~2.6 Mo en stéréo 16 bits, cette limite laisse de la marge |

Un fichier converti est signalé à l'écran (« converti depuis … »). Le détail de la conversion est dans « Formats acceptés » du bloc des bruitages ci-dessus.

### Son par type de question (v11.6.0, #235)

Le libellé du bloc son dans l'éditeur dépend du type de question :

| Type | Bloc dans l'éditeur | Quand le son joue | Chronomètre |
|---|---|---|---|
| SPEEDY, QCM, ARDOISE | « Son de la question » | Au lancement | « Chrono démarre » (voir « Modes de démarrage ») |
| MEMORY | « Son de la question » | Au lancement de la manche (phase de mémorisation comprise) | « Chrono démarre » enregistré ; son effet dépend du chronomètre global de la question (**à vérifier en QUALIF**) |
| MEMOTION (hôte) | « Son de la manche » | Au lancement de la manche | Pas de « Chrono démarre » (réglage forcé à faux) |
| ENTRACTE | « Son de l'entracte » | À l'activation de l'entracte, après le bruitage d'entracte | Pas de « Chrono démarre » ; lecture **une fois** ou **en boucle** |

#### Sons de carte MEMOTION

Chaque carte MEMOTION peut porter **son propre son**, indépendant du son de la manche. Son bloc **« Son de la carte »** comporte :
- le fichier (WAV, 30 s maximum, mêmes règles de conversion que ci-dessus) ;
- **« Chrono de la carte démarre »** : **Début** (le chrono de la carte part avec le son) ou **À la fin** (le chrono attend la fin du son) ;
- **« Lecture de la carte »** : **Une fois** ou **En boucle**.

**« À la fin » et « En boucle » sont incompatibles** (une boucle n'a pas de fin) : activer l'un désactive automatiquement l'autre.

Une carte sonore porte la puce **♪** dans l'éditeur, et la question entière la porte dès qu'une de ses cartes a un son.

**Règles de lecture** :
- Au retournement d'une carte sonore, son son **remplace** le son en cours, y compris celui de la manche. Le son de la manche **ne reprend pas** à la fermeture de la carte.
- Une carte **sans** son laisse le son de la manche jouer.
- Le son de la carte s'arrête à la fermeture de la carte, à la révélation et à l'arrêt de la manche.
- En mode « À la fin », le chrono de la carte démarre à la fin du son (ou à l'arrêt par l'animateur). Si la partie est en pause au moment où le chrono devrait démarrer (fin du son ou arrêt par l'animateur pendant la pause), le chrono démarre à la reprise de la partie. Il est abandonné à la fermeture de la carte ou à la révélation.
- **Le décompte ne se joue jamais pendant un son de manche ou de carte.**
- **Fichier manquant** : si le fichier d'une carte est indisponible, la carte se retourne quand même, **sans son**, et le motif s'affiche (« FILE »).
- **Rejouer** rejoue la carte ouverte, ou l'entracte si elle est en cours ; sinon il rejoue le son de la manche.

#### Son d'entracte

- Le son d'entracte démarre à l'**activation** de l'entracte et s'arrête à la **sortie**, à l'arrêt de la partie (STOP), à la nouvelle partie et à la restauration d'une sauvegarde.
- **Entracte programmée** (« à suivre ») : le son joue automatiquement.
- **Entracte activée à la main** : le son ne joue **que si la question chargée est une ENTRACTE** portant un son. Une entracte activée pendant une autre question reste muette.

#### Restauration de sauvegarde

Une restauration de sauvegarde **coupe le son en cours** (manche, carte ou entracte). Un média ne survit jamais à une restauration.

### Modes de démarrage du chronomètre

Lors de l'attache d'un son, vous choisissez **une seule fois** si le chronomètre démarre **simultanément** avec le son ou **à la fin du son** :

#### 🎵 Mode Simultané (défaut)

**Cas** : **« Démarrer le chrono à la fin du son »** est **OFF**.

**Comportement** : Le son et le chronomètre démarrent ensemble à la même seconde. Le chronomètre ne s'arrête pas à la fin du son — il continue jusqu'à sa durée programmée, même si le son a terminé.

**Exemple** : Question SPEEDY de 30 secondes avec son de 5 secondes.
- Seconde 0: Son et chrono démarrent
- Seconde 5: Son termine
- Seconde 30: Chrono expire (question fermée)
- **Durée effective : 30 secondes** ✓

**Cas d'usage** : Son de fond musical, cloche d'introduction (le texte de la question est lu après).

#### ⏳ Mode Différé

**Cas** : **« Démarrer le chrono à la fin du son »** est **ON**.

**Comportement** : Le son démarre, le chronomètre reste **figé** au temps plein. Une fois le son terminé (naturellement ou arrêté manuellement par l'animateur), le chronomètre commence son décompte.

**Exemple** : Question SPEEDY de 30 secondes avec son de 10 secondes.
- Seconde 0: Son démarre, chrono figé (affiché comme "⏳ Le chrono démarre à la fin du son")
- Seconde 10: Son termine
- Secondes 10-40: Chromo compte à rebours (30 s)
- **Durée effective : 10 + 30 = 40 secondes** ✓

**Cas d'usage** : Son d'énoncé vocal enregistré pour une question (l'équipe attend la fin avant de répondre), intro musicale avant le texte du quiz (la lecture de la question prend du temps).

### Gestes d'animation — Contrôle du son en direct

Pendant une question avec son attaché, l'animateur voit une **rangée de trois boutons** dans la zone conduite (rangée L2) :

| Geste | Clé | Effet |
|---|---|---|
| ↻ **Rejouer** | Rejeu complet | Redémarre le son depuis le début. Si le chronomètre était en mode différé et avait déjà commencé, il repart de zéro. |
| ⏸ **Pause** (alternée ▶ Reprendre) | Pause/Reprise | Met le son en pause. En mode différé, le chronomètre pause aussi. Le bouton bascule en ▶ pour reprendre. |
| ⏹ **Stop** | Arrêt | Arrête le son définitivement. En mode différé, **libère le chronomètre immédiatement** — la réponse continue sans attendre la fin du son. |

Ces trois gestes n'apparaissent **que si** une question en cours porte un son attaché. Sur une manche MEMOTION, ils agissent sur le son de la carte ouverte lorsqu'une carte sonore est sélectionnée (voir « Son par type de question »).

### Coûts disque et sauvegarde

Chaque fichier WAV de 30 secondes pèse environ **2.6 Mo**. Un quiz complet de 85 questions peut donc consommer jusqu'à **~220 Mo** si toutes les questions portent un son.

**Impact sauvegarde sélective** : Quand vous demandez une sauvegarde incluant les **Questions**, le dossier `data/files/questions/` est archivé en **entier** — tous les sons des questions y sont inclus. Vous ne pouvez pas sauvegarder sélectivement certaines questions uniquement.

**Recommandation** : Si vous hébergez sur un serveur avec stockage limité, téléversez les sons progressivement au fur et à mesure des besoins, plutôt que de tous les préparer d'avance.

### Survie du son à la ré-édition

Une question avec son attaché **conserve son son** si vous :
- Modifiez le texte, la réponse, les points, les options QCM
- Changez la durée du chronomètre
- Modifiez le mode de démarrage du chronomètre (simultané ↔ différé)

**Le son n'est supprimé que si vous cliquez explicitement le bouton « Supprimer le son »**.

Les **sons de carte MEMOTION** suivent la même règle : une carte qui garde son fichier garde son son, et ses réglages (chrono « À la fin », boucle) ; le son d'une carte n'est supprimé que par « Supprimer le son » de cette carte, ou quand la carte disparaît.

### Comportement en cas de dégradation

Si à la lancement d'une question en mode différé, le son **ne peut pas démarrer** (désactivé globalement, enceinte indisponible, fichier illisible), **le chronomètre démarre immédiatement** — jamais de blocage :

| Raison de dégradation | Comportement |
|---|---|
| ❌ Son désactivé (interrupteur OFF dans `/admin/ambiance`) | Chrono démarre sans attendre |
| ❌ Enceinte indisponible (non initialisée au démarrage du serveur) | Chrono démarre sans attendre |
| ❌ Fichier son illisible (corrompu, déplacé, droits insuffisants) | Chrono démarre sans attendre |
| ❌ Format non supporté par le pilote | Chrono démarre sans attendre |

Cette comportement de non-blocage **est une garantie** : le jeu continue toujours, même en cas de problème audio.

### ⚠️ Gate Média (T0) — Question Bloquée au Lancement (v11.1 addendum, #219/#236/#237)

**NOUVEAU** : Avant le lancement d'une question qui porte un son attaché, le serveur **valide l'availability du média**. Si le son n'est pas disponible, le bouton **START reste grisé** et un **motif d'erreur** s'affiche sous le bouton.

#### Trois raisons de blocage possibles

| Motif | Cause | Remède |
|-------|-------|--------|
| **« Le son est désactivé »** | Interrupteur audio OFF dans `/admin/ambiance` | Activer l'audio → le bouton START réactivé automatiquement |
| **« L'enceinte n'est pas disponible »** ⚠️ | Enceinte non initialisée au démarrage du serveur (peut être : non branchée au démarrage, USB coupée après démarrage, pilote non rechargé) | **Brancher l'enceinte solidement et redémarrer le serveur entièrement** (pas juste « Nouvelle partie ») |
| **« Le fichier son est indisponible »** | Fichier son cassé, déplacé, droits insuffisants, format non supporté | Réuploader le fichier, puis redémarrer le serveur |

#### Cas critique : enceinte branchée APRÈS le démarrage du serveur

⚠️ **Important** : Si vous branchez l'enceinte **après** le démarrage du serveur, le système ne la détecte pas automatiquement. Les questions restent **bloquées** jusqu'au redémarrage.

**Procédure** :
1. Brancher l'enceinte solidement (vérifier le câble USB ou réseau)
2. Attendre quelques secondes pour que le système la détecte
3. **Redémarrer le serveur** : cliquer le bouton **ARRÊT** (menu déroulant Navbar en haut à droite de `/admin`) — le serveur s'arrête immédiatement
4. Redémarrer l'exécutable manuellement :
   - **Windows** : double-clic sur `buzzcontrol-vX.Y.Z-windows-amd64.exe`
   - **Raspberry Pi** : le service systemd redémarre automatiquement (si configuré)
5. Le serveur réinitialise l'audio au démarrage → questions débloquées

#### Contournement administrateur — Forcer le lancement

Pour ignorer une blocage son temporaire (ex: enceinte temporairement indisponible, mais vous avez besoin de continuer la partie), un administrateur peut **déverrouiller manuellement la question** :

**Geste** : Sur la page **Régie** (`/admin`), appuyez et maintenez **Ctrl + Clic sur la question** pour la déverrouiller.

**Résultat** :
- Le bouton START réactivé immédiatement
- La question se lance **sans le son** (dégradation gracieuse)
- Cette dérogation s'applique **à cette question uniquement** — la suivante sera à nouveau contrôlée

**Restriction** : Ce geste **ne contourne que la branche audio** — si la question attend aussi des participants (ex: MEMORY SOLO), ils restent bloquants même avec le Ctrl+clic.

#### Alerte « Audio indisponible »

Sur `/admin` et `/admin/quiz`, une **pastille d'alerte rouge** s'affiche en haut si :
- Au moins une question du quiz porte un son attaché **ET**
- L'audio global n'est pas disponible

**Libellé** : *« Ce quiz contient N question(s) sonore(s), mais l'audio n'est pas disponible. Elle(s) ne pourr(a/ont) pas être lancée(s). Vérifier la configuration ou brancher l'enceinte, puis redémarrer le serveur. »*

Cette alerte :
- Disparaît automatiquement quand vous réactivez l'audio ou redémarrez le serveur
- N'apparaît **jamais sur `/anim`** (interface animateur, elle n'a pas de rôle de configuration)
- Vous aide à détecter les situations de blocage avant qu'une question ne reste figée

---

## Réglages d'ambiance par manche (v11.6.0, #290)

Le son et l'éclairage ont **trois niveaux de réglage** :

1. **Global** — le réglage persisté, dans **Ambiance › Son** et **Ambiance › Lumière**.
2. **Manche** — une surcharge propre à une manche. Elle ne concerne que les questions de cette manche.
3. **Geste direct** — un geste de régie depuis le popover **Ambiance** ou les interrupteurs de la page.

**Précédence** : pour chaque réglage, le niveau le plus précis qui le définit l'emporte : geste direct, puis manche, puis global. Un réglage non surchargé par la manche est **« Hérité »** : il suit le global.

**Quand la manche s'applique** :
- à l'entrée d'une question de la manche (prête à jouer), et non à chaque question suivante de la même manche ;
- immédiatement, si vous modifiez la surcharge pendant que la manche est en cours.

**Quand le geste direct s'efface** : au changement de manche, et à une nouvelle partie. Un geste direct vaut donc jusqu'à la fin de la manche en cours.

**Une manche n'écrit jamais le global.** Si un geste direct porte sur un réglage imposé par la manche en cours, le global n'est pas modifié : le geste vaut pour la manche seulement. Un message l'indique : « Appliqué à la manche en cours seulement (la manche impose ce réglage). » Il s'affiche sur tous les gestes retenus par la manche : popover Son, popover Éclairage, écran Son de la page Ambiance (son coupé, bruitages, décompte) et section « Mode d'éclairage par défaut ».

### Réglages surchargeables

| Réglage | Valeurs |
|---|---|
| Son | Coupé ou ON |
| Décompte actif | Actif ou Inactif |
| Lecture du décompte | Une fois ou En boucle |
| Chacun des 15 bruitages | Hérité, Actif ou Inactif |
| Mode d'éclairage | Hérité, ON, AUTO ou OFF |
| Fichier de chaque bruitage et du décompte | Hérité (fichier global) ou fichier propre à la manche (voir « Fichiers de son propres à une manche ») |

**Jamais surchargeables** : « Bruitages activés » (sortie audio, qui exige un redémarrage), le périphérique et la compensation de latence, « Éclairage d'ambiance activé », le pont Hue et les ampoules, le Flash de la régie.

### Éditer la surcharge d'une manche

Dans l'éditeur de manches, le bouton **🎛** de la manche (« Ambiance de la manche ») ouvre la fenêtre **« Ambiance de la manche « X » »** :
- le badge indique « Hérite tout du réglage global » ou « N réglages surchargés » (avec les fichiers : « N réglages et M fichiers surchargés ») ;
- le bouton « Tout remettre à « Hérité » » efface toute la surcharge, et supprime les fichiers propres à la manche (voir plus bas) ;
- Enregistrer applique les réglages à la manche (sans toucher au global). Il n'envoie pas les fichiers.

Le bouton 🎛 est absent sur « Sans manche » et sur une manche en cours de création. Une manche qui porte une surcharge affiche le badge « 🎛 Ambiance : N réglage(s) » ; une manche qui porte des fichiers propres affiche aussi « Fichier X : propre à la manche » dans son titre.

### Fichiers de son propres à une manche

Chaque bruitage et le décompte ont une colonne **Fichier** dans la fenêtre « Ambiance de la manche » :

| État de la ligne | Affichage | Actions |
|---|---|---|
| **Hérité** | Nom du fichier global (`<cue>.wav`), « défaut » ou « personnalisé », durée | Remplacer… (crée un fichier propre à la manche), Tester |
| **Fichier de la manche** | Chemin, durée, badge « manche » | Remplacer…, Revenir au fichier global, Tester, Écouter ici |
| **Fichier introuvable** | « fichier introuvable, le son global est joué » | Remplacer…, Revenir au fichier global ; pas de Tester ni d'Écouter ici |

- **Effet immédiat** : Remplacer…, Revenir au fichier global et Tester agissent tout de suite, indépendamment d'Enregistrer et d'Annuler. Annuler ne défait pas un fichier déjà remplacé.
- **Formats et durées identiques au catalogue** : WAV, conversion automatique à l'upload, 5 s pour un bruitage, 30 s pour le décompte (voir « Formats acceptés »).
- **Lecture** : la manche joue son fichier. Si le fichier est absent ou invalide, le **son global est joué** à la place, et l'écran le signale. Un fichier introuvable ne devient jamais un silence.
- **Tester** joue le fichier effectif de la ligne (celui de la manche, sinon le global), même si le bruitage est désactivé. **Écouter ici** joue dans le navigateur, sans passer par l'enceinte.
- **Tout remettre à Hérité** demande une confirmation qui indique le nombre de fichiers à supprimer. Si une suppression échoue, le message est : « Erreur : N fichier(s) de la manche non supprimé(s) (noms). Les réglages n'ont pas été remis à « Hérité » : réessayez. » Dans ce cas, les réglages ne sont pas remis à Hérité : relancez l'action une fois le problème réglé.
- **Suppression de la manche** : ses fichiers propres sont supprimés avec elle.
- **Restauration du catalogue** (« Restaurer » d'un bruitage, « Restaurer tous les sons par défaut ») : sans effet sur les fichiers propres aux manches.
- **Sauvegarde et remise à zéro « médias »** : les fichiers propres aux manches sont inclus dans la sauvegarde « médias ». La remise à zéro « médias » supprime **tous** les sons, fichiers de manche compris, mais laisse les références dans `rounds.json` : les lignes concernées passent alors en « fichier introuvable, le son global est joué ». « Revenir au fichier global » supprime ces références.
- **Limite connue (Windows)** : remplacer un fichier de manche pendant qu'il est en cours de lecture peut échouer ponctuellement (« accès refusé »). Renvoyez le fichier une fois la lecture terminée.

### Popover Ambiance pendant une manche

Quand la manche en cours impose des réglages, le popover affiche « Manche « X » : N réglages imposés » et marque « manche » sur les réglages concernés. Le pied du popover rappelle qu'un geste ici l'emporte sur la manche jusqu'au prochain changement de manche.

### Mode d'éclairage par défaut

Dans **Ambiance › Lumière**, la section **« Mode d'éclairage par défaut »** règle le mode d'éclairage **global** (ON, AUTO ou OFF). Sans réglage, le mode est AUTO. Le popover Éclairage reste un geste direct : il ne change jamais ce mode par défaut.

Si une manche impose le mode d'éclairage, un changement fait dans cette section n'est pas écrit dans le réglage global : la page affiche le message « Appliqué à la manche en cours seulement (la manche impose ce réglage). ». Le mode choisi s'applique pendant la manche en cours, comme un geste direct, jusqu'au prochain changement de manche ; le mode par défaut global reste inchangé. Si le mode choisi est déjà celui que la manche impose, il est écrit dans le réglage global, sans message.

### Après un redémarrage

Au démarrage, aucune question n'est chargée : la surcharge de manche ne s'applique qu'à la prochaine question prête à jouer. Les réglages globaux s'appliquent dès le démarrage.

**Limite connue** : si la manche en cours est supprimée, elle garde son identifiant affiché (et non son nom) jusqu'au prochain changement de manche, mais sa surcharge n'est plus appliquée.

## Ambiance : son coupé et éclairage (v11.4.0)

Le bouton **Ambiance** de l'en-tête ouvre un popover regroupant la lumière et le son :

- **Son** : l'interrupteur coupe tous les sons (bruitages, son de question, son de décompte). Le choix est conservé après redémarrage. Les réglages des sons restent en place : réactiver le son les rétablit tels quels. Pendant une manche qui impose le son coupé ou actif, ce geste vaut pour la manche seulement (voir « Réglages d'ambiance par manche »).
- **Éclairage** : les commandes ON / AUTO / OFF et Flash. Quand l'éclairage est désactivé, elles n'ont aucun effet et le popover propose un lien vers **Ambiance › Lumière**.

L'interrupteur général de l'éclairage (« Éclairage d'ambiance activé ») se trouve en tête de l'onglet **Ambiance › Lumière**.

## Son de décompte (v11.4.0)

Un son peut jouer pendant tout compte à rebours de question (tous les chronos).

- **Ce qui est joué** : le fichier `decompte.wav` (un son par défaut est fourni, de 2 secondes). Il peut être remplacé ou restauré depuis **Ambiance › Son**.
- **Quand il ne joue pas** : jamais si la question a un son attaché (une image seule ne l'empêche pas) ; en RAFALE, il est joué par manche, pas par question.
- **Au buzz** : le décompte continue, le son aussi.
- **Réglages** : section **Décompte** du panneau Son (Ambiance › Son, onglet Global) — « Décompte actif » (Actif / Inactif) et « Lecture du décompte » (Une fois / En boucle). Le fichier se remplace toujours depuis la ligne « Sons longs ». Ces deux réglages peuvent être imposés par une manche (voir « Réglages d'ambiance par manche »).

## Lecture en boucle du son de question (v11.4.0)

Sur une question avec un son, l'option **Lecture : Une fois / En boucle** répète le son jusqu'à la fin du chrono (ou jusqu'à l'arrêt de la question).

- Elle se combine avec **Chrono démarre à la fin** : le chrono démarre à la fin du premier passage, et le son continue ensuite en boucle.
- Au buzz, la boucle continue.

## RAFALE alphabétique (v11.4.0)

Dans l'éditeur d'une question RAFALE, l'interrupteur **🔤 Alphabétique** tire les réponses par ordre alphabétique :

- Une réponse est tirée par lettre, de A à Z. Une fois la lettre Z passée, une nouvelle passe reprend à la première lettre qui a encore une réponse. Les lettres sans réponse restante sont sautées.
- Le tri ignore les accents, la casse et les articles au début (« La Seine » se classe à S, « L'Égypte » à E).
- La lettre courante est affichée sur l'écran admin, l'animateur et la TV. L'écran admin indique la lettre de la question suivante, « Suivante (lettre X) ».
- Sur la TV, une **roue des lettres** s'affiche. Dans l'éditeur, les vignettes **Bandeau** (par défaut) et **Roue** choisissent sa présentation, par manche ; la vignette **Roue** affiche la roue en arc.
- L'alerte de pioche indique le nombre de lettres couvertes par le réservoir.

## Gestion des catégories (v11.4.0)

Ouvrez **⚙ Gérer…** dans la barre de filtre par catégorie de la page **Questions** (sous « Equilibre des categories ») pour :

- **Renommer** une catégorie, intégrée comprise. Sa clé reste la même.
- **Changer sa couleur**. Cette couleur pilote aussi l'éclairage d'ambiance pendant les questions de la catégorie.
- **Changer son icône** (catégories personnalisées seulement), au format PNG, JPG ou WebP, 2 Mio maximum.
- **Créer** une catégorie : un nom et une icône (PNG, JPG ou WebP, 2 Mio maximum) sont obligatoires ; la couleur est facultative.
- **Supprimer** une catégorie. Si elle est utilisée, deux choix sont proposés (radios du dialogue) :
  - **Garder les questions, sans catégorie** : les questions (et cartes MEMOTION) passent dans « Sans catégorie ».
  - **Supprimer aussi les questions** : les questions et cartes de la catégorie sont supprimées.

Une catégorie n'ayant que de l'historique est aussi considérée comme utilisée. Une case de confirmation est obligatoire dès qu'un historique est concerné, et toujours en mode « Supprimer aussi les questions ».

Les changements apparaissent en direct sur la TV, le VJoueur et l'animateur, sans rechargement.

**Points à savoir :**

- Toute modification de catégorie est **bloquée pendant une partie en cours**. Elle est possible à l'arrêt, en « Nouvelle partie » ou après le REVEAL.
- La suppression **réécrit l'historique** : les points gagnés dans la catégorie apparaissent sous « Sans catégorie ». Avant d'écrire, le serveur conserve une copie `history.json.bak-<date-heure>` (5 copies au maximum). Aucune restauration n'est proposée dans l'interface ; une restauration depuis une copie `.bak` ne peut se faire que manuellement, sur les fichiers du serveur.



## Jeu INTRUS — créer et animer une question (v14.0.0, #332)

Une question INTRUS pose un thème et une grille de 4 à 12 propositions (texte, image facultative). Certaines sont bonnes (liées au thème), d'autres sont des intrus. L'équipe qui a la main désigne une proposition : le verdict tombe aussitôt, et la main passe sans étape intermédiaire.

### Créer la question (éditeur)

- Thème, catégorie, points par bonne réponse, chronomètre de manche (0 = aucun).
- Propositions : texte obligatoire (1 à 40 caractères, sans doublon), image facultative. Marquer les intrus.
- Mode : **SOLO**, **Chacun son tour** ou **Tant que je gagne**.
- Affichage : **face visible** (textes lisibles en permanence) ou **face cachée** (mémorisation puis cards retournées ; durée de 3 à 120 s, ou **0** : pas de mémorisation, les cards apparaissent directement retournées).
- Options : mort subite (un intrus élimine l'équipe) ; pénalité par intrus (0 à −100) ; **RAZ** (seulement avec « Tant que je gagne ») : à chaque changement d'équipe la grille est remise en jeu, et chaque équipe joue pour sa meilleure série (MAX). L'équipe qui sélectionne toutes les bonnes réponses gagne. Avec RAZ, la pénalité est ignorée.

Le serveur refuse une question invalide et affiche le code de refus sur la ligne concernée. Les images sont publiques (TV, tablettes, anim) : ne pas y mettre d'indice sur le verdict.

### Animer la manche

1. Choisir les équipes participantes et leur ordre (régie). La première équipe a la main.
2. Lancer la question. En face cachée, les propositions sont montrées pendant la mémorisation, puis retournées ; avec une durée de 0, elles sont retournées dès le lancement.
3. L'équipe qui a la main désigne une proposition, depuis sa tablette, l'anim, ou l'aperçu TV de la régie. Le verdict tombe aussitôt : bonne réponse = points au compteur de manche ; intrus = pénalité, et élimination en mort subite. Le score d'équipe ne bouge pas pendant la manche. Il n'y a pas de bouton « Continuer ».
4. Le compteur de manche de chaque équipe s'affiche sur sa chip d'équipe sur la TV, l'aperçu régie et les tablettes ; sur l'anim et dans le panneau régie, c'est une ligne « N pts (manche) ».
5. La manche finit : sans RAZ, quand il n'y a plus de bonne réponse à trouver ou plus d'intrus à trouver ; en mort subite, quand toutes les équipes sont éliminées (en SOLO, dès le premier intrus). Une équipe active seule en mort subite continue. Elle finit aussi au chronomètre, ou par « Terminer la manche » (régie). Avec RAZ, une équipe qui sélectionne toutes les bonnes réponses gagne immédiatement, et « plus d'intrus à trouver » ne termine pas la manche.
6. **Attribution de fin de manche** : la gagnante est proposée (plus grand compteur de manche, ex æquo possibles) et son montant est pré-rempli. L'admin ou l'animateur confirme (il peut décocher, modifier), puis « Attribuer les points ». Rien n'est crédité avant cette confirmation.

### Génération IA d'une question INTRUS (v14.0.0, #334)

La modale de génération propose le type **Intrus** (icône 🕵️). Sa répartition est **0 % et décochée par défaut** : un job existant n'en génère pas sans que vous le demandiez.

- **Ce qui est généré** : le thème, les propositions (4 à 12, 6 à 10 de préférence) avec leur clé (intrus ou non), le chronomètre de manche, la catégorie et la difficulté.
- **Chronomètre** : entre **30 s** et **300 s** pour une question INTRUS (une manche de quelques secondes serait injouable). Une question générée a donc toujours un chronomètre ; mettez-le à 0 dans l'éditeur si vous n'en voulez pas.
- **Ce qui n'est pas généré** : mode de jeu (SOLO), affichage (face visible), mémorisation, mort subite, RAZ, pénalité (0) et images. Ces réglages sont à régler **dans l'éditeur**, après la génération ; la question se recharge ensuite comme une question saisie à la main.
- **Contrôles** : les mêmes que pour une question saisie (4 à 12 propositions, 40 caractères au plus, pas de doublon, au moins une bonne réponse et un intrus). Une question qui ne passe pas est écartée et le motif est indiqué (forme `INTRUS: <CODE>`) ; les autres questions du lot sont conservées.
