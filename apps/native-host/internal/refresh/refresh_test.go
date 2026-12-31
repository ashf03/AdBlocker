// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package refresh

import (
	"os"
	"path/filepath"
	"testing"

	"adblock/packages/control"
)

func TestApplyWritesSubscriptions(t *testing.T) {
	dir := t.TempDir()
	req := control.Request{
		Version: control.APIVersion,
		ID:      "refreshLists",
		Command: control.CommandRefreshList,
		Payload: map[string]any{
			"enabledListIds":     []any{"easylist", "easyprivacy"},
			"updateCadenceHours": 24.0,
		},
	}
	payload, err := Apply(req, dir, "")
	if err != nil {
		t.Fatalf("apply: %v", err)
	}
	if payload["subscriptionsWritten"] != true {
		t.Fatal("expected subscriptions to be recorded")
	}
	raw, err := os.ReadFile(filepath.Join(dir, "subscriptions.json"))
	if err != nil {
		t.Fatalf("read subscriptions: %v", err)
	}
	if string(raw) == "" {
		t.Fatal("expected a subscriptions document")
	}
}
