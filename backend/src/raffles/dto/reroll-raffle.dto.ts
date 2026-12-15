import { IsOptional, IsString, MaxLength } from 'class-validator';

export class RerollRaffleDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string;
}
