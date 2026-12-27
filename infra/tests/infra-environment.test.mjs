import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const INFRA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(INFRA_DIR, "github", "infra-environment.sh");
const FAKE_GH = join(INFRA_DIR, "tests", "fixtures", "github", "fake-gh.sh");

const REPO = "sadensmol/sadensmol.com";
const ENV_PATH = `repos/${REPO}/environments/infra`;
const POLICIES_PATH = `${ENV_PATH}/deployment-branch-policies`;
const REPO_SECRETS_PATH = `repos/${REPO}/actions/secrets/`;
const DEPLOY_SECRETS = ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ZONE_ID", "INFRA_GITHUB_TOKEN"];
const MAIN_ONLY_BODY = {
  can_admins_bypass: false,
  deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
};
const MAIN_ONLY_RULES = [{ name: "main", type: "branch" }];

function fakeGitHub({ environment = null, policies = [], environmentSecrets = [...DEPLOY_SECRETS], repositorySecrets = [] }) {
  const dir = mkdtempSync(join(tmpdir(), "sadensmol-infra-environment-"));
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "state"));
  copyFileSync(FAKE_GH, join(dir, "bin", "gh"));
  chmodSync(join(dir, "bin", "gh"), 0o755);
  copyFileSync(SCRIPT, join(dir, "infra-environment.sh"));
  writeFileSync(join(dir, "state", "env.json"), JSON.stringify(environment));
  writeFileSync(join(dir, "state", "policies.json"), JSON.stringify(policies));
  writeFileSync(join(dir, "state", "env-secrets.json"), JSON.stringify(environmentSecrets));
  writeFileSync(join(dir, "state", "repo-secrets.json"), JSON.stringify(repositorySecrets));
  return dir;
}

function runScript(dir, behaviour = {}) {
  const callLog = join(dir, "state", "calls.jsonl");
  writeFileSync(callLog, "");
  const result = spawnSync("bash", [join(dir, "infra-environment.sh")], {
    encoding: "utf8",
    env: {
      PATH: `${join(dir, "bin")}:${process.env.PATH ?? ""}`,
      HOME: dir,
      FAKE_GH_STATE: join(dir, "state"),
      FAKE_GH_REPO: REPO,
      FAKE_GH_FAIL: "",
      FAKE_GH_PUT_OVERRIDE: JSON.stringify(behaviour.putOverride ?? {}),
      FAKE_GH_IGNORE_POLICY_DELETE: "",
    },
  });
  const read = (name) => JSON.parse(readFileSync(join(dir, "state", name), "utf8"));
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    calls: readFileSync(callLog, "utf8")
      .split("\n")
      .filter((line) => line !== "")
      .map((line) => JSON.parse(line)),
    environment: read("env.json"),
    rules: read("policies.json").map(({ name, type }) => ({ name, type })),
    environmentSecrets: read("env-secrets.json"),
    repositorySecrets: read("repo-secrets.json"),
  };
}

function deletedRepositorySecrets(run) {
  return run.calls
    .filter((call) => call.method === "DELETE" && call.path.startsWith(REPO_SECRETS_PATH))
    .map((call) => call.path.slice(REPO_SECRETS_PATH.length))
    .sort();
}

describe("infra environment script", () => {
  it("creates infra for sadensmol/sadensmol.com with admin bypass off and the single branch rule main", () => {
    const run = runScript(fakeGitHub({}));

    assert.equal(run.status, 0, run.stderr);
    const puts = run.calls.filter((call) => call.method === "PUT" && call.path === ENV_PATH);
    assert.equal(puts.length, 1);
    assert.deepEqual(puts[0].body, MAIN_ONLY_BODY);
    assert.deepEqual(run.environment, MAIN_ONLY_BODY);
    assert.deepEqual(run.rules, MAIN_ONLY_RULES);
  });

  it("removes every deployment rule but the branch main", () => {
    const run = runScript(
      fakeGitHub({
        environment: MAIN_ONLY_BODY,
        policies: [
          { id: 3, name: "release/*", type: "branch" },
          { id: 4, name: "main", type: "branch" },
          { id: 5, name: "main", type: "tag" },
        ],
      }),
    );

    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(run.rules, MAIN_ONLY_RULES);
    assert.equal(run.calls.filter((call) => call.method === "POST" && call.path === POLICIES_PATH).length, 0);
  });

  it("fails when the environment still lets admins bypass the branch rule", () => {
    const run = runScript(fakeGitHub({}), { putOverride: { can_admins_bypass: true } });

    assert.equal(run.status, 1);
    assert.ok(run.calls.some((call) => call.method === "PUT" && call.path === ENV_PATH), "the script must set up the environment");
  });

  it("fails naming every deploy secret the environment lacks", () => {
    const run = runScript(fakeGitHub({ environmentSecrets: ["CLOUDFLARE_API_TOKEN", "INFRA_GITHUB_TOKEN"] }));

    assert.equal(run.status, 1);
    assert.ok(run.stderr.includes("CLOUDFLARE_ACCOUNT_ID"), run.stderr);
    assert.ok(run.stderr.includes("CLOUDFLARE_ZONE_ID"), run.stderr);
    assert.ok(!run.stderr.includes("CLOUDFLARE_API_TOKEN"), run.stderr);
    assert.ok(!run.stderr.includes("INFRA_GITHUB_TOKEN"), run.stderr);
    assert.deepEqual(run.rules, MAIN_ONLY_RULES);
  });

  it("deletes a repository secret only when the environment holds the same name", () => {
    const run = runScript(
      fakeGitHub({
        environmentSecrets: ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN", "INFRA_GITHUB_TOKEN"],
        repositorySecrets: ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ZONE_ID"],
      }),
    );

    assert.equal(run.status, 1);
    assert.deepEqual(deletedRepositorySecrets(run), ["CLOUDFLARE_API_TOKEN"]);
    assert.deepEqual(run.repositorySecrets, ["CLOUDFLARE_ZONE_ID"]);
    assert.ok(run.stderr.includes("CLOUDFLARE_ZONE_ID"), run.stderr);
  });

  it("leaves repository secrets outside the four deploy names untouched", () => {
    const run = runScript(
      fakeGitHub({
        environmentSecrets: [...DEPLOY_SECRETS, "SLACK_WEBHOOK_URL"],
        repositorySecrets: ["INFRA_GITHUB_TOKEN", "SLACK_WEBHOOK_URL"],
      }),
    );

    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(deletedRepositorySecrets(run), ["INFRA_GITHUB_TOKEN"]);
    assert.deepEqual(run.repositorySecrets, ["SLACK_WEBHOOK_URL"]);
  });
});
