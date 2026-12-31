// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package runtime

import "sync"

type State struct {
	mu       sync.Mutex
	paused   bool
	blocked  uint64
	allowed  uint64
	allowset map[string]struct{}
}

func NewState() *State {
	return &State{allowset: make(map[string]struct{})}
}

func (s *State) Snapshot() (paused bool, blocked uint64, allowed uint64, allowlist []string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	allowlist = make([]string, 0, len(s.allowset))
	for host := range s.allowset {
		allowlist = append(allowlist, host)
	}
	return s.paused, s.blocked, s.allowed, allowlist
}

func (s *State) SetPaused(paused bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.paused = paused
}

func (s *State) SetAllowlist(hosts []string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.allowset = make(map[string]struct{}, len(hosts))
	for _, host := range hosts {
		s.allowset[host] = struct{}{}
	}
}
