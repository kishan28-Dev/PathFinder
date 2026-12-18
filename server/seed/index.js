require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const Skill = require('../models/Skill');
const Career = require('../models/Career');
const Resource = require('../models/Resource');

const skillsData = require('./data.skills');
const careersData = require('./data.careers');
const resourcesData = require('./data.resources');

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

  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('[seed] Failed:', err);
  process.exit(1);
});
