// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package control

import (
	"encoding/json"
	"fmt"
)

const (
	APIVersion           = 1
	NativeHostName       = "com.adblock.host"
	MaxNativeMessageSize = 1024 * 1024
	DefaultControlSocket = "/var/run/adblock/adblockd.sock"
)

type Request struct {
	Version int            `json:"version"`
	ID      string         `json:"id"`
	Command string         `json:"command"`
	Token   string         `json:"token,omitempty"`
	Payload map[string]any `json:"payload,omitempty"`
}

type Response struct {
	Version int            `json:"version"`
	ID      string         `json:"id"`
	OK      bool           `json:"ok"`
	Error   string         `json:"error,omitempty"`
	Payload map[string]any `json:"payload,omitempty"`
}

const (
	CommandHealth        = "health"
	CommandStats         = "stats"
	CommandPause         = "pause"
	CommandResume        = "resume"
	CommandAllowlist     = "allowlist"
	CommandRefreshList   = "refresh_lists"
	CommandQueryLog      = "query_log"
	CommandSetQueryLog   = "set_query_log"
	CommandClearQueryLog = "clear_query_log"
)

func DecodeRequest(raw []byte) (Request, error) {
	var req Request
	if err := json.Unmarshal(raw, &req); err != nil {
		return Request{}, fmt.Errorf("request is not valid JSON: %w", err)
	}
	if req.Version != APIVersion {
		return Request{}, fmt.Errorf("unsupported API version %d", req.Version)
	}
	if req.ID == "" {
		return Request{}, fmt.Errorf("request id is required")
	}
	switch req.Command {
	case CommandHealth, CommandStats, CommandPause, CommandResume, CommandAllowlist, CommandRefreshList, CommandQueryLog, CommandSetQueryLog, CommandClearQueryLog:
		return req, nil
	default:
		return Request{}, fmt.Errorf("unknown command %q", req.Command)
	}
}

func EncodeResponse(resp Response) ([]byte, error) {
	resp.Version = APIVersion
	return json.Marshal(resp)
}
