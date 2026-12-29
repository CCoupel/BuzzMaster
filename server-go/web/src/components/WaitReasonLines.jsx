// #172/C2 (v11.1.0.6, retour QUALIF #219/#236/#237) — un motif de blocage
// PREPARE par ligne (prepareWaitReasons.js peut en renvoyer plusieurs à la
// fois : buzzers, participants, son). Partagé par GamePage et
// ParticipatingTeamsSelector. `className` porte le style propre à l'appelant
// (ex. `start-wait-reason`), `.wait-reason-list` (GamePage.css) le défaut.
export default function WaitReasonLines({ reasons, className = '' }) {
  if (!reasons || reasons.length === 0) return null
  return (
    <ul className={`wait-reason-list ${className}`}>
      {reasons.map((reason, i) => <li key={i}>{reason}</li>)}
    </ul>
  )
}
