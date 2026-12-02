import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'

import { ApiOperation, ApiTags } from '@nestjs/swagger'

import { ComprasService } from './compras.service'
import { CreateCompraDto } from './dto/create-compras.dto'
import { UpdateCompraDto } from './dto/update-compras.dto'
import { RequireModule } from '../auth/decorators/module-permissions.decorator'
import { Modulo } from '../auth/enums/modulo.enum'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { ModulePermissionsGuard } from '../auth/guards/module-permissions.guard'

@ApiTags('Compras')
@Controller('compras')
@UseGuards(JwtAuthGuard, ModulePermissionsGuard)
@RequireModule(Modulo.COMPRAS)
export class ComprasController {
  constructor(private readonly comprasService: ComprasService) {}

  // Registrar una compra
  @Post()
  @ApiOperation({
    summary: 'Registrar una compra de productos',
  })
  create(@Body() createCompraDto: CreateCompraDto) {
    return this.comprasService.create(createCompraDto)
  }

  // Obtener todas las compras
  @Get()
  @ApiOperation({
    summary: 'Obtener todas las compras',
  })
  findAll() {
    return this.comprasService.findAll()
  }

  // Obtener una compra por ID
  @Get(':id')
  @ApiOperation({
    summary: 'Obtener una compra por ID',
  })
  findOne(@Param('id') id: string) {
    return this.comprasService.findOne(id)
  }

  // Actualizar una compra
  @Patch(':id')
  @ApiOperation({
    summary: 'Actualizar una compra y ajustar el stock',
  })
  update(
    @Param('id') id: string,
    @Body() updateCompraDto: UpdateCompraDto,
  ) {
    return this.comprasService.update(id, updateCompraDto)
  }

  // Eliminar una compra
  @Delete(':id')
  @ApiOperation({
    summary: 'Eliminar una compra y revertir el stock',
  })
  remove(@Param('id') id: string) {
    return this.comprasService.remove(id)
  }
}
