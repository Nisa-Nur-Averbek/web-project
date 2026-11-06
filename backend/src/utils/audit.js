export const audit = (tx, actorId, action, entityType, entityId, details) =>
  tx.auditLog.create({ data: { actorId, action, entityType, entityId, details: details ?? undefined } });

export const notify = (tx, userId, type, title, body, link) =>
  tx.notification.create({ data: { userId, type, title, body: body?.slice(0, 500), link } });
