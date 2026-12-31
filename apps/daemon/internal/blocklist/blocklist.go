// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package blocklist

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"sync"
)

type hostnameRule struct {
	Hostname    string `json:"hostname"`
	Wildcard    bool   `json:"wildcard"`
	IsException bool   `json:"isException"`
	Cname       bool   `json:"cname"`
}

type hostnameDocument struct {
	Version   int            `json:"version"`
	Hostnames []hostnameRule `json:"hostnames"`
}

type List struct {
	mu         sync.RWMutex
	blocked    map[string]struct{}
	exceptions map[string]struct{}
	wildcards  []string
	cnames     map[string]struct{}
}

func New() *List {
	return &List{
		blocked:    make(map[string]struct{}),
		exceptions: make(map[string]struct{}),
		cnames:     make(map[string]struct{}),
	}
}

func (l *List) Load(path string) error {
	raw, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			l.Replace(nil)
			return nil
		}
		return fmt.Errorf("read hostname artifact: %w", err)
	}
	var doc hostnameDocument
	if err := json.Unmarshal(raw, &doc); err != nil {
		return fmt.Errorf("parse hostname artifact: %w", err)
	}
	l.Replace(doc.Hostnames)
	return nil
}

func (l *List) Replace(rules []hostnameRule) {
	blocked := make(map[string]struct{})
	exceptions := make(map[string]struct{})
	cnames := make(map[string]struct{})
	wildcards := make([]string, 0)
	for _, rule := range rules {
		host := strings.ToLower(strings.TrimSuffix(rule.Hostname, "."))
		if host == "" {
			continue
		}
		if rule.Cname {
			cnames[host] = struct{}{}
		}
		if rule.IsException {
			exceptions[host] = struct{}{}
			continue
		}
		blocked[host] = struct{}{}
		if rule.Wildcard {
			wildcards = append(wildcards, host)
		}
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	l.blocked = blocked
	l.exceptions = exceptions
	l.wildcards = wildcards
	l.cnames = cnames
}

func (l *List) CnameTargets() []string {
	l.mu.RLock()
	defer l.mu.RUnlock()
	out := make([]string, 0, len(l.cnames))
	for host := range l.cnames {
		out = append(out, host)
	}
	return out
}

func (l *List) Blocked(hostname string, paused bool, allowlist map[string]struct{}) bool {
	if paused {
		return false
	}
	host := strings.ToLower(strings.TrimSuffix(hostname, "."))
	if host == "" {
		return false
	}
	if hostAllowed(host, allowlist) {
		return false
	}
	l.mu.RLock()
	defer l.mu.RUnlock()
	if _, ok := l.exceptions[host]; ok {
		return false
	}
	if _, ok := l.blocked[host]; ok {
		return true
	}
	for _, suffix := range l.wildcards {
		if host == suffix || strings.HasSuffix(host, "."+suffix) {
			return true
		}
	}
	return false
}

func hostAllowed(host string, allowlist map[string]struct{}) bool {
	if _, ok := allowlist[host]; ok {
		return true
	}
	for suffix := range allowlist {
		if suffix != "" && strings.HasSuffix(host, "."+suffix) {
			return true
		}
	}
	return false
}
