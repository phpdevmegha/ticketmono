export const ticketCode = (id: number) => `TKT-${String(id).padStart(4, '0')}`;

export const label = (value: string) =>
  value
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

export const formatDate = (iso: string) => new Date(iso).toLocaleString();