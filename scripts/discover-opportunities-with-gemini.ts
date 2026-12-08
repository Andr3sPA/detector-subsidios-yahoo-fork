import { connectDatabase } from "../src/db";
import { createOpportunityDiscoveryStore } from "../src/repositories/gemini-opportunity-discovery";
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
      const { candidates } = await discoverOpportunitySourceCandidates(fetch, undefined, store.searchCache);
      return candidates;
    },
    analyze: (item, observedAt) =>
      requestGeminiOpportunityProposal(item, process.env.GEMINI_API_KEY ?? "", observedAt),
  });
  console.log(JSON.stringify(result));
  if (result.status === "blocked_quota" || result.status === "failed") process.exitCode = 1;
}

main().catch(() => {
  console.error(JSON.stringify({ status: "failed", errorCode: "DISCOVERY_RUN_FAILED" }));
  process.exitCode = 1;
});
