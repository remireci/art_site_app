// Temporarily restrict on-demand AI retrieval.
const BLOCK_AI_AGENTS = true;

// Additional known crawlers we do not want.
const blockedUserAgents = [
  "GPTBot",
  "ClaudeBot",
  "Claude-Web",
  "CCBot",
  "Bytespider",
  "Amazonbot",
  "GoogleOther",
  "PetalBot",
  "Meta-ExternalAgent",
  "SemrushBot",
  "AhrefsBot",
  "AhrefsSiteAudit",
  "AwarioBot",
  "DotBot",
  "MJ12bot",
  "YandexBot",
  "Factset_spyderbot",
  "LINER Bot",
  "Timpibot",
].map((agent) => agent.toLowerCase());

function forbidden(reason) {
  return new Response("Forbidden", {
    status: 403,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-ArtNow-Block-Reason": reason,
    },
  });
}

export default function trafficFilter(request) {
  const url = new URL(request.url);

  let pathname = url.pathname.toLowerCase();

  try {
    pathname = decodeURIComponent(pathname).toLowerCase();
  } catch {
    return forbidden("invalid-path");
  }

  const userAgent = (request.headers.get("user-agent") || "").toLowerCase();

  const category = (
    request.headers.get("netlify-agent-category") || ""
  ).toLowerCase();

  const [agentType, agentSubtype] = category.split(";");

  // 1. Block probes for sensitive files.
  const sensitivePath =
    /(?:^|\/)\.env(?:[._-][^/]*|\d+)?(?:\/|$)/i.test(pathname) ||
    /\.php(?:[./]|$)/i.test(pathname) ||
    /(?:^|\/)(google-credentials|gcp-sa)\.json$/i.test(pathname) ||
    /(?:^|\/)\.git(?:\/|$)/i.test(pathname);

  if (sensitivePath) {
    return forbidden("sensitive-path");
  }

  // 2. Block on-demand AI agents.
  if (BLOCK_AI_AGENTS && agentType === "ai-agent") {
    return forbidden("ai-agent");
  }

  // 3. Block bulk AI crawlers.
  if (agentType === "crawler" && agentSubtype === "ai") {
    return forbidden("ai-crawler");
  }

  // 4. Block additional named crawlers.
  if (blockedUserAgents.some((agent) => userAgent.includes(agent))) {
    return forbidden("blocked-user-agent");
  }

  // 5. Continue normal Netlify request processing.
  return;
}

export const config = {
  path: "/*",
};
