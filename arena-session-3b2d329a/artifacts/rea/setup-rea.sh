#!/usr/bin/env bash
# Reproducible, session-local Rea 7.0.0 installation for Debian 12 x86_64.
# No sudo, user registration, credential, commercial download, or host package change.
set -euo pipefail

HERE=$(CDPATH= cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
ROOT=$(CDPATH= cd -- "$HERE/../.." && pwd)
MANIFESTS="$HERE/manifests"
REA="$ROOT/third_party/rea"
SOURCES="$ROOT/providers/sources"
JOBS=${REA_BUILD_JOBS:-2}
MODE=all

usage() {
  cat <<'USAGE'
Usage: bash artifacts/rea/setup-rea.sh [--all|--core|--providers|--verify]

  --all        Install core and all feasible providers, then verify (default).
  --core       Install the pinned Node runtime, Rea, and Python environments.
  --providers  Install core plus source-built providers; do not run verification.
  --verify     Only run the operation-level verification suite.

Environment: REA_BUILD_JOBS=2 limits parallel compilation. Set REA_VERIFY_BROWSER=0
for a verification run without the upstream browser end-to-end lane.
Existing version-matched installations are reused. Sources and binaries remain
under the session's ignored runtime/, python/, and providers/ directories.
USAGE
}

case ${1:---all} in
  --all) MODE=all ;;
  --core) MODE=core ;;
  --providers) MODE=providers ;;
  --verify) MODE=verify ;;
  -h|--help) usage; exit 0 ;;
  *) usage >&2; exit 2 ;;
esac

if [[ $MODE == verify ]]; then
  exec bash "$HERE/verify-rea.sh"
fi

for command in git curl tar make gcc g++ perl python3; do
  command -v "$command" >/dev/null || { echo "Missing build prerequisite: $command" >&2; exit 1; }
done
[[ $(uname -s) == Linux && $(uname -m) == x86_64 ]] || {
  echo "This tested provider build is for Linux x86_64; current host is $(uname -s) $(uname -m)." >&2
  exit 1
}
mkdir -p "$ROOT/runtime" "$ROOT/python" "$ROOT/providers" "$SOURCES" "$ROOT/artifacts/rea/reports"

clone_tag() {
  local url=$1 tag=$2 destination=$3 recursive=${4:-false}
  if [[ -d $destination/.git ]]; then
    local actual_tag
    actual_tag=$(git -C "$destination" describe --tags --exact-match HEAD 2>/dev/null || true)
    [[ $actual_tag == "$tag" ]] || {
      echo "Source checkout $destination is at ${actual_tag:-an untagged revision}, expected $tag." >&2
      exit 1
    }
    return
  fi
  if [[ -e $destination ]]; then
    echo "Refusing to replace non-Git source directory: $destination" >&2
    exit 1
  fi
  local args=(clone --depth 1 --branch "$tag")
  [[ $recursive == true ]] && args+=(--recursive)
  git "${args[@]}" "$url" "$destination"
}

fetch() {
  local url=$1 output=$2 sha256=${3:-}
  if [[ ! -s $output ]]; then
    mkdir -p "$(dirname "$output")"
    curl --fail --location --retry 3 --output "$output.tmp" "$url"
    mv "$output.tmp" "$output"
  fi
  if [[ -n $sha256 ]]; then
    printf '%s  %s\n' "$sha256" "$output" | sha256sum --check --status
  fi
}

version_is() {
  local expected=$1; shift
  [[ $("$@" 2>/dev/null || true) == *"$expected"* ]]
}

install_node() {
  local node="$ROOT/runtime/node/node_modules/.bin/node"
  if [[ -x $node && $($node --version) == v24.22.1 ]]; then return; fi
  command -v npm >/dev/null || { echo "System npm is required once to bootstrap the pinned Node runtime." >&2; exit 1; }
  mkdir -p "$ROOT/runtime/node"
  cp "$MANIFESTS/node-package.json" "$ROOT/runtime/node/package.json"
  cp "$MANIFESTS/node-package-lock.json" "$ROOT/runtime/node/package-lock.json"
  npm ci --prefix "$ROOT/runtime/node"
  [[ $($node --version) == v24.22.1 ]]
  [[ $($ROOT/runtime/node/node_modules/.bin/npm --version) == 11.21.3 ]]
}

