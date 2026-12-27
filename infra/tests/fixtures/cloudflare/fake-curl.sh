#!/usr/bin/env bash
printf '%s\n' "$*" >> "$FAKE_CURL_LOG"
url=""
for arg in "$@"; do
  case "$arg" in
    https://*) url="$arg" ;;
  esac
done
case "$url" in
  https://api.cloudflare.com/client/v4/accounts/*/tokens/verify)
    if [ -z "${FAKE_ACCOUNT_TOKEN_ID:-}" ]; then exit 22; fi
    printf '{"success":true,"result":{"id":"%s","status":"active"}}' "$FAKE_ACCOUNT_TOKEN_ID" ;;
  https://api.cloudflare.com/client/v4/user/tokens/verify)
    if [ -z "${FAKE_USER_TOKEN_ID:-}" ]; then exit 22; fi
    printf '{"success":true,"result":{"id":"%s","status":"active"}}' "$FAKE_USER_TOKEN_ID" ;;
  *) exit 6 ;;
esac
