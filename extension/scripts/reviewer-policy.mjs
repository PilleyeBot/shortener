export const reviewerImage = "ghcr.io/pilleyebot/shortener@sha256:e8261a5baad5b2e6ed2f150f93e36e4100eed2225b4f126446b90189b06df55c";
export const reviewerServerSha = "272b8a9bfc558e7fda691908401093e0a5292db6";
export const reviewerChecks = ["immutable-server-image", "admin-create-account", "mailpit-magic-link-signin", "account-create-only-token", "production-extension-request", "emitted-short-url-redirect", "token-revocation", "owned-cleanup"];
export function verifyReviewerSmoke(receipt, expected) {
  return Boolean(receipt && receipt.schema === 1 && receipt.stage === "complete" &&
    receipt.image === reviewerImage && receipt.serverSha === reviewerServerSha &&
    ["sourceSha", "artifactSha256", "sourceArchiveSha256", "runId", "runAttempt"].every(key => receipt[key] === expected[key] && typeof expected[key] === "string" && expected[key].length > 0) &&
    Object.keys(receipt.checks || {}).length === reviewerChecks.length &&
    reviewerChecks.every(key => receipt.checks[key] === "passed"));
}
