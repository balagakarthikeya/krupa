import React, { useEffect, useState } from "react";

// MediGuide - single-file React component
// ------------------------------
// How to use:
// 1) This is a single-file React component you can drop into a small React app (Vite/Create React App).
// 2) It uses Tailwind classes (no imports required here). If you don't use Tailwind, replace classes with your CSS.
// 3) Data source:
//    - For a quick demo the component ships with `sampleData` (below).
//    - For production, convert your Excel spreadsheet to JSON (array of objects) and either:
//         a) place it at public/data/drugs.json and fetch('/data/drugs.json')
//         b) expose an API endpoint that returns the same JSON shape
//         c) set window.__MEDIGUIDE_DATA__ = <your array> before this component mounts
//    - Example Excel -> JSON mapping expected: [{ symptom: 'Migraine', severity: 'mild', drugs: [{name:'Ibuprofen',dose:'200mg',form:'Tablet',remaining:12}], notes: '...' }, ...]
// 4) Persistence: this component persists per-drug `remaining` counts to localStorage so the UI shows "remaining" updates.

// ------------------------------
// Sample data (replace with your spreadsheet export)
const sampleData = [
  {
    id: "s1",
    symptom: "Migraine",
    severity: "mild",
    drugs: [
      { id: "d1", name: "Ibuprofen", dose: "200 mg", form: "Oral tablet", remaining: 12 },
      { id: "d2", name: "Paracetamol", dose: "500 mg", form: "Oral tablet", remaining: 8 }
    ],
    frequency: "Every 6–8 hours with food",
    sideEffects: "Stomach upset, dizziness"
  },
  {
    id: "s2",
    symptom: "Common cold",
    severity: "moderate",
    drugs: [
      { id: "d3", name: "Cold/flu combination", dose: "1 tablet", form: "Oral tablet", remaining: 20 }
    ],
    frequency: "As needed",
    sideEffects: "Drowsiness"
  },
  {
    id: "s3",
    symptom: "Fever",
    severity: "mild",
    drugs: [
      { id: "d2", name: "Paracetamol", dose: "500 mg", form: "Oral tablet", remaining: 15 }
    ],
    frequency: "Every 4–6 hours (max 4 doses/day)",
    sideEffects: "Liver warning if overdosed"
  }
];

function useLocalStorageMap(key, initial = {}) {
  const [map, setMap] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch (e) {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(map));
    } catch (e) {}
  }, [key, map]);
  return [map, setMap];
}

