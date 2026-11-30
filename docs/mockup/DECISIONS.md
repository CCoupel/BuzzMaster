# Contraintes de conception

> Contraintes durables issues des refus/corrections de l'utilisateur, par composant.
> Le planner les respecte, QA les vérifie. Tenu par le CDP.

## (toutes maquettes) — règle de dispatch
- Une maquette validée se dispatche dans **tout son périmètre**, pas seulement l'issue nominale : le planner
  liste chaque issue couverte par la maquette et le CDP les dispatche ensemble. _(v11.1.0 : le logo #239 a été
  livré seul alors que la maquette validée couvrait aussi #238.)_

## vplayer_ardoise_keyboard
- En PAUSE (et plus généralement hors saisie), aucun message n'invite le joueur à continuer ou à écrire : afficher l'état de jeu (« Jeu en pause ») et le statut de la réponse (envoi en cours / reçue), rien d'autre. _(v11.2.0, final_ack, #246)_
- Clavier verrouillé et vide : texte indicatif « Aucune réponse », jamais « Votre réponse… ». _(v11.2.0, final_ack, #246)_

## admin_game_ardoise_zone
- L'état de réception d'une réponse est une icône à gauche du texte (colonne fixe), jamais une ligne de pastille supplémentaire : la carte ne grandit pas selon l'état. _(v11.2.0, receipt_icon, #246)_
- La légende de l'en-tête (« ✓ reçue · ⏳ en attente · ⚠ hors ligne ») reste la référence des icônes. _(v11.2.0, receipt_icon, #246)_

## anim_team_award
- Attribution groupée sur l'anim : non retenue en v11.2 (#244/#251 admin seulement). Maquette brouillon `anim_team_award__selection` non archivée. _(v11.2.0, #244/#251)_

## admin_new_game
- Cocher « Joueurs des tablettes » coche et verrouille « Scores » : on ne peut pas supprimer les joueurs en gardant les scores. _(v11.2.0, purge_popup_details, #243, D2)_
- L'option « Questions » (remettre toutes les questions à jouer) est cochée par défaut ; décochée, les questions déjà jouées le restent. _(v11.2.0, purge_popup_details, #243, D1)_

## admin_scores
- Le bandeau « Correction cachée » dit que le classement de la TV est mis à jour sans animation (décision utilisateur 2026-10-11). L'ancien libellé de la maquette (« … se mettra à jour au prochain affichage normal ») est périmé. _(v11.2.0, free_points_tv_toggle, #252)_

## admin_game_award
- Le commutateur « Tenir compte des indices » n'apparaît que s'il y a eu des indices (QCM avec indices activés, au moins un indice révélé, montant > 0). Il est activé par défaut, remis à activé à chaque question ou phase, et n'est modifié ni par les clics sur les réponses ni par la saisie. _(v11.2.0, compact_block_hints_toggle / team_or_player_level_hints_toggle, #254)_
- La ligne 1 du bloc est liée au commutateur. Activé : « barème de la question, par équipe » ; avec une valeur saisie à la main : « montant saisi, ajusté selon les indices de chaque équipe ». Désactivé : montant uniforme. _(v11.2.0, #254)_
- La pénalité de mauvaise réponse est toujours uniforme : le commutateur est masqué et les indices sont sans effet. _(v11.2.0, #254)_

## admin_questions_list
- « Sans manche » se joue en premier. _(v11.2.0, rounds_entractes_delete_choice, #245)_
- Supprimer une manche ouvre une fenêtre Conserver / Supprimer aussi / Annuler : les entractes suivent le même sort que les questions. _(v11.2.0, rounds_entractes_delete_choice, #245)_
- Le repli des manches est mémorisé par navigateur. _(v11.2.0, rounds_entractes_delete_choice, #245)_

## game_round_indicator
- Une entracte est proposée par « à suivre » comme toute entrée. _(v11.2.0, admin_anim_tv_next_entracte, #245)_
- L'anim peut terminer une entracte ; déclencher une entracte manuelle reste réservé à l'admin. _(v11.2.0, admin_anim_tv_next_entracte, #245)_
- Les compteurs de manche ne comptent pas les entractes ; le compteur global de l'anim les compte. _(v11.2.0, admin_anim_tv_next_entracte, #245)_

## tv_points_award
- Lots de 6 équipes au plus, grille d'arrivée 3 × 2 sans recouvrement. _(v11.2.1, multi_team, #265, 2026-10-12)_
- Accélération complète au-delà de 3 lots. _(v11.2.1, multi_team, #265, 2026-10-12)_
- Noms d'équipe tronqués par « … ». _(v11.2.1, multi_team, #265, 2026-10-12)_

## vplayer_points_award
- Seul le gain de l'équipe du joueur est affiché. _(v11.2.1, own_team, #265, 2026-10-12)_
- L'animation est calée sur le lot de la TV. _(v11.2.1, own_team, #265, 2026-10-12)_

## vplayer_qcm_answer
- « ✓ » seulement après accusé du serveur. _(v11.2.1, ack, #248, 2026-10-12)_
- Aucune invitation à réessayer. _(v11.2.1, ack, #248, 2026-10-12)_
- État « équipe déjà servie » présent. _(v11.2.1, ack, #248, 2026-10-12)_
- Renvoi toutes les 4 s, plafond de 30 envois. _(v11.2.1, ack, #248, 2026-10-12)_

## admin_network_overlay
- Critère « sans réseau » : aucune IPv4 utilisable hors boucle locale, APIPA et **interfaces virtuelles connues** (vEthernet, Virtual, WSL, Hyper-V, VMware, VirtualBox, docker*, br-*, veth*, virbr*, tun*, tap*, wg*, lxc*, vmnet*, utun*) — liste best-effort documentée, jamais exhaustive. _(v11.2.2, no_network, #267, 2026-10-13)_
- « Continuer quand même » replie l'overlay en bandeau rouge persistant jusqu'au retour du réseau ; l'overlay revient à chaque nouvelle perte ; jamais de fermeture définitive. _(v11.2.2, no_network, #267, 2026-10-13)_
- Watchdog 30 s conservé ; aucun champ de plateforme ni conseil adapté à l'OS : texte unique. _(v11.2.2, no_network, #267, 2026-10-13)_
- Titre de l'overlay « Le serveur n'a pas de réseau disponible » ; **aucune mention de plateforme** dans le texte (la phrase « Sur un Raspberry Pi, vérifiez que le point d'accès est démarré. » est retirée, Q3 précisée). _(v11.2.2, no_network, #267, 2026-10-14)_
- Admin seulement (toutes les pages `/admin/*`) ; rien sur TV, anim, tablette. _(v11.2.2, no_network, #267, 2026-10-13)_

## admin_question_editor
- Barème `POINTS_RULE` d'une carte MEMOTION : options filtrées par type — binaire (SPEEDY, QCM) : Étoiles (défaut) / Montant fixe ; progression (MEMORY, RAFALE) : Prorata des étoiles (défaut) / Étoiles pleines / Montant fixe / Par unité. Le serveur refuse le reste. _(v11.2.2, memotion_card_points_rule, #190, 2026-10-13)_
- Le défaut choisi n'écrit jamais `POINTS_RULE` sur la carte. _(v11.2.2, memotion_card_points_rule, #190, 2026-10-13)_
- Parité du montant selon `POINTS_RULE` limitée aux surfaces qui affichent déjà un montant (zoom anim, bandeau anim, bouton de crédit anim, panneau admin GamePage) ; les grilles anim (`AnimMotionGrid`) et TV (`PlayerDisplay`) restent en ★ seules, sans montant. _(v11.2.2, memotion_card_points_rule, #190, décision utilisateur 2026-10-15)_
- Les cartes QCM d'une question MEMOTION n'ont pas d'indices : les contrôles d'indices sont retirés de l'éditeur de carte et le moteur n'en déclenche aucun pendant une carte (principe : pas d'indice sans effet sur les points ; option « prise en compte au crédit » écartée). _(v11.2.2, LOT-6, décision utilisateur 2026-10-15)_
- Éditeur de carte MEMOTION : la ligne de lecture du son de carte s'intitule **« Lecture de la carte »** (et non « Lecture » comme la maquette §03) pour la distinguer de la ligne « Lecture » du son d'hôte ; blocs « Son de la manche » (hôte MEMOTION) et « Son de l'entracte » (ENTRACTE). _(v11.6.0, sound_memory_memotion_entracte, #235, revue LOT-2 point 8, 2026-11-09)_

## admin_pickers
- Unification des sélecteurs catégorie / difficulté : tous les sites **sauf QuizMetaForm** (difficultés textuelles Facile…Expert, publics, langue — autre domaine). _(v11.2.2, category_difficulty_unified, #221, 2026-10-13)_
- Chaque site indique explicitement « une seule » ou « plusieurs possibles » ; ✓ sur les chips multiples, radio en sélection unique. _(v11.2.2, category_difficulty_unified, #221, 2026-10-13)_
- La « Valeur de la carte » MEMOTION garde son libellé : ce n'est pas une difficulté de tirage. _(v11.2.2, category_difficulty_unified, #221 ; origine retour QUALIF v9.0.0.4 C5)_


## admin_navbar
- Le popover d'en-tête s'appelle « Ambiance » et regroupe éclairage (ON/AUTO/OFF + Flash) et son (ON/OFF, jamais d'AUTO) ; le son coupé est persisté et toujours visible dans l'en-tête. _(v11.4.0, ambiance_popover, #286, 2026-11-05)_
- Tout popover de la barre porte `.navbar-popover` : ancré à gauche, `white-space: normal`, largeur bornée au viewport. _(v11.4.0, #284, 2026-11-05)_

## ambiance_page
- L'interrupteur général « Éclairage d'ambiance activé » est persisté ; éteint, aucune commande n'atteint les ampoules. _(v11.4.0, #286, 2026-11-05)_
- Page Groupes : pas de bouton de création automatique d'un groupe par ampoule (« Créer un groupe par ampoule » retiré) ; on crée un groupe, puis on y glisse des ampoules. _(v11.7.0, light_groups_multi_host, #225, GATE LOT-1 du 2026-11-11)_
- « Tester le groupe » joue une séquence visible — éteint, blanc 50 %, blanc 100 %, rouge, vert, bleu, une seconde par étape — puis le groupe retrouve son éclairage d'avant ; jamais un simple clignotement blanc. Vaut pour les groupes de salle et les groupes animateur. _(v11.7.0, light_groups_multi_host, #225, GATE LOT-1 du 2026-11-11)_
- **Trois zones** : Ambiance (la salle), Animateur, Public. Une ampoule garde le rôle « Éclairage général » et entre dans une zone **par son groupe** (page Groupes) ; chaque zone a ses groupes numérotés `g1`…`gN` et son `g0`. Jamais « un effet par groupe animateur ». _(v11.7.0, light_groups_zones, #225, révision 4 du 2026-11-11 — remplace « plusieurs groupes animateur, chacun avec ses effets »)_
- **Zone Public** : sans groupe public, rien ne change ; avec un groupe et sans effet, BuzzControl ne lui envoie rien (ni scène de salle, ni blanc fixe, rien au démarrage) ; ON / OFF et le Flash ne la touchent pas. La zone Animateur reste en blanc fixe sans effet, hors ON / OFF / Flash. _(v11.7.0, light_groups_zones, #225, révision 4 du 2026-11-11)_
- « Équipes à proximité » est **retiré** de la page Groupes : il ne servait qu'à l'effet Vague (#301), sorti de v11.7.0 ; à rouvrir avec la vague. _(v11.7.0, light_groups_numbered, #225, révision 3 du 2026-11-11 — remplace la contrainte « conservé » du GATE LOT-1)_
- Les groupes n'ont **pas de nom** : un groupe est son numéro (son rang), affiché « Groupe n » / « Groupe animateur n » ; c'est ce numéro que citent les effets (`g1`, `g2`… ; `g0` = toute la zone). Jamais de champ de nom. _(v11.7.0, light_groups_numbered, #225, 2e refus du GATE LOT-1, 2026-11-11)_

## ambiance_effects (fichiers d'effets lumière)
- Un effet s'écrit **pas à pas** : à chaque tick, un pas donne une couleur et une intensité à des groupes cités par leur numéro ou par une variable (`gA: g1; +1`, `gC: [g1, g4, g3, g7]`), avec les pas spéciaux PRE, LAST (`dernier`) et POST. Jamais de motif calculé (« chenillard », « jauge », « dégradé » paramétrés) : option proposée puis refusée. Mots-clés des fichiers en français. _(v11.7.0, #223, 2e refus du GATE LOT-1, 2026-11-11)_
- Règle d'avance validée sur chronogramme : PRE et le premier pas 0 voient les variables à leur départ ; ensuite un cran par pas de la boucle ; PRE, LAST et POST ne font pas avancer ; LAST est joué à chaque tour ; POST ne retarde jamais la scène suivante. _(v11.7.0, #223, 2026-11-11)_

## ambiance_settings_panel (effets lumière)
- **Vitesse réglable à l'usage** : la durée d'un pas reste dans le fichier d'effet ; un multiplicateur de vitesse (×0,5 à ×2) se choisit dans les réglages d'ambiance, à côté de chaque choix d'effet, en global et par manche, sans toucher au fichier. _(v11.7.0, light_effects_numbered, #223, 2026-11-11)_
- **Un effet et une vitesse par moment et par zone** (Ambiance, Animateur, Public), en global et par manche ; un bloc par zone, jamais un bloc par groupe. _(v11.7.0, light_effects_zones, #223, révision 4 du 2026-11-11 — remplace « Groupe animateur n »)_
- **Test à la vitesse réglée** : un bouton « Tester » à côté de chaque choix d'effet joue l'effet sur sa zone, à la vitesse réglée (page Ambiance seulement, pas dans la fenêtre de manche). L'essai du catalogue est conservé à part : vitesse d'origine ×1, sur la salle. _(v11.7.0, light_effects_zones / effects_catalogue_zones, #223 #299, révision 4 du 2026-11-11)_

## admin_game_award
- Le bouton d'attribution ne porte jamais de compteur et tient sur une ligne ; le compteur « x joueurs · y équipes » / « y équipes » / « Aucune sélection » occupe sa propre ligne. _(v11.4.0, selection_lines, #289, 2026-11-05)_

## tv_rafale_started (composant Wheel)
- Option A « roue circulaire complète » rejetée. Deux présentations : bandeau (défaut) et roue en arc, choisies par manche RAFALE, toujours en bas de l'écran. _(v11.4.0, letter_wheel, #282, 2026-11-05)_
- Même animation pour les deux présentations : pointeur fixe, contenu qui glisse (pas de 0,6 s). _(v11.4.0, #282, 2026-11-05)_
- Pas de ligne A→Z supplémentaire dans l'encart question : le bandeau ou la roue suffit, homogène avec la Roue de la Fortune. _(v11.4.0, #282, 2026-11-05)_
- La roue doit rester lisible après un nombre quelconque de mouvements (position normalisée modulo n). _(v11.4.0, #282, 2026-11-05)_

## admin_question_editor
- Tri alphabétique RAFALE : accents, casse et articles initiaux ignorés ; une lettre à la fois, cyclique A→Z. _(v11.4.0, rafale_alphabetical, #282, 2026-11-05)_

## admin_sounds_manager
- Son de décompte joué au début de chaque chronomètre (global, question RAFALE, carte MEMOTION), rejoué si « en boucle » ; jamais si la question a un média audio pendant le chrono. _(v11.4.0, countdown_loop, #287, 2026-11-05)_
- Commutateur une fois / en boucle réservé au média de question et au son de décompte, jamais aux bruitages. _(v11.4.0, #288, 2026-11-05)_

## ambiance_settings_panel
- Sous-titres de cues livrés après la review LOT-3 (D4), différents de la maquette `global_per_type_tabs` : « Erreur » — _Paire ratée en MEMORY_ (la réponse invalidée en RAFALE sonne désormais « Mauvaise réponse », `rafale-mauvaise`) ; « Fin de lot » — _Le réservoir est épuisé ou le nombre maximal de questions est atteint_ (l'expiration du chrono global reste « Temps écoulé »). La maquette validée n'est pas modifiée ; ces libellés font foi. _(v11.6.0, global_per_type_tabs, #231, commit 59083554, 2026-11-09)_

## admin_category_manager
- La couleur se choisit en cliquant la pastille (palette), jamais par un champ séparé. _(v11.4.0, rename_color_delete, #285, 2026-11-05)_
- L'icône ne se téléverse que sur une catégorie personnalisée ; les intégrées gardent leur emoji et ne sont jamais supprimables. _(v11.4.0, #285, 2026-11-05)_
- Supprimer une catégorie utilisée demande « réaffecter à Sans catégorie » ou « supprimer aussi » ; les points d'historique sont regroupés dans « Sans catégorie » (sauvegarde + confirmation). _(v11.4.0, #285, 2026-11-05)_

## tv_roue_started (composant Wheel, Roue de la Fortune)
- Un seul agencement : équipes en haut, plateau plein écran, roue toujours affichée. La forme de la roue (bandeau ou arc) et l'affichage des lettres proposées sont des réglages de la question, jamais un réglage global. _(v12.0.0, #144 #145, GATE 1.5 itér. 1–5, validée 2026-11-16)_
- Pointeur fixe, contenu qui glisse, position normalisée modulo n : même logique que `tv_rafale_started`. _(v12.0.0, #144, 2026-11-16)_

## admin_game_roue / anim_roue (Roue de la Fortune)
- Bandeau des 7 étapes ; retournement des cases au bouton, jamais automatique. _(v12.0.0, #144, GATE 1.5, 2026-11-16)_
- Étape 6 : un seul bouton « Réponse validée » ; jamais de bouton « réponse fausse ». _(v12.0.0, #144, GATE 1.5, 2026-11-16)_
- Étape 7 : deux boutons « Tour suivant » et « Équipe suivante ». Le libellé « Main suivante » est refusé. _(v12.0.0, #144, GATE 1.5, 2026-11-16)_
- `anim_roue` : pas de texte explicatif dans la zone centrale ; pas de bouton découpé en plusieurs (inadapté au doigt) ; l'animateur dispose des commandes (lecture seule refusée). _(v12.0.0, #144, GATE 1.5, 2026-11-16)_

## admin_settings (réglages de la roue)
- Jamais une liste de cases à saisir : 4 paramètres (maximum, pas, BANQUEROUTE, PERDU), roue générée. _(v12.0.0, #144, GATE 1.5, 2026-11-16)_
- Valeurs toutes différentes ; un pas qui ne divise pas le maximum est corrigé, pas refusé ; PERDU à mi-tour. _(v12.0.0, #144, GATE 1.5, 2026-11-16)_
- Libellés fixés des cases spéciales : « 💸 BANQUE / ROUTE » et « ⏭ TOUR / PERDU ». _(v12.0.0, #144, GATE 1.5, 2026-11-16)_

- **v12.1.0 (#309)** : la carte passe à **5 paramètres** — maximum, pas, BANQUEROUTE, PERDU **et BONUS** (0–4) —, en deux groupes Points / Cases spéciales ; ce sont les **réglages par défaut** des questions ROUE. La règle « 4 paramètres » ci-dessus est remplacée par celle-ci. _(v12.1.0, wheel_bonus, GATE 2 LOT-2, 2026-11-21)_
## vplayer_roue (tablette)
- Plateau sur toute la largeur ; paysage et portrait. _(v12.0.0, #144, GATE 1.5, 2026-11-16)_
- Cagnotte de mon équipe seule, en bas de la tablette. _(v13.1.1, #329, M1 B, 2026-11-29)_
- La tablette suit les zones générales SPEEDY ; textes en unités d'écran, jamais en taille fixe. Propositions refusées : B (TV en miniature, cagnotte en haut) et C (indice entre les badges). Plateau portrait ≈ 22 px accepté (14 colonnes inchangées, « on ne change rien »). _(v13.1.1, #329, M2 A, 2026-11-29)_

## Roue de la Fortune — mécanique (v12.1.0)
- Pas de manche « bonus final », pas de round spécial, pas de lettres offertes (R S T L N E) : #146 et #148 fermées « not planned ». _(v12.1.0, cadrage, 2026-11-21)_
- ~~Case **BONUS** gérée hors système ; arrêt sur BONUS = bandeau « BONUS ! », l'équipe garde la main et rejoue. Nombre de cases par question (compteur 0–4).~~ _(v12.1.0, #308, 2026-11-21 — **remplacé en v12.2.0**, voir ci-dessous)_
- Achat de voyelles : **réglages par question** — moment (avant de tourner / après l'arrêt à la place de la consonne / les deux, défaut « avant ») et nombre « 1 / plusieurs » pour chaque moment. « Une seule voyelle après l'arrêt » imposée par le système : **refusé** (réglable). Voyelle absente = tour perdu. _(v12.1.0, #147, GATE 2 n° 1 et 2, 2026-11-21)_

## Roue de la Fortune — mécanique (v12.2.0)
- Un BONUS est une **marque posée sur une case à points** (le nombre de cases de la roue ne change pas), toujours géré **hors système** par l'animateur (aucun point attribué au BONUS). Arrêt sur BONUS = bandeau « BONUS ! case 800 » puis consonne (ou voyelle après l'arrêt) au montant de la case, **sans relance de la roue**. Nombre de BONUS par question (compteur 0–4), jamais une liste de cases. _(v12.2.0, #316, GATE 2, 2026-11-22)_
- Mode du BONUS : **éphémère** (défaut : une fois tiré, il disparaît de la roue jusqu'à la fin de la manche) ou permanent ; réglage global, personnalisable par question. _(v12.2.0, #317, GATE 2, 2026-11-22)_
- BANQUEROUTE et PERDU gardent leurs positions v12.0 ; **seuls les BONUS s'adaptent** : au hasard à chaque manche, répartis de façon homogène, **jamais voisins d'une case spéciale** ; trop de BONUS = refus à l'enregistrement, réduction au départ. **Refusé** : déplacer BANQUEROUTE / PERDU pour faire de la place (« emplacements réguliers »). **Pas de règle dédiée à la case maximum** (exclue par l'adjacence quand une Banqueroute la touche). _(v12.2.0, #316, GATE 2, 2026-11-22)_
- Espacement : au moins autant de cases à points normales que de cases spéciales. Aperçu de l'éditeur = un tirage + « 🎲 Autre tirage ». _(v12.2.0, #316, GATE 2, 2026-11-22)_

## admin_game_roue / anim_roue (v12.1.0)
- Admin : achat avant de tourner = deuxième bouton à l'étape 1 à côté de « Lancer la roue » ; après l'arrêt = voyelles à l'étape 4 à la place de la consonne, voyelle suivante à l'étape 6. _(v12.1.0, vowels_bonus, GATE 2, 2026-11-21)_
- Animateur : voyelles dans le clavier (rangée sous les consonnes) + bouton « Acheter » ; la rangée des boutons d'étape ne change pas (pas de 9ᵉ bouton). _(v12.1.0, vowels_bonus, GATE 2, 2026-11-21)_

## tv_roue_started (v12.1.0)
- Ligne des lettres = **alphabet complet** (26 lettres : jouées, absentes barrées, restantes grisées ; voyelles distinguées en doré). Annonce BONUS = **bandeau doré en travers du plateau**. _(v12.1.0, vowels_bonus, GATE 2, 2026-11-21)_

## tv_roue_started (v12.2.0) — vaut aussi pour vplayer_roue, anim_roue, admin_game_roue et les aperçus
- Marque BONUS = **case dorée + ruban cadeau (sans texte), logo 🎁 seul** : ni montant, ni texte « BONUS » sur la case ; la valeur s'affiche sur le bandeau plein écran (« BONUS ! case 800 »). L'`aria-label` garde le montant (« 800, BONUS ») : seul l'affichage visuel est limité à 🎁. Refusés : case dorée sans ruban (A), ruban sans dorure (B), pastille et liseré (C), montant ou texte « BONUS » visibles sur la case marquée. _(v12.2.0, bonus_on_value, GATE 2, 2026-11-22)_
- Éphémère consommé : au choix de la lettre, bandeau retiré, la case redevient sa case à points normale — montant et couleur habituelle reviennent — **par un fondu**. Permanent : la marque reste. _(v12.2.0, #317, GATE 2, 2026-11-22)_

## admin_question_editor (Roue, v12.1.0)
- Section Voyelles en cartes (moment, nombre, gain), jamais en liste déroulante ; compteur BONUS avec aperçu de la roue générée. _(v12.1.0, roue_vowels_bonus, GATE 2, 2026-11-21)_
- Choix « Forme de la roue » (bandeau / arc) : **pas de vignettes en 4 couleurs** à côté des libellés (#311, décision utilisateur, retour QUALIF 12.1.0.1 n° 3). La maquette v12.0.0 `admin_question_editor__roue_phrase` ne fait plus foi sur ce point. _(v12.1.0, #311, 2026-11-21)_
- Composition de la roue **champ par champ** : chaque paramètre (maximum, pas, Banqueroute, Perdu, BONUS) est lié au réglage global (🔗, valeur affichée non modifiable) ou délié et personnalisé seul (✏️, point de départ = valeur globale) ; jamais de personnalisation « tout ou rien », jamais de champs vides à remplir. _(v12.1.0, roue_wheel_fields, #309, GATE 2 LOT-2, 2026-11-21)_

## admin_question_editor / admin_settings (Roue, v12.2.0)
- Mode du BONUS = **option du compteur BONUS** (interrupteur « une seule fois par manche », grisé à 0 BONUS) avec 🔗/✏️ ; refusés : 6ᵉ paramètre séparé (A), choix en toutes lettres pleine largeur (C). _(v12.2.0, roue_bonus_mode, GATE 2, 2026-11-22)_

## (toutes maquettes) — exemples exacts
- Un exemple de maquette doit être exact : une consonne « absente » ne figure pas dans la phrase affichée. _(v12.0.0, #145, GATE 1.5, 2026-11-16)_

## admin_game (page Jeu, tous types)
- Chaque nouveau type de question suit l'organisation de la page Jeu des types existants. Colonne gauche : commandes et questions. Centre : chronomètre, aperçu TV, panneau du type (`RouePanel`, `PictoPanel`…). Droite : équipes et attribution. Jamais de mise en page propre à un type. _(v13.0.0, admin_game_picto, GATE 2, 2026-11-23)_

## tv (affichage TV, tous types)
- Structure commune à tous les types : l'indice dans le bandeau haut (`zone-question`), le contenu dans la zone média (`zone-media`), la réponse révélée dans la zone réponse (`zone-answers`). Un nouveau type ne réorganise pas l'écran. _(v13.0.0, tv_picto_started, GATE 2, 2026-11-23)_
- Le chronomètre est le même pour tous les types : composant `Timer` commun (mm:ss et barre de progression), à sa place habituelle (`zone-timer`). Jamais de chronomètre propre à un type. _(v13.0.0, tv_picto_started, GATE 2 révision 5, 2026-11-23)_

## pools (réservoirs de questions et de mots)
- Un réservoir (« pool ») se présente en tableau filtrable, de la même façon pour tous les pools (Rafale, Picto…). Jamais de cartes par catégorie ni de deux panneaux. _(v13.0.0, admin_picto_reservoir, GATE 2, 2026-11-23)_

## admin_backup
- Les réservoirs sont regroupés dans une catégorie « Pools » (Rafale, Picto…), en sauvegarde comme en réinitialisation. _(v13.0.0, admin_backup__pools, GATE 2, 2026-11-23)_

## picto (TV, tablettes, admin, anim)
- Pas de « Trouvé par » ni de points dans la zone réponse ou sur les tablettes : une seule équipe joue la question. La TV montre le mot seul. Le crédit se voit par l'animation de points commune (`TvPointsAward`, #265), avec le montant réellement crédité. L'issue « Trouvé » (sans « par … ») ne reste que sur l'admin et l'anim. _(v13.0.0, LOT-2.3, revue M1, décision utilisateur 2026-11-24)_

## Wheel (bandeau en perspective, TV et tablette)
- Perspective du bandeau pour la Roue de la Fortune (TV et tablette), jamais pour la RAFALE alphabétique, qui reste plate. _(v13.1.1, #330, P1/P2, 2026-11-29)_
