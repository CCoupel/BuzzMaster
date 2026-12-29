// Package ambiance is the ambiance-lighting layer (#205, contracts/lighting.md):
// the writer lifecycle, the derivation of the live GameState into an Event, the
// scene table, the manual override (#208) with its Flash and SCORE-flicker
// goroutines, and the shutdown extinction. It reaches the application through
// the narrow Host interface. Extracted from cmd/server (#291/#295, LOT-4).
package ambiance

import (
	"context"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"buzzcontrol/internal/colors"
	"buzzcontrol/internal/config"
	"buzzcontrol/internal/game"
	"buzzcontrol/internal/lighting"
	"buzzcontrol/internal/lighting/hue"
	"buzzcontrol/internal/server"
)

// Host is what the ambiance layer needs from the application.
type Host interface {
	Engine() *game.Engine
	// Ctx is the Application-lifetime context (nil in minimal test harnesses).
	Ctx() context.Context
	TeamNameColor(teamName string) [3]int
	// HasCategoryMeta reports whether category colours can be resolved (false
	// in minimal test harnesses without an HTTP server, never in production).
	HasCategoryMeta() bool
	ResolveCategoryMeta(key string) (name, imageURL, color string)
}

// Controller owns the ambiance state (formerly fields of the App) and goroutines.
type Controller struct {
	h Host
	// lightingWriter is the ambiance-lighting writer (#205, contracts/
	// lighting.md), read through a.ambiance(). nil when lighting is not
	// configured: every a.ambiance().Notify*() call is then a no-op, so the 21
	// event sites carry no guard (contract §4.3). Atomic because the first
	// runtime enable (reconfigureAmbiance, HTTP goroutine) sets it while the
	// event sites read it from other goroutines.
	LightingWriter atomic.Pointer[lighting.Writer]
	// ambianceMu serialises setupAmbiance/reconfigureAmbiance: two config
	// updates in flight must never leave hueDriver and the writer's driver
	// pointing at different (or already closed) drivers.
	ambianceMu sync.Mutex
	// hueDriver is the live Hue driver behind a.ambiance() (nil when disabled),
	// read by the /api/lighting/* handlers without I/O (#207).
	hueDriver atomic.Pointer[hue.Driver]
	// lightingModeState is the #208 manual override on the "general" zone
	// (contract lighting.md §10.1): AUTO (zero value, contract §10.1.1 point
	// 5) follows the game; ON/OFF force it indefinitely. Server-owned state,
	// never the browser's, never persisted. See cmd/server/ambiance_override.go.
	lightingModeState atomic.Value // holds Mode
	// lightingFlashOn/-PhaseOn are the Flash bascule (§10.1.2): -On is
	// whether Flash is engaged at all, -PhaseOn is the current blink phase
	// (toggled by runLightingFlash). lightingFlashCancel stops that
	// goroutine; guarded by ambianceMu, reused rather than a fourth mutex.
	LightingFlashOn      atomic.Bool
	LightingFlashPhaseOn atomic.Bool
	lightingFlashCancel  context.CancelFunc
	// flashPhases overrides the blink cadences (zero value = production
	// constants lightingFlash*/scoreFlash*Phase). Per-Controller, set by tests before
	// the blink goroutine starts (#291, Phase A) — never package-level: the
	// Hue pacing floor (250 ms) concerns the REAL driver, untouched here.
	FlashPhases FlashPhaseOverride
	// scoreFlashTeam/-PhaseGold/-Epoch/-Cancel drive the SCORE gold/team-
	// colour flicker (Batch C/C2b, contract lighting.md §2.4/§8.1) —
	// scoreFlashTeam is the team currently flickering ("" = none),
	// scoreFlashPhaseGold the current phase (toggled by runScoreFlash,
	// ambiance_override.go), scoreFlashEpoch guards the flicker's own
	// natural end-of-run against a race with a newer SCORE pulse superseding
	// it, scoreFlashCancel stops the running goroutine when a newer pulse
	// arrives; guarded by ambianceMu, same pattern as lightingFlashCancel.
	scoreFlashTeam      atomic.Value // holds string
	scoreFlashPhaseGold atomic.Bool
	scoreFlashEpoch     atomic.Int64
	scoreFlashCancel    context.CancelFunc

	// Light-effect reader (v11.7.0, #223, effects.go). EffectsClock / EffectsTick are
	// injectable per instance (nil / 0 = production), never package-level.
	EffectsClock   func() time.Time
	EffectsTick    time.Duration
	effectsStarted atomic.Bool
	effectsQuiet   atomic.Bool
	effectFrames   atomic.Pointer[effectFrames]
	effects        effectsState

	// Group test sequence (v11.7.0, #225, grouptest.go). GroupTestStep is injectable per
	// instance (0 = 1 s).
	GroupTestStep time.Duration
	groupTest     groupTestRuntime
	// Effect trial and the public zone's hold (v11.7.0, #223, trial.go / grouptest.go).
	trial  trialRuntime
	public publicHold
}

