#!/usr/bin/env bash
# Installs Ruthless Reversi as a hardened systemd service.
#
# Usage: sudo scripts/install.sh [-b BINARY] [-p PORT] [-n] [-S] [-A]
#        sudo scripts/install.sh --uninstall
#   -b BINARY   server binary                       (default: ./bin/reversi, see 'make build')
#   -p PORT     port written into a new /etc/reversi/reversi.json (default: 8080)
#   -n          do not enable/start the service
#   -S          skip the SELinux module
#   -A          skip the AppArmor profile
#   -h          this help
#
# What it does:
#   * creates the system user and group "reversi"
#   * installs the binary to /usr/local/bin/reversi (root owned, 0755)
#   * creates /etc/reversi/reversi.json (if absent) from configs/reversi.json
#     with data-dir /var/lib/reversi and listen 127.0.0.1, plus /etc/reversi/tls
#   * creates /var/lib/reversi (reversi:reversi, 0700)
#   * installs deploy/systemd/* (service + certificate reload path unit)
#   * loads the SELinux module (SELinux enabled and policy devel files present)
#     or the AppArmor profile (AppArmor enabled)
#   * enables and starts reversi.service
# Configuration and data are kept on --uninstall.
set -euo pipefail

usage() { sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'; }

root=$(cd "$(dirname "$0")/.." && pwd)
units=(reversi.service reversi-certs-reload.path reversi-certs-reload.service)

if [ "${1:-}" = "--uninstall" ]; then
  [ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
  systemctl disable --now reversi.service reversi-certs-reload.path 2>/dev/null || true
  for u in "${units[@]}"; do rm -f "/etc/systemd/system/$u"; done
  systemctl daemon-reload
  rm -f /usr/local/bin/reversi
  rm -rf /usr/local/share/doc/reversi
  if command -v semodule >/dev/null && grep -qw reversi < <(semodule -l 2>/dev/null); then semodule -r reversi || true; fi
  if [ -f /etc/apparmor.d/usr.local.bin.reversi ]; then
    apparmor_parser -R /etc/apparmor.d/usr.local.bin.reversi 2>/dev/null || true
    rm -f /etc/apparmor.d/usr.local.bin.reversi
  fi
  echo "Uninstalled. Configuration (/etc/reversi) and data (/var/lib/reversi) were kept."
  exit 0
fi

bin=$root/bin/reversi port=8080 start=1 selinux=1 apparmor=1
while getopts "b:p:nSAh" o; do
  case "$o" in
    b) bin=$OPTARG ;;
    p) port=$OPTARG ;;
    n) start=0 ;;
    S) selinux=0 ;;
    A) apparmor=0 ;;
    h) usage; exit 0 ;;
    *) usage >&2; exit 1 ;;
  esac
done
shift $((OPTIND - 1))
[ $# -eq 0 ] || { echo "unexpected argument: $1" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || { echo "run as root (sudo)" >&2; exit 1; }
[ -x "$bin" ] || { echo "binary $bin not found; run 'make build' first" >&2; exit 1; }
[[ "$port" =~ ^[0-9]+$ ]] && [ "$port" -ge 1 ] && [ "$port" -le 65535 ] || { echo "invalid port: $port" >&2; exit 1; }
command -v systemctl >/dev/null || { echo "systemd is required" >&2; exit 1; }

if ! getent group reversi >/dev/null; then groupadd --system reversi; fi
if ! id reversi >/dev/null 2>&1; then
  useradd --system --gid reversi --no-create-home --home-dir /var/lib/reversi \
    --shell "$(command -v nologin || echo /bin/false)" --comment "Ruthless Reversi" reversi
  echo "created system user reversi"
fi

install -o root -g root -m 0755 "$bin" /usr/local/bin/reversi
install -d -o root -g root -m 0755 /usr/local/share/doc/reversi
for f in INSTALL.md SECURITY.md; do
  [ -f "$root/docs/$f" ] && install -m 0644 "$root/docs/$f" /usr/local/share/doc/reversi/
done

install -d -o root -g reversi -m 0750 /etc/reversi
install -d -o root -g reversi -m 0750 /etc/reversi/tls
install -d -o reversi -g reversi -m 0700 /var/lib/reversi
for f in /etc/reversi/tls/*.pem; do
  [ -e "$f" ] || continue
  chown root:reversi "$f"
  case "$f" in */ca.pem|*/fullchain.pem) chmod 0644 "$f" ;; *) chmod 0640 "$f" ;; esac
done
if [ ! -f /etc/reversi/reversi.json ]; then
  # the example config with production paths; TLS stays off until certificates exist
  /usr/local/bin/reversi -config "$root/configs/reversi.json" -data-dir /var/lib/reversi \
    -listen 127.0.0.1 -port "$port" -tls-cert "" -tls-key "" -http-redirect-port 0 -acme-webroot "" \
    -web-dir "" -print-config > /etc/reversi/reversi.json.new
  chown root:reversi /etc/reversi/reversi.json.new
  chmod 0640 /etc/reversi/reversi.json.new
  mv /etc/reversi/reversi.json.new /etc/reversi/reversi.json
  echo "created /etc/reversi/reversi.json"
fi
setpriv=()
command -v setpriv >/dev/null && setpriv=(setpriv --reuid=reversi --regid=reversi --init-groups --)
"${setpriv[@]}" /usr/local/bin/reversi -config /etc/reversi/reversi.json -check-config

for u in "${units[@]}"; do install -m 0644 "$root/deploy/systemd/$u" "/etc/systemd/system/$u"; done

if [ "$selinux" -eq 1 ] && command -v selinuxenabled >/dev/null && selinuxenabled; then
  if [ -f /usr/share/selinux/devel/Makefile ]; then
    "$root/deploy/selinux/build.sh" "$port"
  else
    echo "SELinux is enabled but selinux-policy-devel is missing; reversi runs without its own SELinux domain." >&2
  fi
elif [ "$apparmor" -eq 1 ] && [ -d /sys/kernel/security/apparmor ] && command -v apparmor_parser >/dev/null; then
  install -m 0644 "$root/deploy/apparmor/usr.local.bin.reversi" /etc/apparmor.d/usr.local.bin.reversi
  apparmor_parser -r /etc/apparmor.d/usr.local.bin.reversi
  echo "AppArmor profile loaded (reversi)"
fi

systemctl daemon-reload
if [ "$start" -eq 1 ]; then
  systemctl enable reversi.service
  systemctl restart reversi.service
  if [ -f /etc/reversi/tls/fullchain.pem ]; then systemctl enable --now reversi-certs-reload.path; fi
  systemctl --no-pager status reversi.service | head -5 || true
fi
cat <<MSG

Installed. Next steps:
  * edit /etc/reversi/reversi.json and: systemctl restart reversi
  * HTTPS: scripts/gen-selfsigned-cert.sh -o /etc/reversi/tls -g reversi
           or scripts/letsencrypt.sh -d your.host.name
  * security exposure report: systemd-analyze security reversi.service
  * logs: journalctl -u reversi -f
MSG
