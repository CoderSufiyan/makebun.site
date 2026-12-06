import { useEffect, useState } from 'react';

const REPO = 'CoderSufiyan/makebun.site';
const CACHE_KEY = 'makebun:gh_stars:v1';
const CACHE_TTL_MS = 10 * 60 * 1000;

interface CachedStars {
  count: number;
  ts: number;
}

export function useGitHubStars(): number | null {
  const [stars, setStars] = useState<number | null>(() => {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CachedStars;
      if (typeof parsed.count === 'number' && Date.now() - parsed.ts < CACHE_TTL_MS) {
        return parsed.count;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });

  useEffect(() => {
    let cancelled = false;
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedStars;
        if (typeof parsed.count === 'number' && Date.now() - parsed.ts < CACHE_TTL_MS) {
          return;
        }
      }
    } catch {
      // ignore
    }

    fetch(`https://api.github.com/repos/${REPO}`, {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { stargazers_count?: number } | null) => {
        if (cancelled || !data || typeof data.stargazers_count !== 'number') return;
        const count = data.stargazers_count;
        setStars(count);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ count, ts: Date.now() }));
        } catch {
          // ignore
        }
      })
      .catch(() => {
        // fail silently offline/rate-limited
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return stars;
}
