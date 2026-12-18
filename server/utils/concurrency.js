// Runs async jobs in parallel, but never more than `limit` at the same time.
// Used for AI calls: fully parallel is fast, but Groq's free tier has a
// requests-per-minute limit, so we cap how many run at once.
async function mapWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runNext() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await worker(items[index], index);
    }
  }

  const runners = Array.from({ length: Math.min(limit, items.length) }, runNext);
  await Promise.all(runners);
  return results;
}

module.exports = { mapWithConcurrency };
