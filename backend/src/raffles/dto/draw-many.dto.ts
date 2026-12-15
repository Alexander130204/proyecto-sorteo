import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class DrawManyDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  raffleIds: string[];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  winnerCount?: number;
}
