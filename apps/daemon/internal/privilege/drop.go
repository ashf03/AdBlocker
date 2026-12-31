// Copyright 2026 ash manvi. Licensed under the Apache License, Version 2.0.

package privilege

import (
	"fmt"
	"os"
	"os/user"
	"strconv"
	"syscall"
)

func Drop(username string) error {
	if username == "" || os.Geteuid() != 0 {
		return nil
	}
	account, err := user.Lookup(username)
	if err != nil {
		return fmt.Errorf("lookup drop user %s: %w", username, err)
	}
	uid, err := strconv.Atoi(account.Uid)
	if err != nil {
		return fmt.Errorf("parse uid: %w", err)
	}
	gid, err := strconv.Atoi(account.Gid)
	if err != nil {
		return fmt.Errorf("parse gid: %w", err)
	}
	if err := syscall.Setgid(gid); err != nil {
		return fmt.Errorf("setgid: %w", err)
	}
	if err := syscall.Setuid(uid); err != nil {
		return fmt.Errorf("setuid: %w", err)
	}
	if os.Geteuid() == 0 {
		return fmt.Errorf("privilege drop failed")
	}
	return nil
}
