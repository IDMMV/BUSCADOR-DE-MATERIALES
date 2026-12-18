import {
  corsHeaders,
  parseBody,
  resolveAuthUser,
  hydrateUsersFromDrive,
  sanitizeUser,
  writeTmpUsers,
  syncUsersToDriveServer
} from '../_auth-lib.js';

export default async function handler(req, res) {
  corsHeaders(res, 'POST, OPTIONS', req);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Método no permitido' });

  const authUser = await resolveAuthUser(req);
  if (!authUser) {
    return res.status(401).json({ ok: false, error: 'Sesión requerida.' });
  }

  const body = parseBody(req);
  const rawOrder = Array.isArray(body?.sidebarOrder) ? body.sidebarOrder : null;
  if (!rawOrder) {
    return res.status(400).json({ ok: false, error: 'Lista de orden inválida.' });
  }
  const cleanOrder = Array.from(new Set(
    rawOrder
      .map(v => String(v || '').trim())
      .filter(v => /^[A-Za-z0-9_-]{2,64}$/.test(v))
  )).slice(0, 30);

  const store = await hydrateUsersFromDrive(true);
  const user = (store.userAccounts || []).find(
    u => u.id === authUser.id || String(u.username || '').toUpperCase() === String(authUser.username).toUpperCase()
  );
  if (!user) {
    return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
  }

  const now = new Date().toISOString();
  const reqTs = String(body?.updatedAt || '').trim();
  const ts = reqTs && !Number.isNaN(Date.parse(reqTs)) ? reqTs : now;
  user.sidebarOrder = cleanOrder;
  user.sidebarOrderUpdatedAt = ts;
  user.updatedAt = now;

  writeTmpUsers(store);
  const syncedToDrive = await syncUsersToDriveServer().catch(() => false);
  return res.status(200).json({
    ok: true,
    syncedToDrive: Boolean(syncedToDrive),
    user: sanitizeUser(user)
  });
}
