// Seeds the global RAG knowledge base — financial planning rules, Indian
// tax law summaries (FY2025-26), IRDAI/SEBI guidelines. Reviewed-content
// model per SRS §12.4: every doc carries a source tag and effective date.
import { pool } from './index';
import { seedGlobalKnowledge } from '../services/rag';
import { KB } from './knowledge';


async function main() {
  const added = await seedGlobalKnowledge(KB);
  console.log(`✓ Knowledge base: ${KB.length} docs total, ${added} newly added (existing ones refreshed)`);
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
