import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { RafflesModule } from './raffles/raffles.module';
import { ClientsModule } from './clients/clients.module';
import { TicketsModule } from './tickets/tickets.module';
import { User } from './users/entities/user.entity';
import { Raffle } from './raffles/entities/raffle.entity';
import { Client } from './clients/entities/client.entity';
import { Ticket } from './tickets/entities/ticket.entity';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = config.get<string>('DATABASE_URL');
        const sslEnabled = config.get<string>('DB_SSL', 'false') === 'true';
        const base = {
          type: 'postgres' as const,
          entities: [User, Raffle, Client, Ticket],
          // MVP: auto-sync schema. Desactivar en producción y usar migraciones.
          synchronize: config.get<string>('DB_SYNCHRONIZE', 'true') === 'true',
          ssl: sslEnabled ? { rejectUnauthorized: false } : false,
        };

        if (databaseUrl) {
          return {
            ...base,
            url: databaseUrl,
          };
        }

        return {
          ...base,
          host: config.get<string>('DB_HOST', 'localhost'),
          port: parseInt(config.get<string>('DB_PORT', '5432'), 10),
          username: config.get<string>('DB_USER', 'postgres'),
          password: config.get<string>('DB_PASS', 'postgres'),
          database: config.get<string>('DB_NAME', 'raffle_db'),
        };
      },
    }),
    AuthModule,
    UsersModule,
    RafflesModule,
    ClientsModule,
    TicketsModule,
  ],
})
export class AppModule {}