// New builds a Controller over the given Host.
func New(h Host) *Controller { return &Controller{h: h} }

// ---------------------------------------------------------------------------
// Lifecycle (contract §4.5, §9)
// ---------------------------------------------------------------------------

// ambianceIsConfigured reports whether ambiance lighting is usable
// (contract hue-bridge.md §5.5/§6): the `lighting` section is enabled, a key
// is available (stored or BUZZCONTROL_HUE_API_KEY) and the bridge is known
// by IP or by id. #205 returned false unconditionally; #207 reads config.json.
func (c *Controller) IsConfigured() bool {
	return config.Get().Lighting.Enabled && ambianceCredsPresent()
}

// ambianceCredsPresent reports whether the lighting section carries usable
// credentials (an API key, stored or from the environment, and a bridge IP or
// id), regardless of the `enabled` master switch.
func ambianceCredsPresent() bool {
	lc := config.Get().Lighting
	return lc.EffectiveAPIKeyConfigured() && (strings.TrimSpace(lc.BridgeIP) != "" || strings.TrimSpace(lc.BridgeID) != "")
}

// buildHueDriver builds the Hue driver from the current configuration, or
// returns nil when lighting is not usable. No network I/O (hue.New). An
// invalid configuration is logged once here and treated as "not configured".
func (c *Controller) BuildHueDriver() *hue.Driver {
	return c.BuildHueDriverOpt(true)
}

// buildHueDriverOpt is buildHueDriver with the `lighting.enabled` check
// optional: requireEnabled=false builds a driver from a configured-but-
// switched-off installation, for the single purpose of extinguishing its
// bulbs when the master switch is turned off (#286, contract sound.md §11.4).
func (c *Controller) BuildHueDriverOpt(requireEnabled bool) *hue.Driver {
	lc := config.Get().Lighting
	if requireEnabled && !lc.Enabled {
		return nil
	}
	if !ambianceCredsPresent() {
		return nil
	}
	specs := make([]hue.LightSpec, 0, len(lc.Lights))
	refs := lc.GroupOfLight() // v11.7.0, #225: zone and group number of every grouped bulb
	for _, l := range lc.Lights {
		spec := hue.LightSpec{Name: l.Name, Role: hue.LightRole(l.Role), Team: l.Team}
		if l.Role != string(hue.RoleTeam) {
			if ref, ok := refs[l.Name]; ok {
				spec.Area, spec.Group = areaOfZone(ref.Zone), ref.Num
			}
		}
		specs = append(specs, spec)
	}
	d, err := hue.New(hue.Config{
		BridgeIP: lc.BridgeIP,
		BridgeID: lc.BridgeID,
		APIKey:   lc.EffectiveAPIKey(), // never logged, never echoed
		Lights:   specs,
		Logger: func(format string, args ...any) {
			server.LogInfo(game.LogComponentApp, "Ambiance: "+format, args...)
		},
		// #208/#213 reprise (contract §10.3): "au retour du pont", the room
		// is re-derived and re-applied from the LIVE game state — the
		// existing writer already does exactly that on every NotifyState()
		// (§4.1, never a snapshot to replay), so the reconnection resync
		// reduces to firing this one call. Reads a.ambiance() live (not a
		// captured writer): correct across a reconfigureAmbiance() hot-swap
		// too, since this closure is rebuilt with the new driver each time.
		OnReconnect: func() {
			c.Writer().NotifyState()
		},
	})
	if err != nil {
		server.LogWarn(game.LogComponentApp, "Ambiance: lighting configuration rejected: %v", err)
		return nil
	}
	return d
}

