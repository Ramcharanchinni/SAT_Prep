#!/bin/sh
# Starts the server inside the container. The Dockerfile runs this; you do not run it by hand.
#
# The server must not run as root, but some hosts hand the container a data volume that only
# root can write to. So when the container starts as root, this script gives the data folder to
# the unprivileged "node" user and then becomes that user for good. When the host already starts
# the container as an ordinary user, there is nothing to fix and the server just starts.
set -e
if [ "$(id -u)" = "0" ]; then
  mkdir -p "$SAT_DATA_DIR"
  chown -R node:node "$SAT_DATA_DIR" || echo "Could not change the owner of $SAT_DATA_DIR; the server will say so if it cannot write there." >&2
  exec su-exec node "$@"
fi
exec "$@"
