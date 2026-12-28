import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { ConfigService } from '@nestjs/config';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserRole } from '../common/enums/role.enum';

@Injectable()
export class UsersService implements OnModuleInit {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    private readonly config: ConfigService,
  ) {}

  // Crea un usuario administrador inicial si no existe ningún usuario (para poder arrancar el sistema)
  async onModuleInit() {
    const count = await this.usersRepo.count();
    if (count > 0) return;

    const email = this.config.get<string>('SEED_MANAGER_EMAIL', 'gerente@demo.com');
    const password = this.config.get<string>('SEED_MANAGER_PASSWORD', 'Gerente123!');
    const name = this.config.get<string>('SEED_MANAGER_NAME', 'Gerente Principal');

    const passwordHash = await bcrypt.hash(password, 10);
    const admin = this.usersRepo.create({
      name,
      email,
      passwordHash,
      role: UserRole.ADMIN,
      active: true,
    });
    await this.usersRepo.save(admin);
    // eslint-disable-next-line no-console
    console.log(`[seed] Administrador inicial creado: ${email}`);
  }

  async create(dto: CreateUserDto, currentRole: UserRole): Promise<Omit<User, 'passwordHash'>> {
    // Solo el administrador puede crear usuarios
    if (currentRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Solo un administrador puede crear usuarios');
    }

    const roleToAssign = dto.role ?? UserRole.ADMIN;

    if (roleToAssign === UserRole.MANAGER && !dto.location?.trim()) {
      throw new BadRequestException('La ubicación es obligatoria para usuarios con rol gerente');
    }

    const email = dto.email.trim().toLowerCase();
    const exists = await this.usersRepo
      .createQueryBuilder('user')
      .where('LOWER(user.email) = :email', { email })
      .getOne();
    if (exists) throw new ConflictException('El email ya está registrado');

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = this.usersRepo.create({
      name: dto.name,
      email,
      passwordHash,
      role: roleToAssign,
      location: dto.location?.trim() || null,
      active: true,
    });
    const saved = await this.usersRepo.save(user);
    const { passwordHash: _, ...safe } = saved as any;
    return safe;
  }

  async findAll(): Promise<User[]> {
    return this.usersRepo.find({ order: { createdAt: 'DESC' } });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return user;
  }

  async findByEmailForAuth(email: string): Promise<User | null> {
    return this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('LOWER(user.email) = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  async update(id: string, dto: UpdateUserDto, currentRole: UserRole): Promise<User> {
    if (currentRole !== UserRole.ADMIN) {
      throw new ForbiddenException('Solo un administrador puede modificar usuarios');
    }
    const user = await this.findOne(id);

    if (dto.email) {
      const email = dto.email.trim().toLowerCase();
      if (email !== user.email.trim().toLowerCase()) {
        const exists = await this.usersRepo
          .createQueryBuilder('existing')
          .where('LOWER(existing.email) = :email', { email })
          .andWhere('existing.id != :id', { id })
          .getOne();
        if (exists) throw new ConflictException('El email ya está registrado');
      }
      dto.email = email;
    }

    if (dto.password) {
      (user as any).passwordHash = await bcrypt.hash(dto.password, 10);
      delete (dto as any).password;
    }

    if (typeof dto.location === 'string') {
      (dto as any).location = dto.location?.trim() || null;
    }

    const nextRole = (dto.role ?? user.role) as UserRole;
    const nextLocation = typeof dto.location === 'string' ? (dto.location?.trim() || null) : (user.location ?? null);
    if (nextRole === UserRole.MANAGER && !nextLocation) {
      throw new BadRequestException('La ubicación es obligatoria para usuarios con rol gerente');
    }

    Object.assign(user, dto);
    return this.usersRepo.save(user);
  }

  async remove(id: string): Promise<{ deleted: true }> {
    const user = await this.findOne(id);
    await this.usersRepo.remove(user);
    return { deleted: true };
  }
}
