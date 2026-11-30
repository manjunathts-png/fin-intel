// Starts the "Refresh Radar Cache" workflow via GitHub's workflow_dispatch API
// on Cloudflare's cron, which is punctual where GitHub's schedule is not.
// Secret: GH_DISPATCH_TOKEN, a fine-grained token with Actions read/write on
// the repo (set by the deploy workflow).

export const TARGETS = {
  "30 23 * * MON-FRI": "all",
  "10 4 * * MON-FRI": "intraday",
  "0 7 * * MON-FRI": "intraday",
  "15 10 * * MON-FRI": "stocks",
};

export async function dispatch(env, target, fetchImpl = fetch) {
  const url = `https://api.github.com/repos/${env.REPO}/actions/workflows/${env.WORKFLOW}/dispatches`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "fin-intel-scheduler",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ref: env.REF, inputs: { target } }),
  });
  if (res.status !== 204) {
    throw new Error(`dispatch ${target} failed: HTTP ${res.status} ${await res.text()}`);
  }
  return res.status;
}

export default {
  async scheduled(event, env, ctx) {
    const target = TARGETS[event.cron];
    if (!target) throw new Error(`no target for cron "${event.cron}"`);
    ctx.waitUntil(dispatch(env, target).then(() => console.log(`dispatched ${target}`)));
  },
};
