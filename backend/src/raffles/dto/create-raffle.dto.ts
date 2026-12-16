import { IsArray, IsOptional, IsString, MinLength } from 'class-validator';

export class CreateRaffleDto {
  @IsString()
  @MinLength(3)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  participants?: string[];
}
