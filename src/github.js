export async function loadProjects(cfg) {
  const { user, showRepos, hide } = cfg.github;
  const all = { name: 'More on GitHub', desc: 'All public repositories in one place.', url: 'https://github.com/' + user };
  let repos = [];
  if (showRepos) {
    try {
      const r = await fetch(`https://api.github.com/users/${user}/repos?sort=pushed&per_page=100`, { signal: AbortSignal.timeout(2500) });
      if (r.ok) repos = await r.json();
    } catch { /* offline or rate-limited: the pinned projects are enough */ }
  }
  const known = new Set(cfg.projects.map(p => p.url.toLowerCase()));
  const list = repos
    .filter(r => !r.fork && !r.archived && !hide.includes(r.name) && !known.has(r.html_url.toLowerCase()))
    .sort((a, b) => b.stargazers_count - a.stargazers_count)
    .map(r => ({ name: r.name, desc: r.description, lang: r.language, stars: r.stargazers_count, url: r.html_url }));
  return [...cfg.projects, ...list].slice(0, 5).concat(all);
}
