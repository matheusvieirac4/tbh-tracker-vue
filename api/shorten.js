/**
 * GET /api/shorten?url=... → returns { short } using is.gd free API
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')

  const { url } = req.query
  if (!url) return res.status(400).json({ error: 'missing url' })

  try {
    const target = `https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`
    const r = await fetch(target, { headers: { 'User-Agent': 'TBH-Tracker/1.0' } })
    const short = await r.text()
    if (!short.startsWith('https://is.gd/')) throw new Error('Unexpected: ' + short)
    return res.status(200).json({ short })
  } catch (e) {
    return res.status(500).json({ error: e.message })
  }
}