// newAmbianceWriter builds the writer bound to this App's live state and
// scene table. Shared by setupAmbiance (real driver) and by tests
// (lighting.FakeDriver): a.lightingWriter.Store(a.newAmbianceWriter(fake)); go a.ambiance().Start(ctx).
// A Hue driver gets the writer pacing the contract requires for it
// (hue.RecommendedMinInterval, §5.4); other drivers keep the #205 default.
func (c *Controller) NewWriter(drv lighting.Driver) *lighting.Writer {
	cfg := lighting.Config{
		Driver: drv,
		Derive: c.DeriveEvent,
		Scene:  c.Scene,
		OnError: func(err error) {
			server.LogWarn(game.LogComponentApp, "Ambiance: driver error: %v", err)
		},
	}
	if _, isHue := drv.(*hue.Driver); isHue {
		cfg.MinInterval = hue.RecommendedMinInterval
	}
	return lighting.NewWriter(cfg)
}

// ambiance returns the ambiance-lighting writer, nil when lighting is not
// configured (every Notify* on a nil writer is a no-op, contract §4.3). The
// only accessor of a.lightingWriter: an atomic read, safe from any goroutine.
func (c *Controller) Writer() *lighting.Writer {
	return c.LightingWriter.Load()
}

// setupAmbiance is called from (*App).setup(). Not configured ⇒ a.ambiance()
// stays nil, every Notify* on it is a no-op and start() launches nothing
// (contract lighting.md §4.3/§4.5).
func (c *Controller) Setup() {
	c.ambianceMu.Lock()
	defer c.ambianceMu.Unlock()
	d := c.BuildHueDriver()
	if d == nil {
		return
	}
	c.hueDriver.Store(d)
	c.LightingWriter.Store(c.NewWriter(d))
}

// startAmbianceWriter starts the writer goroutine built by setupAmbiance
// (called from (*App).start(), same lifecycle as AckManager — stopped by
// a.cancelCtx() in stop()). Not configured ⇒ a.ambiance() is nil ⇒ this
// launches nothing (contract lighting.md §4.3/§4.5 — not even a goroutine
// that returns at once).
//
// Bugfix (QUALIF v10.0.0.10, round 2, bug 2 — "pont toujours injoignable
// après relance", persisting even with a FRESH association and a truly
// reachable bridge): this architecture is deliberately poll-free — the
// writer only ever contacts the bridge in reaction to a NotifyState()/
// NotifyPulse() from a GAME event (contract §4). reconfigureAmbiance()
// below already calls w.NotifyState() once right after building a writer
// (the config-update/register path), for exactly this reason — but nothing
// equivalent ever ran on the STARTUP path: setupAmbiance() only builds and
// stores the driver+writer, it never kicks them. A server that starts with
// a valid, reachable, PERSISTED association therefore never attempted a
// single real contact until some unrelated game event happened to fire
// one: GET /api/lighting/status does no I/O by design (contract §7), so
// the admin screen kept showing the driver's untouched zero-value status —
// StateUnreachable, reason "not contacted yet" — indistinguishable from a
// genuinely dead bridge. The fix is the same one-line kick reconfigureAmbiance
// already had: NotifyState() is nil-safe and a no-op when lighting is not
// configured (contract §4.3), so it needs no `if` guard, matching every
// other Notify* call site in the registry.
func (c *Controller) StartWriter() {
	w := c.Writer()
	if w != nil {
		go w.Start(c.h.Ctx())
		go c.RunEffects(c.h.Ctx()) // idempotent (effectsStarted) — #223
	}
	w.NotifyState()
}

// reconfigureAmbiance is called from OnConfigUpdate (POST /config.json,
// /api/lighting/register): it rebuilds the driver from the new configuration
// and hot-swaps it into the writer (lighting.Writer.SetDriver), starting the
// writer goroutine on the first runtime enable.
//
// Serialised by ambianceMu: concurrent config updates are applied one after
// the other, so exactly one writer is ever started and hueDriver always names
// the driver the writer holds. The 21 event sites keep reading the writer
// through the atomic a.ambiance() without taking the mutex.
func (c *Controller) Reconfigure() {
	c.ambianceMu.Lock()
	defer c.ambianceMu.Unlock()
	d := c.BuildHueDriver()
	w := c.Writer()
	if w == nil {
		if d == nil {
			c.hueDriver.Store(nil)
			return
		}
		w = c.NewWriter(d)
		c.hueDriver.Store(d)
		c.LightingWriter.Store(w) // first runtime enable: publish, then start
		if c.h.Ctx() != nil {
			go w.Start(c.h.Ctx())
			go c.RunEffects(c.h.Ctx()) // idempotent (effectsStarted) — #223
		}
		w.NotifyState()
		return
	}
	c.hueDriver.Store(d)
	c.effectsQuiet.Store(false)
	// A nil *hue.Driver must become a nil INTERFACE (a typed nil would count
	// as an attached driver and panic on Close).
	var drv lighting.Driver
	if d != nil {
		drv = d
	}
	w.SetDriver(drv) // nil disables; closes the previous driver
	if d != nil && !w.Running() && c.h.Ctx() != nil {
		go w.Start(c.h.Ctx())
	}
	w.NotifyState()
}

