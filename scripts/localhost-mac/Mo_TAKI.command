#!/bin/sh
set -eu
cd "$(dirname "$0")"
case "$(uname -m)" in
  arm64) server=./Launcher/server-arm64 ;;
  x86_64) server=./Launcher/server-amd64 ;;
  *) echo 'Bản này dành cho macOS Apple Silicon và Intel.' >&2; exit 1 ;;
esac
exec "$server"
