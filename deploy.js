const ALLOWED = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  try {
    const { token, name, target, files } = req.body || {};
    if (!token || typeof token !== 'string' || token.length > 500) return res.status(400).json({ error: 'Vercel Access Token tidak valid.' });
    if (!name || !ALLOWED.test(name)) return res.status(400).json({ error: 'Nama project tidak valid. Gunakan huruf kecil, angka, dan tanda hubung.' });
    if (!['production', 'preview'].includes(target)) return res.status(400).json({ error: 'Target deployment tidak valid.' });
    if (!Array.isArray(files) || !files.length || files.length > 100) return res.status(400).json({ error: 'Daftar file tidak valid (maksimal 100 file).' });
    let total = 0;
    for (const f of files) {
      if (!f || typeof f.file !== 'string' || typeof f.data !== 'string' || f.encoding !== 'base64') return res.status(400).json({ error: 'Format file tidak valid.' });
      if (f.file.startsWith('/') || f.file.split('/').includes('..') || f.file.includes('\\')) return res.status(400).json({ error: 'Path file tidak diizinkan.' });
      total += Buffer.from(f.data, 'base64').length;
      if (total > 3.2 * 1024 * 1024) return res.status(413).json({ error: 'Ukuran project melewati batas 3,2 MB.' });
    }
    if (!files.some(f => f.file === 'index.html')) return res.status(400).json({ error: 'File index.html wajib ada di root project.' });

    const payload = {
      name,
      files,
      target: target === 'production' ? 'production' : undefined,
      projectSettings: { framework: null, buildCommand: null, devCommand: null, installCommand: null, outputDirectory: null }
    };
    // Do not log or persist the user's Vercel token.
    const upstream = await fetch('https://api.vercel.com/v13/deployments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const msg = data.error && data.error.message ? data.error.message : `Vercel API error (${upstream.status}).`;
      return res.status(upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502).json({ error: msg });
    }
    return res.status(200).json({ id: data.id, url: data.url, readyState: data.readyState, target: data.target });
  } catch (err) {
    return res.status(500).json({ error: 'Terjadi kesalahan server saat menghubungi Vercel.' });
  }
};
