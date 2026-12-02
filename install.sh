#!/usr/bin/env sh
# Installs (or updates) the feature-map skill into your personal Claude Code skills folder.
set -e
src="$(cd "$(dirname "$0")" && pwd)/feature-map"
dst="$HOME/.claude/skills/feature-map"
mkdir -p "$HOME/.claude/skills"
rm -rf "$dst"
cp -R "$src" "$dst"
echo "Installed feature-map skill to $dst"
