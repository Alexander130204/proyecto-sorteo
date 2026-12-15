import { IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class CreateClientDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  @Matches(/^[0-9]{7,8}$/, {
    message: 'La cédula debe tener entre 7 y 8 dígitos numéricos',
  })
  cedula: string;

  @IsString()
  @Matches(/^[0-9]{10,11}$/, {
    message: 'El teléfono debe tener entre 10 y 11 dígitos numéricos',
  })
  phone: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
