// Layar Shoutout Koplo — Cloudflare Worker
// - Menyajikan halaman dari folder public/ (static assets)
// - POST /api/style : foto + prompt -> gambar hasil AI (Workers AI, image-to-image)

const MODEL = '@cf/runwayml/stable-diffusion-v1-5-img2img';
const NEGATIVE = 'nsfw, nude, naked, sexy, gore, blood, ugly, deformed, extra fingers, text, watermark, logo';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Antrian shoutout di D1. Wajib kunci operator: foto penonton tidak boleh terbuka untuk umum.
async function queue(req, env, url) {
  if (!env.OPERATOR_KEY) return json({ error: 'OPERATOR_KEY belum di-set di Cloudflare' }, 500);
  if (req.headers.get('x-key') !== env.OPERATOR_KEY) return json({ error: 'Kunci operator salah' }, 401);

  try {
    if (req.method === 'GET') {
      const { results } = await env.DB.prepare(
        'SELECT id, text, sender, photo FROM shoutouts ORDER BY created_at DESC LIMIT 50'
      ).all();
      return json({ items: results.reverse() });
    }
    if (req.method === 'POST') {
      let b;
      try { b = await req.json(); } catch { return json({ error: 'Data tidak terbaca' }, 400); }
      const id = String(b.id || '').slice(0, 64);
      const text = String(b.text || '').slice(0, 60);
      const photo = typeof b.photo === 'string' && b.photo.startsWith('data:image/') ? b.photo : null;
      if (!id || !text) return json({ error: 'Data kurang' }, 400);
      if (photo && photo.length > 1_800_000) return json({ error: 'Foto terlalu besar untuk disimpan' }, 413);
      await env.DB.prepare(
        'INSERT OR REPLACE INTO shoutouts (id, text, sender, photo, created_at) VALUES (?, ?, ?, ?, ?)'
      ).bind(id, text, String(b.from || '').slice(0, 40), photo, Date.now()).run();
      return json({ ok: true });
    }
    if (req.method === 'DELETE') {
      await env.DB.prepare('DELETE FROM shoutouts WHERE id = ?').bind(url.searchParams.get('id') || '').run();
      return json({ ok: true });
    }
    return json({ error: 'Metode tidak didukung' }, 405);
  } catch (err) {
    return json({ error: 'Database gagal: ' + (err && err.message ? err.message : 'tidak diketahui') }, 502);
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (url.pathname === '/api/queue') return queue(req, env, url);

    if (url.pathname === '/api/style') {
      if (req.method !== 'POST') return json({ error: 'Pakai POST' }, 405);

      // Kunci operator: set dengan secret OPERATOR_KEY di Cloudflare
      if (!env.OPERATOR_KEY) return json({ error: 'OPERATOR_KEY belum di-set di Cloudflare' }, 500);
      if (req.headers.get('x-key') !== env.OPERATOR_KEY) return json({ error: 'Kunci operator salah' }, 401);

      let form;
      try { form = await req.formData(); } catch { return json({ error: 'Data tidak terbaca' }, 400); }
      const file = form.get('image');
      if (!file || typeof file === 'string') return json({ error: 'Foto tidak ada' }, 400);
      if (file.size > 3_000_000) return json({ error: 'Foto terlalu besar (maks 3 MB)' }, 413);

      const prompt = String(form.get('prompt') || 'colorful retro festival poster portrait').slice(0, 400);
      const strength = clamp(Number(form.get('strength')) || 0.6, 0.3, 0.9);
      const bytes = new Uint8Array(await file.arrayBuffer());

      try {
        const out = await env.AI.run(MODEL, {
          prompt,
          negative_prompt: NEGATIVE,
          image: [...bytes],
          strength,
          num_steps: 20,
          guidance: 7.5,
        });
        return new Response(out, { headers: { 'content-type': 'image/png', 'cache-control': 'no-store' } });
      } catch (err) {
        return json({ error: 'AI gagal: ' + (err && err.message ? err.message : 'tidak diketahui') }, 502);
      }
    }

    return env.ASSETS.fetch(req);
  },
};
