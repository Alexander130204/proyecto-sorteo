import { IsInt, IsOptional, IsString, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class DrawRandomDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  count: number;

  @IsOptional()
  @IsString()
  prize?: string;
}
