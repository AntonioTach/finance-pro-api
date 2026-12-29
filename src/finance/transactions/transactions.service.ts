import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { DATABASE_PROVIDER } from '../../core/config/database.provider';
import { Sequelize } from 'sequelize-typescript';
import { Transaction, TransactionType } from './models/transaction.model';
import { Category } from '../categories/models/category.model';
import { Card, CardType } from '../cards/models/card.model';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { FilterTransactionDto } from './dto/filter-transaction.dto';
import { BudgetsService } from '../budgets/budgets.service';
import { Op, Transaction as SequelizeTransaction } from 'sequelize';
import { buildTransactionWhere } from '../common/utils/transaction-where.builder';
import { resolveTransactionAccountId } from '../accounts/account-resolution';

@Injectable()
export class TransactionsService {
  constructor(
    @Inject(DATABASE_PROVIDER)
    private readonly sequelize: Sequelize,
    private readonly budgetsService: BudgetsService,
  ) {}

  async create(
    userId: string,
    createTransactionDto: CreateTransactionDto,
  ): Promise<Transaction> {
    await this.validateCategoryOwnership(userId, createTransactionDto.categoryId);

    // Validate card if provided
    let card: Card | null = null;
    if (createTransactionDto.cardId) {
      card = await this.validateCardOwnership(userId, createTransactionDto.cardId);
      this.validateCardTransactionType(createTransactionDto.type);
    } else {
      this.validateNonCardTransactionType(createTransactionDto.type);
    }

    // Validate MSI requirements
    if (createTransactionDto.installmentMonths) {
      this.validateMsiRequirements(createTransactionDto, card);
    }

    // Create the main transaction (+ installments, if MSI) atomically: a
    // failure partway through bulk-creating installments must not leave an
    // orphaned parent row with no children.
    const transaction = await this.sequelize.transaction(async (dbTransaction) => {
      const created = await Transaction.create(
        {
          ...createTransactionDto,
          userId,
          date: new Date(createTransactionDto.date + 'T12:00:00'),
          installmentCurrent: createTransactionDto.installmentMonths ? 1 : null,
        },
        { transaction: dbTransaction },
      );

      if (createTransactionDto.installmentMonths && card) {
        await this.generateInstallments(
          created,
          card,
          userId,
          createTransactionDto,
          dbTransaction,
        );
      }

      return created;
    });

    // Check budget alerts asynchronously (non-blocking)
    this.budgetsService
      .checkAlerts(userId, createTransactionDto.categoryId)
      .catch(() => {/* silently ignore alert errors */});

    return transaction;
  }

  private validateMsiRequirements(
    dto: CreateTransactionDto,
    card: Card | null,
  ): void {
    if (!dto.cardId) {
      throw new BadRequestException('MSI purchases require a card');
    }
    if (dto.type !== TransactionType.CARD_PURCHASE) {
      throw new BadRequestException('MSI is only available for card purchases');
    }
    if (!card || card.type !== CardType.CREDIT) {
      throw new BadRequestException('MSI is only available for credit cards');
    }
    if (!card.billingCutoffDay) {
      throw new BadRequestException('Card must have a billing cutoff day configured for MSI');
    }
  }

