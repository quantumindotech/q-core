#!/usr/bin/env bash
set -euo pipefail

NODE_NAME="${1:-APAC-JKT-1}"
PORT="${2:-8545}"
PEERS="${3:-}"

echo "=== Deploying Q-CORE UQY Validator: ${NODE_NAME} on port ${PORT} ==="
id -u uqy >/dev/null 2>&1 || useradd --system --home /var/lib/q-core --shell /usr/sbin/nologin uqy
mkdir -p /opt/q-core /etc/q-core /var/lib/q-core
cp -r package.json genesis lab portal /opt/q-core/
chown -R uqy:uqy /opt/q-core /var/lib/q-core

cat << ENVEOF > "/etc/q-core/${NODE_NAME}.env"
PORT=${PORT}
NAME=${NODE_NAME}
STATE=/var/lib/q-core/${NODE_NAME}.json
PEERS=${PEERS}
ENVEOF

cp infra/testnet-3region/uqy-node@.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now "uqy-node@${NODE_NAME}"
systemctl status "uqy-node@${NODE_NAME}" --no-pager
