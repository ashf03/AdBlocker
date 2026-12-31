// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package auth

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

func TokenPath(dataDir string) string {
	return filepath.Join(dataDir, "control.token")
}

func LoadOrCreate(dataDir string) (string, error) {
	path := TokenPath(dataDir)
	if raw, err := os.ReadFile(path); err == nil {
		token := strings.TrimSpace(string(raw))
		if token != "" {
			return token, nil
		}
	} else if !os.IsNotExist(err) {
		return "", fmt.Errorf("read control token: %w", err)
	}
	buf := make([]byte, 32)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("create control token: %w", err)
	}
	token := hex.EncodeToString(buf)
	if err := os.MkdirAll(dataDir, 0o755); err != nil {
		return "", fmt.Errorf("create token directory: %w", err)
	}
	if err := os.WriteFile(path, []byte(token+"\n"), 0o644); err != nil {
		return "", fmt.Errorf("write control token: %w", err)
	}
	return token, nil
}

func Load(dataDir string) (string, error) {
	raw, err := os.ReadFile(TokenPath(dataDir))
	if err != nil {
		return "", fmt.Errorf("read control token: %w", err)
	}
	token := strings.TrimSpace(string(raw))
	if token == "" {
		return "", fmt.Errorf("control token is empty")
	}
	return token, nil
}

func Matches(expected, provided string) bool {
	if expected == "" || provided == "" {
		return false
	}
	if len(expected) != len(provided) {
		return false
	}
	var diff byte
	for i := 0; i < len(expected); i++ {
		diff |= expected[i] ^ provided[i]
	}
	return diff == 0
}
