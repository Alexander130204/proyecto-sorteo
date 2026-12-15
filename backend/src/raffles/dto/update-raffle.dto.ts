import { PartialType } from '@nestjs/mapped-types';
import { CreateRaffleDto } from './create-raffle.dto';
import { IsEnum, IsOptional } from 'class-validator';
import { RaffleStatus } from '../../common/enums/raffle-status.enum';

export class UpdateRaffleDto extends PartialType(CreateRaffleDto) {
  @IsOptional()
  @IsEnum(RaffleStatus)
  status?: RaffleStatus;
}
