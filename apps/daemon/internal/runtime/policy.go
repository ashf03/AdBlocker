// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package runtime

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
)

type persistedPolicy struct {
	Paused    bool     `json:"paused"`
	Allowlist []string `json:"allowlist"`
}

func (s *State) LoadPolicy(path string) error {
	raw, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return fmt.Errorf("read policy: %w", err)
	}
	var policy persistedPolicy
	if err := json.Unmarshal(raw, &policy); err != nil {
		return fmt.Errorf("parse policy: %w", err)
	}
	s.SetPaused(policy.Paused)
	s.SetAllowlist(policy.Allowlist)
	return nil
}

func (s *State) SavePolicy(path string) error {
	paused, _, _, allowlist := s.Snapshot()
	raw, err := json.MarshalIndent(persistedPolicy{Paused: paused, Allowlist: allowlist}, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return fmt.Errorf("create policy directory: %w", err)
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, append(raw, '\n'), 0o644); err != nil {
		return fmt.Errorf("write policy: %w", err)
	}
	if err := os.Rename(tmp, path); err != nil {
		return fmt.Errorf("activate policy: %w", err)
	}
	return nil
}
