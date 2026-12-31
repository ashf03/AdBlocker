// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package resolver

import (
	"net"
	"os"
	"path/filepath"
	"testing"
	"time"

	"adblock/apps/daemon/internal/blocklist"
	"adblock/apps/daemon/internal/dnsmsg"
	"adblock/apps/daemon/internal/runtime"
	"adblock/apps/daemon/internal/upstream"
)

func TestResolverBlocksForwardsInspectsCNAMEAndHonorsAllowlist(t *testing.T) {
	upstreamAddr, closeUpstream := startUpstream(t)
	defer closeUpstream()

	list := blocklist.New()
	hostPath := filepath.Join(t.TempDir(), "hostnames.json")
	if err := os.WriteFile(hostPath, []byte(`{"version":1,"hostnames":[{"hostname":"ads.example"},{"hostname":"tracker.example","wildcard":true}]}`+"\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := list.Load(hostPath); err != nil {
		t.Fatal(err)
	}
	state := runtime.NewState()
	server := New(nil, list, state, upstream.New(upstream.Config{Servers: []string{upstreamAddr}, Timeout: time.Second}), nil)

	blocked := server.Handle(dnsmsg.Query(1, "ads.example", dnsmsg.TypeA), false)
	if dnsmsg.Rcode(blocked) != dnsmsg.RcodeNXDomain {
		t.Fatalf("expected blocked name to return nxdomain, got %d", dnsmsg.Rcode(blocked))
	}

	allowed := server.Handle(dnsmsg.Query(2, "ok.example", dnsmsg.TypeA), false)
	if dnsmsg.Rcode(allowed) != dnsmsg.RcodeOK {
		t.Fatalf("expected allowed name to be forwarded, got %d", dnsmsg.Rcode(allowed))
	}

	cname := server.Handle(dnsmsg.Query(3, "alias.example", dnsmsg.TypeA), false)
	if dnsmsg.Rcode(cname) != dnsmsg.RcodeNXDomain {
		t.Fatalf("expected cname chain to a tracker to be blocked, got %d", dnsmsg.Rcode(cname))
	}

	state.SetAllowlist([]string{"ads.example"})
	allowedBlocked := server.Handle(dnsmsg.Query(4, "ads.example", dnsmsg.TypeA), false)
	if dnsmsg.Rcode(allowedBlocked) != dnsmsg.RcodeOK {
		t.Fatalf("expected an allowlisted name to be forwarded, got %d", dnsmsg.Rcode(allowedBlocked))
	}

	state.SetPaused(true)
	paused := server.Handle(dnsmsg.Query(5, "ads.example", dnsmsg.TypeA), false)
	if dnsmsg.Rcode(paused) != dnsmsg.RcodeOK {
		t.Fatalf("expected pause to forward a listed name, got %d", dnsmsg.Rcode(paused))
	}
}

func TestResolverReturnsServFailWhenUpstreamIsUnavailable(t *testing.T) {
	list := blocklist.New()
	state := runtime.NewState()
	server := New(nil, list, state, upstream.New(upstream.Config{Servers: []string{"127.0.0.1:1"}, Timeout: 50 * time.Millisecond}), nil)
	response := server.Handle(dnsmsg.Query(9, "ok.example", dnsmsg.TypeA), false)
	if dnsmsg.Rcode(response) != dnsmsg.RcodeServFail {
		t.Fatalf("expected servfail after upstream failure, got %d", dnsmsg.Rcode(response))
	}
}

func startUpstream(t *testing.T) (string, func()) {
	t.Helper()
	conn, err := net.ListenUDP("udp", &net.UDPAddr{IP: net.ParseIP("127.0.0.1"), Port: 0})
	if err != nil {
		t.Fatal(err)
	}
	done := make(chan struct{})
	go func() {
		buf := make([]byte, 2048)
		for {
			n, addr, err := conn.ReadFromUDP(buf)
			if err != nil {
				close(done)
				return
			}
			query, err := dnsmsg.Parse(buf[:n])
			if err != nil || len(query.Questions) == 0 {
				continue
			}
			var response []byte
			if query.Questions[0].Name == "alias.example" {
				response = dnsmsg.AnswerCNAME(query, "tracker.example")
			} else {
				response = dnsmsg.Response(query, dnsmsg.RcodeOK)
			}
			_, _ = conn.WriteToUDP(response, addr)
		}
	}()
	return conn.LocalAddr().String(), func() {
		_ = conn.Close()
		<-done
	}
}
