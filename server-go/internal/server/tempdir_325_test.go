package server

import (
	"testing"

	"buzzcontrol/internal/game"
)

// bgTempDir remplace t.TempDir() : les sauvegardes d'arrière-plan du moteur
// (safeGo) écrivent dans le dossier du test. Le Cleanup enregistré APRÈS le
// TempDir s'exécute AVANT son RemoveAll (ordre LIFO) et attend la fin des
// sauvegardes — cause commune des « TempDir RemoveAll cleanup: directory not
// empty » (#325).
func bgTempDir(t testing.TB) string {
	t.Helper()
	dir := t.TempDir()
	t.Cleanup(game.WaitBackgroundSaves)
	return dir
}
