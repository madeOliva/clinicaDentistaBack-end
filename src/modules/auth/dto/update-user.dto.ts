
import {
  IsOptional,
  IsString,
  IsNotEmpty,
  Matches,
  MinLength,
  ArrayUnique,
  IsArray,
  IsEnum,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Modulo } from '../enums/modulo.enum';
import { Role } from '../enums/role.enum';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'usuario02' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  nombre?: string;

  @ApiPropertyOptional({ example: '+51 999 888 777' })
  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @IsNotEmpty()
  @Matches(/^[0-9+\s-]+$/, {
    message: 'El telǸfono solo debe contener nǧmeros',
  })
  telefono?: string;

  @ApiPropertyOptional({
    example: 'NuevaClaveSegura123',
    minLength: 8,
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MinLength(8)
  password?: string;

  @ApiPropertyOptional({
    enum: Role,
    example: Role.USER,
  })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({
    enum: Modulo,
    isArray: true,
    example: [Modulo.DASHBOARD, Modulo.SERVICIOS],
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(Modulo, { each: true })
  permisos?: Modulo[];

  @ApiPropertyOptional({
    enum: [Role.USER, Role.ADMIN],
    example: Role.USER,
  })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;
}
