import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateTicketDto {
  @IsString()
  @Matches(/^[0-9]{1,50}$/, {
    message: 'El número de ticket/factura debe contener solo dígitos (máximo 50)',
  })
  ticketNumber: string;

  @IsString()
  @Matches(/^[\p{L} ]+$/u, {
    message: 'El nombre del cliente solo debe contener letras y espacios',
  })
  @MinLength(2, { message: 'El nombre del cliente debe tener al menos 2 caracteres' })
  @MaxLength(150, { message: 'El nombre del cliente no debe superar los 150 caracteres' })
  customerName: string;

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
  @MaxLength(120)
  location?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
