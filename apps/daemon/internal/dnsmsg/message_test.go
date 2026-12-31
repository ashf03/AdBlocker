// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package dnsmsg

import "testing"

func TestQueryRoundTripAndCNAMETargets(t *testing.T) {
	raw := Query(42, "Alias.Example.", TypeA)
	name, qtype, err := QuestionName(raw)
	if err != nil {
		t.Fatal(err)
	}
	if name != "alias.example" || qtype != TypeA {
		t.Fatalf("unexpected question %s %d", name, qtype)
	}
	query, err := Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	response := AnswerCNAME(query, "ads.example")
	parsed, err := Parse(response)
	if err != nil {
		t.Fatal(err)
	}
	targets := CNAMETargets(parsed)
	if len(targets) != 1 || targets[0] != "ads.example" {
		t.Fatalf("unexpected cname targets %#v", targets)
	}
	blocked := Response(query, RcodeNXDomain)
	if Rcode(blocked) != RcodeNXDomain {
		t.Fatalf("expected nxdomain, got %d", Rcode(blocked))
	}
}