install_rea() {
  export PATH="$ROOT/runtime/node/node_modules/.bin:$PATH"
  git -C "$ROOT" submodule update --init --recursive third_party/rea
  (cd "$REA" && npm ci && npm run build:cached)
  [[ $(cd "$REA" && node scripts/rea.mjs --version) == *7.0.0* ]]
  mkdir -p "$ROOT/runtime/bin"
  cat > "$ROOT/runtime/bin/rea" <<'SH'
#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
export PATH="$root/runtime/node/node_modules/.bin:$PATH"
exec node "$root/third_party/rea/scripts/rea.mjs" "$@"
SH
  chmod +x "$ROOT/runtime/bin/rea"
  [[ $($ROOT/runtime/bin/rea --version) == *7.0.0* ]]
}

install_python311() {
  if [[ ! -x $ROOT/python/venv/bin/python ]]; then
    python3 -m venv "$ROOT/python/venv"
  fi
  "$ROOT/python/venv/bin/python" -m pip install --disable-pip-version-check \
    --requirement "$MANIFESTS/python311-requirements.txt"
  "$ROOT/python/venv/bin/python" -m pip check
  "$ROOT/python/venv/bin/python" -m pip freeze > "$ROOT/artifacts/rea/reports/python-freeze.txt"
}

install_wabt() {
  local install="$ROOT/providers/wabt" source="$SOURCES/wabt"
  if version_is 1.0.42 "$install/bin/wasm-validate" --version && \
     version_is 1.0.42 "$install/bin/wasm-objdump" --version && \
     version_is 1.0.42 "$install/bin/wasm2wat" --version; then return; fi
  clone_tag https://github.com/WebAssembly/wabt.git 1.0.42 "$source" true
  export PATH="$ROOT/python/venv/bin:$PATH"
  cmake -S "$source" -B "$source/build" -G Ninja \
    -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX="$install" \
    -DBUILD_TESTS=OFF -DBUILD_TOOLS=ON -DBUILD_LIBWASM=OFF
  cmake --build "$source/build" --parallel "$JOBS"
  cmake --install "$source/build"
  for tool in wasm-validate wasm-objdump wasm2wat wat2wasm; do
    version_is 1.0.42 "$install/bin/$tool" --version || return 1
  done
}

seed_rizin_sources() {
  local source=$1 cache="$1/subprojects/packagecache" downloads="$SOURCES/downloads"
  mkdir -p "$cache" "$downloads"
  fetch https://codeload.github.com/tukaani-project/xz/tar.gz/refs/tags/v5.8.3 \
    "$downloads/xz-5.8.3.tar.gz" 8ec1767fa517642ecb4cf08b891ce667ba6f143551e382b07c7ef437bda335e2
  fetch https://codeload.github.com/madler/zlib/tar.gz/refs/tags/v1.3.2 \
    "$downloads/zlib-1.3.2.tar.gz" b99a0b86c0ba9360ec7e78c4f1e43b1cbdf1e6936c8fa0f6835c0cd694a495a1
  fetch https://codeload.github.com/nih-at/libzip/tar.gz/refs/tags/v1.11.4 \
    "$downloads/libzip-1.11.4.tar.gz" 4844595615e2436e3cf1ed46a1b260fbdaf8b8fa8f2b594e8b5d8162c696b8b2
  cp "$downloads/xz-5.8.3.tar.gz" "$downloads/zlib-1.3.2.tar.gz" "$downloads/libzip-1.11.4.tar.gz" "$cache/"

  # The zstd codeload archive differs from the blocked release asset hash.
  # Supply the source directory and Meson overlay directly instead.
  if [[ ! -d $source/subprojects/zstd-1.5.7 ]]; then
    fetch https://codeload.github.com/facebook/zstd/tar.gz/refs/tags/v1.5.7 \
      "$downloads/zstd-codeload-1.5.7.tar.gz" 37d7284556b20954e56e1ca85b80226768902e2edabd3b649e9e72c0c9012ee3
    tar -xzf "$downloads/zstd-codeload-1.5.7.tar.gz" -C "$source/subprojects"
  fi
  cp -a "$source/subprojects/packagefiles/zstd-1.5.7/." "$source/subprojects/zstd-1.5.7/"

  # Recursive PCRE2 is required: a standalone archive omits SLJIT.
  clone_tag https://github.com/PCRE2Project/pcre2.git pcre2-10.47 \
    "$source/subprojects/pcre2-10.47" true
  cp -a "$source/subprojects/packagefiles/pcre2/." "$source/subprojects/pcre2-10.47/"

  # The official Zydis amalgamated release asset is blocked; generate it.
  clone_tag https://github.com/zyantific/zydis.git v4.1.0 "$source/subprojects/zydis" true
  (cd "$source/subprojects/zydis" && make amalgamate)
  cp -a "$source/subprojects/packagefiles/zydis/." "$source/subprojects/zydis/"
}

