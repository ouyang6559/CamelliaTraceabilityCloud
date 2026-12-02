package production

import "testing"

func TestParsePoint(t *testing.T) {
	if p := parsePoint(""); p != nil {
		t.Fatal("empty input must yield nil")
	}
	if p := parsePoint(`{"type":"LineString","coordinates":[[0,0],[1,1]]}`); p != nil {
		t.Fatal("non-Point geometry must yield nil")
	}
	if p := parsePoint(`{"type":"Point","coordinates":[200,28]}`); p != nil {
		t.Fatal("out-of-range point must yield nil")
	}
	p := parsePoint(`{"type":"Point","coordinates":[113.62,28.19]}`)
	if p == nil || p.Lat != 28.19 || p.Lng != 113.62 {
		t.Fatalf("unexpected point: %+v", p)
	}
}