  private async generateInstallments(
    parentTransaction: Transaction,
    card: Card,
    userId: string,
    dto: CreateTransactionDto,
    dbTransaction: SequelizeTransaction,
  ): Promise<void> {
    const totalMonths = dto.installmentMonths!;
    const purchaseDate = new Date(dto.date + 'T12:00:00');
    const cutoffDay = card.billingCutoffDay!;

    // Split the total amount into whole cents so that sum(installments) is
    // always exactly equal to the original purchase amount — a naive
    // `amount / totalMonths` division loses/gains a cent or two to rounding.
    // The leftover remainder is folded into the last installment.
    const totalCents = Math.round(dto.amount * 100);
    const baseCents = Math.floor(totalCents / totalMonths);
    const remainderCents = totalCents - baseCents * totalMonths;
    const monthlyAmount = baseCents / 100;
    const lastInstallmentAmount = (baseCents + remainderCents) / 100;

    // Month 1 is the parent transaction itself; snap its date to the card's
    // billing cutoff day too, so all N installments follow the same
    // billing-cycle placement instead of month 1 keeping the raw purchase date.
    const parentDate = this.calculateInstallmentDate(purchaseDate, cutoffDay, 1);

    // Generate installments for months 2 to N (month 1 is the parent transaction)
    const installments: Partial<Transaction>[] = [];

    for (let month = 2; month <= totalMonths; month++) {
      const installmentDate = this.calculateInstallmentDate(purchaseDate, cutoffDay, month);
      const amount = month === totalMonths ? lastInstallmentAmount : monthlyAmount;

      installments.push({
        userId,
        type: TransactionType.CARD_PURCHASE,
        amount,
        categoryId: dto.categoryId,
        description: `${dto.description} (${month}/${totalMonths})`,
        date: installmentDate,
        notes: dto.notes,
        cardId: dto.cardId,
        installmentMonths: totalMonths,
        installmentCurrent: month,
        parentTransactionId: parentTransaction.id,
      });
    }

    // Update parent transaction description, amount, and date for first installment
    await parentTransaction.update(
      {
        amount: monthlyAmount,
        description: `${dto.description} (1/${totalMonths})`,
        date: parentDate,
      },
      { transaction: dbTransaction },
    );

    // Bulk create all installments
    if (installments.length > 0) {
      await Transaction.bulkCreate(installments as any[], { transaction: dbTransaction });
    }
  }

  private calculateInstallmentDate(
    purchaseDate: Date,
    cutoffDay: number,
    installmentMonth: number,
  ): Date {
    // Calculate which billing cycle this installment falls into
    // If purchase is before cutoff, first charge is current month's cycle
    // If purchase is on/after cutoff, first charge is next month's cycle
    
    const purchaseDay = purchaseDate.getDate();
    const isBeforeCutoff = purchaseDay < cutoffDay;
    
    // Month offset: installmentMonth - 1 because first installment is current cycle
    // Plus 1 if purchase is on/after cutoff (charges start next cycle)
    const monthOffset = (installmentMonth - 1) + (isBeforeCutoff ? 0 : 1);
    
    // Build the date from year/month directly and clamp the cutoff day to the
    // target month's length: setMonth()+setDate(31) on a short month rolls
    // over into the following month and misplaces the installment.
    const targetMonthIndex = purchaseDate.getMonth() + monthOffset;
    const year = purchaseDate.getFullYear() + Math.floor(targetMonthIndex / 12);
    const month = ((targetMonthIndex % 12) + 12) % 12;
    const lastDay = new Date(year, month + 1, 0).getDate();

    return new Date(
      year,
      month,
      Math.min(cutoffDay, lastDay),
      purchaseDate.getHours(),
      purchaseDate.getMinutes(),
      purchaseDate.getSeconds(),
    );
  }

  async findAll(
    userId: string,
    filters: FilterTransactionDto,
  ): Promise<
    | Transaction[]
    | { items: Transaction[]; total: number; page: number; limit: number; totalPages: number }
  > {
    const where = buildTransactionWhere(userId, filters);
    const sortBy = filters.sortBy ?? 'date';
    const sortOrder = filters.sortOrder ?? 'DESC';
    const include = [
      { model: Category, as: 'category' },
      { model: Card, as: 'card' },
    ];

    // page/limit are only ever set when the caller explicitly asks for a page
    // (see FilterTransactionDto) — everyone else (dashboard, cash-flow, reports)
    // calls this with neither set and expects the full, unpaginated history.
    if (filters.page === undefined && filters.limit === undefined) {
      return Transaction.findAll({ where, include, order: [[sortBy, sortOrder]] });
    }

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 25;

    const { rows, count } = await Transaction.findAndCountAll({
      where,
      include,
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });

    return {
      items: rows,
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    };
  }

  async findOne(id: string, userId: string): Promise<Transaction> {
    const transaction = await Transaction.findOne({
      where: { id, userId },
      include: [
        {
          model: Category,
          as: 'category',
        },
        {
          model: Card,
          as: 'card',
        },
      ],
    });

    if (!transaction) {
      throw new NotFoundException('Transaction not found');
    }

    return transaction;
  }

