import { Transaction as DbTransaction } from 'sequelize';
import { Category } from './categories/models/category.model';
import { DEFAULT_CATEGORIES } from './categories/constants/default-categories.const';
import { getOrCreateDefaultAccount } from './accounts/account-resolution';

/**
 * Finance setup for a newly registered user: default categories and the
 * default money account. Runs inside the registration DB transaction.
 */
export async function financeOnboarding(userId: string, transaction: DbTransaction): Promise<void> {
  await Category.bulkCreate(
    DEFAULT_CATEGORIES.map((cat) => ({ ...cat, userId, isDefault: true })),
    { transaction },
  );
  await getOrCreateDefaultAccount(userId, transaction);
}
