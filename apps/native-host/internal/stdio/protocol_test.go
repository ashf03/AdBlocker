// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package stdio

import (
	"bytes"
	"testing"
)

func TestRoundTripNativeMessage(t *testing.T) {
	var buf bytes.Buffer
	if err := WriteMessage(&buf, []byte(`{"ok":true}`)); err != nil {
		t.Fatalf("write: %v", err)
	}
	got, err := ReadMessage(&buf)
	if err != nil {
		t.Fatalf("read: %v", err)
	}
	if string(got) != `{"ok":true}` {
		t.Fatalf("unexpected payload %s", got)
	}
}
