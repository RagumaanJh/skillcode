const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { randomUUID } = require('crypto');
const SkillAnalysis = require('./models/SkillAnalysis');

const app = express();
const PORT = process.env.PORT || 5003;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/skill-service';
const USE_IN_MEMORY_FALLBACK = process.env.USE_IN_MEMORY_FALLBACK === 'true';
const fallbackAnalyses = [];
let useFallbackData = false;

app.use(cors());
app.use(express.json());

async function initializeDataSource() {
  if (!MONGO_URI && USE_IN_MEMORY_FALLBACK) {
    useFallbackData = true;
    console.log('Skill Service running with fallback in-memory data.');
    return;
  }

  try {
    await mongoose.connect(MONGO_URI);
    console.log('Skill Service MongoDB connected');
  } catch (err) {
    if (!USE_IN_MEMORY_FALLBACK) {
      console.error('Skill Service failed to connect to MongoDB.');
      console.error('Start MongoDB or set USE_IN_MEMORY_FALLBACK=true to run without it.');
      console.error(err.message);
      process.exit(1);
    }
    useFallbackData = true;
    console.warn('MongoDB unavailable. Skill Service running with fallback in-memory data.');
    console.warn(err.message);
  }
}

initializeDataSource().catch((err) => {
  useFallbackData = true;
  console.warn('Failed to initialize data source. Skill Service running with fallback in-memory data.');
  console.warn(err.message);
});

function normalizeSkill(value) {
  return String(value || '').trim();
}

function normalizeKey(value) {
  return normalizeSkill(value).toLowerCase();
}

function uniqueSkills(skills) {
  return Array.from(new Set((skills || []).map(normalizeSkill).filter(Boolean)));
}

app.post('/analyze', async (req, res) => {
  const { userSkills, careerSkills } = req.body;
  const userSkillsClean = uniqueSkills(userSkills);
  const careerSkillsClean = uniqueSkills(careerSkills);

  const careerByKey = new Map();
  careerSkillsClean.forEach((skill) => {
    const key = normalizeKey(skill);
    if (!key) return;
    if (!careerByKey.has(key)) careerByKey.set(key, skill);
  });

  const userKeySet = new Set(userSkillsClean.map(normalizeKey).filter(Boolean));

  const matched = [];
  const missing = [];
  careerByKey.forEach((label, key) => {
    if (userKeySet.has(key)) matched.push(label);
    else missing.push(label);
  });

  const score = careerByKey.size ? Math.round((matched.length / careerByKey.size) * 100) : 0;
  if (useFallbackData) {
    const analysis = { _id: randomUUID(), userSkills: userSkillsClean, careerSkills: careerSkillsClean, matched, missing, score };
    fallbackAnalyses.push(analysis);
    return res.json({ matched, missing, score, analysisId: analysis._id });
  }
  const analysis = await SkillAnalysis.create({ userSkills: userSkillsClean, careerSkills: careerSkillsClean, matched, missing, score });
  res.json({ matched, missing, score, analysisId: analysis._id });
});

app.listen(PORT, () => console.log(`Skill Service running on port ${PORT}`));
