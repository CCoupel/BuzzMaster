package main

import (
	"encoding/json"

	"buzzcontrol/internal/audio"
	"buzzcontrol/internal/game"
	"buzzcontrol/internal/lighting"
	"buzzcontrol/internal/protocol"
	"buzzcontrol/internal/server"
)

// INTRUS « trouver les bonnes réponses sans tomber sur les intrus » (v14.0.0, #332, contracts/intrus.md §7, §9):
// application-layer wiring of the engine — the three actions, the refusals, the broadcasts, the LED, the ambiance
// and the existing sounds. Kept out of main.go on purpose (like roue.go / picto.go): the closed registries of LED /
// ambiance sites scan main.go.

// sendActionRefused answers ACTION_REFUSED { ACTION, REASON } to the emitter alone (same mechanism as #248 / #253).
func (a *App) sendActionRefused(clientID, action, reason string) {
	server.LogWarn(game.LogComponentApp, "ACTION_REFUSED client=%q action=%q reason=%q", clientID, action, reason)
	if rm, err := protocol.NewMessage(protocol.ActionActionRefused, protocol.ActionRefusedPayload{Action: action, Reason: reason}); err == nil {
		a.wsHub.SendToClient(clientID, rm)
	}
}

// intrusRefusal sends the refusal of an engine error to the emitter alone.
func (a *App) intrusRefusal(clientID, action string, err error) {
	reason := "NOT_STARTED"
	if ie, ok := err.(*game.IntrusError); ok {
		reason = ie.Reason
	}
	a.sendActionRefused(clientID, action, reason)
}

// handleIntrusSetTeams processes INTRUS_SET_TEAMS (admin): choice and order of the participating teams.
func (a *App) handleIntrusSetTeams(msg *protocol.Message) {
	var payload protocol.IntrusSetTeamsPayload
	if err := json.Unmarshal(msg.Msg, &payload); err != nil {
		server.LogError(game.LogComponentApp, "Failed to parse INTRUS_SET_TEAMS: %v", err)
		return
	}
	server.LogInfo(game.LogComponentEngine, "INTRUS_SET_TEAMS: teams=%v", payload.Teams)
	if err := a.engine.SetIntrusParticipatingTeams(payload.Teams); err != nil {
		server.LogError(game.LogComponentEngine, "INTRUS_SET_TEAMS error: %v", err)
		return
	}
	a.broadcastUpdate()
	a.sendLEDSetAllBuzzers()
	a.ambiance().NotifyState()
}

// handleIntrusSelect processes INTRUS_SELECT {ID}: the team that has the hand designates a proposition and the
// verdict falls at once. From a VPlayer the team is the bound player's (msg.ID, set by checkPlayerBinding), never a
// payload value; from the TV preview or the anim it is the team that has the hand. Refusals answer ACTION_REFUSED
// to the emitter alone, state unchanged.
func (a *App) handleIntrusSelect(clientID string, clientType server.ClientType, msg *protocol.Message) {
	var payload protocol.IntrusSelectPayload
	if err := json.Unmarshal(msg.Msg, &payload); err != nil {
		server.LogError(game.LogComponentApp, "Failed to parse INTRUS_SELECT: %v", err)
		return
	}
	byPlayer, team := false, ""
	if clientType == server.ClientTypeVPlayer {
		byPlayer = true
		if b := a.engine.GetBumper(msg.ID); b != nil {
			team = b.Team
		}
	}
	res, err := a.engine.IntrusSelect(payload.ID, byPlayer, team)
	if err != nil {
		a.intrusRefusal(clientID, protocol.ActionIntrusSelect, err)
		return
	}
	server.LogInfo(game.LogComponentEngine, "INTRUS_SELECT: item=%s team=%s verdict=%s pts=%d", res.ItemID, res.Team, res.Result, res.Points)

	// Verdict sound: existing bruitages only (gagne / perdu), before the round's own end if any.
	if res.Result == game.IntrusCardGood {
		a.notifySound(audio.CueGagne)
	} else {
		a.notifySound(audio.CuePerdu)
	}
	if res.Points > 0 && res.Team != "" {
		a.sendLEDSetComet(res.Team)
		a.ambiance().NotifyPulse(lighting.KindScore, []string{res.Team}, res.Points, lighting.ScorePulseDuration)
		a.startScoreFlash(res.Team, res.Points)
		a.broadcastAwardedTeams()
	}
	if res.Ended {
		a.intrusAfterEnd(res.EndReason)
		return
	}
	a.broadcastUpdate()
}

// handleIntrusContinue processes INTRUS_CONTINUE (admin, anim): leaves the verdict face — end of the round, or
// pass of the hand and back to the grid.
func (a *App) handleIntrusContinue(clientID string, msg *protocol.Message) {
	res, err := a.engine.IntrusContinue()
	if err != nil {
		a.intrusRefusal(clientID, protocol.ActionIntrusContinue, err)
		return
	}
	server.LogInfo(game.LogComponentEngine, "INTRUS_CONTINUE: ended=%v reason=%s team=%s", res.Ended, res.EndReason, res.Team)
	if res.Ended {
		a.intrusAfterEnd(res.EndReason)
		return
	}
	a.broadcastUpdate()
	a.ledCtl().IntrusTeams() // the hand may have passed: refreshed at every INTRUS_CONTINUE
	a.ambiance().NotifyState()
}

// intrusAfterEnd runs the application-layer side effects of a round the engine ended by itself (a team completing
// its series, §6.3 / §6.4 end tests, the chronometer): same as STOP then REVEAL — the question sound and the
// countdown sound end, the REVEAL broadcast (LED, ambiance, `reveal` bruitage), the next question may now differ.
// After TIME_UP the `temps-ecoule` of OnTimeUp is enough: REVEAL goes out without the `reveal` bruitage (§5.4).
func (a *App) intrusAfterEnd(reason string) {
	a.questionSound().Stop()
	a.countdownSound().Stop()
	if reason == game.IntrusEndTimeUp {
		data, _ := json.Marshal("")
		a.broadcast(protocol.ActionReveal, data, true,
			server.ClientTypeAdmin, server.ClientTypeTV, server.ClientTypeVPlayer, server.ClientTypeAnim)
		a.ledCtl().Reveal("")
		a.ambiance().NotifyState()
	} else {
		a.broadcastReveal("")
	}
	a.broadcastNextQuestion()
}

// onIntrusTimeUp is called after every OnStateChange(REVEALED): when the INTRUS round was ended by the expiry of
// its chronometer (TIME_UP — no handler of ours is involved), the end effects of intrusAfterEnd still have to
// follow. Every other end reason has its own caller (INTRUS_SELECT / INTRUS_CONTINUE, or the régie's REVEAL).
func (a *App) onIntrusTimeUp() {
	st := a.engine.GetState()
	if st.Question == nil || st.Question.Type != game.QuestionTypeIntrus || st.IntrusEndReason != game.IntrusEndTimeUp {
		return
	}
	a.intrusAfterEnd(game.IntrusEndTimeUp)
}
