// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package origin

import (
	"bufio"
	"fmt"
	"os"
	"strings"
)

func Caller(args []string) (string, error) {
	if len(args) < 2 || strings.TrimSpace(args[1]) == "" {
		return "", fmt.Errorf("native host was launched without a calling extension origin")
	}
	return strings.TrimSpace(args[1]), nil
}

func Allowed(caller string, allowed []string) bool {
	normalized := normalize(caller)
	if normalized == "" {
		return false
	}
	for _, item := range allowed {
		if normalize(item) == normalized {
			return true
		}
	}
	return false
}

func LoadAllowed(paths []string) ([]string, error) {
	seen := make(map[string]struct{})
	out := make([]string, 0)
	add := func(value string) {
		normalized := normalize(value)
		if normalized == "" {
			return
		}
		if _, ok := seen[normalized]; ok {
			return
		}
		seen[normalized] = struct{}{}
		out = append(out, normalized)
	}
	if value := os.Getenv("ADBLOCK_ALLOWED_ORIGINS"); value != "" {
		for _, item := range strings.Split(value, ",") {
			add(item)
		}
	}
	for _, path := range paths {
		file, err := os.Open(path)
		if err != nil {
			if os.IsNotExist(err) {
				continue
			}
			return nil, fmt.Errorf("read allowed origins: %w", err)
		}
		scanner := bufio.NewScanner(file)
		for scanner.Scan() {
			line := strings.TrimSpace(scanner.Text())
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			add(line)
		}
		err = scanner.Err()
		_ = file.Close()
		if err != nil {
			return nil, fmt.Errorf("read allowed origins: %w", err)
		}
	}
	if len(out) == 0 {
		return nil, fmt.Errorf("no allowed extension origins are configured")
	}
	return out, nil
}

func normalize(value string) string {
	trimmed := strings.TrimSpace(value)
	if trimmed == "" {
		return ""
	}
	if !strings.HasSuffix(trimmed, "/") {
		trimmed += "/"
	}
	return trimmed
}
