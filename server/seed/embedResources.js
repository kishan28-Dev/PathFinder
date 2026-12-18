// Computes meaning-based search embeddings for resources.
//   npm run embed          -> only resources that do not have one yet
//   npm run embed -- --all -> recompute for every resource
require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const { embedAllResources } = require('../services/embeddingService');

async function main() {
  await connectDB();
  const force = process.argv.includes('--all');
  console.log(`[embed] Computing embeddings (${force ? 'all resources' : 'missing only'})...`);
  const { embedded, total } = await embedAllResources({ force });
  console.log(`[embed] Done: ${embedded}/${total} resources embedded.`);
  if (embedded < total)
    console.log(
      '[embed] Some were skipped — the embedding model could not be loaded. Check your internet connection.'
    );
  await mongoose.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error('[embed] Failed:', err);
  process.exit(1);
});
