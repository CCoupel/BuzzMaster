import { getRgbColor } from '../utils/colorUtils'
import { isTeamReady } from '../utils/prepareWaitReason'

/**
 * ParticipatingTeamsSelector — sélecteur d'équipes participantes (PREPARE/READY),
 * extrait du bloc MEMOTION de GamePage (LOT-1 #333). DOM et classes inchangés.
 *
 * Props :
 *  - label : libellé complet (ex. '🃏 MEMOTION · Mode SOLO')
 *  - isSolo : mode SOLO (pas d'ordre ni de retrait ; classe solo-mode)
 *  - teams : équipes avec buzzers (déjà triées)
 *  - selectedNames : noms sélectionnés, dans l'ordre de jeu
 *  - onToggle(name) : ajout/retrait
 *  - waitReasons : motifs d'attente (prepareWaitReasons), un par ligne
 */
export default function ParticipatingTeamsSelector({
  label,
  isSolo,
  teams,
  selectedNames,
  onToggle,
  waitReasons,
}) {
  const selected = teams.filter(t => selectedNames.includes(t.name))
  const available = teams.filter(t => !selectedNames.includes(t.name))
  return (
    <div className={`memory-team-selector ${isSolo ? 'solo-mode' : 'multi-mode'}`}>
      <div className="memory-selector-label">{label}</div>
      {waitReasons && waitReasons.length > 0 && (
        <ul className="wait-reason-list ">
          {waitReasons.map((reason, i) => <li key={i}>{reason}</li>)}
        </ul>
      )}
      <div className="memory-chips-row">
        {selected.map((team, idx) => {
          const teamColor = getRgbColor(team.COLOR)
          return (
            <div
              key={team.name}
              className={`memory-team-chip selected${isSolo ? ' solo-active' : ''}`}
              style={{ backgroundColor: teamColor, '--team-color': teamColor }}
              onClick={!isSolo ? () => onToggle(team.name) : undefined}
              title={!isSolo ? 'Cliquer pour retirer' : undefined}
            >
              {!isSolo && <span className="chip-order">{idx + 1}</span>}
              <span className="chip-name">{team.name}</span>
              {!isSolo && <span className="chip-action">×</span>}
            </div>
          )
        })}
        {selected.length > 0 && available.length > 0 && (
          <span className="memory-chips-divider">|</span>
        )}
        {available.map(team => {
          const teamColor = getRgbColor(team.COLOR)
          // #172/C1 (arbitrage H) — équipe non prête : en retrait, non sélectionnable.
          const notReady = !isTeamReady(team)
          return (
            <div
              key={team.name}
              className={`memory-team-chip available${notReady ? ' not-ready' : ''}`}
              style={{ backgroundColor: teamColor, '--team-color': teamColor }}
              onClick={notReady ? undefined : () => onToggle(team.name)}
              title={notReady ? 'Buzzer(s) non prêt(s)' : 'Cliquer pour ajouter'}
            >
              <span className="chip-name">{team.name}</span>
              {!notReady && <span className="chip-action">+</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