// LightingDriver implements server.LightingProvider for the /api/lighting/*
// handlers: the live driver, nil when disabled. Read without I/O.
func (c *Controller) LightingDriver() *hue.Driver {
	return c.hueDriver.Load()
}

// ---------------------------------------------------------------------------
// Derivation from the live state (contract §6.2)
// ---------------------------------------------------------------------------

// deriveAmbianceEvent maps the LIVE GameState to an Event. Runs on the
// writer goroutine at apply time, so it reads ONLY through the engine's
// locked getters — never App maps such as bumperBuzzState, which belong to
// the dispatch goroutine (see App struct comments).
func (c *Controller) DeriveEvent() lighting.Event {
	state := c.h.Engine().GetState()

	// Entracte is a transverse mode, tested BEFORE the phase.
	if state.Entracte {
		return lighting.Event{Kind: lighting.KindEntracte}
	}

	switch state.Phase {
	case game.PhasePrepare, game.PhaseReady:
		return lighting.Event{Kind: lighting.KindReady}

	case game.PhaseCountdown:
		// KindCountdown (v11.0/#227, contract §2.5) is its own genre now —
		// shared vocabulary point with contracts/sound.md — but renders
		// IDENTICALLY to KindReady (ambianceScene below, non-regression
		// requirement). Buzzer LEDs still have no rendering of their own for
		// this phase either (sendLEDSetForBuzzerNormal groups it with
		// STOPPED/PREPARE/READY) — unchanged. A distinct countdown scene
		// belongs to v10.1 (#212).
		return lighting.Event{Kind: lighting.KindCountdown}

	case game.PhaseStarted:
		if team := ActiveTeam(state); team != "" {
			return lighting.Event{Kind: lighting.KindTeamTurn, Teams: []string{team}}
		}
		return lighting.Event{Kind: lighting.KindRunning}

	case game.PhasePaused:
		if team := c.buzzTeam(); team != "" {
			return lighting.Event{Kind: lighting.KindBuzz, Teams: []string{team}}
		}
		return lighting.Event{Kind: lighting.KindPauseAll}

	case game.PhaseRevealed:
		return lighting.Event{Kind: lighting.KindReveal, Teams: c.CorrectTeams(state)}
	}
	// STOPPED, NEW_GAME, ENROLL and anything else: no game in progress.
	return lighting.Event{Kind: lighting.KindIdle}
}

// ambianceActiveTeam returns the team whose turn it is in the multi-team
// question types, "" otherwise.
func ActiveTeam(state game.GameState) string {
	if state.Question == nil {
		return ""
	}
	switch state.Question.Type {
	case game.QuestionTypeMemory:
		return state.MemoryCurrentTeam
	case game.QuestionTypeMemotion:
		return state.MotionCurrentTeam
	case game.QuestionTypeRafale:
		return state.RafaleCurrentTeam
	case game.QuestionTypeRoue:
		return state.RoueCurrentTeam // v12.0.0, #144: the team that has the hand
	case game.QuestionTypePicto, game.QuestionTypeRafalePicto:
		return state.PictoTeam // v13.0.0, #194: the team that draws
	case game.QuestionTypeIntrus:
		return state.IntrusCurrentTeam // v14.0.0, #332: the team that has the hand
	}
	return ""
}

// ambianceBuzzTeam identifies the team whose buzz caused the PAUSE: the
// bumper with the most recent press time in the round (Bumper.Time, reset
// on READY). "" when nobody buzzed (admin PAUSE_ALL).
func (c *Controller) buzzTeam() string {
	tb := c.h.Engine().GetTeamsAndBumpersSnapshot()
	var latest int64
	team := ""
	for _, b := range tb.Bumpers {
		if b == nil || b.Time <= 0 {
			continue
		}
		if b.Time > latest {
			latest = b.Time
			team = b.Team
		}
	}
	return team
}

