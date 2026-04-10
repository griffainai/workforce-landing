module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { email, source } = req.body || {};
  if (!email || !email.includes('@')) return res.status(400).json({ error: 'Invalid email' });

  const TOKEN = process.env.GITHUB_TOKEN;
  const OWNER = 'griffainai';
  const REPO  = 'workforce-landing';
  const PATH  = 'waitlist.json';
  const API   = `https://api.github.com/repos/${OWNER}/${REPO}/contents/${PATH}`;
  const HEADERS = {
    'Authorization': `token ${TOKEN}`,
    'Accept': 'application/vnd.github.v3+json',
    'Content-Type': 'application/json'
  };

  try {
    // 1. Read current waitlist
    let list = [];
    let sha  = null;
    const get = await fetch(API, { headers: HEADERS });
    if (get.ok) {
      const data = await get.json();
      sha  = data.sha;
      list = JSON.parse(Buffer.from(data.content, 'base64').toString('utf8'));
    }

    // 2. Skip duplicate emails
    if (list.find(e => e.email === email)) {
      return res.status(200).json({ ok: true, duplicate: true });
    }

    // 3. Append new subscriber
    list.push({
      email,
      source: source || 'unknown',
      joinedAt: new Date().toISOString()
    });

    // 4. Commit updated waitlist back to GitHub
    const body = {
      message: `waitlist: add ${email}`,
      content: Buffer.from(JSON.stringify(list, null, 2)).toString('base64'),
      ...(sha && { sha })
    };
    await fetch(API, { method: 'PUT', headers: HEADERS, body: JSON.stringify(body) });

    return res.status(200).json({ ok: true, total: list.length });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to save' });
  }
};
