#!/bin/zsh
set -eu
cd "$(dirname "$0")"
K="$HOME/.agents/skills/kickstarter-campaign-visuals/scripts/ks.py"
[[ -f "$K" ]] || K="$HOME/.codex/skills/kickstarter-campaign-visuals/scripts/ks.py"
[[ -f "$K" ]] || { echo '请将 kickstarter-campaign-visuals 单独安装到 ~/.agents/skills 或 ~/.codex/skills。'; exit 1; }
for python in /Library/Frameworks/Python.framework/Versions/3.13/bin/python3 /opt/homebrew/bin/python3 /usr/local/bin/python3 python3; do
  if "$python" -c 'import sys,PIL; assert sys.version_info >= (3,10)' >/dev/null 2>&1; then
    "$python" -B "$K" check
    echo "保持此窗口开启。按 Control+C 关闭本机工作台。"
    exec "$python" -B "$K" serve 0 --open
  fi
done
echo '需要 Python 3.10 或更高版本及 Pillow。'
exit 1
