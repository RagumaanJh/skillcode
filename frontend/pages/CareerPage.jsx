import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppShell from '../components/AppShell';
import api, { authConfig } from '../api';

export default function CareerPage() {
  const { token, user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [skills, setSkills] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('Programming Languages');
  const [selectedSkill, setSelectedSkill] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) {
      navigate('/login');
      return;
    }
    api.get('/career/categories', authConfig(token))
      .then((res) => setCategories(res.data))
      .catch(() => setCategories([]));
  }, [token, navigate]);

  useEffect(() => {
    if (!selectedCategory) return;
    api.get(`/career/skills/${selectedCategory}`, authConfig(token))
      .then((res) => {
        const nextSkills = Array.isArray(res.data) ? res.data : [];
        setSkills(nextSkills);
        setSelectedSkill((prev) => {
          if (prev && nextSkills.includes(prev)) return prev;
          return nextSkills[0] || '';
        });
      })
      .catch(() => {
        setSkills([]);
        setSelectedSkill('');
      });
  }, [selectedCategory, token]);

  const handleAnalyzeMatch = () => {
    const params = new URLSearchParams();
    if (selectedCategory) params.set('category', selectedCategory);
    if (selectedSkill) params.set('skill', selectedSkill);
    const query = params.toString();
    navigate(query ? `/skill-analysis?${query}` : '/skill-analysis');
  };

  return (
    <AppShell
      title="Career Path Catalog"
      subtitle="Browse categories and discover job-relevant skill stacks."
      actions={<span className="chip chip-active">Role: {user?.role || 'N/A'}</span>}
    >
      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        <section className="card p-4">
          <h3 className="text-base font-extrabold text-slate-50">Categories</h3>
          <div className="mt-3 space-y-2">
            {categories.map((category) => {
              const active = selectedCategory === category.name;
              return (
                <button
                  key={category.name}
                  onClick={() => setSelectedCategory(category.name)}
                  className={`w-full rounded-xl border px-3 py-2 text-left text-sm font-semibold transition ${
                    active
                      ? 'border-teal-200 bg-teal-50 text-teal-800'
                      : 'border-white/10 bg-slate-950/25 text-slate-200 hover:bg-slate-950/40'
                  }`}
                >
                  {category.name}
                </button>
              );
            })}
          </div>
        </section>

        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-extrabold text-slate-50">Skills for {selectedCategory}</h3>
              {selectedSkill ? <p className="muted mt-1 text-sm">Selected skill: <span className="font-semibold text-slate-200">{selectedSkill}</span></p> : null}
            </div>
            <button onClick={handleAnalyzeMatch} className="btn-secondary" disabled={!selectedCategory}>
              Analyze Match
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {skills.map((skill) => {
              const active = selectedSkill === skill;
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => setSelectedSkill(skill)}
                  className={`rounded-xl border px-3 py-3 text-left text-sm font-semibold transition ${
                    active
                      ? 'border-teal-200 bg-teal-50 text-teal-800'
                      : 'border-white/10 bg-slate-950/25 text-slate-200 hover:bg-slate-900/30'
                  }`}
                >
                  {skill}
                </button>
              );
            })}
            {!skills.length ? <p className="text-sm text-slate-500">No skills available for this category.</p> : null}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
