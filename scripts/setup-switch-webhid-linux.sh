#!/usr/bin/env bash
# Installs udev rules granting the active Linux user WebHID access (/dev/hidraw*)
# to Nintendo Switch Joy-Con (L/R) and Pro Controllers over Bluetooth and USB.
set -euo pipefail

RULE_FILE="/etc/udev/rules.d/50-nintendo-switch-webhid.rules"

if [[ "$(uname -s)" != "Linux" ]]; then
  echo "This script is only needed on Linux (Windows and macOS allow WebHID access by default)."
  exit 0
fi

echo "Installing Nintendo Switch WebHID udev rules to ${RULE_FILE}..."

sudo tee "${RULE_FILE}" > /dev/null << 'EOF'
# Nintendo Switch Joy-Con (L/R) and Pro Controller WebHID access
KERNEL=="hidraw*", SUBSYSTEM=="hidraw", KERNELS=="0005:057E:2006.*", MODE="0660", TAG+="uaccess"
KERNEL=="hidraw*", SUBSYSTEM=="hidraw", KERNELS=="0005:057E:2007.*", MODE="0660", TAG+="uaccess"
KERNEL=="hidraw*", SUBSYSTEM=="hidraw", KERNELS=="0005:057E:2009.*", MODE="0660", TAG+="uaccess"
KERNEL=="hidraw*", SUBSYSTEM=="hidraw", ATTRS{idVendor}=="057e", ATTRS{idProduct}=="2006", MODE="0660", TAG+="uaccess"
KERNEL=="hidraw*", SUBSYSTEM=="hidraw", ATTRS{idVendor}=="057e", ATTRS{idProduct}=="2007", MODE="0660", TAG+="uaccess"
KERNEL=="hidraw*", SUBSYSTEM=="hidraw", ATTRS{idVendor}=="057e", ATTRS{idProduct}=="2009", MODE="0660", TAG+="uaccess"
EOF

sudo udevadm control --reload-rules
sudo udevadm trigger --subsystem-match=hidraw

echo "Done. Reconnect or re-pair your Nintendo Switch controller in the browser."
