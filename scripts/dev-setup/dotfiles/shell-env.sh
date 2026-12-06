# PATH and JAVA_HOME shared by bash and zsh, login or not; copied to ~/.config/dev-setup/env.sh by provision.sh.
# shellcheck shell=sh
#
# Sourced from ~/.profile and ~/.zshenv so that every process sees the user's tools, including
# make recipes, VS Code tasks and the VS Code server, which do not run an interactive shell.
# SDKMAN's current JDK and Maven are on the PATH without sdkman-init.sh, which only interactive
# shells load. mise shims resolve each tool to the version mise selects for the current directory.

SDKMAN_DIR=${SDKMAN_DIR:-$HOME/.sdkman}
export SDKMAN_DIR
if [ -d "$SDKMAN_DIR/candidates/java/current" ]; then
  export JAVA_HOME="$SDKMAN_DIR/candidates/java/current"
fi

# Each directory is put first in turn, so the last one listed wins.
for dir in "$SDKMAN_DIR"/candidates/*/current/bin "$HOME/.local/share/mise/shims" "$HOME/.local/bin"; do
  [ -d "$dir" ] || continue
  case ":$PATH:" in
    *":$dir:"*) ;;
    *) PATH="$dir:$PATH" ;;
  esac
done
export PATH
unset dir

# Man pages through bat, with syntax highlighting, once bat is installed.
if command -v bat >/dev/null 2>&1; then
  export MANPAGER="sh -c 'col -bx | bat -l man -p'"
  export MANROFFOPT="-c"
fi
