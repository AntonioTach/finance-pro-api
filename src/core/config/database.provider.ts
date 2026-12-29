import { Provider } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { ConfigService } from '@nestjs/config';
import { Dialect } from 'sequelize';
import { APP_MODELS } from '../../app.models';

export const DATABASE_PROVIDER = 'SEQUELIZE';

export const databaseProvider: Provider = {
  provide: DATABASE_PROVIDER,
  useFactory: async (configService: ConfigService) => {
    const isProduction = configService.get<string>('NODE_ENV') === 'production';
    const databaseUrl = configService.get<string>('DATABASE_URL');

    const sequelize = databaseUrl
      ? new Sequelize(databaseUrl, {
          dialect: 'postgres' as Dialect,
          logging: false,
          dialectOptions: { ssl: { require: true, rejectUnauthorized: false } },
          pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
          models: APP_MODELS,
          define: { timestamps: true, underscored: true },
        })
      : new Sequelize({
          dialect: 'postgres' as Dialect,
          host: configService.get<string>('DATABASE_HOST', 'localhost'),
          port: configService.get<number>('DATABASE_PORT', 5432),
          username: configService.get<string>('DATABASE_USER', 'postgres'),
          password: configService.get<string>('DATABASE_PASSWORD', 'postgres'),
          database: configService.get<string>('DATABASE_NAME', 'financepro'),
          logging: isProduction ? false : console.log,
          pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
          models: APP_MODELS,
          define: { timestamps: true, underscored: true },
        });

    try {
      await sequelize.authenticate();
    } catch (error) {
      console.error('Unable to connect to the database:', error);
      throw error;
    }

    return sequelize;
  },
  inject: [ConfigService],
};

