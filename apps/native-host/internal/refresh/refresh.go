// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package refresh

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"adblock/packages/control"
)

type subscriptions struct {
	EnabledListIds     []string `json:"enabledListIds"`
	UpdateCadenceHours int      `json:"updateCadenceHours,omitempty"`
}

func Apply(req control.Request, dataDir string, updater string) (map[string]any, error) {
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		return nil, fmt.Errorf("create data directory: %w", err)
	}
	if req.Payload != nil {
		if err := writeSubscriptions(filepath.Join(dataDir, "subscriptions.json"), req.Payload); err != nil {
			return nil, err
		}
	}
	payload := map[string]any{"subscriptionsWritten": req.Payload != nil}
	if updater == "" {
		return payload, nil
	}
	ctx, cancel := context.WithTimeout(context.Background(), UpdaterTimeout())
	defer cancel()
	cmd := exec.CommandContext(ctx, updater)
	cmd.Env = append(os.Environ(), "ADBLOCK_DATA_DIR="+dataDir)
	output, err := cmd.CombinedOutput()
	if err != nil {
		return nil, fmt.Errorf("list update failed: %w: %s", err, string(output))
	}
	payload["updated"] = true
	if generatedAt := readGeneratedAt(dataDir); generatedAt != "" {
		payload["generatedAt"] = generatedAt
	}
	return payload, nil
}

func writeSubscriptions(path string, payload map[string]any) error {
	record := subscriptions{EnabledListIds: stringSlice(payload["enabledListIds"])}
	if hours, ok := payload["updateCadenceHours"].(float64); ok {
		record.UpdateCadenceHours = int(hours)
	}
	raw, err := json.MarshalIndent(record, "", "  ")
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, append(raw, '\n'), 0o644); err != nil {
		return fmt.Errorf("write subscriptions: %w", err)
	}
	if err := os.Rename(tmp, path); err != nil {
		return fmt.Errorf("activate subscriptions: %w", err)
	}
	return nil
}

func readGeneratedAt(dataDir string) string {
	raw, err := os.ReadFile(filepath.Join(dataDir, "generated-at.txt"))
	if err != nil {
		return ""
	}
	return string(bytesTrim(raw))
}

func bytesTrim(raw []byte) []byte {
	for len(raw) > 0 && (raw[len(raw)-1] == '\n' || raw[len(raw)-1] == '\r' || raw[len(raw)-1] == ' ') {
		raw = raw[:len(raw)-1]
	}
	return raw
}

func stringSlice(value any) []string {
	raw, ok := value.([]any)
	if !ok {
		return []string{}
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		if id, ok := item.(string); ok && id != "" {
			out = append(out, id)
		}
	}
	return out
}

func UpdaterTimeout() time.Duration {
	return 10 * time.Minute
}
