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
	default:
		return Request{}, fmt.Errorf("unknown command %q", req.Command)
	}
	if err := validatePayload(req); err != nil {
		return Request{}, err
	}
	return req, nil
}

func DecodeResponse(raw []byte) (Response, error) {
	var resp Response
	if err := json.Unmarshal(raw, &resp); err != nil {
		return Response{}, fmt.Errorf("response is not valid JSON: %w", err)
	}
	if resp.Version != APIVersion {
		return Response{}, fmt.Errorf("unsupported API version %d", resp.Version)
	}
	if resp.ID == "" {
		return Response{}, fmt.Errorf("response id is required")
	}
	return resp, nil
}

func EncodeResponse(resp Response) ([]byte, error) {
	resp.Version = APIVersion
	return json.Marshal(resp)
}

func validatePayload(req Request) error {
	switch req.Command {
	case CommandAllowlist:
		if req.Payload == nil {
			return fmt.Errorf("allowlist payload is required")
		}
		if _, ok := req.Payload["hosts"]; !ok {
			return fmt.Errorf("allowlist payload must include hosts")
		}
		if _, err := stringList(req.Payload["hosts"]); err != nil {
			return fmt.Errorf("allowlist hosts %w", err)
		}
	case CommandRefreshList:
		if req.Payload == nil {
			return nil
		}
		if value, ok := req.Payload["enabledListIds"]; ok {
			if _, err := stringList(value); err != nil {
				return fmt.Errorf("refresh_lists enabledListIds %w", err)
			}
		}
		if value, ok := req.Payload["updateCadenceHours"]; ok {
			if _, ok := value.(float64); !ok {
				return fmt.Errorf("refresh_lists updateCadenceHours must be a number")
			}
		}
	case CommandSetQueryLog:
		if req.Payload == nil {
			return fmt.Errorf("set_query_log payload is required")
		}
		if _, ok := req.Payload["enabled"].(bool); !ok {
			return fmt.Errorf("set_query_log enabled must be a boolean")
		}
	}
	return nil
}

func stringList(value any) ([]string, error) {
	raw, ok := value.([]any)
	if !ok {
		return nil, fmt.Errorf("must be an array of strings")
	}
	out := make([]string, 0, len(raw))
	for _, item := range raw {
		text, ok := item.(string)
		if !ok {
			return nil, fmt.Errorf("must be an array of strings")
		}
		out = append(out, text)
	}
	return out, nil
}
