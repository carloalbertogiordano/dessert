# shellcheck shell=sh disable=SC2034
# What the themes for Plasma and for GNOME have in common; read by their installers, from this folder.
CURSORS=Bibata-Modern-Meatloaf
PROMPT="${ZSH_CUSTOM:-$HOME/.oh-my-zsh/custom}/themes"

drop_shared() {
    rm -rf "${DATA:?}/icons/Meatloaf" "$HOME/.icons/$CURSORS" "$DATA/sounds/deserto"
    rm -f "$DATA/fastfetch/presets/meatloaf.jsonc" "$DATA/fastfetch/presets/meatloaf-logo.txt" "$PROMPT/meatloaf.zsh-theme" "$PROMPT/meatloaf-sun"
}

put_shared() {
    drop_shared
    mkdir -p "$DATA/icons" "$HOME/.icons" "$DATA/sounds" "$DATA/fastfetch/presets"
    cp -R icons/Meatloaf "$DATA/icons/"
    tar -xJf "icons/$CURSORS.tar.xz" -C "$HOME/.icons"      # Plasma looks for cursors only here
    cp -R sounds/deserto "$DATA/sounds/"
    cp fastfetch/* "$DATA/fastfetch/presets/"
    sed -i "s#~/.local/share#$DATA#" "$DATA/fastfetch/presets/meatloaf.jsonc"
    # only offered: .zshrc belongs to its owner
    if [ -d "$PROMPT" ]; then cp prompt/* "$PROMPT/"; echo 'For the prompt, write ZSH_THEME="meatloaf" in ~/.zshrc'; fi
}
