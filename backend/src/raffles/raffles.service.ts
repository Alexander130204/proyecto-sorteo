import {
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Raffle } from './entities/raffle.entity';
import { CreateRaffleDto } from './dto/create-raffle.dto';
import { UpdateRaffleDto } from './dto/update-raffle.dto';
import { RaffleStatus } from '../common/enums/raffle-status.enum';
import { User } from '../users/entities/user.entity';
import { Ticket } from '../tickets/entities/ticket.entity';

@Injectable()
export class RafflesService implements OnModuleInit {
  constructor(
    @InjectRepository(Raffle)
    private readonly rafflesRepo: Repository<Raffle>,
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
  ) {}

  async onModuleInit() {
    await this.rafflesRepo
      .createQueryBuilder()
      .delete()
      .from(Raffle)
      .where('LOWER(TRIM(title)) = :title', { title: 'sorteo general' })
      .execute();
  }

  async create(dto: CreateRaffleDto, creator: User): Promise<Raffle> {
    const raffle = this.rafflesRepo.create({
      title: dto.title,
      description: dto.description,
      participants: dto.participants ?? [],
      status: RaffleStatus.OPEN,
      createdBy: { id: creator.id } as User,
    });
    return this.rafflesRepo.save(raffle);
  }

  async findAll(): Promise<Raffle[]> {
    return this.rafflesRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<Raffle> {
    const raffle = await this.rafflesRepo.findOne({ where: { id } });
    if (!raffle) throw new NotFoundException('Sorteo no encontrado');
    return raffle;
  }

  async update(id: string, dto: UpdateRaffleDto): Promise<Raffle> {
    const raffle = await this.findOneRaw(id);

    // No permitir editar un sorteo ya realizado
    if (raffle.status === RaffleStatus.DRAWN) {
      throw new BadRequestException('No se puede modificar un sorteo que ya fue realizado');
    }

    if (dto.status) {
      // El estado DRAWN solo se obtiene mediante el endpoint de sorteo (draw)
      if (dto.status === RaffleStatus.DRAWN) {
        throw new BadRequestException(
          'No se puede marcar como DRAWN manualmente; usa el endpoint /raffles/:id/draw o /pick-winners',
        );
      }
      if (dto.status === RaffleStatus.DRAFT) {
        throw new BadRequestException('No se puede dejar un sorteo como borrador');
      }
      this.assertValidTransition(raffle.status, dto.status);
    }

    Object.assign(raffle, dto);
    return this.rafflesRepo.save(raffle);
  }

  async addParticipant(id: string, name: string): Promise<Raffle> {
    const raffle = await this.findOneRaw(id);
    if (raffle.status !== RaffleStatus.OPEN) {
      throw new BadRequestException('Solo se pueden agregar participantes cuando el sorteo está ABIERTO');
    }
    const normalized = name.trim();
    if (!normalized) throw new BadRequestException('El nombre del participante es requerido');
    if (raffle.participants.includes(normalized)) {
      throw new BadRequestException('El participante ya está registrado en este sorteo');
    }
    raffle.participants.push(normalized);
    return this.rafflesRepo.save(raffle);
  }

  async removeParticipant(id: string, name: string): Promise<Raffle> {
    const raffle = await this.findOneRaw(id);
    if (raffle.status !== RaffleStatus.OPEN) {
      throw new BadRequestException('Solo se pueden quitar participantes cuando el sorteo está ABIERTO');
    }
    const idx = raffle.participants.indexOf(name);
    if (idx === -1) throw new NotFoundException('Participante no encontrado en este sorteo');
    raffle.participants.splice(idx, 1);
    return this.rafflesRepo.save(raffle);
  }

  async draw(id: string): Promise<Raffle> {
    const raffle = await this.findOneRaw(id);
    if (raffle.status === RaffleStatus.DRAWN) {
      throw new BadRequestException('Este sorteo ya fue realizado');
    }
    if (![RaffleStatus.OPEN, RaffleStatus.CLOSED].includes(raffle.status)) {
      throw new BadRequestException('El sorteo debe estar ABIERTO o CERRADO para poder realizarlo');
    }
    if (!raffle.participants || raffle.participants.length === 0) {
      throw new BadRequestException('No hay participantes para realizar el sorteo');
    }

    const winnerIndex = Math.floor(Math.random() * raffle.participants.length);
    raffle.winnerName = raffle.participants[winnerIndex];
    raffle.status = RaffleStatus.DRAWN;
    raffle.drawnAt = new Date();
    return this.rafflesRepo.save(raffle);
  }

  // Sortea varios sorteos a la vez, sin repetir personas entre sorteos ni ganadores del mismo sorteo
  async drawMany(ids: string[], location?: string | null, winnerCount = 1): Promise<Raffle[]> {
    const uniqueIds = Array.from(new Set((ids || []).filter(Boolean)));
    if (uniqueIds.length === 0) throw new BadRequestException('Selecciona al menos un sorteo');
    if (!Number.isSafeInteger(winnerCount) || winnerCount < 1) {
      throw new BadRequestException('La cantidad de ganadores por sorteo debe ser un entero mayor que cero');
    }

    const raffles: Raffle[] = [];
    for (const id of uniqueIds) {
      const r = await this.findOneRaw(id);
      if (r.status !== RaffleStatus.OPEN && r.status !== RaffleStatus.CLOSED) {
        throw new BadRequestException(`El sorteo "${r.title}" debe estar ABIERTO o CERRADO para sortear`);
      }
      raffles.push(r);
    }

    const tickets = await this.ticketsRepo.find();
    const drawnRaffles = await this.rafflesRepo.find({ where: { status: RaffleStatus.DRAWN } });
    const alreadyWon = new Set<string>();
    for (const r of drawnRaffles) {
      if (uniqueIds.includes(r.id)) continue;
      for (const w of this.splitWinnerNames(r.winnerName)) {
        const c = this.extractCedula(w);
        if (c) alreadyWon.add(c);
      }
    }

    const selectedLocation = String(location || '').trim();
    const eligibleMap = new Map<string, Ticket>();
    for (const t of tickets) {
      const cedula = (t.cedula || '').trim();
      if (!cedula || alreadyWon.has(cedula)) continue;
      if (selectedLocation && (t.location || '').trim() !== selectedLocation) continue;
      if (!eligibleMap.has(cedula)) eligibleMap.set(cedula, t);
    }
    const eligible = Array.from(eligibleMap.values());

    const requiredTickets = raffles.length * winnerCount;
    if (!Number.isSafeInteger(requiredTickets) || requiredTickets < 1 || eligible.length < requiredTickets) {
      throw new BadRequestException(
        `Solo hay ${eligible.length} ticket(s) disponible(s) y se necesitan ${requiredTickets} para ` +
        `${raffles.length} sorteo(s) con ${winnerCount} ganador(es) cada uno.`,
      );
    }

    // Selección aleatoria sin repetición para toda la tanda
    const pool = [...eligible];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const saved: Raffle[] = [];
    for (let i = 0; i < raffles.length; i++) {
      const r = raffles[i];
      const winners = pool.slice(i * winnerCount, (i + 1) * winnerCount);
      r.winnerName = winners.map((ticket) => this.ticketWinnerLabel(ticket)).join(', ');
      r.status = RaffleStatus.DRAWN;
      r.drawnAt = new Date();
      saved.push(await this.rafflesRepo.save(r));
    }
    return saved;
  }

  async reroll(id: string, location?: string | null): Promise<Raffle> {
    return this.rafflesRepo.manager.transaction(async (manager) => {
      const rafflesRepo = manager.getRepository(Raffle);
      const raffle = await rafflesRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write', tables: ['raffles'] },
        loadEagerRelations: false,
      });
      if (!raffle) throw new NotFoundException('Sorteo no encontrado');
      if (raffle.status !== RaffleStatus.DRAWN) {
        throw new BadRequestException('Solo se puede volver a sortear un sorteo ya realizado');
      }
      if (raffle.winnerFinalizedAt) {
        throw new BadRequestException('Los ganadores ya fueron confirmados y sus tickets eliminados');
      }
      const winnerCount = Math.max(1, this.splitWinnerNames(raffle.winnerName).length);

      const tickets = await manager.getRepository(Ticket).find();
      const drawnRaffles = await rafflesRepo.find({ where: { status: RaffleStatus.DRAWN } });
      const alreadyWon = new Set<string>();
      for (const drawnRaffle of drawnRaffles) {
        if (drawnRaffle.id === raffle.id) continue;
        for (const winner of this.splitWinnerNames(drawnRaffle.winnerName)) {
          const cedula = this.extractCedula(winner);
          if (cedula) alreadyWon.add(cedula);
        }
      }

      const selectedLocation = String(location || '').trim();
      const eligibleMap = new Map<string, Ticket>();
      for (const ticket of tickets) {
        const cedula = (ticket.cedula || '').trim();
        if (!cedula || alreadyWon.has(cedula)) continue;
        if (selectedLocation && (ticket.location || '').trim() !== selectedLocation) continue;
        if (!eligibleMap.has(cedula)) eligibleMap.set(cedula, ticket);
      }
      const eligible = Array.from(eligibleMap.values());
      if (eligible.length < winnerCount) {
        throw new BadRequestException(
          `Solo hay ${eligible.length} ticket(s) disponible(s) para volver a sortear y se necesitan ${winnerCount}.`,
        );
      }

      const pool = [...eligible];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      raffle.winnerName = pool
        .slice(0, winnerCount)
        .map((ticket) => this.ticketWinnerLabel(ticket))
        .join(', ');
      raffle.drawnAt = new Date();
      return rafflesRepo.save(raffle);
    });
  }

  async finalizeWinners(id: string): Promise<{ raffle: Raffle; deletedTickets: number }> {
    return this.rafflesRepo.manager.transaction(async (manager) => {
      const rafflesRepo = manager.getRepository(Raffle);
      const ticketsRepo = manager.getRepository(Ticket);
      const raffle = await rafflesRepo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write', tables: ['raffles'] },
        loadEagerRelations: false,
      });
      if (!raffle) throw new NotFoundException('Sorteo no encontrado');
      if (raffle.status !== RaffleStatus.DRAWN) {
        throw new BadRequestException('Primero debes realizar el sorteo');
      }
      if (raffle.winnerFinalizedAt) {
        return { raffle, deletedTickets: 0 };
      }

      const winningTickets = new Map<string, Ticket>();
      for (const winner of this.splitWinnerNames(raffle.winnerName)) {
        const match = winner.match(/^\s*(\d{1,50})\s*-\s*.+?\s+\((\d{7,8})\)(?:\s*·\s*(.+))?\s*$/);
        if (!match) {
          throw new BadRequestException(
            'No se pudo identificar de forma segura uno de los tickets ganadores; no se eliminó ningún ticket',
          );
        }

        const [, ticketNumber, cedula, recordedLocation] = match;
        const candidates = await ticketsRepo.find({ where: { ticketNumber, cedula } });
        const location = recordedLocation?.trim();
        const exactMatches = location && location !== 'Ubicación no registrada'
          ? candidates.filter((ticket) => (ticket.location || '').trim() === location)
          : candidates;

        if (exactMatches.length !== 1 || winningTickets.has(exactMatches[0]?.id)) {
          throw new BadRequestException(
            'No se pudo identificar de forma única uno de los tickets ganadores; no se eliminó ningún ticket',
          );
        }
        winningTickets.set(exactMatches[0].id, exactMatches[0]);
      }

      if (winningTickets.size === 0) {
        throw new BadRequestException('Este sorteo no tiene tickets ganadores para eliminar');
      }

      const ticketsToDelete = Array.from(winningTickets.values());
      await ticketsRepo.remove(ticketsToDelete);
      raffle.winnerFinalizedAt = new Date();
      const savedRaffle = await rafflesRepo.save(raffle);
      return { raffle: savedRaffle, deletedTickets: ticketsToDelete.length };
    });
  }

  // Sorteo aleatorio: toma N tickets desde BD (elegibles) y guarda ganadores automáticamente
  async drawRandomFromTickets(id: string, count: number, prize?: string | null): Promise<Raffle> {
    const raffle = await this.findOneRaw(id);
    if (raffle.status === RaffleStatus.DRAWN) {
      throw new BadRequestException('Este sorteo ya fue realizado');
    }
    if (![RaffleStatus.OPEN, RaffleStatus.CLOSED].includes(raffle.status)) {
      throw new BadRequestException('El sorteo debe estar ABIERTO o CERRADO para poder realizarlo');
    }
    if (count < 1) throw new BadRequestException('La cantidad de ganadores debe ser al menos 1');

    const tickets = await this.ticketsRepo.find();
    if (tickets.length === 0) {
      throw new BadRequestException('No hay tickets registrados para realizar el sorteo');
    }

    const drawnRaffles = await this.rafflesRepo.find({ where: { status: RaffleStatus.DRAWN } });
    const alreadyWon = new Set<string>();
    for (const r of drawnRaffles) {
      if (r.id === raffle.id) continue;
      for (const w of this.splitWinnerNames(r.winnerName)) {
        const c = this.extractCedula(w);
        if (c) alreadyWon.add(c);
      }
    }

    // Elegibles: tickets cuya cédula no haya ganado antes. También evitamos repetir cédula dentro del mismo sorteo.
    const eligibleMap = new Map<string, Ticket>();
    for (const t of tickets) {
      const cedula = (t.cedula || '').trim();
      if (!cedula || alreadyWon.has(cedula)) continue;
      if (!eligibleMap.has(cedula)) eligibleMap.set(cedula, t); // una entrada por persona
    }
    const eligible = Array.from(eligibleMap.values());

    if (eligible.length === 0) {
      throw new BadRequestException('No hay tickets disponibles: todos los participantes ya ganaron un sorteo anterior');
    }
    if (count > eligible.length) {
      throw new BadRequestException(
        'Solo hay ' + eligible.length + ' ticket(s) disponible(s) para sortear (sin ganadores previos). No puedes pedir ' + count + '.'
      );
    }

    // Selección aleatoria sin repetición
    const pool = [...eligible];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const winners = pool.slice(0, count);
    const winnerLabels = winners.map((t) => this.ticketWinnerLabel(t));

    // Guardar participantes como todos los tickets elegibles (para trazabilidad) y marcar ganadores
    raffle.participants = Array.from(new Set([...(raffle.participants || []), ...eligible.map((t) => t.ticketNumber + ' - ' + t.customerName + ' (' + t.cedula + ')')]));
    raffle.winnerName = winnerLabels.join(', ');
    if (prize && prize.trim()) {
      const note = 'Premio: ' + prize.trim();
      raffle.description = raffle.description ? (raffle.description + '\n' + note) : note;
    }
    raffle.status = RaffleStatus.DRAWN;
    raffle.drawnAt = new Date();
    return this.rafflesRepo.save(raffle);
  }

  // Permite al administrador elegir manualmente a los ganadores (desde tickets registrados por gerentes)
  async pickWinners(id: string, winners: string[], prize?: string | null): Promise<Raffle> {
    const raffle = await this.findOneRaw(id);
    if (raffle.status === RaffleStatus.DRAWN) {
      throw new BadRequestException('Este sorteo ya fue realizado');
    }
    const cleaned = Array.from(new Set((winners || []).map((w) => (w || '').trim()).filter(Boolean)));
    if (cleaned.length === 0) {
      throw new BadRequestException('Debes seleccionar al menos un ganador');
    }

    // No permitir que una persona (misma cédula) gane más de un sorteo
    const cedulas = cleaned
      .map((w) => this.extractCedula(w))
      .filter((c): c is string => !!c);

    if (cedulas.length !== cleaned.length) {
      throw new BadRequestException(
        'No se pudo identificar la cédula de uno o más ganadores. Selecciona tickets válidos.',
      );
    }

    const duplicatedInRequest = this.findDuplicates(cedulas);
    if (duplicatedInRequest.length > 0) {
      throw new BadRequestException('No puedes seleccionar la misma persona (misma cédula) más de una vez');
    }

    const drawnRaffles = await this.rafflesRepo.find({ where: { status: RaffleStatus.DRAWN } });
    const alreadyWon = new Set<string>();
    for (const r of drawnRaffles) {
      if (r.id === raffle.id) continue;
      for (const w of this.splitWinnerNames(r.winnerName)) {
        const c = this.extractCedula(w);
        if (c) alreadyWon.add(c);
      }
    }

    const blocked = cedulas.filter((c) => alreadyWon.has(c));
    if (blocked.length > 0) {
      throw new BadRequestException(
        `Estas personas ya ganaron un sorteo anterior y no pueden volver a ganar: ${blocked.join(', ')}`,
      );
    }

    // Asegurar que los ganadores queden registrados como participantes
    const current = new Set(raffle.participants || []);
    cleaned.forEach((w) => current.add(w));
    raffle.participants = Array.from(current);

    raffle.winnerName = cleaned.join(', ');
    if (prize && prize.trim()) {
      const note = `Premio: ${prize.trim()}`;
      raffle.description = raffle.description ? `${raffle.description}\n${note}` : note;
    }
    raffle.status = RaffleStatus.DRAWN;
    raffle.drawnAt = new Date();
    return this.rafflesRepo.save(raffle);
  }

  async remove(id: string): Promise<{ deleted: true }> {
    const raffle = await this.findOneRaw(id);
    await this.rafflesRepo.remove(raffle);
    return { deleted: true };
  }

  private async findOneRaw(id: string): Promise<Raffle> {
    const raffle = await this.rafflesRepo.findOne({ where: { id } });
    if (!raffle) throw new NotFoundException('Sorteo no encontrado');
    return raffle;
  }

  private assertValidTransition(current: RaffleStatus, next: RaffleStatus) {
    const allowed: Record<RaffleStatus, RaffleStatus[]> = {
      [RaffleStatus.DRAFT]: [RaffleStatus.OPEN],
      [RaffleStatus.OPEN]: [RaffleStatus.CLOSED],
      [RaffleStatus.CLOSED]: [RaffleStatus.OPEN, RaffleStatus.DRAWN],
      [RaffleStatus.DRAWN]: [],
    };

    if (!allowed[current].includes(next)) {
      throw new BadRequestException(
        `Transición de estado inválida: ${current} -> ${next}`,
      );
    }
  }

  private extractCedula(value: string): string | null {
    // Formato esperado del ticket ganador: "TICKET - Nombre (CEDULA)"
    const match = value.match(/\((\d{7,8})\)\s*$/);
    if (match) return match[1];
    // fallback: cualquier secuencia de 7-8 dígitos
    const digits = value.match(/\b(\d{7,8})\b/);
    return digits ? digits[1] : null;
  }

  private ticketWinnerLabel(ticket: Ticket): string {
    const location = ticket?.location?.trim() || 'Ubicación no registrada';
    return `${ticket.ticketNumber} - ${ticket.customerName} (${ticket.cedula}) · ${location}`;
  }

  private splitWinnerNames(winnerName: string | null): string[] {
    if (!winnerName) return [];
    return winnerName.split(',').map((s) => s.trim()).filter(Boolean);
  }

  private findDuplicates(values: string[]): string[] {
    const seen = new Set<string>();
    const dup = new Set<string>();
    for (const v of values) {
      if (seen.has(v)) dup.add(v);
      seen.add(v);
    }
    return Array.from(dup);
  }
}

