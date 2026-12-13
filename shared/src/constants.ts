export const EXEC_ROLES = [
  'chair',
  'vc',
  'mum',
  'dad',
  'os',
  'secretary',
  'treasurer',
  'prayer-sec',
] as const;

export const NON_EXEC_ROLES = ['facilitator'] as const;

export const ALL_ROLES = [...EXEC_ROLES, ...NON_EXEC_ROLES] as const;

export type Role = (typeof ALL_ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  chair: 'Chair',
  vc: 'Vice Chair',
  mum: 'Mum',
  dad: 'Dad',
  os: 'OS',
  secretary: 'Secretary',
  treasurer: 'Treasurer',
  'prayer-sec': 'Prayer Secretary',
  facilitator: 'Facilitator',
  'facilitator': 'Facilitator',
};

export const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;
