module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  const id = req.query.id;
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!id || !token || !/^[a-zA-Z0-9_-]{5,100}$/.test(id)) return res.status(400).json({ error: 'Parameter status tidak valid.' });
  try {
    const response = await fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(response.status).json({ error: data.error?.message || 'Gagal membaca status deployment.' });
    return res.status(200).json({ id: data.id, url: data.url, readyState: data.readyState, status: data.status });
  } catch {
    return res.status(500).json({ error: 'Tidak dapat memeriksa status deployment.' });
  }
};
