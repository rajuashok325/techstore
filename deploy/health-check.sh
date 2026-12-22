#!/bin/sh
set -u

exec >>/var/log/techstore/health-check.log 2>&1
printf '\n[%s] Checking TechStore services\n' "$(date -u '+%Y-%m-%dT%H:%M:%SZ')"

failed=0
for port in 3001 3002 3003 3004; do
    if response=$(curl --fail --silent --show-error --max-time 4 "http://127.0.0.1:${port}/health"); then
        printf 'port %s healthy: %s\n' "$port" "$response"
    else
        printf 'port %s unhealthy\n' "$port"
        failed=1
    fi
done

exit "$failed"
