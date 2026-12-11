import AuditLog from '../models/AuditLog.js';

export function audit(actor, action, patientId) {
  AuditLog.create({ actor: actor.id, actorName: actor.name, actorRole: actor.role, patient: patientId, action }).catch((e) => console.error('audit:', e.message));
}
