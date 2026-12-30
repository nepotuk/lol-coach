#!/usr/bin/env bash
# Tauscht den Quizstand mit Freunden über das gemeinsame Archiv. Ohne Schlüssel oder ohne Freundesliste passiert nichts.
set -eu
[ -n "${FREUNDE_KEY:-}" ] && [ -f lernen/freunde.json ] || exit 0
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
(umask 077; printf '%s\n' "$FREUNDE_KEY" > "$T/k")
echo 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > "$T/h"
export GIT_SSH_COMMAND="ssh -i $T/k -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$T/h"
unset FREUNDE_KEY
git clone -q --depth 1 "git@github.com:${GITHUB_REPOSITORY_OWNER}/rift-freunde.git" "$T/r"
TZ=Europe/Berlin node werkzeug/freunde.mjs "$T/r" "${GITHUB_REPOSITORY#*/}"
cd "$T/r"; git config user.name "LoL Coach"; git config user.email noreply@github.com
git add -A; git diff --cached --quiet && exit 0
git commit -qm "Stand"
# Jeder schreibt nur seine eigene Datei, deshalb gibt es nie einen Konflikt.
for i in 1 2 3 4 5; do git push -q origin HEAD:main && exit 0; git pull -q --rebase origin main; sleep $i; done
exit 1