install_rizin() {
  local install="$ROOT/providers/rizin" source="$SOURCES/rizin"
  if version_is 0.9.1 "$install/bin/rizin" -v; then return; fi
  clone_tag https://github.com/rizinorg/rizin.git v0.9.1 "$source" true
  seed_rizin_sources "$source"
  export PATH="$ROOT/python/venv/bin:$PATH"
  if [[ -f $source/build/build.ninja ]]; then
    meson setup --reconfigure "$source/build" "$source" --prefix="$install" --libdir=lib/x86_64-linux-gnu --buildtype=release
  else
    meson setup "$source/build" "$source" --prefix="$install" --libdir=lib/x86_64-linux-gnu --buildtype=release
  fi
  meson compile -C "$source/build" -j "$JOBS"
  meson install -C "$source/build"
  version_is 0.9.1 "$install/bin/rizin" -v
}

stage_chromium() {
  local install="$ROOT/providers/chromium"
  local package="$ROOT/runtime/chromium/node_modules/@sparticuz/chromium"
  if version_is 158.0.8127.0 "$install/chrome" --version; then return; fi
  mkdir -p "$ROOT/runtime/chromium"
  cp "$MANIFESTS/chromium-package.json" "$ROOT/runtime/chromium/package.json"
  cp "$MANIFESTS/chromium-package-lock.json" "$ROOT/runtime/chromium/package-lock.json"
  npm ci --prefix "$ROOT/runtime/chromium" --ignore-scripts
  rm -rf "$install"
  mkdir -p "$install/fonts"
  node - "$package" "$install" <<'JS'
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawnSync } = require('node:child_process');
const [pkg, out] = process.argv.slice(2);
const unpack = (name, destination) => {
  const bytes = zlib.brotliDecompressSync(fs.readFileSync(path.join(pkg, 'bin', `${name}.br`)));
  if (name.endsWith('.tar')) {
    const archive = path.join(out, `.${name}`);
    fs.writeFileSync(archive, bytes);
    const result = spawnSync('tar', ['-xf', archive, '-C', destination], { stdio: 'inherit' });
    fs.unlinkSync(archive);
    if (result.status !== 0) process.exit(result.status ?? 1);
  } else {
    fs.writeFileSync(path.join(out, 'chromium'), bytes, { mode: 0o755 });
  }
};
unpack('chromium.br', out);
unpack('al2023.tar', out);
unpack('fonts.tar', path.join(out, 'fonts'));
unpack('swiftshader.tar', out);
JS
  cat > "$install/fonts/fonts.conf" <<EOF
<?xml version="1.0" ?>
<!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>$install/fonts/fonts</dir>
  <dir>/usr/share/fonts</dir>
  <cachedir>$install/font-cache</cachedir>
  <config></config>
</fontconfig>
EOF
  mkdir -p "$install/font-cache"
  cat > "$install/chrome" <<'SH'
#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
export LD_LIBRARY_PATH="$root/lib:$root${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export FONTCONFIG_PATH="$root/fonts"
export VK_ICD_FILENAMES="$root/vk_swiftshader_icd.json"
exec "$root/chromium" "$@"
SH
  chmod +x "$install/chrome"
  version_is 158.0.8127.0 "$install/chrome" --version
}

install_zlib() {
  local install="$ROOT/providers/zlib" source="$SOURCES/zlib-1.3.2"
  [[ -f $install/lib/libz.so ]] && return
  fetch https://codeload.github.com/madler/zlib/tar.gz/refs/tags/v1.3.2 \
    "$SOURCES/downloads/zlib-1.3.2.tar.gz" b99a0b86c0ba9360ec7e78c4f1e43b1cbdf1e6936c8fa0f6835c0cd694a495a1
  [[ -d $source ]] || tar -xzf "$SOURCES/downloads/zlib-1.3.2.tar.gz" -C "$SOURCES"
  (cd "$source" && ./configure --prefix="$install" && make -j"$JOBS" && make install)
}

