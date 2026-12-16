import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RafflesService } from './raffles.service';
import { CreateRaffleDto } from './dto/create-raffle.dto';
import { UpdateRaffleDto } from './dto/update-raffle.dto';
import { AddParticipantDto } from './dto/add-participant.dto';
import { PickWinnersDto } from './dto/pick-winners.dto';
import { DrawRandomDto } from './dto/draw-random.dto';
import { DrawManyDto } from './dto/draw-many.dto';
import { RerollRaffleDto } from './dto/reroll-raffle.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../common/enums/role.enum';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('raffles')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RafflesController {
  constructor(private readonly rafflesService: RafflesService) {}

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() dto: CreateRaffleDto, @CurrentUser() user: any) {
    return this.rafflesService.create(dto, user);
  }

  // MANAGER y ADMIN pueden ver sorteos
  @Get()
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  findAll() {
    return this.rafflesService.findAll();
  }

  @Get(':id')
  @Roles(UserRole.MANAGER, UserRole.ADMIN)
  findOne(@Param('id') id: string) {
    return this.rafflesService.findOne(id);
  }

  @Post('draw-many')
  @Roles(UserRole.ADMIN)
  drawMany(@Body() dto: DrawManyDto) {
    return this.rafflesService.drawMany(dto.raffleIds, dto.location, dto.winnerCount);
  }

  @Post(':id/reroll')
  @Roles(UserRole.ADMIN)
  reroll(@Param('id') id: string, @Body() dto: RerollRaffleDto) {
    return this.rafflesService.reroll(id, dto.location);
  }

  @Post(':id/finalize-winners')
  @Roles(UserRole.ADMIN)
  finalizeWinners(@Param('id') id: string) {
    return this.rafflesService.finalizeWinners(id);
  }

  // Solo ADMIN puede editar (detalles / estado). El servicio valida transiciones.
  @Patch(':id')
  @Roles(UserRole.ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateRaffleDto) {
    return this.rafflesService.update(id, dto);
  }

  // Solo ADMIN puede gestionar participantes
  @Post(':id/participants')
  @Roles(UserRole.ADMIN)
  addParticipant(@Param('id') id: string, @Body() dto: AddParticipantDto) {
    return this.rafflesService.addParticipant(id, dto.name);
  }

  @Delete(':id/participants')
  @Roles(UserRole.ADMIN)
  removeParticipant(@Param('id') id: string, @Body() dto: AddParticipantDto) {
    return this.rafflesService.removeParticipant(id, dto.name);
  }

  // Solo ADMIN puede realizar el sorteo aleatorio simple (1 ganador)
  @Post(':id/draw')
  @Roles(UserRole.ADMIN)
  draw(@Param('id') id: string) {
    return this.rafflesService.draw(id);
  }

  // ADMIN: sorteo aleatorio desde tickets en BD (N ganadores, sin repetir y sin ganadores previos)
  @Post(':id/draw-random')
  @Roles(UserRole.ADMIN)
  drawRandom(@Param('id') id: string, @Body() dto: DrawRandomDto) {
    return this.rafflesService.drawRandomFromTickets(id, dto.count, dto.prize);
  }

  // ADMIN puede elegir ganadores manualmente (sorteo con clientes registrados por gerentes)
  @Post(':id/pick-winners')
  @Roles(UserRole.ADMIN)
  pickWinners(@Param('id') id: string, @Body() dto: PickWinnersDto) {
    return this.rafflesService.pickWinners(id, dto.winners, dto.prize);
  }

  // Solo ADMIN puede eliminar sorteos
  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id') id: string) {
    return this.rafflesService.remove(id);
  }
}
