/**
 * Dev-only API `/info` fallback when migration-planner is not running locally.
 * Keep {@link DEV_STUB_SERVED_AGENT_VERSION} in sync with stub discovery sources.
 */

export const DEV_STUB_SERVED_AGENT_VERSION = "1.4.0";

export type DevStubApiVersionInfo = {
  apiVersionName: string;
  apiGitCommit: string;
  agentVersionName: string;
  agentGitCommit: string;
};

export const getDevStubApiVersionInfo = (): DevStubApiVersionInfo => ({
  apiVersionName: "dev-stub",
  apiGitCommit: "stub",
  agentVersionName: DEV_STUB_SERVED_AGENT_VERSION,
  agentGitCommit: "stub",
});
