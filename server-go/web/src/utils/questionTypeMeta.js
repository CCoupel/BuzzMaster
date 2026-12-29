/**
 * questionTypeMeta — table unique des types de question (#183, A-F2).
 *
 * Source unique et faisant autorité pour tout le front — remplace les trois
 * tables locales qui divergaient silencieusement (`QuestionCard.jsx`
 * `TYPE_LABELS`, `AIGenerateModal.jsx` `TYPES`, boutons codés en dur de
 * `QuestionsPage.jsx`). Toute nouvelle propriété d'affichage partagée entre
 * plusieurs composants (icône, libellé, couleur…) se déclare ici, jamais en
 * copie locale — voir `contracts/question-types.md` §10 (test d'exhaustivité).
 *
 * Icônes validées au GATE 2 (issue #166) : ⚡ SPEEDY, 🔠 QCM, 🖊️ ARDOISE,
 * 🃏 MEMORY, 🎞️ MEMOTION. Couleurs reprises de `AIGenerateModal.jsx`
 * (ARDOISE : cohérente avec `.type-btn.ardoise` de `QuestionsPage.css`,
 * #10b981).
 *
 * Ordre = ordre d'affichage (grille éditeur `QuestionsPage.jsx` : ligne 1
 * SPEEDY/QCM/MEMORY, ligne 2 MEMOTION/ARDOISE ; même ordre que le sélecteur
 * `AIGenerateModal.jsx`).
 *
 * `nestable` (#184/B-F4, étendu #187) — miroir JS de
 * `TypeDescriptor.NestableInMotionCard` (registre Go,
 * `internal/game/question_types.go`, contrat §7) : les seuls types qu'une
 * carte MEMOTION peut porter en `TYPE`. SPEEDY et QCM depuis v7.0.0 ; MEMORY
 * rejoint en v7.1.0 (#187). ARDOISE reste **définitivement** non nestable —
 * #186 (« ARDOISE en carte ») a été fermée « not planned » le 2026-08-24
 * (contrat §7.2 : le seul différenciateur d'ARDOISE, la saisie multi-équipe
 * simultanée, disparaît dans une carte qui n'active jamais qu'une équipe).
 * MEMOTION jamais nestable (profondeur d'imbrication plafonnée à 1, contrat
 * §1). Consommé par le sélecteur de type de carte (`QuestionsPage.jsx`) pour
 * filtrer les boutons proposés — pas de registre séparé côté JS, cette table
 * reste la source unique.
 *
 * `defaultPointsRule` (retour QUALIF v9.0.0.4, point C3, réouverture #187
 * cycle 4) — miroir JS de `TypeDescriptor.DefaultPointsRule` (registre Go,
 * contrat question-types.md §6.2) : le barème PAR DÉFAUT d'une carte de ce
 * type quand `POINTS_RULE` est absent. Absent ici = pas de notion de
 * prorata pour ce type (SPEEDY/QCM/ARDOISE/MEMOTION — score tout-ou-rien ou
 * sans objet). `AnimConductPanel.jsx` (`isMemoryStarsProrata`, #187 cycle 4)
 * testait `TYPE === 'MEMORY'` EN DUR — RAFALE devenu nestable (#217) avec le
 * même défaut STARS_PRORATA par défaut (contrat rafale.md §14.4) a
 * reproduit EXACTEMENT le même défaut d'affichage (montant plein au lieu du
 * prorata). Ce champ existe pour qu'un 3e type nestable STARS_PRORATA futur
 * ne le reproduise pas une 3e fois — tester la RÈGLE effective, jamais le
 * type en dur.
 */

