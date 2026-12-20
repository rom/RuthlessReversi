// The game server API: client defaults and the high score lists. Scores are
// also kept locally, so the top 10 works offline (file://, server down).

const LOCAL = 'rr.localScores';

export async function getConfig() {
  try {
    const r = await fetch('/api/config', { cache: 'no-store' });
    if (r.ok) return await r.json();
  } catch { /* offline */ }
  return {};
}

export async function getScores(difficulty = 'all') {
  try {
    const r = await fetch(`/api/scores?difficulty=${encodeURIComponent(difficulty)}`, { cache: 'no-store' });
    if (r.ok) {
      const j = await r.json();
      return { entries: j.entries || [], online: true };
    }
  } catch { /* offline */ }
  return { entries: localScores(difficulty), online: false };
}

/** Submits a finished campaign run; returns { rank, overallRank } or null. */
export async function submitScore(entry) {
  saveLocal(entry);
  try {
    const r = await fetch('/api/scores', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
    });
    if (r.ok) return await r.json();
  } catch { /* offline */ }
  return null;
}

function localScores(difficulty) {
  let all = [];
  try { all = JSON.parse(localStorage.getItem(LOCAL) || '[]'); } catch { /* ignore */ }
  return all.filter((e) => difficulty === 'all' || e.difficulty === difficulty)
    .sort((a, b) => b.score - a.score).slice(0, 10);
}

function saveLocal(entry) {
  try {
    const all = JSON.parse(localStorage.getItem(LOCAL) || '[]');
    all.push({ ...entry, date: new Date().toISOString() });
    all.sort((a, b) => b.score - a.score);
    localStorage.setItem(LOCAL, JSON.stringify(all.slice(0, 60)));
  } catch { /* storage full or disabled */ }
}
