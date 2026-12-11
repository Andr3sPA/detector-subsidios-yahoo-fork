import { connectDatabase } from "../src/db";
import { createOpportunityDiscoveryStore } from "../src/repositories/gemini-opportunity-discovery";
import { discoverOfficialPageCandidates } from "../src/services/sources/official-page-discovery";
import { discoverOpportunitySourceCandidates } from "../src/services/sources/opportunity-discovery";
import {
  requestGeminiOpportunityProposal,
  runGeminiOpportunityDiscovery,
} from "../src/services/sources/gemini-opportunity-discovery";

async function main() {
  const store = createOpportunityDiscoveryStore(connectDatabase());
  const result = await runGeminiOpportunityDiscovery(store, {
    apiKey: process.env.GEMINI_API_KEY,
    discover: async () => {
      const officialPages = await discoverOfficialPageCandidates();
      const { candidates } = await discoverOpportunitySourceCandidates(fetch, undefined, store.searchCache);
      return [...officialPages, ...candidates];
    },
    analyze: (item, observedAt, apiKey) =>
      requestGeminiOpportunityProposal(item, apiKey, observedAt),
  });
  console.log(JSON.stringify(result));
  if (result.status === "blocked_quota" || result.status === "failed") process.exitCode = 1;
}

main().catch(() => {
  console.error(JSON.stringify({ status: "failed", errorCode: "DISCOVERY_RUN_FAILED" }));
  process.exitCode = 1;
});
