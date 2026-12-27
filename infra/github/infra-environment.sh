#!/usr/bin/env bash
set -euo pipefail

repo="${1:-sadensmol/sadensmol.com}"
readonly environment="infra"
readonly branch="main"
readonly deploy_secrets=(CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID CLOUDFLARE_ZONE_ID INFRA_GITHUB_TOKEN)
readonly env_path="repos/$repo/environments/$environment"
readonly policies_path="$env_path/deployment-branch-policies"
gaps=0

gap() {
  echo "$*" >&2
  gaps=1
}

list_policies() {
  gh api --paginate "$policies_path" | jq -cs '[.[].branch_policies[] | {id, name, type}] | sort_by(.id)'
}

list_secret_names() {
  gh api --paginate "$1" | jq -cs '[.[].secrets[].name]'
}

jq -cn '{can_admins_bypass: false, deployment_branch_policy: {protected_branches: false, custom_branch_policies: true}}' |
  gh api --method PUT "$env_path" --input - >/dev/null

current="$(list_policies)"
keep="$(jq -r --arg name "$branch" '[.[] | select(.name == $name and .type == "branch")][0].id // empty' <<<"$current")"
for id in $(jq -r --arg keep "$keep" '.[] | select((.id | tostring) != $keep) | .id' <<<"$current"); do
  gh api --method DELETE "$policies_path/$id" >/dev/null
done
if [ -z "$keep" ]; then
  gh api --method POST "$policies_path" -f name="$branch" -f type=branch >/dev/null
fi

env_secrets="$(list_secret_names "$env_path/secrets")"
repo_secrets="$(list_secret_names "repos/$repo/actions/secrets")"
for name in "${deploy_secrets[@]}"; do
  in_env="$(jq --arg name "$name" 'index($name) != null' <<<"$env_secrets")"
  in_repo="$(jq --arg name "$name" 'index($name) != null' <<<"$repo_secrets")"
  if [ "$in_env" = "true" ] && [ "$in_repo" = "true" ]; then
    gh api --method DELETE "repos/$repo/actions/secrets/$name" >/dev/null
    echo "deleted repository secret $name: the environment holds it"
  elif [ "$in_repo" = "true" ]; then
    gap "repository secret $name has no environment copy: set it with gh secret set $name --env $environment --repo $repo, then run again"
  elif [ "$in_env" != "true" ]; then
    gap "missing environment secret: $name (set it with: gh secret set $name --env $environment --repo $repo)"
  fi
done

final_rules="$(list_policies | jq -c '[.[] | {name, type}]')"
settings="$(gh api "$env_path" | jq -c '{can_admins_bypass, custom_branch_policies: .deployment_branch_policy.custom_branch_policies, protected_branches: .deployment_branch_policy.protected_branches}')"
want_rules="$(jq -cn --arg name "$branch" '[{name: $name, type: "branch"}]')"
if [ "$final_rules" = "$want_rules" ] && [ "$settings" = '{"can_admins_bypass":false,"custom_branch_policies":true,"protected_branches":false}' ]; then
  echo "environment $environment: deployments from $branch only"
else
  gap "error: environment $environment must allow only the branch $branch, it has $settings and the rules $final_rules"
fi

exit "$gaps"
