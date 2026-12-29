import { User } from './core/users/models/user.model';
import { FINANCE_MODELS } from './finance/finance.models';
import { LIFE_MODELS } from './life/life.models';

/**
 * Composition root for the database: every model of every domain.
 * Adding a domain = export its `<DOMAIN>_MODELS` and spread it here.
 */
export const APP_MODELS = [User, ...FINANCE_MODELS, ...LIFE_MODELS];
