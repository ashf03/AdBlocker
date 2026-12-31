// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package querylog

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"
)

const (
	MaxEntries = 1000
	MaxBytes   = 1 << 20
	MaxAge     = 7 * 24 * time.Hour
)

type Entry struct {
	Time    int64  `json:"time"`
	Name    string `json:"name"`
	Type    uint16 `json:"type"`
	Blocked bool   `json:"blocked"`
	Reason  string `json:"reason"`
}

type stateFile struct {
	Enabled bool `json:"enabled"`
}

type Log struct {
	mu      sync.Mutex
	dir     string
	enabled bool
	entries []Entry
}

func Open(dataDir string) (*Log, error) {
	log := &Log{dir: dataDir}
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		return nil, fmt.Errorf("create query log directory: %w", err)
	}
	if raw, err := os.ReadFile(log.statePath()); err == nil {
		var state stateFile
		if json.Unmarshal(raw, &state) == nil {
			log.enabled = state.Enabled
		}
	}
	if raw, err := os.ReadFile(log.logPath()); err == nil {
		_ = json.Unmarshal(raw, &log.entries)
	}
	log.pruneLocked(time.Now())
	return log, nil
}

func (l *Log) Enabled() bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.enabled
}

func (l *Log) SetEnabled(enabled bool) error {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.enabled = enabled
	return l.persistLocked()
}

func (l *Log) Append(entry Entry) error {
	l.mu.Lock()
	defer l.mu.Unlock()
	if !l.enabled {
		return nil
	}
	if entry.Time == 0 {
		entry.Time = time.Now().UnixMilli()
	}
	l.entries = append(l.entries, entry)
	l.pruneLocked(time.Now())
	return l.persistLocked()
}

func (l *Log) Entries() []Entry {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.pruneLocked(time.Now())
	out := make([]Entry, len(l.entries))
	copy(out, l.entries)
	return out
}

func (l *Log) Clear() error {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.entries = nil
	return l.persistLocked()
}

func (l *Log) pruneLocked(now time.Time) {
	cutoff := now.Add(-MaxAge).UnixMilli()
	kept := make([]Entry, 0, len(l.entries))
	for _, entry := range l.entries {
		if entry.Time >= cutoff {
			kept = append(kept, entry)
		}
	}
	l.entries = kept
	if len(l.entries) > MaxEntries {
		l.entries = append([]Entry(nil), l.entries[len(l.entries)-MaxEntries:]...)
	}
	for len(l.entries) > 0 {
		raw, err := json.Marshal(l.entries)
		if err != nil || len(raw) <= MaxBytes {
			break
		}
		l.entries = l.entries[1:]
	}
}

func (l *Log) persistLocked() error {
	state, err := json.MarshalIndent(stateFile{Enabled: l.enabled}, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(l.statePath(), append(state, '\n'), 0o644); err != nil {
		return fmt.Errorf("write query log state: %w", err)
	}
	raw, err := json.Marshal(l.entries)
	if err != nil {
		return err
	}
	if err := os.WriteFile(l.logPath(), append(raw, '\n'), 0o644); err != nil {
		return fmt.Errorf("write query log: %w", err)
	}
	return nil
}

func (l *Log) logPath() string {
	return filepath.Join(l.dir, "query-log.json")
}

func (l *Log) statePath() string {
	return filepath.Join(l.dir, "query-log-state.json")
}
