#!/bin/sh
set -eu
cd "$(dirname "$0")"
case "$(uname -m)" in
  arm64) exec ./taki-agent-arm64 ;;
  x86_64) exec ./taki-agent-amd64 ;;
  *) echo 'TAKI Agent yêu cầu macOS Apple Silicon hoặc Intel.' >&2; exit 1 ;;
esac
