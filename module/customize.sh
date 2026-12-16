#!/system/bin/sh
# oplus-cloud-block - Install-time checks (sourced by KernelSU / Magisk)
# Warning only, does not abort install: cloud block works on all ColorOS,
# thermal performance depends on Qualcomm nodes.

ui_print "- ColorOS Thermal & Cloud Control"

ROM=$(getprop ro.build.version.oplusrom)
[ -z "$ROM" ] && ROM=$(getprop ro.build.version.opporom)
PLAT=$(getprop ro.board.platform)
SOC=$(getprop ro.soc.manufacturer)
ui_print "  Device: $(getprop ro.product.model)  Platform: ${PLAT:-?} ${SOC}"
ui_print "  System: ${ROM:-not ColorOS}  Android $(getprop ro.build.version.release)"
ui_print "  Default thermal: ON · Games only · Body 55°C / CPU junction 80°C"
ui_print "  Smart balancing and thread affinity are off by default."
ui_print "  Game heat budget is on by default (big core sweet spot + anti-stutter)."

# ---- Game heat budget defaults (since v01.7.75) ----
HEATCONF="$MODDIR/cpulimit.conf"
heat_conf_merge() {
  local key=$1 val=$2 cur
  cur=$(sed -n "s/^${key}=//p" "$HEATCONF" 2>/dev/null | tail -1)
  case "$cur" in
    "") # key missing → append recommended value
      printf '%s=%s\n' "$key" "$val" >>"$HEATCONF" 2>/dev/null
      ui_print "  Enabled recommended: $key=$val" ;;
    *) ;; # user has a value (including explicit off) → leave it
  esac
}
if [ -f "$HEATCONF" ]; then
  heat_conf_merge GAME_CPU_SWEET hw
  heat_conf_merge DISP_GUARD 1
fi

if [ -z "$ROM" ]; then
  ui_print "! ColorOS / OxygenOS not detected."
  ui_print "! This module is designed for ColorOS; results on other systems are unknown."
fi

case "$PLAT$SOC" in
  *mt*|*mediatek*|*MTK*)
    GB=""
    for p in /sys/devices/system/cpu/cpufreq/policy*; do
      [ -f "$p/scaling_available_governors" ] && GB="$GB $(cat "$p/scaling_available_governors" 2>/dev/null)"
    done
    case " $GB " in
      *" schedutil "*|*" ondemand "*|*" interactive "*|*" conservative "*)
        ui_print "  Thermal: supported (MediaTek/Dimensity, unlocks vendor-locked CPU frequencies)" ;;
      "") ui_print "! Thermal: not supported on this device (cannot read cpufreq policy)" ;;
      *)  ui_print "! Thermal: not supported on this device (kernel only provides powersave governor)."
          ui_print "!   Cloud block, memory panel and game records still work." ;;
    esac ;;
  *)
    if [ -e /sys/kernel/msm_performance/parameters/cpu_max_freq ] || [ -e /sys/module/msm_performance/parameters/cpu_max_freq ]; then
      ui_print "  Thermal: supported (Qualcomm msm_performance node present)"
    else
      ui_print "! Thermal: not supported on this device (no recognized CPU limit node)."
      ui_print "!   This feature will stay off and will not change CPU frequencies."
      ui_print "!   Cloud block, memory panel and game records still work."
    fi ;;
esac

ui_print "  If account login fails or launcher cards disappear:"
ui_print "  WebUI → Tools → Undo all module changes"

# Ensure scripts are executable
set_perm_recursive "$MODPATH" 0 0 0755 0644 2>/dev/null
for f in "$MODPATH"/*.sh; do chmod 0755 "$f" 2>/dev/null; done