// ambianceCorrectTeams lists, for a QCM, the teams whose buzzed bumpers gave
// the correct answer — ordered by press time (first = principal), no
// duplicates. Empty for other question types or when nobody was right.
func (c *Controller) CorrectTeams(state game.GameState) []string {
	if state.Question == nil || state.Question.Type != game.QuestionTypeQCM || state.Question.QCMCorrect == "" {
		return nil
	}
	tb := c.h.Engine().GetTeamsAndBumpersSnapshot()
	type hit struct {
		team string
		at   int64
	}
	var hits []hit
	for _, b := range tb.Bumpers {
		if b == nil || b.Time <= 0 || b.Team == "" {
			continue
		}
		if string(b.AnsweredColor) == state.Question.QCMCorrect { // #255: answered, not assigned
			hits = append(hits, hit{b.Team, b.Time})
		}
	}
	sort.Slice(hits, func(i, j int) bool { return hits[i].at < hits[j].at })
	var teams []string
	seen := map[string]bool{}
	for _, h := range hits {
		if !seen[h.team] {
			seen[h.team] = true
			teams = append(teams, h.team)
		}
	}
	return teams
}

// ---------------------------------------------------------------------------
// Scene table v1 (contract §8) — hard-wired for #205, editable in v10.1 (#210)
// ---------------------------------------------------------------------------

// ambianceSceneDef is one row of the scene table: colour + intensity.
// UseTeamColor means "the colour is the concerned team's palette colour"
// (SCORE only, as of the 2026-09-08 theme revision below); UseThemeColor
// means "the colour is the current question's category theme, white if
// none" (ambianceThemeColor, below) — the two are mutually exclusive across
// the table, never combined on the same row.
type ambianceSceneDef struct {
	Color         [3]int
	Intensity     int
	UseTeamColor  bool
	UseThemeColor bool
}

var (
	WarmWhite = [3]int{255, 214, 170}
	// ambianceScoreGold is C2b's transient colour (contract §8.1): a
	// credited team's own light alternates with it during a SCORE pulse.
	// Not a second team palette — see ambianceScene's own doc comment for
	// why this is the one documented exception to C1a "never another
	// colour than the team's own".
	ScoreGold = [3]int{255, 190, 0}

	// Revision 2026-09-08 (planner-v10-general-theme-toggle-20260908-
	// 114420.md §1.3, validated AND EXTENDED by the user — REVEAL and
	// PAUSE_ALL included too, against the planner's own recommendation to
	// leave them as fixed information colours): "general" now shows the
	// CURRENT QUESTION's category theme (ambianceThemeColor, white if none)
	// everywhere a question is relevant, replacing the neutral blue of
	// RUNNING, the amber of PAUSE_ALL, the green/red of REVEAL, and the
	// team colour of TEAM_TURN/BUZZ (redundant since C1a: a team's own
	// identity is now carried permanently by its own bulb). Only IDLE (no
	// question at all — plain white, brighter than before: 200 not the old
	// warm-white 120) and ENTRACTE (deliberate divergence, unchanged) stay
	// outside this rule. SCORE is untouched — it is a pulse, not a phase of
	// this table, and stays the credited team's own colour (§2.5).
	SceneIdle             = ambianceSceneDef{Color: [3]int{255, 255, 255}, Intensity: 200} // no question at all: plain white
	SceneReady            = ambianceSceneDef{UseThemeColor: true, Intensity: 200}          // question designated: announce its theme before it starts
	SceneRunning          = ambianceSceneDef{UseThemeColor: true, Intensity: 200}          // ⭐ the case that motivated this revision
	ambianceSceneBuzz     = ambianceSceneDef{UseThemeColor: true, Intensity: 255}
	ambianceScenePauseAll = ambianceSceneDef{UseThemeColor: true, Intensity: 120}
	ambianceSceneReveal   = ambianceSceneDef{UseThemeColor: true, Intensity: 255} // good/bad no longer distinguished by 'general' — user's explicit extension
	SceneTeamTurn         = ambianceSceneDef{UseThemeColor: true, Intensity: 200}
	ambianceSceneScore    = ambianceSceneDef{UseTeamColor: true, Intensity: 255} // unchanged — room-side COMET, same duration, credited team's colour
	ambianceSceneEntracte = ambianceSceneDef{Color: WarmWhite, Intensity: 100}   // unchanged — buzzers go dark, the room stays lit
)