install_openssl() {
  local install="$ROOT/providers/openssl" source="$SOURCES/openssl"
  if [[ -x $install/bin/openssl ]] && \
     LD_LIBRARY_PATH="$install/lib64" "$install/bin/openssl" version | grep -q 'OpenSSL 3.5.10'; then return; fi
  clone_tag https://github.com/openssl/openssl.git openssl-3.5.10 "$source"
  (cd "$source" && ./Configure --prefix="$install" --openssldir="$install/ssl" shared && \
    make -j"$JOBS" build_sw && make install_sw)
  LD_LIBRARY_PATH="$install/lib64" "$install/bin/openssl" version
}

install_libffi() {
  local install="$ROOT/providers/libffi" source="$SOURCES/libffi" wrapdb="$SOURCES/wrapdb"
  [[ -f $install/lib/x86_64-linux-gnu/libffi.so ]] && return
  fetch https://codeload.github.com/libffi/libffi/tar.gz/refs/tags/v3.8.0 \
    "$SOURCES/downloads/libffi-v3.8.0.tar.gz"
  [[ -d $source ]] || { mkdir -p "$source"; tar -xzf "$SOURCES/downloads/libffi-v3.8.0.tar.gz" --strip-components=1 -C "$source"; }
  if [[ ! -d $wrapdb/.git ]]; then
    git clone --filter=blob:none --sparse https://github.com/mesonbuild/wrapdb.git "$wrapdb"
  fi
  git -C "$wrapdb" checkout 63da02617d1323a8839a5f76b970981e4f670409
  git -C "$wrapdb" sparse-checkout set subprojects/packagefiles/libffi
  cp -a "$wrapdb/subprojects/packagefiles/libffi/." "$source/"
  export PATH="$ROOT/python/venv/bin:$PATH"
  if [[ -f $source/build/build.ninja ]]; then
    meson setup --reconfigure "$source/build" "$source" --prefix="$install" \
      --libdir=lib/x86_64-linux-gnu --default-library=shared --buildtype=release
  else
    meson setup "$source/build" "$source" --prefix="$install" \
      --libdir=lib/x86_64-linux-gnu --default-library=shared --buildtype=release
  fi
  meson compile -C "$source/build" -j "$JOBS"
  meson install -C "$source/build"
}

install_python312_mitmproxy() {
  local install="$ROOT/runtime/python312" source="$SOURCES/cpython"
  local ffi="$ROOT/providers/libffi" zlib="$ROOT/providers/zlib" openssl="$ROOT/providers/openssl"
  if ! "$install/bin/python3.12" -c 'import ctypes,ssl,zlib; assert ssl.OPENSSL_VERSION.startswith("OpenSSL 3.5.10")' 2>/dev/null; then
    install_zlib
    install_openssl
    install_libffi
    clone_tag https://github.com/python/cpython.git v3.12.16 "$source"
    (cd "$source" && \
      CPPFLAGS="-I$zlib/include -I$openssl/include -I$ffi/include" \
      LDFLAGS="-L$zlib/lib -L$openssl/lib64 -L$ffi/lib/x86_64-linux-gnu -Wl,-rpath,$zlib/lib -Wl,-rpath,$openssl/lib64 -Wl,-rpath,$ffi/lib/x86_64-linux-gnu" \
      OPENSSL_LDFLAGS="-L$openssl/lib64" \
      ./configure --prefix="$install" --with-ensurepip=install --with-openssl="$openssl" --with-openssl-rpath="$openssl/lib64" && \
      make -j"$JOBS" && make install)
  fi
  if [[ ! -x $ROOT/python/mitmproxy-venv/bin/python ]]; then
    "$install/bin/python3.12" -m venv "$ROOT/python/mitmproxy-venv"
  fi
  "$ROOT/python/mitmproxy-venv/bin/python" -m pip install --disable-pip-version-check \
    --requirement "$MANIFESTS/python312-mitmproxy-requirements.txt"
  "$ROOT/python/mitmproxy-venv/bin/python" -m pip check
  "$ROOT/python/mitmproxy-venv/bin/mitmdump" --version
  "$ROOT/python/mitmproxy-venv/bin/python" -m pip freeze > "$ROOT/artifacts/rea/reports/mitmproxy-freeze.txt"
}