export const QUESTION_TYPES = [
  { key: 'SPEEDY', label: 'Speedy', icon: '⚡', color: '#3b7fc4', nestable: true },
  { key: 'QCM', label: 'QCM', icon: '🔠', color: '#8a5cc4', nestable: true },
  { key: 'MEMORY', label: 'Memory', icon: '🃏', color: '#2e9e6d', nestable: true, defaultPointsRule: 'STARS_PRORATA' },
  { key: 'MEMOTION', label: 'Memotion', icon: '🎞️', color: '#c8568f', nestable: false },
  { key: 'ARDOISE', label: 'Ardoise', icon: '🖊️', color: '#10b981', nestable: false },
  // RAFALE (v8.0.0, #16/#107, contrat rafale.md §2.1) — un QuestionType
  // porteur d'une CONFIGURATION de manche (aucun énoncé, les questions
  // viennent du réservoir /admin/rafale, RafalePage.jsx).
  // #217 (milestone v9.0.0) — devient nestable : une mini-manche RAFALE
  // jouable comme carte MEMOTION, mode SOLO forcé (la rotation d'équipes du
  // mode manche classique n'a pas de sens pour une carte, décision
  // utilisateur 217-Q3 — même motif que le refus définitif d'ARDOISE en
  // carte, mais ici SOLO lève le blocage). Reste hors GENERABLE_TYPES
  // ci-dessous (pas de génération IA, décision du 2026-08-28 non rouverte).
  // `defaultPointsRule: 'STARS_PRORATA'` (217-Q4, contrat rafale.md §14.4) —
  // même barème que MEMORY.
  { key: 'RAFALE', label: 'Rafale Speedy', icon: '🌀', color: '#f97316', nestable: true, defaultPointsRule: 'STARS_PRORATA' },
  // ENTRACTE (#214, milestone v9.0.0) — second déclencheur du mécanisme
  // ENTRACTE existant (#119) : une entrée du déroulé qui porte sa propre
  // configuration de pause (titre/sous-titre/image, mêmes réglages que
  // l'entracte global). Ni énoncé/réponse, ni score, ni imbrication en
  // carte MEMOTION (maquette entracte-programme-214.html §04 — "pas une
  // question à score", "pas imbriquable").
  { key: 'ENTRACTE', label: 'Entracte', icon: '⏸️', color: '#6b7280', nestable: false },
  // ROUE (v12.0.0, #145, contrat roue.md §3) — « Roue de la Fortune » : une
  // phrase à deviner sur un plateau (la phrase est saisie dans l'éditeur ROUE,
  // jamais dans le champ Question générique). Ni imbriquable en carte MEMOTION
  // ni générable par IA (voir GENERABLE_TYPES).
  { key: 'ROUE', label: 'Roue', icon: '🎡', color: '#e11d48', nestable: false },
  // PICTO (v13.0.0, #191, contrat picto.md §4) — un mot à dessiner par un joueur
  // et à deviner à l'oral par son équipe ; les mots sont saisis dans la question
  // (PICTO_WORDS). Ni imbriquable en carte MEMOTION ni générable par IA (voir
  // GENERABLE_TYPES : génération des mots reportée en v13.1.0).
  { key: 'PICTO', label: 'Picto', icon: '✏️', color: '#0891b2', nestable: false },
  // RAFALE_PICTO (v13.1.0, #318, picto.md §17) — « Rafale Picto » : un type à part entière de la famille Picto (une équipe
  // fait deviner le plus de mots possible, avec des passes). Ni imbriquable en carte MEMOTION ni générable par IA.
  { key: 'RAFALE_PICTO', label: 'Rafale Picto', icon: '🖍️', color: '#0891b2', nestable: false },
  // INTRUS (v14.0.0, #332, contrat intrus.md §3) — trouver les bonnes propositions sans tomber sur les intrus.
  // Non imbriquable en carte MEMOTION ; pas encore générable par IA (ajouté à GENERABLE_TYPES au LOT-3).
  { key: 'INTRUS', label: 'Intrus', icon: '🕵️', color: '#0f766e', nestable: false },
]

export const QUESTION_TYPE_META = QUESTION_TYPES.reduce((acc, t) => {
  acc[t.key] = t
  return acc
}, {})

