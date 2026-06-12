/**
 * GET /api/prices          → returns empty bulk cache (no external dependency)
 * GET /api/prices?name=... → single-item Steam lookup
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const marketMap = require('../public/icon_market_map.json');

const STEAM_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.9',
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const { name, rarity, icon, isGear } = req.query;

  if (name && name.length > 200) {
    return res.status(400).json({ error: 'Invalid request' });
  }

  // Bulk mode: return empty cache — frontend will fall back to per-item lookup
  if (!name) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ items: {}, rates: {} });
  }

  res.setHeader('Cache-Control', 'public, max-age=300');

  const gear = isGear === 'true' || (icon && !icon.startsWith('Item_'));
  const rarityUpper = (rarity || 'COMMON').toUpperCase();

  // 1. Lookup via game data map (icon + rarity key)
  if (icon && rarityUpper !== 'COMMON') {
    const mapKey   = `${icon}|${rarityUpper}`;
    const mapName  = marketMap[mapKey];
    if (mapName) {
      const result = await queryPriceOverview(mapName);
      if (result) return res.status(200).json({ ...result, resolvedName: mapName });
    }
  }

  // 2. Fallback: try (Rarity) A/B/C/D via priceoverview
  const rarityCapital = rarityUpper !== 'COMMON' && rarityUpper !== 'UNKNOWN'
    ? rarityUpper.charAt(0) + rarityUpper.slice(1).toLowerCase()
    : null;

  const candidates = [];
  if (gear && rarityCapital) {
    ['A','B','C','D'].forEach(v => candidates.push(`${name} (${rarityCapital}) ${v}`));
  }
  candidates.push(name);

  for (const candidate of candidates) {
    const result = await queryPriceOverview(candidate);
    if (result) return res.status(200).json({ ...result, resolvedName: candidate });
  }

  // 3. Steam search fallback
  if (gear && rarityCapital) {
    const searchName = await steamSearch(name, rarityCapital);
    if (searchName) {
      const result = await queryPriceOverview(searchName);
      if (result) return res.status(200).json({ ...result, resolvedName: searchName });
    }
  }

  return res.status(200).json({ brl: null, median: null, usd: null });
}

async function queryPriceOverview(name, retries = 2) {
  const base    = 'https://steamcommunity.com/market/priceoverview/';
  const encoded = encodeURIComponent(name);
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      if (attempt > 0) await new Promise(r => setTimeout(r, 600 * attempt));
      const [brlRes, usdRes] = await Promise.all([
        fetch(`${base}?appid=3678970&currency=7&market_hash_name=${encoded}`, { headers: STEAM_HEADERS }),
        fetch(`${base}?appid=3678970&currency=1&market_hash_name=${encoded}`, { headers: STEAM_HEADERS }),
      ]);
      if (brlRes.status === 429 || usdRes.status === 429) continue;
      const [brl, usd] = await Promise.all([
        brlRes.json().catch(() => ({})),
        usdRes.json().catch(() => ({})),
      ]);
      const brlPrice = brl?.lowest_price || brl?.median_price || null;
      const usdPrice = usd?.lowest_price || null;
      if (!brlPrice && !usdPrice) return null;
      return { brl: brl?.lowest_price || null, median: brl?.median_price || null, usd: usdPrice };
    } catch { continue; }
  }
  return null;
}

async function steamSearch(name, rarityCapital) {
  const query = encodeURIComponent(`${name} (${rarityCapital})`);
  const url   = `https://steamcommunity.com/market/search/render/?query=${query}&appid=3678970&norender=1&count=5`;
  try {
    const res  = await fetch(url, { headers: STEAM_HEADERS });
    const data = await res.json().catch(() => null);
    if (!data?.results?.length) return null;
    const prefix = `${name} (${rarityCapital})`;
    const match  = data.results.find(r => r.name?.startsWith(prefix));
    return match?.name || data.results[0]?.name || null;
  } catch { return null; }
}