install_yara() {
  local install="$ROOT/providers/yara" source="$SOURCES/yara"
  if version_is 4.5.4 "$install/bin/yara" --version; then return; fi
  clone_tag https://github.com/VirusTotal/yara.git v4.5.4 "$source"
  mkdir -p "$install/bin" "$install/lib"
  local extension
  extension=$("$ROOT/python/venv/bin/python" -c 'import yara; print(yara.__file__)')
  gcc -O2 -fPIC -shared -Dmain=yara_main \
    -I"$source/libyara/include" -I"$source/libyara" -I"$source/cli" \
    "$source/cli/args.c" "$source/cli/common.c" "$source/cli/threading.c" "$source/cli/yara.c" \
    "$extension" -Wl,--allow-shlib-undefined \
    -Wl,-rpath,"$(dirname "$extension")" \
    -Wl,-rpath,"$(dirname "$extension")/yara_python.libs" \
    -lpthread -ldl -lm -o "$install/lib/libyara-cli.so"
  cat > "$install/bin/yara" <<PY
#!$ROOT/python/venv/bin/python
"""Upstream YARA 4.5.4 CLI linked to the official yara-python libyara build."""
import ctypes
import sys
cli = ctypes.CDLL('$install/lib/libyara-cli.so')
args = (ctypes.c_char_p * len(sys.argv))(*[arg.encode() for arg in sys.argv])
raise SystemExit(cli.yara_main(len(sys.argv), args))
PY
  chmod +x "$install/bin/yara"
  version_is 4.5.4 "$install/bin/yara" --version
}

install_libmagic() {
  local install="$ROOT/providers/libmagic" source="$SOURCES/file"
  local build="$source/build-config"
  if [[ -x $install/bin/file && -x $install/bin/unblob ]] && \
     LD_LIBRARY_PATH="$install/lib" "$ROOT/python/venv/bin/unblob" --version | grep -q '^26.6.4$'; then return; fi
  fetch https://codeload.github.com/file/file/tar.gz/refs/tags/FILE5_45 \
    "$SOURCES/downloads/file-FILE5_45.tar.gz" 28c01a5ef1a127ef71758222ca019ba6c6bfa4a8fe20c2b525ce75943ee9da3c
  [[ -d $source ]] || { mkdir -p "$source"; tar -xzf "$SOURCES/downloads/file-FILE5_45.tar.gz" --strip-components=1 -C "$source"; }
  mkdir -p "$build/objects" "$install/lib" "$install/bin" "$install/share/misc" "$install/include"
  cp "$HERE/file-config.h" "$build/config.h"
  sed 's/X\.YY/545/' "$source/src/magic.h.in" > "$build/magic.h"
  local sources='buffer.c magic.c apprentice.c softmagic.c ascmagic.c encoding.c compress.c is_csv.c is_json.c is_simh.c is_tar.c readelf.c print.c fsmagic.c funcs.c apptype.c der.c cdf.c cdf_time.c readcdf.c strlcpy.c strlcat.c fmtcheck.c'
  local name objects=()
  for name in $sources; do
    gcc -O2 -fPIC -DHAVE_CONFIG_H -DMAGIC="\"$install/share/misc/magic.mgc\"" \
      -I"$build" -I"$source/src" -c "$source/src/$name" -o "$build/objects/${name%.c}.o"
    objects+=("$build/objects/${name%.c}.o")
  done
  gcc -shared -Wl,-soname,libmagic.so.1 -o "$install/lib/libmagic.so.1.0.0" "${objects[@]}" -lm
  ln -sf libmagic.so.1.0.0 "$install/lib/libmagic.so.1"
  ln -sf libmagic.so.1.0.0 "$install/lib/libmagic.so"
  gcc -O2 -fPIC -DHAVE_CONFIG_H -DMAGIC="\"$install/share/misc/magic.mgc\"" \
    -I"$build" -I"$source/src" -c "$source/src/file.c" -o "$build/objects/file-main.o"
  gcc -O2 -fPIC -DHAVE_CONFIG_H -I"$build" -I"$source/src" -c "$source/src/seccomp.c" -o "$build/objects/seccomp.o"
  gcc -o "$install/bin/file" "$build/objects/file-main.o" "$build/objects/seccomp.o" \
    -L"$install/lib" -Wl,-rpath,"$install/lib" -lmagic -lm
  cp "$build/magic.h" "$install/include/magic.h"
  cat "$source/magic/Header" "$source/magic/Localstuff" "$source/magic/Magdir/"* > "$build/magic"
  (cd "$build" && rm -f magic.mgc Magdir.mgc && "$install/bin/file" -C -m magic)
  cp "$build/magic.mgc" "$install/share/misc/magic.mgc"
  cat > "$install/bin/unblob" <<'SH'
#!/bin/sh
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
session=$(CDPATH= cd -- "$root/../.." && pwd)
export LD_LIBRARY_PATH="$root/lib${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export MAGIC="$root/share/misc/magic.mgc"
exec "$session/python/venv/bin/unblob" "$@"
SH
  chmod +x "$install/bin/unblob"
  [[ $($install/bin/unblob --version) == 26.6.4 ]]
}

