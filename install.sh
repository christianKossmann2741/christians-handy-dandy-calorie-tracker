#!/usr/bin/env bash
set -euo pipefail

repo_dir="$(cd -P "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
local_bin="${HOME}/.local/bin"
bin_dir="$local_bin"

case ":$PATH:" in
  *":$local_bin:"*) ;;
  *)
    for candidate in /opt/homebrew/bin /usr/local/bin; do
      if [[ -d "$candidate" && -w "$candidate" ]] && [[ ":$PATH:" == *":$candidate:"* ]]; then
        bin_dir="$candidate"
        break
      fi
    done
    ;;
esac

mkdir -p "$bin_dir"
ln -sfn "$repo_dir/bin/chdct" "$bin_dir/chdct"
chmod +x "$repo_dir/bin/chdct"

printf 'Installed: %s/chdct\n' "$bin_dir"
if [[ ":$PATH:" == *":$bin_dir:"* ]]; then
  printf 'Run it with: chdct\n'
else
  printf 'Add this to your shell profile: export PATH="%s:$PATH"\n' "$bin_dir"
fi