  async update(
    id: string,
    userId: string,
    updateTransactionDto: UpdateTransactionDto,
  ): Promise<Transaction> {
    const transaction = await this.findOne(id, userId);

    // installmentMonths can only be set at creation time (it drives
    // generateInstallments). Changing it via a plain PATCH would silently
    // desync the row from its MSI group instead of regenerating installments.
    // Group-level edits go through updateMsiGroup/cancelMsi instead.
    if (updateTransactionDto.installmentMonths !== undefined) {
      throw new BadRequestException(
        'installmentMonths cannot be changed via update; use the MSI group endpoints (cancel-msi, msi-group) to manage an existing installment plan',
      );
    }

    if (updateTransactionDto.categoryId) {
      await this.validateCategoryOwnership(
        userId,
        updateTransactionDto.categoryId,
      );
    }

    if (updateTransactionDto.cardId) {
      await this.validateCardOwnership(userId, updateTransactionDto.cardId);
    }

    // Validate transaction type consistency
    const newType = updateTransactionDto.type || transaction.type;
    const newCardId = updateTransactionDto.cardId !== undefined 
      ? updateTransactionDto.cardId 
      : transaction.cardId;

    if (newCardId) {
      this.validateCardTransactionType(newType);
    } else {
      this.validateNonCardTransactionType(newType);
    }

    if (updateTransactionDto.date) {
      updateTransactionDto.date = new Date(updateTransactionDto.date + 'T12:00:00') as any;
    }

    // Re-apply the account rule whenever something that drives it changes
    // (on create it runs in the Transaction BeforeCreate hook).
    const payload: Record<string, unknown> = { ...updateTransactionDto };
    if (
      updateTransactionDto.accountId !== undefined ||
      updateTransactionDto.type !== undefined ||
      updateTransactionDto.cardId !== undefined
    ) {
      payload.accountId = await resolveTransactionAccountId({
        userId,
        type: newType,
        cardId: newCardId,
        accountId: updateTransactionDto.accountId ?? transaction.accountId,
      });
    }

    await transaction.update(payload);
    const updated = await this.findOne(id, userId);

    this.budgetsService
      .checkAlerts(userId, updated.categoryId)
      .catch(() => {/* silently ignore alert errors */});

    return updated;
  }

  async remove(id: string, userId: string): Promise<void> {
    const transaction = await this.findOne(id, userId);
    
    // If this is an MSI parent transaction, also delete all installments
    if (transaction.installmentMonths && !transaction.parentTransactionId) {
      await Transaction.destroy({
        where: {
          parentTransactionId: transaction.id,
          userId,
        },
      });
    }
    
    const categoryId = transaction.categoryId;
    await transaction.destroy();

    this.budgetsService
      .checkAlerts(userId, categoryId)
      .catch(() => {/* silently ignore alert errors */});
  }

  async getMsiGroup(
    id: string,
    userId: string,
  ): Promise<{ parent: Transaction; installments: Transaction[] }> {
    const transaction = await this.findOne(id, userId);
    
    // Determine the parent transaction ID
    const parentId = transaction.parentTransactionId || transaction.id;
    
    // Get the parent transaction
    const parent = await Transaction.findOne({
      where: { id: parentId, userId },
      include: [
        { model: Category, as: 'category' },
        { model: Card, as: 'card' },
      ],
    });

    if (!parent) {
      throw new NotFoundException('Parent transaction not found');
    }

    // Get all installments
    const installments = await Transaction.findAll({
      where: {
        [Op.or]: [
          { id: parentId },
          { parentTransactionId: parentId },
        ],
        userId,
      },
      include: [
        { model: Category, as: 'category' },
        { model: Card, as: 'card' },
      ],
      order: [['installmentCurrent', 'ASC']],
    });

    return { parent, installments };
  }

