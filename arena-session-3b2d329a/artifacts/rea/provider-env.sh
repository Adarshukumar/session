#!/usr/bin/env bash
# Source this file: . /path/to/arena-session-3b2d329a/artifacts/rea/provider-env.sh
# Paths are resolved from the checkout; no user configuration or credentials are read.
_REA_SESSION_ROOT=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)
export REA_SESSION_ROOT="$_REA_SESSION_ROOT"
export PATH="$_REA_SESSION_ROOT/runtime/bin:$_REA_SESSION_ROOT/runtime/node/node_modules/.bin:$_REA_SESSION_ROOT/providers/extractors/bin:$PATH"
export REA_WABT_BIN_DIRECTORY="$_REA_SESSION_ROOT/providers/wabt/bin"
export REA_RIZIN_COMMAND="$_REA_SESSION_ROOT/providers/rizin/bin/rizin"
export REA_PWNTOOLS_PYTHON="$_REA_SESSION_ROOT/python/venv/bin/python"
export REA_MITMDUMP_COMMAND="$_REA_SESSION_ROOT/python/mitmproxy-venv/bin/mitmdump"
export REA_YARA_COMMAND="$_REA_SESSION_ROOT/providers/yara/bin/yara"
export REA_UNBLOB_COMMAND="$_REA_SESSION_ROOT/providers/libmagic/bin/unblob"
export MAGIC="$_REA_SESSION_ROOT/providers/libmagic/share/misc/magic.mgc"
export REA_BROWSER_EXECUTABLE="$_REA_SESSION_ROOT/providers/chromium/chrome"
export REA_BROWSER_NO_SANDBOX=true
export LD_LIBRARY_PATH="$_REA_SESSION_ROOT/providers/libmagic/lib:$_REA_SESSION_ROOT/providers/extractors/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
# Rea owns its provider processes. The runtime/bin/rea launcher supplies the CLI.
# This session does not persist an agent registration.
