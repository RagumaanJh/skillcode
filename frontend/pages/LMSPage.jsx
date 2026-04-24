import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSearchParams } from 'react-router-dom';
import AppShell from '../components/AppShell';
import api, { authConfig } from '../api';

function normalizeSkill(value) {
  return String(value || '').trim();
}

function uniqueSkills(skills) {
  return Array.from(new Set((skills || []).map(normalizeSkill).filter(Boolean)));
}

function loadJson(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function computeRoadmapSkills() {
  const lastRoadmap = loadJson('skillcodex.lastRoadmap');
  const roadmapInput = loadJson('skillcodex.roadmapInput');

  const fromInput = uniqueSkills(roadmapInput?.missingSkills);
  const fromStructured = uniqueSkills(lastRoadmap?.structured?.map((item) => item.skill));

  const merged = uniqueSkills([...fromInput, ...fromStructured]);
  if (merged.length) return merged;

  return [];
}

export default function LMSPage() {
  const [course, setCourse] = useState(null);
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [roadmapSkills, setRoadmapSkills] = useState(() => computeRoadmapSkills());

  const querySkill = normalizeSkill(searchParams.get('skill'));
  const [selectedSkill, setSelectedSkill] = useState(() => querySkill || normalizeSkill(localStorage.getItem('skillcodex.lmsSkill')) || roadmapSkills[0] || 'Docker');
  const [skillPinned, setSkillPinned] = useState(Boolean(querySkill));

  useEffect(() => {
    if (!roadmapSkills.length) return;
    if (querySkill && roadmapSkills.includes(querySkill)) return;
    if (selectedSkill && roadmapSkills.includes(selectedSkill)) return;
    setSelectedSkill(roadmapSkills[0]);
  }, [querySkill, roadmapSkills, selectedSkill]);

  useEffect(() => {
    const reload = () => setRoadmapSkills(computeRoadmapSkills());
    reload();
    window.addEventListener('focus', reload);
    window.addEventListener('skillcodex:roadmap-updated', reload);
    return () => {
      window.removeEventListener('focus', reload);
      window.removeEventListener('skillcodex:roadmap-updated', reload);
    };
  }, []);

  useEffect(() => {
    if (skillPinned) return;
    const lastAdded = normalizeSkill(localStorage.getItem('skillcodex.lastAddedRoadmapSkill'));
    if (!lastAdded) return;
    if (!roadmapSkills.includes(lastAdded)) return;
    if (selectedSkill === lastAdded) return;
    setSelectedSkill(lastAdded);
    const next = new URLSearchParams(searchParams);
    next.set('skill', lastAdded);
    setSearchParams(next);
  }, [roadmapSkills, searchParams, selectedSkill, setSearchParams, skillPinned]);

  useEffect(() => {
    if (!token) return;
    if (!selectedSkill) return;
    localStorage.setItem('skillcodex.lmsSkill', selectedSkill);
    api.get(`/content/${selectedSkill}`, authConfig(token))
      .then((res) => setCourse(res.data))
      .catch((err) => {
        const message = err.response?.data?.message || err.message || 'No content available.';
        setCourse({ skill: selectedSkill, description: message, milestones: [] });
      });
  }, [selectedSkill, token]);

  const handleSelectSkill = (skill) => {
    setSkillPinned(true);
    setSelectedSkill(skill);
    const next = new URLSearchParams(searchParams);
    next.set('skill', skill);
    setSearchParams(next);
  };

  return (
    <AppShell
      title="Learning Hub"
      subtitle="Structured milestones, resource links, and practical assignments."
      actions={<span className="chip">Skill Focus: {selectedSkill}</span>}
    >
      <section className="card p-5">
        <h3 className="text-base font-extrabold text-slate-50">Roadmap Skills</h3>
        <p className="muted mt-1">Pick a roadmap skill to view its learning milestones.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {roadmapSkills.map((skill) => (
            <button
              key={skill}
              type="button"
              onClick={() => handleSelectSkill(skill)}
              className={skill === selectedSkill ? 'chip chip-active' : 'chip'}
            >
              {skill}
            </button>
          ))}
          {!roadmapSkills.length ? <span className="muted">No roadmap found yet. Generate one in Roadmap Builder first.</span> : null}
        </div>
      </section>

      {!course ? (
        <div className="card p-6">
          <p className="text-sm text-slate-300">Loading course content...</p>
        </div>
      ) : (
        <>
          <section className="card p-5">
            <h3 className="text-xl font-extrabold text-slate-50">{course.skill} Learning Roadmap</h3>
            <p className="mt-2 text-sm text-slate-300">{course.description}</p>
          </section>

          <div className="grid gap-4">
            {course.milestones?.map((milestone) => (
              <article key={milestone._id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 className="text-lg font-extrabold text-slate-50">{milestone.title}</h4>
                    <p className="mt-1 text-sm text-slate-300">{milestone.description}</p>
                  </div>
                  <span className={`chip ${milestone.completed ? 'chip-active' : ''}`}>
                    {milestone.completed ? 'Completed' : 'Pending'}
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">Resources</p>
                  <div className="mt-2 grid gap-2">
                    {milestone.resources?.map((resource) => (
                      <a
                        key={resource}
                        href={resource}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl border border-white/10 bg-slate-950/25 px-3 py-2 text-sm font-semibold text-cyan-300 hover:bg-slate-900/30"
                      >
                        {resource}
                      </a>
                    ))}
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/25 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">Assignment</p>
                  <p className="mt-1 text-sm text-slate-200">{milestone.assignment?.question}</p>
                  <p className="mt-2 text-xs font-semibold text-slate-300">Score: {milestone.assignment?.score}</p>
                </div>
              </article>
            ))}
            {!course.milestones?.length ? (
              <div className="card p-6">
                <p className="text-sm text-slate-300">No milestones available for {course.skill} yet.</p>
              </div>
            ) : null}
          </div>
        </>
      )}
    </AppShell>
  );
}
