import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Client } from './entities/client.entity';
import { CreateClientDto } from './dto/create-client.dto';
import { UpdateClientDto } from './dto/update-client.dto';
import { User } from '../users/entities/user.entity';

@Injectable()
export class ClientsService {
  constructor(
    @InjectRepository(Client)
    private readonly clientsRepo: Repository<Client>,
  ) {}

  async create(dto: CreateClientDto, creator: User): Promise<Client> {
    const cedula = dto.cedula.trim();
    const phone = dto.phone.trim();
    const exists = await this.clientsRepo.findOne({ where: { cedula } });
    if (exists) throw new ConflictException('Ya existe un cliente con esa cédula');

    const client = this.clientsRepo.create({
      name: dto.name.trim(),
      cedula,
      phone,
      notes: dto.notes?.trim() || null,
      createdBy: { id: creator.id } as User,
    });
    return this.clientsRepo.save(client);
  }

  async findAll(): Promise<Client[]> {
    return this.clientsRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<Client> {
    const client = await this.clientsRepo.findOne({ where: { id } });
    if (!client) throw new NotFoundException('Cliente no encontrado');
    return client;
  }

  async update(id: string, dto: UpdateClientDto): Promise<Client> {
    const client = await this.findOne(id);
    if (typeof dto.name === 'string') dto.name = dto.name.trim();
    if (typeof dto.cedula === 'string') {
      dto.cedula = dto.cedula.trim();
      const exists = await this.clientsRepo.findOne({ where: { cedula: dto.cedula } });
      if (exists && exists.id !== id) throw new ConflictException('Ya existe un cliente con esa cédula');
    }
    if (typeof dto.phone === 'string') dto.phone = dto.phone.trim();
    if (typeof dto.notes === 'string') dto.notes = dto.notes.trim();

    Object.assign(client, {
      ...dto,
      notes: dto.notes === '' ? null : (dto.notes ?? client.notes),
    });
    return this.clientsRepo.save(client);
  }

  async remove(id: string): Promise<{ deleted: true }> {
    const client = await this.findOne(id);
    await this.clientsRepo.remove(client);
    return { deleted: true };
  }
}
