import { Module } from '@nestjs/common'
import { MongooseModule } from '@nestjs/mongoose'

import { Cita, CitaSchema } from '../cita/schema/cita.schema'
import { Compra, CompraSchema } from '../compras/schema/compras.schema'
import { Moneda, MonedaSchema } from '../moneda/schema/moneda.schema'
import { FinanzasController } from './finanzas.controller'
import { FinanzasService } from './finanzas.service'
import {
  MovimientoFinanciero,
  MovimientoFinancieroSchema,
} from './schema/movimiento-financiero.schema'

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: MovimientoFinanciero.name,
        schema: MovimientoFinancieroSchema,
      },
      {
        name: Cita.name,
        schema: CitaSchema,
      },
      {
        name: Compra.name,
        schema: CompraSchema,
      },
      {
        name: Moneda.name,
        schema: MonedaSchema,
      },
    ]),
  ],
  controllers: [FinanzasController],
  providers: [FinanzasService],
  exports: [FinanzasService],
})
export class FinanzasModule {}
