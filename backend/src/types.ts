import type { Role } from '../../shared/src/constants';

export type AppEnv = {
  Variables: {
    accountId: number;
    role: Role;
  };
};

export type { Role };
