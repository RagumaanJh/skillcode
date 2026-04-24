import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import api, { authConfig } from '../api';

function normalizeSkill(value) {
  return String(value || '').trim();
}

function uniqueSkills(skills) {
  return Array.from(new Set((skills || []).map(normalizeSkill).filter(Boolean)));
}

export default function SkillAnalysisPage() {
  const { token, user } = useAuth();
  const [searchParams] = useSearchParams();
  const selectedCategory = searchParams.get('category') || '';
  const selectedSkill = searchParams.get('skill') || '';

  const [careerSkills, setCareerSkills] = useState(['JavaScript', 'React', 'Node.js', 'MongoDB']);
  const [careerSkillsStatus, setCareerSkillsStatus] = useState('idle'); // idle | loading | ready | error
  const [userSkills, setUserSkills] = useState(uniqueSkills(user?.skills || []));
  const [result, setResult] = useState(null);
  const [skillInput, setSkillInput] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!selectedCategory) return;
    setCareerSkillsStatus('loading');
    api.get(`/career/skills/${selectedCategory}`, authConfig(token))
      .then((res) => {
        const nextSkills = uniqueSkills(Array.isArray(res.data) ? res.data : []);
        setCareerSkills(nextSkills);
        setCareerSkillsStatus('ready');
      })
      .catch(() => {
        setCareerSkills([]);
        setCareerSkillsStatus('error');
      });
  }, [selectedCategory, token]);

  useEffect(() => {
    setResult(null);
  }, [selectedCategory, selectedSkill]);

  useEffect(() => {
    if (!user) return;
    setUserSkills((prev) => uniqueSkills([...prev, ...(user.skills || [])]));
  }, [user]);

  const selectedSkillKey = useMemo(() => String(selectedSkill || '').trim().toLowerCase(), [selectedSkill]);

  const addSkill = () => {
    if (!skillInput.trim()) return;
    setUserSkills((prev) => uniqueSkills([...prev, skillInput]));
    setSkillInput('');
  };

  const handleAnalyze = async () => {
    try {
      const payload = { userSkills: uniqueSkills(userSkills), careerSkills: uniqueSkills(careerSkills) };
      const { data } = await api.post('/skill/analyze', payload, authConfig(token));
      setResult(data);
      localStorage.setItem('skillcodex.lastSkillAnalysis', JSON.stringify({
        category: selectedCategory,
        skill: selectedSkill,
        userSkills: payload.userSkills,
        careerSkills: payload.careerSkills,
        result: data,
        savedAt: new Date().toISOString(),
      }));
    } catch (err) {
      setResult({ score: 0, matched: [], missing: [], message: err.response?.data?.message || err.message });
    }
  };

  const handleBuildLearningPlan = () => {
    const missingSkills = result?.missing?.length ? result.missing : careerSkills;
    localStorage.setItem('skillcodex.roadmapInput', JSON.stringify({
      category: selectedCategory,
      skill: selectedSkill,
      missingSkills,
      savedAt: new Date().toISOString(),
    }));
    navigate('/roadmap', { state: { category: selectedCategory, skill: selectedSkill, missingSkills } });
  };

  return (
    <AppShell
      title="Skill Analysis"
      subtitle="Compare your current capabilities against the target stack."
      actions={<button onClick={handleBuildLearningPlan} className="btn-secondary" disabled={!result || !careerSkills.length}>Go To Roadmap</button>}
    >
      {selectedCategory || selectedSkill ? (
        <div className="card p-4">
          <div className="flex flex-wrap items-center gap-2">
            {selectedCategory ? <span className="chip chip-active">Category: {selectedCategory}</span> : null}
            {selectedSkill ? <span className="chip chip-active">Skill: {selectedSkill}</span> : null}
            {careerSkillsStatus === 'loading' ? <span className="muted text-sm">Loading target skills…</span> : null}
            {careerSkillsStatus === 'error' ? <span className="text-sm font-semibold text-rose-600">Failed to load target skills for this category.</span> : null}
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="card p-5">
          <h3 className="text-base font-extrabold">Your Skills</h3>
          <p className="muted mt-1">Add your core tools and technologies.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {userSkills.map((skill) => <span key={skill} className="chip chip-active">{skill}</span>)}
            {!userSkills.length ? <span className="muted">No skills added yet.</span> : null}
          </div>
          <div className="mt-4 flex gap-2">
            <input
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              className="field-input"
              placeholder="Add a skill"
            />
            <button type="button" onClick={addSkill} className="btn-primary">Add</button>
          </div>
        </article>

        <article className="card p-5">
          <h3 className="text-base font-extrabold">Target Career Skills</h3>
          <p className="muted mt-1">Benchmark list used for the match score.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {careerSkills.map((skill) => {
              const active = selectedSkillKey && skill.toLowerCase() === selectedSkillKey;
              return <span key={skill} className={active ? 'chip chip-active' : 'chip'}>{skill}</span>;
            })}
            {!careerSkills.length ? <span className="muted">No target skills available.</span> : null}
          </div>
        </article>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={handleAnalyze} className="btn-primary" disabled={!careerSkills.length}>Analyze Skill Match</button>
        <button onClick={handleBuildLearningPlan} className="btn-secondary" disabled={!result || !careerSkills.length}>Build Learning Plan</button>
      </div>

      {result ? (
        <article className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-extrabold">Analysis Result</h3>
            <button type="button" onClick={handleBuildLearningPlan} className="btn-secondary">
              Go To Roadmap
            </button>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-cyan-400/30 bg-cyan-500/10 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-cyan-200/90">Match Score</p>
              <p className="mt-1 text-3xl font-extrabold text-slate-50">{result.score}%</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-slate-950/25 p-3 md:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">Matched Skills</p>
              <p className="mt-1 text-sm font-semibold text-slate-100">{result.matched?.join(', ') || 'None'}</p>
            </div>
          </div>
          <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-200/90">Missing Skills</p>
            <p className="mt-1 text-sm font-semibold text-slate-100">{result.missing?.join(', ') || 'None'}</p>
          </div>
        </article>
      ) : null}
    </AppShell>
  );
}
