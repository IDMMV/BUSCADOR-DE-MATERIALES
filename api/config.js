import {
  corsHeaders,
  getSavedConfig,
  saveConfig,
  parseBody,
  resolveAuthUser,
  isAllowedScriptUrl,
  cleanConfigUrl
} from './_auth-lib.js';

export default async function handler(req, res) {
  corsHeaders(res, 'GET, POST, OPTIONS', req);
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const authUser = await resolveAuthUser(req);

  if (req.method === 'POST') {
    if (!authUser) {
      return res.status(401).json({ ok: false, error: 'Sesión de administrador requerida.' });
    }
    if (authUser.role !== 'admin') {
      return res.status(403).json({ ok: false, error: 'Permisos insuficientes. Se requiere rol de Administrador.' });
    }
    const body = parseBody(req);
    const rawUrl = (body?.scriptUrl || body?.url || '').trim();
    if (rawUrl && !isAllowedScriptUrl(rawUrl)) {
      return res.status(400).json({ ok: false, error: 'URL no permitida. Solo se aceptan enlaces HTTPS de Google Apps Script (script.google.com).' });
    }
    const url = cleanConfigUrl(rawUrl);
    const token = (body?.scriptToken || body?.token || '').trim();
    const saved = saveConfig(url, token);
    return res.status(200).json({ ok: true, config: saved });
  }

  const cfg = getSavedConfig();
  const isAdmin = authUser?.role === 'admin';
  return res.status(200).json({
    configured: Boolean(cfg.scriptUrl),
    scriptUrl: cfg.scriptUrl,
    hasToken: Boolean(cfg.scriptToken),
    scriptToken: isAdmin ? cfg.scriptToken : ''
  });
}
