import { IsArray, ArrayNotEmpty, IsString } from 'class-validator';

export class DrawManyDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  raffleIds: string[];
}
