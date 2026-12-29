import { Module } from '@nestjs/common';
import { TransactionsModule } from './transactions/transactions.module';
import { CategoriesModule } from './categories/categories.module';
import { BudgetsModule } from './budgets/budgets.module';
import { ReportsModule } from './reports/reports.module';
import { CardsModule } from './cards/cards.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { CalendarModule } from './calendar/calendar.module';
import { MsiModule } from './msi/msi.module';
import { DebtsModule } from './debts/debts.module';
import { AccountsModule } from './accounts/accounts.module';
import { ReconciliationsModule } from './reconciliations/reconciliations.module';

/** Finance domain ("Finanzas" workspace). Routes keep their historical `/api/<module>` paths. */
@Module({
  imports: [
    TransactionsModule,
    CategoriesModule,
    BudgetsModule,
    ReportsModule,
    CardsModule,
    SubscriptionsModule,
    CalendarModule,
    MsiModule,
    DebtsModule,
    AccountsModule,
    ReconciliationsModule,
  ],
})
export class FinanceModule {}
