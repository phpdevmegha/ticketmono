export const ticketCode = (id: number) => `TKT-${String(id).padStart(4, '0')}`;

export const statusLabel = (status: string) =>
  status
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
