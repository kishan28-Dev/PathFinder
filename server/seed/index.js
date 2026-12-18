require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const Skill = require('../models/Skill');
const Career = require('../models/Career');
const Resource = require('../models/Resource');

const skillsData = require('./data.skills');
const careersData = require('./data.careers');
const resourcesData = require('./data.resources');
const { embedAllResources } = require('../services/embeddingService');

async function seed() {
  await connectDB();

  console.log('[seed] Clearing existing careers, skills, and resources...');
  await Promise.all([Skill.deleteMany({}), Career.deleteMany({}), Resource.deleteMany({})]);

  console.log(`[seed] Inserting ${skillsData.length} skills...`);
  const insertedSkills = await Skill.insertMany(skillsData);
  const skillIdBySlug = new Map(insertedSkills.map((s) => [s.slug, s._id]));

  console.log(`[seed] Inserting ${careersData.length} careers...`);
  const careersToInsert = careersData.map((career) => ({
    ...career,
    requiredSkills: career.requiredSkills.map((slug) => {
      const id = skillIdBySlug.get(slug);
      if (!id) throw new Error(`Career "${career.name}" references unknown skill slug "${slug}"`);
      return id;
    }),
    recommendedSkills: career.recommendedSkills.map((slug) => {
      const id = skillIdBySlug.get(slug);
      if (!id) throw new Error(`Career "${career.name}" references unknown skill slug "${slug}"`);
      return id;
    }),
  }));
  await Career.insertMany(careersToInsert);

  console.log(`[seed] Inserting ${resourcesData.length} resources...`);
  const resourcesToInsert = resourcesData.map(({ skillSlug, ...resource }) => {
    const skillId = skillIdBySlug.get(skillSlug);
    if (!skillId)
      throw new Error(`Resource "${resource.title}" references unknown skill slug "${skillSlug}"`);
    return { ...resource, skill: skillId, isFree: true, isActive: true, language: 'English' };
  });
  await Resource.insertMany(resourcesToInsert);

  console.log('[seed] Done. Seeded:');
  console.log(`  - ${insertedSkills.length} skills`);
  console.log(`  - ${careersToInsert.length} careers`);
  console.log(`  - ${resourcesToInsert.length} resources`);

  // Meaning-based search needs an embedding for each resource. This downloads a small
  // model (~25 MB) the first time. If it fails (e.g. no internet), seeding still
  // succeeded — run "npm run embed" later.
  console.log('[seed] Computing search embeddings for resources (first run downloads a small model)...');
  try {
    const { embedded, total } = await embedAllResources({ force: true });
    console.log(`[seed] Embedded ${embedded}/${total} resources.`);
  } catch (err) {
    console.warn('[seed] Skipped embeddings:', err.message, '- run "npm run embed" later.');
  }

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