// ambianceSceneFor picks the table row for an event.
func SceneFor(ev lighting.Event) ambianceSceneDef {
	switch ev.Kind {
	case lighting.KindReady:
		return SceneReady
	case lighting.KindCountdown:
		// v11.0/#227, contract lighting.md §2.5 — non-regression requirement:
		// the SAME value as KindReady, not merely an equal-looking literal,
		// so no future edit to one can silently desynchronise the other.
		return SceneReady
	case lighting.KindRunning:
		return SceneRunning
	case lighting.KindBuzz:
		return ambianceSceneBuzz
	case lighting.KindPauseAll:
		return ambianceScenePauseAll
	case lighting.KindReveal:
		return ambianceSceneReveal
	case lighting.KindTeamTurn:
		return SceneTeamTurn
	case lighting.KindScore:
		return ambianceSceneScore
	case lighting.KindEntracte:
		return ambianceSceneEntracte
	case lighting.KindTimeUp:
		// v11.0/#227, contract lighting.md §2.5 — no new visual effect is
		// requested: by the time this pulse applies the game has already
		// moved to STOPPED, which would derive KindIdle anyway. Same value,
		// not a coincidental duplicate — see ambianceSceneFor's KindCountdown
		// case just above for the identical reasoning.
		return SceneIdle
	}
	return SceneIdle
}

// ---------------------------------------------------------------------------
// The chrono pulse is the native `pulsation` effect (assets/effects/pulsation.yaml),
// played by the effect reader (effects.go) since v11.7.0, #223: same colours, same
// 255 / 128 / 77 intensities, same 1 s cycle, instant switch (fade 0) — proved by
// pulsation_identity_test.go against a frozen copy of the v11.6.0 code.
// ---------------------------------------------------------------------------

// ambianceTeamZoneDimsWhenUndistinguished reports whether ev's Kind is one
// of the three "active game" phases (STARTED/PAUSED/REVEALED, transposed
// literally from the buzzer's own sendLEDSetForBuzzerNormal switch) in which
// a team not distinguished by the event is attenuated. Every other Kind — no
// game in progress, PREPARE/READY/COUNTDOWN, and the transverse ENTRACTE
// mode, none of them named in that switch — renders every team light at
// full intensity, exactly like a buzzer outside active play (Batch C/C1a,
// planner-v10-teamcolor-changes-20260908-092100.md §1.3).
//
//	STOPPED, PREPARE, READY, COUNTDOWN     -> full, always        (KindIdle, KindReady, KindCountdown)
//	STARTED  (no active turn / active turn) -> full if distinguished, else dim (KindRunning, KindTeamTurn)
//	PAUSED   (admin / a buzz)               -> full if distinguished, else dim (KindPauseAll, KindBuzz)
//	REVEALED                                -> full if distinguished, else dim (KindReveal)
//	SCORE (pulse, not a phase of its own)   -> same rule for every OTHER team; the CREDITED team is
//	                                            governed separately by the C2b flicker, always full (KindScore)
//	ENTRACTE (transverse, no phase table row) -> full, always     (KindEntracte)
//	TIME_UP (pulse, v11.0/#227)              -> full, always — renders like KindIdle (KindTimeUp)
func ambianceTeamZoneDimsWhenUndistinguished(kind lighting.EventKind) bool {
	switch kind {
	case lighting.KindRunning, lighting.KindTeamTurn, lighting.KindBuzz, lighting.KindPauseAll, lighting.KindReveal, lighting.KindScore:
		return true
	}
	return false
}

// currentScoreFlashTeam is the team currently flickering gold/team-colour
// (C2b, ambiance_override.go's startScoreFlash/runScoreFlash), "" when no
// SCORE flicker is in flight. Safe on the zero atomic.Value (nil -> "").
func (c *Controller) CurrentScoreFlashTeam() string {
	v, _ := c.scoreFlashTeam.Load().(string)
	return v
}

