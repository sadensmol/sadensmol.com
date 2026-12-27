#!/usr/bin/env bash
set -euo pipefail

: "${CLOUDFLARE_API_TOKEN:?missing CLOUDFLARE_API_TOKEN}"
: "${CLOUDFLARE_ACCOUNT_ID:?missing CLOUDFLARE_ACCOUNT_ID}"
: "${GITHUB_OUTPUT:?missing GITHUB_OUTPUT}"

readonly api="https://api.cloudflare.com/client/v4"
infra_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

token_id() {
  curl --silent --show-error --fail --header "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" "$1" |
    jq -r '.result.id // empty' || true
}

id="$(token_id "${api}/accounts/${CLOUDFLARE_ACCOUNT_ID}/tokens/verify")"
if [ -z "${id}" ]; then
  id="$(token_id "${api}/user/tokens/verify")"
fi
if [ -z "${id}" ]; then
  echo "cannot read the API token id" >&2
  exit 1
fi
secret="$(printf '%s' "${CLOUDFLARE_API_TOKEN}" | sha256sum | cut -d' ' -f1)"

echo "::add-mask::${id}"
echo "::add-mask::${secret}"
{
  echo "access_key_id=${id}"
  echo "secret_access_key=${secret}"
} >>"${GITHUB_OUTPUT}"

printf 'endpoints = { s3 = "https://%s.r2.cloudflarestorage.com" }\n' "${CLOUDFLARE_ACCOUNT_ID}" >"${infra_dir}/backend.hcl"
