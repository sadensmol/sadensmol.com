#!/usr/bin/env bash
set -euo pipefail

state="$FAKE_GH_STATE"
prefix="repos/$FAKE_GH_REPO"

if [ "${1:-}" != "api" ]; then
  jq -cn --arg argv "$*" '{method: "UNSUPPORTED", path: $argv, fields: [], body: null}' >> "$state/calls.jsonl"
  echo "fake gh: only 'gh api' is supported" >&2
  exit 2
fi
shift

method=""
path=""
body="null"
fields=()
while [ "$#" -gt 0 ]; do
  case "$1" in
    --method | -X) method="$2"; shift 2 ;;
    --paginate | --silent) shift ;;
    -H | --header) shift 2 ;;
    -f | -F | --raw-field | --field) fields+=("$2"); shift 2 ;;
    --input)
      if [ "$2" = "-" ]; then body="$(cat)"; else body="$(cat "$2")"; fi
      shift 2 ;;
    -*) echo "fake gh: unsupported flag $1" >&2; exit 2 ;;
    *) path="${1#/}"; shift ;;
  esac
done
if [ -z "$method" ]; then
  if [ "${#fields[@]}" -gt 0 ] || [ "$body" != "null" ]; then method="POST"; else method="GET"; fi
fi

jq -cn --arg method "$method" --arg path "$path" --arg body "$body" \
  '{method: $method, path: $path, fields: $ARGS.positional, body: (if $body == "null" then null else ($body | fromjson? // $body) end)}' \
  --args "${fields[@]}" >> "$state/calls.jsonl"

if [ -n "${FAKE_GH_FAIL:-}" ] && [ "$FAKE_GH_FAIL" = "$method $path" ]; then
  echo '{"message":"Server Error","status":"500"}'
  echo "gh: Server Error (HTTP 500)" >&2
  exit 1
fi

not_found() {
  echo '{"message":"Not Found","status":"404"}'
  echo "gh: Not Found (HTTP 404)" >&2
  exit 1
}

env_exists() { [ "$(jq -r 'type' "$state/env.json")" = "object" ]; }

field() {
  local key="$1" entry
  for entry in "${fields[@]}"; do
    if [ "${entry%%=*}" = "$key" ]; then printf '%s' "${entry#*=}"; return; fi
  done
}

case "$method $path" in
  "PUT $prefix/environments/infra")
    override="${FAKE_GH_PUT_OVERRIDE:-}"
    [ -n "$override" ] || override='{}'
    jq -c --argjson override "$override" '{can_admins_bypass: (if has("can_admins_bypass") then .can_admins_bypass else true end), deployment_branch_policy: (.deployment_branch_policy // null)} * $override' <<< "$body" > "$state/env.json"
    jq -c '{name: "infra"} + .' "$state/env.json" ;;
  "GET $prefix/environments/infra")
    env_exists || not_found
    jq -c '{name: "infra", can_admins_bypass, deployment_branch_policy, protection_rules: (if .deployment_branch_policy == null then [] else [{type: "branch_policy"}] end)}' "$state/env.json" ;;
  "GET $prefix/environments/infra/deployment-branch-policies")
    env_exists || not_found
    jq -c '{total_count: length, branch_policies: .}' "$state/policies.json" ;;
  "POST $prefix/environments/infra/deployment-branch-policies")
    env_exists || not_found
    id="$(jq '([.[].id] + [100] | max) + 1' "$state/policies.json")"
    jq -c --argjson id "$id" --arg name "$(field name)" --arg type "$(field type)" \
      '. + [{id: $id, name: $name, type: (if $type == "" then "branch" else $type end)}]' \
      "$state/policies.json" > "$state/policies.next"
    mv "$state/policies.next" "$state/policies.json"
    jq -c --argjson id "$id" '.[] | select(.id == $id)' "$state/policies.json" ;;
  "DELETE $prefix/environments/infra/deployment-branch-policies/"*)
    env_exists || not_found
    id="${path##*/}"
    jq -e --arg id "$id" 'any(.[]; (.id | tostring) == $id)' "$state/policies.json" > /dev/null || not_found
    if [ "${FAKE_GH_IGNORE_POLICY_DELETE:-}" != "1" ]; then
      jq -c --arg id "$id" 'map(select((.id | tostring) != $id))' "$state/policies.json" > "$state/policies.next"
      mv "$state/policies.next" "$state/policies.json"
    fi ;;
  "GET $prefix/environments/infra/secrets")
    env_exists || not_found
    jq -c '{total_count: length, secrets: map({name: ., created_at: "2026-12-27T00:00:00Z", updated_at: "2026-12-27T00:00:00Z"})}' "$state/env-secrets.json" ;;
  "GET $prefix/actions/secrets")
    jq -c '{total_count: length, secrets: map({name: ., created_at: "2026-12-27T00:00:00Z", updated_at: "2026-12-27T00:00:00Z"})}' "$state/repo-secrets.json" ;;
  "DELETE $prefix/actions/secrets/"*)
    name="${path##*/}"
    jq -e --arg name "$name" 'index($name) != null' "$state/repo-secrets.json" > /dev/null || not_found
    jq -c --arg name "$name" 'map(select(. != $name))' "$state/repo-secrets.json" > "$state/repo-secrets.next"
    mv "$state/repo-secrets.next" "$state/repo-secrets.json" ;;
  *) not_found ;;
esac
