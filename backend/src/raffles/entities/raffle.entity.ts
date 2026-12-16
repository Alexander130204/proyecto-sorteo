import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RaffleStatus } from '../../common/enums/raffle-status.enum';
import { User } from '../../users/entities/user.entity';

@Entity('raffles')
export class Raffle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 150 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string;

  @Column({ type: 'enum', enum: RaffleStatus, default: RaffleStatus.DRAFT })
  status: RaffleStatus;

  // Lista simple de participantes (nombres/emails/tickets) para el MVP
  @Column({ type: 'text', array: true, default: '{}' })
  participants: string[];

  @Column({ name: 'winner_name', type: 'varchar', nullable: true })
  winnerName: string | null;

  @Column({ name: 'drawn_at', type: 'timestamp', nullable: true })
  drawnAt: Date | null;

  @Column({ name: 'winner_finalized_at', type: 'timestamp', nullable: true })
  winnerFinalizedAt: Date | null;

  @ManyToOne(() => User, (user) => user.raffles, { eager: true })
  @JoinColumn({ name: 'created_by_id' })
  createdBy: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
