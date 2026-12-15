export function formatDate(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleString('es-ES', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export const STATUS_LABELS = {
  draft: 'Borrador',
  open: 'Abierto',
  closed: 'Cerrado',
  drawn: 'Realizado',
};

export const ROLE_LABELS = {
  manager: 'Gerente',
  admin: 'Administrador',
};