  async cancelMsi(
    id: string,
    userId: string,
  ): Promise<{ deletedCount: number; remainingTransaction: Transaction }> {
    const { parent, installments } = await this.getMsiGroup(id, userId);
    
    if (!parent.installmentMonths) {
      throw new BadRequestException('This transaction is not an MSI purchase');
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Find future installments to delete
    const futureInstallments = installments.filter((t) => {
      const transactionDate = new Date(t.date);
      transactionDate.setHours(0, 0, 0, 0);
      return transactionDate > today && t.id !== parent.id;
    });

    // Delete future installments
    const deletedCount = futureInstallments.length;
    if (deletedCount > 0) {
      await Transaction.destroy({
        where: {
          id: futureInstallments.map((t) => t.id),
          userId,
        },
      });
    }

    // Update parent to reflect cancellation
    const paidInstallments = installments.length - deletedCount;
    const baseDescription = parent.description.replace(/\s*\(\d+\/\d+\)\s*$/, '');
    
    await parent.update({
      description: `${baseDescription} (MSI cancelado - ${paidInstallments} pagos realizados)`,
      notes: `${parent.notes || ''}\nMSI cancelado el ${new Date().toLocaleDateString('es-MX')}. Se eliminaron ${deletedCount} cuotas pendientes.`.trim(),
    });

    return {
      deletedCount,
      remainingTransaction: await this.findOne(parent.id, userId),
    };
  }

  async updateMsiGroup(
    id: string,
    userId: string,
    updates: { description?: string; notes?: string; categoryId?: string },
  ): Promise<Transaction[]> {
    const { installments } = await this.getMsiGroup(id, userId);
    
    if (updates.categoryId) {
      await this.validateCategoryOwnership(userId, updates.categoryId);
    }

    // Update all installments
    const updateData: Record<string, unknown> = {};
    if (updates.notes !== undefined) updateData.notes = updates.notes;
    if (updates.categoryId) updateData.categoryId = updates.categoryId;

    // For description, we need to preserve the installment numbering
    for (const transaction of installments) {
      const individualUpdate: Record<string, unknown> = { ...updateData };
      
      if (updates.description !== undefined) {
        // Extract current numbering from description
        const match = transaction.description.match(/\((\d+)\/(\d+)\)$/);
        if (match) {
          individualUpdate.description = `${updates.description} (${match[1]}/${match[2]})`;
        } else {
          individualUpdate.description = updates.description;
        }
      }

      await transaction.update(individualUpdate);
    }

    // Return updated installments
    return (await this.getMsiGroup(id, userId)).installments;
  }

  async getSummary(userId: string): Promise<any> {
    const transactions: any[] = await Transaction.findAll({
      where: { userId },
      attributes: [
        'type',
        [
          this.sequelize.fn('SUM', this.sequelize.col('amount')),
          'total',
        ],
      ],
      group: ['type'],
      raw: true,
    });

    const income = transactions.find((t) => t.type === 'income')?.total || 0;
    const expense = transactions.find((t) => t.type === 'expense')?.total || 0;
    const balance = Number(income) - Number(expense);

    return {
      income: Number(income),
      expense: Number(expense),
      balance,
    };
  }

  private async validateCategoryOwnership(
    userId: string,
    categoryId: string,
  ): Promise<void> {
    const category = await Category.findByPk(categoryId);
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    if (category.userId !== userId) {
      throw new ForbiddenException('Category does not belong to user');
    }
  }

  private async validateCardOwnership(
    userId: string,
    cardId: string,
  ): Promise<Card> {
    const card = await Card.findByPk(cardId);
    if (!card) {
      throw new NotFoundException('Card not found');
    }
    if (card.userId !== userId) {
      throw new ForbiddenException('Card does not belong to user');
    }
    return card;
  }

  private validateCardTransactionType(type: TransactionType): void {
    const validCardTypes = [TransactionType.CARD_PURCHASE, TransactionType.CARD_PAYMENT];
    if (!validCardTypes.includes(type)) {
      throw new BadRequestException(
        'Card transactions must be of type CARD_PURCHASE or CARD_PAYMENT',
      );
    }
  }

  private validateNonCardTransactionType(type: TransactionType): void {
    const validNonCardTypes = [TransactionType.INCOME, TransactionType.EXPENSE];
    if (!validNonCardTypes.includes(type)) {
      throw new BadRequestException(
        'Non-card transactions must be of type INCOME or EXPENSE',
      );
    }
  }
}

