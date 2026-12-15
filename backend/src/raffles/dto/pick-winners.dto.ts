import { IsArray, IsOptional, IsString, ArrayMinSize } from 'class-validator';

export class PickWinnersDto {
  @IsArray()
  @IsString({ each: true })
  @ArrayMinSize(1)
  winners: string[];

  @IsOptional()
  @IsString()
  prize?: string;
}
