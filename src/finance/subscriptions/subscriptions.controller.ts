import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
} from '@nestjs/common';
import { SubscriptionsService } from './subscriptions.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { UpdateSubscriptionDto } from './dto/update-subscription.dto';
import { CreateSubscriptionPaymentDto } from './dto/create-subscription-payment.dto';
import { JwtAuthGuard } from '../../core/auth/guards/jwt-auth.guard';
import { GetUser } from '../../core/common/decorators/get-user.decorator';
import { User } from '../../core/users/models/user.model';

@Controller('subscriptions')
@UseGuards(JwtAuthGuard)
export class SubscriptionsController {
  constructor(private readonly subscriptionsService: SubscriptionsService) {}

  @Post()
  create(
    @GetUser() user: User,
    @Body() createSubscriptionDto: CreateSubscriptionDto,
  ) {
    return this.subscriptionsService.create(user.id, createSubscriptionDto);
  }

  @Get()
  findAll(@GetUser() user: User) {
    return this.subscriptionsService.findAll(user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @GetUser() user: User) {
    return this.subscriptionsService.findOne(id, user.id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @GetUser() user: User,
    @Body() updateSubscriptionDto: UpdateSubscriptionDto,
  ) {
    return this.subscriptionsService.update(id, user.id, updateSubscriptionDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @GetUser() user: User) {
    return this.subscriptionsService.remove(id, user.id);
  }

  @Post(':id/payments')
  addPayment(
    @Param('id') id: string,
    @GetUser() user: User,
    @Body() dto: CreateSubscriptionPaymentDto,
  ) {
    return this.subscriptionsService.addPayment(id, user.id, dto);
  }

  @Delete(':id/payments/:paymentId')
  removePayment(
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
    @GetUser() user: User,
  ) {
    return this.subscriptionsService.removePayment(id, paymentId, user.id);
  }
}