export default function MediGuideApp() {
  const [data, setData] = useState([]);
  const [query, setQuery] = useState("");
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useLocalStorageMap("mediguide_counts", {});
  const [showOnlyMatches, setShowOnlyMatches] = useState(true);

  useEffect(() => {
    async function load() {
      // 1) If the page set window.__MEDIGUIDE_DATA__, use it
      if (window.__MEDIGUIDE_DATA__) {
        setData(window.__MEDIGUIDE_DATA__);
        setLoading(false);
        return;
      }
      // 2) If there's a public JSON, try to fetch it
      try {
        const resp = await fetch("/data/drugs.json");
        if (resp.ok) {
          const json = await resp.json();
          setData(json);
          setLoading(false);
          return;
        }
      } catch (e) {
        // ignore
      }
      // 3) fallback to sample
      setData(sampleData);
      setLoading(false);
    }
    load();
  }, []);

  useEffect(() => {
    // merge counts into data drug objects when rendering
    setFiltered(
      data.map((s) => ({
        ...s,
        drugs: s.drugs.map((d) => ({ ...d, remaining: counts[d.id] ?? d.remaining }))
      }))
    );
  }, [data, counts]);

  useEffect(() => {
    if (!query) return;
    // keep filtered updated when query changes
    const q = query.trim().toLowerCase();
    const results = (data || []).filter((s) => {
      return (
        s.symptom.toLowerCase().includes(q) ||
        (s.severity && s.severity.toLowerCase().includes(q)) ||
        (s.notes && s.notes.toLowerCase().includes(q)) ||
        (s.drugs || []).some((d) => d.name.toLowerCase().includes(q))
      );
    });
    setFiltered(
      results.map((s) => ({
        ...s,
        drugs: s.drugs.map((d) => ({ ...d, remaining: counts[d.id] ?? d.remaining }))
      }))
    );
  }, [query, data, counts]);

  function updateRemaining(drugId, delta) {
    setCounts((prev) => {
      const prevVal = prev[drugId] ?? (() => {
        // find default from data
        for (const s of data) {
          const dd = s.drugs.find((x) => x.id === drugId);
          if (dd) return dd.remaining;
        }
        return 0;
      })();
      const next = Math.max(0, prevVal + delta);
      return { ...prev, [drugId]: next };
    });
  }

  function resultsToShow() {
    if (!query) return filtered.length ? filtered : data;
    return filtered;
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8 font-sans">
      <header className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-blue-600 flex items-center justify-center text-white font-bold">MG</div>
            <h1 className="text-2xl font-extrabold">MediGuide</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setQuery("");
                setShowOnlyMatches((s) => !s);
              }}
              className="px-3 py-1 bg-white border rounded shadow-sm"
            >
              {showOnlyMatches ? "Show all" : "Show only matches"}
            </button>
          </div>
        </div>

        <div className="mt-6 bg-white p-4 rounded-lg shadow">
          <h2 className="text-xl font-bold">What seems to be the problem?</h2>
          <p className="text-sm text-gray-500">Enter your symptom (for example "migraine", "fever", "cold")</p>

          <div className="mt-4 flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter symptom or drug name..."
              className="flex-1 border rounded px-4 py-3 shadow-inner focus:outline-none"
            />
            <button
              onClick={() => {
                // keep things simple: query change is reactive
                if (!query) setFiltered(data);
              }}
              className="px-4 py-3 bg-blue-600 text-white rounded font-semibold"
            >
              Search
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto mt-6 space-y-4">
        {loading ? (
          <div className="p-6 bg-white rounded shadow text-center">Loading...</div>
        ) : (
          (resultsToShow() || []).map((s) => (
            <section key={s.id} className="bg-white p-4 rounded-lg shadow">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg font-bold">{s.symptom} {s.severity ? `(${s.severity})` : ''}</h3>
                  {s.frequency && <p className="text-sm text-gray-500">Frequency: {s.frequency}</p>}
                  {s.sideEffects && <p className="text-sm text-red-500">Side effects: {s.sideEffects}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    title="Add to history"
                    className="px-3 py-1 bg-gray-100 rounded"
                    onClick={() => {
                      // simple history in localStorage
                      const hist = JSON.parse(localStorage.getItem('mediguide_history') || '[]');
                      hist.unshift({ symptom: s.symptom, at: new Date().toISOString() });
                      localStorage.setItem('mediguide_history', JSON.stringify(hist.slice(0,50)));
                      alert('Saved to history');
                    }}
                  >
                    + History
                  </button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                {s.drugs.map((d) => (
                  <div key={d.id} className="p-3 border rounded-lg flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-semibold">{d.name}</div>
                          <div className="text-sm text-gray-500">{d.dose} • {d.form}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-xs text-gray-400">Remaining</div>
                          <div className="text-lg font-bold">{counts[d.id] ?? d.remaining}</div>
                        </div>
                      </div>

                      <div className="mt-3 text-sm text-gray-600">Instructions: {s.frequency || 'Follow package instructions'}</div>
                    </div>

                    <div className="mt-4 flex items-center gap-2">
                      <button
                        onClick={() => updateRemaining(d.id, -1)}
                        className="px-3 py-1 rounded bg-gray-100"
                      >
                        -
                      </button>
                      <button
                        onClick={() => updateRemaining(d.id, 1)}
                        className="px-3 py-1 rounded bg-gray-100"
                      >
                        +
                      </button>

                      <button
                        onClick={() => {
                          // reset to original
                          const orig = (() => {
                            for (const ss of data) {
                              const dd = ss.drugs.find(x => x.id === d.id);
                              if (dd) return dd.remaining;
                            }
                            return 0;
                          })();
                          setCounts(prev => ({ ...prev, [d.id]: orig }));
                        }}
                        className="ml-auto px-3 py-1 rounded border"
                      >
                        Reset
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))
        )}

        {/* Empty state & history preview */}
        <section className="bg-white p-4 rounded-lg shadow">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold">Your History</h4>
            <button onClick={() => { localStorage.removeItem('mediguide_history'); alert('History cleared') }} className="text-sm">Clear</button>
          </div>
          <div className="mt-3 text-sm text-gray-600">
            {(JSON.parse(localStorage.getItem('mediguide_history') || '[]')).slice(0,6).map((h, idx) => (
              <div key={idx} className="py-1 border-b last:border-b-0">{new Date(h.at).toLocaleString()} — {h.symptom}</div>
            ))}
            {(!JSON.parse(localStorage.getItem('mediguide_history') || '[]')).length && <div className="text-gray-400">No history yet.</div>}
          </div>
        </section>

        <footer className="text-center text-xs text-gray-400">This demo app is for educational purposes only. Consult a physician for medical advice.</footer>
      </main>
    </div>
  );
}