// ambianceScene renders an Event into the "general" zone (#205) plus one
// zone per team CURRENTLY ON THE BOARD (#213, extended by Batch A/P1 below,
// then made unconditional by Batch C/C1a below that). Team colours go
// through the SAME palette as the buzzers (teamNameToRGB): never a second
// palette (contract §8, hue-bridge.md §9) — with exactly one transient
// exception, C2b's gold SCORE flicker, documented at the bottom of this
// comment.
//
// The "general" zone's own colour/intensity is computed exactly as before
// #213 (unaffected by the per-team zones added below): for a
// UseTeamColor scene (BUZZ/TEAM_TURN/SCORE) it already carries the
// PRINCIPAL team's colour (ev.Teams[0]) — this is what makes the
// degradation rules of hue-bridge.md §5.7 fall out for free, with no
// special-casing here:
//   - a team with no dedicated light never repaints "general" (its own zone
//     is simply never picked up by any light — hue-bridge.md §5.2's
//     zoneFor, a non-event, not an error);
//   - no team-role light configured at all ⇒ every light is "general" ⇒
//     the room alone carries the active team's colour, exactly the
//     pre-#213 behaviour (lighting.md §6.3).
//
// Bugfix (Batch A/P1, planner diagnostic
// _work/reports/planner-v10-groups-teamcolor-20260907-173831.md §Problème
// 1): a team's OWN dedicated zone used to be emitted only for the teams
// NAMED BY THE EVENT (ev.Teams) — populated for just 4 of the 9 Kinds
// (BUZZ/TEAM_TURN/REVEAL/SCORE). For the other 5 (IDLE/READY/RUNNING/
// PAUSE_ALL/ENTRACTE), ev.Teams is empty, so a team's own light fell back
// to "general" (hue-bridge.md §5.2's zoneFor, correctly applied — the BUG
// was upstream, in what "the event names" was mistaken for) and showed the
// ROOM's colour instead of the team's own — e.g. blue all through RUNNING,
// most of a round. hue-bridge.md §5.2 says "l'équipe n'est pas nommée dans
// l'ÉTAT COURANT" — the LIVE GAME STATE (the board), not the event that
// happens to be firing right now.
//
// Fix, transposing the buzzer's own model (sendLEDSetForBuzzerNormal,
// main.go: rgb computed ONCE outside the phase switch, only intensity/
// effect vary) to the room: a team's ampoule ALWAYS shows its own colour,
// for every team on the current board (a.engine's live team roster) — never
// the scene's fixed colour, never modified by state. Only the INTENSITY
// varies (ambianceTeamZoneDimsWhenUndistinguished, above).
//
// Batch C/C1a (planner-v10-teamcolor-changes-20260908-092100.md §1): the
// "no game in progress ⇒ no team zones at all, falls back to general"
// carve-out above is GONE — a team's own light is now emitted for EVERY
// event Kind, KindIdle included, and correspondingly is now ALWAYS at full
// intensity there (ambianceTeamZoneDimsWhenUndistinguished(KindIdle) is
// false). A team's own light therefore never again falls back to "general"
// — with exactly two documented exceptions elsewhere in the codebase, never
// here: an orphaned team assignment (the light's team absent from
// tb.Teams below — §1.7, a config inconsistency, not a game state, so
// simply falls out of this loop with no entry to append) and the shutdown
// extinction of contract §10.4 (ambiance_override.go's
// shutdownExtinguishHueLighting, untouched — it already forces every zone,
// general AND team, to Intensity 0 directly, never through this function).
// This also means #208's ON/AUTO/OFF selector and Flash NEVER reach a
// team's own light, in game or out — lightingOverrideGeneral below is
// applied to the "general" zone only, same as always.
//
// Batch C/C2b (same report, §2): a SCORE pulse's CREDITED team (the single
// entry of ev.Teams for KindScore) alternates between its own colour and
// ambianceScoreGold — the flicker's phase and which team is flickering are
// read from currentScoreFlashTeam()/a.scoreFlashPhaseGold, both owned by
// ambiance_override.go's startScoreFlash/runScoreFlash (started alongside
// every NotifyPulse(KindScore, ...) call in main.go). This is NOT a
// violation of "a team's ampoule always shows its own colour": the gold is
// TRANSIENT, triggered by THIS team's OWN score, alternates WITH its own
// colour and returns to it — celebrating the team's identity, never
// replacing it with another team's or the room's. It is the only exception
// to that rule besides §10.4's shutdown extinction.
func (c *Controller) Scene(ev lighting.Event) lighting.State {
	color, intensity := c.baseSceneColor(ev)
	transitionMs := 0
	// #208 (contract §10.1): the manual ON/AUTO/OFF selector and Flash act
	// ONLY on this "general" zone, applied last so they always win over the
	// auto-derived scene — team zones below are never touched (Batch C/C1a:
	// they never fall back to "general" in the first place, so this was
	// already implied, now it is unconditionally true).
	color, intensity = c.OverrideGeneral(color, intensity)
	zones := []lighting.ZoneState{{
		Zone:         lighting.ZoneGeneral,
		Color:        color,
		Intensity:    intensity,
		TransitionMs: transitionMs,
	}}
	zones = c.applyEffectFrames(ev, zones)              // v11.7.0 (#223): the room effect frame, when one is live
	seen := map[string]bool{lighting.ZoneGeneral: true} // defensive: a team literally named "general" must never shadow it
	distinguished := make(map[string]bool, len(ev.Teams))
	for _, team := range ev.Teams {
		if team != "" {
			distinguished[team] = true
		}
	}
	dims := ambianceTeamZoneDimsWhenUndistinguished(ev.Kind)
	flashTeam := ""
	if ev.Kind == lighting.KindScore {
		flashTeam = c.CurrentScoreFlashTeam()
	}
	tb := c.h.Engine().GetTeamsAndBumpersSnapshot()
	for teamName := range tb.Teams {
		if teamName == "" || seen[teamName] {
			continue
		}
		seen[teamName] = true
		rgb := c.h.TeamNameColor(teamName)
		teamIntensity := 255 // full — the room-side equivalent of the buzzer's own SOLID/BLINK at 255
		if dims && !distinguished[teamName] {
			teamIntensity = colors.DimIntensityFor(rgb)
		}
		if teamName == flashTeam && c.scoreFlashPhaseGold.Load() {
			rgb = ScoreGold // C2b — transient, see this function's own doc comment
		}
		zones = append(zones, lighting.ZoneState{
			Zone:      teamName,
			Color:     rgb,
			Intensity: teamIntensity,
		})
	}
	// v11.7.0 (#225, light-effects.md §2.5, revision 4): the animateur zone shows a fixed
	// white whatever the game does — emitted AFTER the override above, which never touches
	// it (ON / OFF / Flash act on the room only) — unless its own effect is live (effects.go).
	// The public zone gets NO entry unless an effect, a held POST or a test drives it: the
	// server never writes those bulbs on its own. Only the master switch and the shutdown
	// extinction turn the zones off.
	zones = c.zoneEntries(ev, zones)
	zones = c.applyGroupTest(zones) // #225 §2.4: the test sequence of one group, over everything else
	return lighting.State{Zones: zones}
}

