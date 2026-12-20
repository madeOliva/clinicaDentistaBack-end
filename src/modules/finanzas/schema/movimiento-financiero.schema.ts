import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose'
import { HydratedDocument, Types } from 'mongoose'

export type MovimientoFinancieroDocument =
  HydratedDocument<MovimientoFinanciero>

export type TipoMovimientoFinanciero = 'Ingreso' | 'Gasto'
export type OrigenMovimientoFinanciero = 'cita' | 'compra'

@Schema({ collection: 'movimientos_financieros', timestamps: true })
export class MovimientoFinanciero {
  @Prop({ required: true, enum: ['Ingreso', 'Gasto'] })
  tipo!: TipoMovimientoFinanciero

  @Prop({ required: true, type: Date })
  fecha!: Date

  @Prop({ required: true, default: '' })
  descripcion!: string

  // Código de moneda guardado como dato histórico (no depende de la
  // colección de monedas ni de la operación original).
  @Prop({ required: true, default: 'SIN MONEDA' })
  moneda!: string

  @Prop({ required: true, min: 0, default: 0 })
  importe!: number

  @Prop({ required: true, enum: ['cita', 'compra'] })
  origen!: OrigenMovimientoFinanciero

  @Prop({ required: true, type: Types.ObjectId })
  origenId!: Types.ObjectId

  @Prop({ default: false })
  origenEliminado!: boolean
}

export const MovimientoFinancieroSchema = SchemaFactory.createForClass(
  MovimientoFinanciero,
)

MovimientoFinancieroSchema.index(
  { origen: 1, origenId: 1 },
  { unique: true, name: 'origen_origenId_unico' },
)

MovimientoFinancieroSchema.index({ fecha: -1 })
