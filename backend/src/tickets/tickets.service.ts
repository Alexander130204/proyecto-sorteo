import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Ticket } from './entities/ticket.entity';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { User } from '../users/entities/user.entity';

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(Ticket)
    private readonly ticketsRepo: Repository<Ticket>,
  ) {}

  private normalize(value: string | null | undefined): string {
    return (value || '').trim().toLowerCase();
  }

  private async findByTicketNumber(
    ticketNumber: string,
    location: string | null,
    excludeId?: string,
  ): Promise<Ticket | null> {
    const query = this.ticketsRepo
      .createQueryBuilder('t')
      .where('LOWER(TRIM(t.ticketNumber)) = :ticketNumber', { ticketNumber: this.normalize(ticketNumber) });

    if (location === null) {
      query.andWhere('t.location IS NULL');
    } else {
      query.andWhere('LOWER(TRIM(t.location)) = :location', { location: this.normalize(location) });
    }

    if (excludeId) query.andWhere('t.id != :excludeId', { excludeId });

    return query.getOne();
  }

  async create(dto: CreateTicketDto, creator: User): Promise<Ticket> {
    const ticketNumber = dto.ticketNumber.trim();
    const location = dto.location?.trim() || creator?.location?.trim() || null;

    // El número de ticket no se puede repetir, a menos que sea de distinta ubicación
    const existing = await this.findByTicketNumber(ticketNumber, location);
    if (existing) {
      throw new ConflictException('Ya existe un ticket/factura con ese número en esta ubicación');
    }

    const ticket = this.ticketsRepo.create({
      ticketNumber,
      customerName: dto.customerName.trim(),
      cedula: dto.cedula.trim(),
      phone: dto.phone.trim(),
      location,
      notes: dto.notes?.trim() || null,
      createdBy: { id: creator.id } as User,
    });
    return this.ticketsRepo.save(ticket);
  }

  async findAll(): Promise<Ticket[]> {
    return this.ticketsRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<Ticket> {
    const ticket = await this.ticketsRepo.findOne({ where: { id } });
    if (!ticket) throw new NotFoundException('Ticket no encontrado');
    return ticket;
  }

  async update(id: string, dto: UpdateTicketDto): Promise<Ticket> {
    const ticket = await this.findOne(id);

    if (typeof dto.ticketNumber === 'string') dto.ticketNumber = dto.ticketNumber.trim();
    if (typeof dto.customerName === 'string') dto.customerName = dto.customerName.trim();
    if (typeof dto.cedula === 'string') dto.cedula = dto.cedula.trim();
    if (typeof dto.phone === 'string') dto.phone = dto.phone.trim();
    if (typeof dto.notes === 'string') dto.notes = dto.notes.trim();

    const nextTicketNumber = dto.ticketNumber ?? ticket.ticketNumber;
    const nextLocation = typeof dto.location === 'string'
      ? (dto.location?.trim() || null)
      : (ticket.location ?? null);
    const existing = await this.findByTicketNumber(nextTicketNumber, nextLocation, id);
    if (existing) {
      throw new ConflictException('Ya existe un ticket/factura con ese número en esta ubicación');
    }

    Object.assign(ticket, {
      ...dto,
      location: typeof dto.location === 'string' ? nextLocation : ticket.location,
      notes: dto.notes === '' ? null : (dto.notes ?? ticket.notes),
    });
    return this.ticketsRepo.save(ticket);
  }

  async remove(id: string): Promise<{ deleted: true }> {
    const ticket = await this.findOne(id);
    await this.ticketsRepo.remove(ticket);
    return { deleted: true };
  }
}
