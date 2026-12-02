import { PartialType } from '@nestjs/swagger'
import { CreateCompraDto } from './create-compras.dto'

export class UpdateCompraDto extends PartialType(CreateCompraDto) {}