install_extractors() {
  local install="$ROOT/providers/extractors"
  mkdir -p "$install/bin"
  if ! [[ -x $install/bin/zstd ]]; then
    make -C "$SOURCES/rizin/subprojects/zstd-1.5.7" -j"$JOBS"
    make -C "$SOURCES/rizin/subprojects/zstd-1.5.7" install PREFIX="$install" LIBDIR="$install/lib" INCLUDEDIR="$install/include"
  fi
  if ! [[ -x $install/bin/lz4 ]]; then
    make -C "$SOURCES/rizin/subprojects/lz4-1.10.0" -j"$JOBS"
    make -C "$SOURCES/rizin/subprojects/lz4-1.10.0" install PREFIX="$install" LIBDIR="$install/lib" INCLUDEDIR="$install/include"
  fi
  if ! [[ -x $install/bin/7z ]]; then
    clone_tag https://github.com/ip7z/7zip.git 25.01 "$SOURCES/7zip"
    make -C "$SOURCES/7zip/CPP/7zip/Bundles/Alone2" -j"$JOBS" -f makefile.gcc
    cp "$SOURCES/7zip/CPP/7zip/Bundles/Alone2/_o/7zz" "$install/bin/7z"
  fi
  "$install/bin/zstd" --version
  "$install/bin/lz4" --version
  "$install/bin/7z" i >/dev/null
}

write_blocked_report() {
  cat > "$ROOT/artifacts/rea/reports/provider-blockers.txt" <<'BLOCKERS'
Not installed by this script (no readiness is claimed):
- Ghidra 12.2, Temurin JDK 25.0.5.1+2, JADX headless MCP 0.8.0, Apktool 3.0.3,
  Kuna 1.1000, and Binwalk 3.1.x: official binaries or build dependencies require
  network services outside this sandbox's permitted hosts and/or a full Java/Rust
  build toolchain that is not present. jdk4py is not a full JDK.
- Node frida 17.23.2: prebuild-install targets blocked release assets and the source
  fallback needs additional unavailable native dependencies. Python Frida 17.30.0
  does not satisfy Rea's Node binding contract.
- ADB: npm android-platform-tools is a downloader, not an ADB binary.
- Hopper: upstream installer does not support Debian 12. IDA/JEB require the user's
  commercial installation/license. Hardware, devices, GUIs, and remote targets remain
  caller-supplied prerequisites.
- Unblob's debugfs, fsck.erofs, lziprecover, lzop, partclone.restore, sasquatch,
  sasquatch-v4be, simg2img, and unar extractors are not built. Its supported tar/gzip
  path is verified; other formats can remain partial with named missing dependencies.
Run this script again only after reviewing and supplying official artifacts through a
permitted source. Never substitute version-mismatched packages for Rea's contracts.
BLOCKERS
}

install_node
install_rea
install_python311

if [[ $MODE == all || $MODE == providers ]]; then
  install_wabt
  install_rizin
  stage_chromium
  install_python312_mitmproxy
  install_yara
  install_libmagic
  install_extractors
  write_blocked_report
fi

if [[ $MODE == all ]]; then
  bash "$HERE/verify-rea.sh"
else
  echo "Installation phase complete. Run: bash $HERE/verify-rea.sh"
fi
