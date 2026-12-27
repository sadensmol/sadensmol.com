import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, copyFileSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const INFRA_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = join(INFRA_DIR, "state-backend.sh");
const FAKE_CURL = join(INFRA_DIR, "tests", "fixtures", "cloudflare", "fake-curl.sh");

const TOKEN = "fake-cloudflare-token-value";
const ACCOUNT_ID = "fedcba9876543210fedcba9876543210";
const ACCOUNT_TOKEN_ID = "fake-account-token-id";
const USER_TOKEN_ID = "fake-user-token-id";
const REQUIRED_INPUTS = ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "GITHUB_OUTPUT"];

function runStateBackend({ accountTokenId = ACCOUNT_TOKEN_ID, userTokenId = USER_TOKEN_ID, unset = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sadensmol-state-backend-"));
  const script = join(dir, "state-backend.sh");
  copyFileSync(SCRIPT, script);
  copyFileSync(FAKE_CURL, join(dir, "curl"));
  chmodSync(join(dir, "curl"), 0o755);
  const curlLog = join(dir, "curl.log");
  const outputs = join(dir, "github-output");
  writeFileSync(curlLog, "");
  writeFileSync(outputs, "");
  const env = {
    PATH: `${dir}:${process.env.PATH ?? ""}`,
    HOME: dir,
    CLOUDFLARE_API_TOKEN: TOKEN,
    CLOUDFLARE_ACCOUNT_ID: ACCOUNT_ID,
    GITHUB_OUTPUT: outputs,
    FAKE_CURL_LOG: curlLog,
    FAKE_ACCOUNT_TOKEN_ID: accountTokenId,
    FAKE_USER_TOKEN_ID: userTokenId,
  };
  for (const name of unset) {
    delete env[name];
  }
  const result = spawnSync("bash", [script], { encoding: "utf8", env });
  const backend = join(dir, "backend.hcl");
  return {
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
    outputs: readFileSync(outputs, "utf8"),
    backendConfig: existsSync(backend) ? readFileSync(backend, "utf8") : undefined,
  };
}

function outputValues(outputs) {
  return Object.fromEntries(
    outputs
      .split("\n")
      .filter((line) => line.includes("="))
      .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]),
  );
}

describe("state backend script", () => {
  it("hands masked R2 keys derived from the token to later steps and writes the account endpoint", () => {
    const run = runStateBackend();

    assert.equal(run.status, 0, run.stderr);
    const secret = createHash("sha256").update(TOKEN).digest("hex");
    assert.deepEqual(outputValues(run.outputs), { access_key_id: ACCOUNT_TOKEN_ID, secret_access_key: secret });
    assert.ok(run.stdout.includes(`::add-mask::${ACCOUNT_TOKEN_ID}`), "the key id must be masked");
    assert.ok(run.stdout.includes(`::add-mask::${secret}`), "the secret key must be masked");
    assert.ok(!`${run.stdout}${run.stderr}`.includes(TOKEN), "the token must never reach the log");
    assert.match(
      run.backendConfig ?? "",
      new RegExp(`endpoints\\s*=\\s*\\{\\s*s3\\s*=\\s*"https://${ACCOUNT_ID}\\.r2\\.cloudflarestorage\\.com"\\s*\\}`),
    );
  });

  it("falls back to the user token id when the account token check gives none", () => {
    const run = runStateBackend({ accountTokenId: "" });

    assert.equal(run.status, 0, run.stderr);
    assert.equal(outputValues(run.outputs).access_key_id, USER_TOKEN_ID);
  });

  it("stops without keys or backend config when no token id can be read", () => {
    const run = runStateBackend({ accountTokenId: "", userTokenId: "" });

    assert.notEqual(run.status, 0);
    assert.ok(run.stderr.includes("cannot read the API token id"), run.stderr);
    assert.equal(run.outputs, "");
    assert.equal(run.backendConfig, undefined);
  });

  it("stops naming each required input that is missing", () => {
    for (const name of REQUIRED_INPUTS) {
      const run = runStateBackend({ unset: [name] });

      assert.notEqual(run.status, 0, `the script must stop when ${name} is missing`);
      assert.ok(run.stderr.includes(name), `the error must name ${name}: ${run.stderr}`);
      assert.equal(run.outputs, "", `no keys may be written when ${name} is missing`);
      assert.equal(run.backendConfig, undefined, `no backend config may be written when ${name} is missing`);
    }
  });
});
