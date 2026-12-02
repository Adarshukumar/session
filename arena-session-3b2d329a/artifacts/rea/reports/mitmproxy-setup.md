# mitmproxy prerequisite resolution

Resolved and verified on 2026-12-01 (sandbox clock artifacts may roll into December 2 UTC).

## Installed

- Session-local CPython **3.12.16** at `runtime/python312/`
- Session-local virtual environment at `python/mitmproxy-venv/`
- **mitmproxy/mitmdump 12.3.1** from the locked `python312-mitmproxy-requirements.txt`
- CPython `ssl`, `ctypes`, and `zlib` imports passed
- CPython SSL reports **OpenSSL 3.5.10 1 Dec 2026**
- `_ssl` RUNPATH includes the session zlib, OpenSSL `lib64`, and libffi directories
- `python -m pip check`: no broken requirements

`mitmdump --version` may display OpenSSL 4.0.3 from its pinned cryptography wheel; that is separate from CPython's `_ssl` linkage and does not replace the verified CPython 3.5.10 result.

## Setup corrections

`setup-rea.sh` previously assumed OpenSSL's `lib/` directory, while the Debian x86_64 build installed to `lib64/`. This caused the OpenSSL binary check to load the host library, and CPython's `_ssl` module to omit or resolve the wrong runtime.

The script now uses `lib64` for the OpenSSL binary check, linker search, explicit `OPENSSL_LDFLAGS`, and `--with-openssl-rpath`. Bash syntax validation passed. Existing compiled objects were reused during recovery; no host packages or credentials were installed or changed.

## Operation-level verification

A targeted run of the native-capture section of `verify-rea.sh` was used instead of rerunning the full provider suite with unrelated providers still absent.

1. Started a real loopback Python HTTP fixture and mitmdump reverse proxy.
2. Requested `/index.html?verified=true` through the proxy.
3. Stopped mitmdump with SIGINT to flush its native capture.
4. Ran Rea `inspect-web-network-capture ... mitmproxy --json` through the configured provider environment.
5. Asserted evidence format 2, no error, decoder 12.3.1, HTTP 200, and exact body `Rea native capture verified\n`.

Result: **PASS**. Evidence: `mitmproxy-native-capture.json`. Locked package inventory: `mitmproxy-freeze.txt`; dependency check: `mitmproxy-pip-check.txt`.

This resolves the mitmproxy prerequisite only. It is not a claim that every optional Rea provider or the entire `verify-rea.sh` suite passed.
