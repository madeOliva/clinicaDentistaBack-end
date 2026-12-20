import { Controller, Get, UseGuards } from '@nestjs/common'
import { ApiOperation, ApiTags } from '@nestjs/swagger'

import { RequireModule } from '../auth/decorators/module-permissions.decorator'
import { Modulo } from '../auth/enums/modulo.enum'
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard'
import { ModulePermissionsGuard } from '../auth/guards/module-permissions.guard'
import { FinanzasService } from './finanzas.service'

@ApiTags('Finanzas')
@Controller('finanzas')
@UseGuards(JwtAuthGuard, ModulePermissionsGuard)
@RequireModule(Modulo.FINANZAS)
export class FinanzasController {
  constructor(private readonly finanzasService: FinanzasService) {}

  @Get()
  @ApiOperation({
    summary: 'Obtener el historial financiero persistente',
  })
  findAll() {
    return this.finanzasService.findAll()
  }
}
