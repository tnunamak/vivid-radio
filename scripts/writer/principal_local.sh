#!/bin/bash
# Local only. Run once per stage, never change station state.
set -e
umask 077
cd "$(dirname "$0")/../.."
source ~/applications/daisy/scripts/lib/azizam-env
load_daisy_env
case "$AZIZAM_BASE_URL" in
  http://127.0.0.1:*|https://127.0.0.1:*) ;;
  *) exit 2 ;;
esac
mkdir -p runtime/writer/principal-audio-01
exec 9>runtime/writer/principal-audio-01/lab.lock
flock -n 9
case "$1" in
  studio|principal) exec "${NODE_BINARY:-node}" scripts/writer/principal_studio.cjs runtime/writer "$1" ;;
  audio) exec runtime/writer/env/bin/python -Bu scripts/writer/principal_audio.py runtime/writer ;;
  *) exit 2 ;;
esac
