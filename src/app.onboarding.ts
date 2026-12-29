import { Transaction as DbTransaction } from 'sequelize';
import { financeOnboarding } from './finance/finance-onboarding';

type OnboardingHook = (userId: string, transaction: DbTransaction) => Promise<void>;

/**
 * Composition root for user registration: each domain seeds what a new user
 * needs. `core/users` only calls `runUserOnboarding`, so it never imports a
 * domain directly.
 */
const ONBOARDING_HOOKS: OnboardingHook[] = [financeOnboarding];

export async function runUserOnboarding(userId: string, transaction: DbTransaction): Promise<void> {
  for (const hook of ONBOARDING_HOOKS) {
    await hook(userId, transaction);
  }
}
