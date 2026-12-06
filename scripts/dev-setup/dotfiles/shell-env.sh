# PATH shared by bash and zsh, login or not; copied to ~/.config/dev-setup/env.sh by provision.sh.
# shellcheck shell=sh
#
# Sourced from ~/.profile and ~/.zshenv so that every process sees the user's tools, including
# make recipes, VS Code tasks and the VS Code server, which do not run an interactive shell.
# mise shims resolve each tool to the version mise selects for the current directory.

for dir in "$HOME/.local/share/mise/shims" "$HOME/.local/bin"; do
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
