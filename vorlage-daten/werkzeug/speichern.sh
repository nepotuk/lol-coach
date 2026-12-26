#!/usr/bin/env bash
# Sichert Änderungen der Action. Kommt ein Gerät dazwischen, wird neu aufgesetzt, ohne etwas zu überschreiben.
set -u
git config user.name "LoL Coach"; git config user.email noreply@github.com
git add -A --sparse -- status meta konter vergleich spiele modi rang ki entwuerfe inbox widget.json 2>/dev/null || for o in status meta konter vergleich spiele modi rang ki entwuerfe inbox widget.json; do git add -A --sparse -- "$o" 2>/dev/null; done
git diff --cached --quiet && exit 0
git commit -qm "$1"
for i in 1 2 3 4 5 6; do
  # -X theirs meint beim Rebase unseren eigenen Commit. Betrifft nur berechnete Dateien wie widget.json.
  git pull -q --rebase -X theirs origin main && git push -q origin HEAD:main && exit 0
  git rebase --abort 2>/dev/null; sleep $((i * 2))
done
exit 1
