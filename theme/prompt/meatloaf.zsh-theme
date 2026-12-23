# Meatloaf Dark prompt.
# The glyph follows the real sun (sunrise/sunset cached once a day by meatloaf-sun, next to this file):
#   ☀ day   ◐ within ~45 min of sunrise/sunset   ☾ night
zmodload zsh/datetime
autoload -Uz add-zsh-hook

typeset -g _ml_sun=${${(%):-%x}:A:h}/meatloaf-sun
typeset -g _ml_day="" _ml_rise=0 _ml_set=0 _ml_glyph=""

# sets REPLY to day | dusk | night
_ml_phase() {
  local today=${(%):-%D{%F}}
  if [[ $today != $_ml_day ]]; then
    local -a r
    r=(${=$($_ml_sun 2>/dev/null)})
    (( ${#r} == 2 )) || r=(0 0)
    _ml_rise=$r[1] _ml_set=$r[2] _ml_day=$today
  fi
  local now=$EPOCHSECONDS
  if (( now >= _ml_rise + 2700 && now <= _ml_set - 2700 )); then REPLY=day
  elif (( now >= _ml_rise - 2700 && now <= _ml_set + 2700 )); then REPLY=dusk
  else REPLY=night
  fi
}

_ml_precmd() {
  _ml_phase
  case $REPLY in
    day)   _ml_glyph='%F{#E3B25A}☀%f' ;;
    dusk)  _ml_glyph='%F{#A67F8E}◐%f' ;;
    night) _ml_glyph='%F{#C8A87A}☾%f' ;;
  esac
}
add-zsh-hook precmd _ml_precmd

# Colour set: 'Tramonto rosa' (matches Konsole scheme MeatloafTramonto)
typeset -gA _mlc
_mlc=(frame '#86686F' user '#E9A86A' host '#B39A8C' path '#EBDCC6' git '#C99AB0' dirty '#E36F62' arrow '#C99AB0')

ZSH_THEME_GIT_PROMPT_PREFIX=" %F{${_mlc[host]}}on%f %F{${_mlc[git]}}"
ZSH_THEME_GIT_PROMPT_SUFFIX="%f"
ZSH_THEME_GIT_PROMPT_DIRTY=" %F{${_mlc[dirty]}}✱"
ZSH_THEME_GIT_PROMPT_CLEAN=""

PROMPT='%F{${_mlc[frame]}}╭─%f ${_ml_glyph} %F{${_mlc[user]}}%n%f%F{${_mlc[host]}}@%m%f %F{${_mlc[path]}}%~%f$(git_prompt_info)
%F{${_mlc[frame]}}╰─%(?.%F{${_mlc[arrow]}}.%F{${_mlc[dirty]}})❯%f '
