#!/bin/sh
# Seed DATA_DIR with any config file the volume is missing.
#
# The config JSON (stations, channel lists, defaults) ships with the code,
# but the app reads it from DATA_DIR, which is a mounted volume. If that
# volume comes up empty — a fresh named volume, or a bind mount that
# resolved to a directory the repo checkout never populated — every loader
# hits FileNotFoundError and returns [], so the API answers 200 with empty
# lists and the UI shows no stations at all.
#
# Copy only what is absent: user edits made directly in the volume win, and
# runtime state is never touched.
set -e

DATA_DIR="${DATA_DIR:-.}"
mkdir -p "$DATA_DIR"

for src in /app/data/*.json; do
    [ -e "$src" ] || continue
    name=$(basename "$src")
    # Never seed runtime counters: restoring a stale count would reset
    # the ACRCloud/RadioFrance quota tracking. .dockerignore already keeps
    # these out of the image; this is a second line of defence.
    case "$name" in *_call_count.json) continue ;; esac
    if [ ! -f "$DATA_DIR/$name" ]; then
        cp "$src" "$DATA_DIR/$name"
        echo "[seed] installed missing $name into $DATA_DIR"
    fi
done

exec "$@"