// areaOfZone maps a config zone name to the writer's Area.
func areaOfZone(zone string) lighting.Area {
	switch zone {
	case config.ZoneAnimateur:
		return lighting.AreaHost
	case config.ZonePublic:
		return lighting.AreaPublic
	}
	return lighting.AreaAmbiance
}

// baseSceneColor is the colour and intensity of the ordinary scene of ev (before the
// chrono pulse and the override) — also the "scene" colour handed to the effects.
func (c *Controller) baseSceneColor(ev lighting.Event) ([3]int, int) {
	def := SceneFor(ev)
	color := def.Color
	switch {
	case def.UseTeamColor:
		team := ""
		if len(ev.Teams) > 0 {
			team = ev.Teams[0]
		}
		color = c.h.TeamNameColor(team)
	case def.UseThemeColor:
		color = c.ThemeColor()
	}
	return color, def.Intensity
}

// ambianceThemeColor resolves the CURRENT question's category theme colour
// (2026-09-08 revision, contract §8.1) — read live at render time, like
// every other derivation in this file, never memoised. Resolution order:
//  1. a drawn RAFALE question's OWN category (state.RafaleCurrentQuestion —
//     "the theme follows each question drawn", livelier than the round's
//     multi-category list, #216);
//  2. else the host question's own category (state.Question.Category,
//     including a MEMOTION host question);
//  3. empty/unknown/custom-category colour, or no question at all ⇒ white.
//
// Reuses ResolveCategoryMeta (internal/server, already called 4× elsewhere
// in main.go) rather than a second category→colour table — these are UI
// accent colours repurposed as light colours (contract's own documented
// caveat: calibrated for a screen, not a room; hex values taken as-is for
// this revision, not passed through colors.NearestPaletteColorByHue).
func (c *Controller) ThemeColor() [3]int {
	white := [3]int{255, 255, 255}
	if !c.h.HasCategoryMeta() { // defensive: nil in some minimal test harnesses, never in production (setup() before any scene is ever rendered)
		return white
	}
	state := c.h.Engine().GetState()
	category := ""
	switch {
	case state.Question != nil && state.Question.Type == game.QuestionTypeRafale && state.RafaleCurrentQuestion.ID != "":
		category = state.RafaleCurrentQuestion.Category
	case state.Question != nil:
		category = string(state.Question.Category)
	}
	if category == "" {
		return white
	}
	_, _, hex := c.h.ResolveCategoryMeta(category)
	rgb, ok := colors.HexToRGB(hex)
	if !ok {
		return white
	}
	return rgb
}
