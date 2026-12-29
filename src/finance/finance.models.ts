import { Transaction } from './transactions/models/transaction.model';
import { Category } from './categories/models/category.model';
import { Budget } from './budgets/models/budget.model';
import { BudgetAlert } from './budgets/models/budget-alert.model';
import { BudgetPeriodSnapshot } from './budgets/models/budget-period-snapshot.model';
import { Card } from './cards/models/card.model';
import { Subscription } from './subscriptions/models/subscription.model';
import { SubscriptionPayment } from './subscriptions/models/subscription-payment.model';
import { SubscriptionPriceHistory } from './subscriptions/models/subscription-price-history.model';
import { Debt } from './debts/models/debt.model';
import { DebtPayment } from './debts/models/debt-payment.model';
import { Account } from './accounts/models/account.model';
import { AccountTransfer } from './accounts/models/account-transfer.model';
import { Reconciliation } from './reconciliations/models/reconciliation.model';
import { ReconciliationItem } from './reconciliations/models/reconciliation-item.model';

/** Every Sequelize model of the finance domain (registered by the composition root). */
export const FINANCE_MODELS = [
  Transaction,
  Category,
  Budget,
  BudgetAlert,
  BudgetPeriodSnapshot,
  Card,
  Subscription,
  SubscriptionPayment,
  SubscriptionPriceHistory,
  Debt,
  DebtPayment,
  Account,
  AccountTransfer,
  Reconciliation,
  ReconciliationItem,
];
