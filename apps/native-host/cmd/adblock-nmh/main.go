// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package main

import (
	"os"

	"adblock/apps/native-host/internal/forward"
	"adblock/apps/native-host/internal/stdio"
	"adblock/packages/control"
)

func main() {
	socket := control.DefaultControlSocket
	if value := os.Getenv("ADBLOCK_CONTROL_SOCKET"); value != "" {
		socket = value
	}
	for {
		raw, err := stdio.ReadMessage(os.Stdin)
		if err != nil {
			return
		}
		req, err := control.DecodeRequest(raw)
		if err != nil {
			writeResponse(control.Response{OK: false, Error: err.Error()})
			continue
		}
		resp, err := forward.Send(socket, req)
		if err != nil {
			writeResponse(control.Response{ID: req.ID, OK: false, Error: err.Error()})
			continue
		}
		writeResponse(resp)
	}
}

func writeResponse(resp control.Response) {
	payload, err := control.EncodeResponse(resp)
	if err != nil {
		return
	}
	_ = stdio.WriteMessage(os.Stdout, payload)
}
