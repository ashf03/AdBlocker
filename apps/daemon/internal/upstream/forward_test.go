// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package upstream

import (
	"io"
	"net/http"
	"net/http/httptest"
	"testing"

	"adblock/apps/daemon/internal/dnsmsg"
)

func TestDoHExchangeUsesDNSMessageBodies(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("Content-Type") != "application/dns-message" {
			t.Errorf("unexpected content type %s", r.Header.Get("Content-Type"))
		}
		body, err := io.ReadAll(r.Body)
		if err != nil {
			t.Errorf("read body: %v", err)
			return
		}
		query, err := dnsmsg.Parse(body)
		if err != nil {
			t.Errorf("parse query: %v", err)
			return
		}
		w.Header().Set("Content-Type", "application/dns-message")
		_, _ = w.Write(dnsmsg.Response(query, dnsmsg.RcodeOK))
	}))
	defer server.Close()

	client := New(Config{Mode: "doh", DoHURL: server.URL})
	response, err := client.Exchange(dnsmsg.Query(7, "ok.example", dnsmsg.TypeA), false)
	if err != nil {
		t.Fatal(err)
	}
	if dnsmsg.Rcode(response) != dnsmsg.RcodeOK {
		t.Fatalf("unexpected rcode %d", dnsmsg.Rcode(response))
	}
}
