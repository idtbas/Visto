package atelier

import "testing"

// Die Grundierung muss jede Stelle voll und gleichmäßig decken.
func TestGrundierung(t *testing.T) {
	for _, g := range [][2]int{{4, 4}, {20, 13}, {900, 1100}, {1600, 5}, {3, 700}, {37, 2800}} {
		b := make([]float32, g[0]*g[1]*4)
		maleAlle(b, g[0], g[1], grundierung(g[0], g[1], [3]float32{1, 0.2, 0}, 1))
		for i := 0; i < len(b); i += 4 {
			if b[i] != 1 || b[i+1] != 0.2 || b[i+2] != 0 || b[i+3] != 1 {
				t.Fatalf("%v: Lücke bei %d,%d: %v", g, i/4%g[0], i/4/g[0], b[i:i+4])
			}
		}
	}
}
