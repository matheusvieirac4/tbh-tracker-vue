/**
 * GET /api/box?id=920011  → proxy box drop table from taskbarhero.wiki
 * Cached for 1 hour (box contents rarely change)
 */
const WIKI_BASE = 'https://taskbarhero.wiki';
const WIKI_HEADERS = {
  'Referer': 'https://taskbarhero.wiki/',
  'User-Agent': 'Mozilla/5.0 (compatible; TBH-Tracker/1.0)',
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');

  const { id } = req.query;
  if (!id || !/^\d+$/.test(id)) {
    return res.status(400).json({ error: 'Invalid id' });
  }

  res.setHeader('Cache-Control', 'public, max-age=3600');

  try {
    const upstream = await fetch(`${WIKI_BASE}/data/boxes/${id}.json`, { headers: WIKI_HEADERS });
    if (!upstream.ok) return res.status(upstream.status).json({ error: `Wiki returned ${upstream.status}` });
    const data = await upstream.json();
    return res.status(200).json(data);
  } catch (e) {
    return res.status(502).json({ error: 'Failed to fetch box data' });
  }
}