/**
 * GENERABLE_TYPES (#196, v7.1.0) — export SÉPARÉ, miroir JS de
 * `generableQuestionTypes` (`internal/server/ai_generator.go`). Consommé
 * **uniquement** par la modale de génération IA (`AIGenerateModal.jsx`) —
 * jamais par l'éditeur de questions, les badges `QuestionCard` ou
 * `PlayerDisplay`, qui restent sur `QUESTION_TYPES` exclusivement.
 *
 * `MEMOTION_PLUS` (affiché « MEMOTION+ », contrat ai-generation.md §3ter)
 * n'est **pas** un `QuestionType` — c'est un pseudo-type qui n'existe que
 * pendant la génération (mélange SPEEDY/QCM au sein d'une manche MEMOTION,
 * choisi carte par carte par le modèle). Une question générée depuis
 * `MEMOTION_PLUS` est persistée avec `TYPE: "MEMOTION"` — la chaîne
 * `MEMOTION_PLUS` n'apparaît **jamais** dans un `question.json`.
 *
 * 🔴 **Ne JAMAIS ajouter `MEMOTION_PLUS` à `QUESTION_TYPES` ci-dessus** :
 * `QUESTION_TYPES` est la table faisant autorité pour les **types réels**
 * depuis #183 — l'y ajouter ferait apparaître un « MEMOTION+ » fantôme dans
 * le sélecteur de type de `QuestionsPage.jsx` et recréerait la divergence de
 * tables que #183 a précisément supprimée.
 *
 * Ordre d'affichage : `MEMOTION_PLUS` est inséré juste après `MEMOTION`
 * (avant `ARDOISE`) — même ordre que l'exemple de payload du contrat
 * (ai-generation.md §3, `distribution`), le pseudo-type étant une variante
 * de génération de `MEMOTION`, pas un type indépendant en fin de liste.
 */
export const GENERABLE_TYPES = (() => {
  // RAFALE (v8.0.0, #16) — génération IA HORS SCOPE pour le réservoir
  // (maquette rafale-v8.html §8 : « Génération IA des questions du
  // réservoir — Hors scope, l'infrastructure existe et pourra être
  // branchée ensuite »). ENTRACTE (#214) — hors génération IA par nature
  // (pas une question, une pause : rien à générer, contrat backend
  // dev-backend-214). Sans ce filtre explicite, l'un ou l'autre fuiterait
  // silencieusement dans AIGenerateModal.jsx dès son ajout à QUESTION_TYPES
  // ci-dessus — exactement le type de divergence que ce fichier existe pour
  // éliminer (#183).
  const generableBase = QUESTION_TYPES.filter(t => t.key !== 'RAFALE' && t.key !== 'ENTRACTE' && t.key !== 'ROUE' && t.key !== 'PICTO' && t.key !== 'RAFALE_PICTO' && t.key !== 'INTRUS')
  const memotionIndex = generableBase.findIndex(t => t.key === 'MEMOTION')
  const withMemotionPlus = [...generableBase]
  withMemotionPlus.splice(memotionIndex + 1, 0, {
    key: 'MEMOTION_PLUS', label: 'MEMOTION+', icon: '🎞️', color: '#c8568f',
  })
  return withMemotionPlus
})()

// Repli explicite pour un type réellement inconnu (chaîne non vide, absente
// du registre ci-dessus) — distinct de SPEEDY à dessein : voir
// `getQuestionTypeMeta` ci-dessous.
const UNKNOWN_TYPE_META = { key: null, label: 'Type inconnu', icon: '❓', color: '#6b7280' }

/**
 * @param {string} [type] - question.TYPE (ou nextQuestion.TYPE, ou MotionCard.TYPE)
 * @returns {{key: string|null, icon: string, label: string, color: string}}
 *
 * - `type` absent/vide ⇒ repli **SPEEDY**, comportement documenté et
 *   volontaire (`contracts/question-types.md` §3 : une carte/question sans
 *   `TYPE` vaut `SPEEDY`).
 * - `type` renseigné mais absent du registre ⇒ **ne retombe plus
 *   silencieusement sur SPEEDY** (#183) : un signalement explicite est loggé
 *   et un objet distinct (`UNKNOWN_TYPE_META`) est renvoyé, détectable par
 *   test — voir `questionTypeMeta.test.js`.
 */
export function getQuestionTypeMeta(type) {
  if (!type) return QUESTION_TYPE_META.SPEEDY
  const meta = QUESTION_TYPE_META[type]
  if (meta) return meta
  console.error(`[questionTypeMeta] Type de question inconnu : "${type}" — aucune entrée dans le registre, pas de repli silencieux sur SPEEDY (#183)`)
  return UNKNOWN_TYPE_META
}
