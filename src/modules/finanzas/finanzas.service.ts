import { Injectable } from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'

import { Cita, EstadoAtencion, EstadoPago } from '../cita/schema/cita.schema'
import { Compra } from '../compras/schema/compras.schema'
import { Moneda } from '../moneda/schema/moneda.schema'
import {
  MovimientoFinanciero,
  OrigenMovimientoFinanciero,
  TipoMovimientoFinanciero,
} from './schema/movimiento-financiero.schema'

type CitaParaFinanzas = {
  _id: Types.ObjectId
  estadoAtencion: EstadoAtencion
  estadoPago: EstadoPago
  fecha: Date
  fechaRealizacion?: Date | null
  precioCobrado?: number
  monedaCobro?: Types.ObjectId | null
}

type CompraParaFinanzas = {
  _id: Types.ObjectId
  fechaCompra: Date
  total: number
  monedaCodigo?: string
  moneda?: Types.ObjectId | { tipoMoneda?: string } | null
  producto?: Types.ObjectId | { nombre?: string } | null
}

interface DatosMovimiento {
  tipo: TipoMovimientoFinanciero
  fecha: Date | string
  descripcion: string
  moneda: string
  importe: number
  origen: OrigenMovimientoFinanciero
  origenId: Types.ObjectId | string
}

@Injectable()
export class FinanzasService {
  constructor(
    @InjectModel(MovimientoFinanciero.name)
    private readonly movimientoModel: Model<MovimientoFinanciero>,

    @InjectModel(Cita.name)
    private readonly citaModel: Model<Cita>,

    @InjectModel(Compra.name)
    private readonly compraModel: Model<Compra>,

    @InjectModel(Moneda.name)
    private readonly monedaModel: Model<Moneda>,
  ) {}

  private normalizarMoneda(moneda?: string | null): string {
    const codigo = moneda?.trim()
    return codigo ? codigo : 'SIN MONEDA'
  }

  private async resolverMoneda(
    monedaId?: Types.ObjectId | string | null,
  ): Promise<string> {
    if (!monedaId) return 'SIN MONEDA'

    const id = String(monedaId)

    if (!Types.ObjectId.isValid(id)) return 'SIN MONEDA'

    const moneda = await this.monedaModel
      .findById(id)
      .select('tipoMoneda')
      .lean()
      .exec()

    return this.normalizarMoneda(moneda?.tipoMoneda)
  }

  private async guardarMovimiento(datos: DatosMovimiento): Promise<void> {
    const origenIdTexto = String(datos.origenId)

    if (!Types.ObjectId.isValid(origenIdTexto)) return

    const origenId = new Types.ObjectId(origenIdTexto)
    const fecha =
      datos.fecha instanceof Date ? datos.fecha : new Date(datos.fecha)
    const importe = Number(datos.importe)
    const filtro = { origen: datos.origen, origenId }
    const cambios = {
      tipo: datos.tipo,
      fecha: Number.isNaN(fecha.getTime()) ? new Date() : fecha,
      descripcion: datos.descripcion,
      moneda: this.normalizarMoneda(datos.moneda),
      importe: Number.isFinite(importe) && importe >= 0 ? importe : 0,
      origenEliminado: false,
    }

    try {
      await this.movimientoModel
        .findOneAndUpdate(
          filtro,
          {
            $set: cambios,
            $setOnInsert: { origen: datos.origen, origenId },
          },
          { upsert: true, new: true, runValidators: true },
        )
        .exec()
    } catch (error) {
      // Dos sincronizaciones simultáneas pueden intentar insertar el
      // mismo movimiento; en ese caso basta con actualizarlo.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: unknown }).code === 11000
      ) {
        await this.movimientoModel
          .updateOne(filtro, { $set: cambios })
          .exec()
        return
      }

      throw error
    }
  }

  // Guarda o actualiza el ingreso de una cita realizada y pagada.
  async registrarIngresoDeCita(cita: CitaParaFinanzas): Promise<void> {
    if (
      cita.estadoAtencion !== EstadoAtencion.REALIZADA ||
      cita.estadoPago !== EstadoPago.PAGADO
    ) {
      return
    }

    const moneda = await this.resolverMoneda(cita.monedaCobro)

    await this.guardarMovimiento({
      tipo: 'Ingreso',
      fecha: cita.fechaRealizacion ?? cita.fecha,
      descripcion: `Pago de cita #${cita._id.toString().slice(-6)}`,
      moneda,
      importe: Number(cita.precioCobrado) || 0,
      origen: 'cita',
      origenId: cita._id,
    })
  }

  // Guarda o actualiza el gasto de una compra.
  async registrarGastoDeCompra(
    compra: CompraParaFinanzas,
    nombreProducto?: string,
  ): Promise<void> {
    let moneda = compra.monedaCodigo

    if (!moneda) {
      if (
        compra.moneda &&
        typeof compra.moneda === 'object' &&
        'tipoMoneda' in compra.moneda
      ) {
        moneda = compra.moneda.tipoMoneda
      } else {
        moneda = await this.resolverMoneda(
          compra.moneda as Types.ObjectId | string | null | undefined,
        )
      }
    }

    let nombre = nombreProducto

    if (
      !nombre &&
      compra.producto &&
      typeof compra.producto === 'object' &&
      'nombre' in compra.producto
    ) {
      nombre = compra.producto.nombre
    }

    await this.guardarMovimiento({
      tipo: 'Gasto',
      fecha: compra.fechaCompra,
      descripcion: `Compra: ${nombre?.trim() || 'Producto'}`,
      moneda: this.normalizarMoneda(moneda),
      importe: Number(compra.total) || 0,
      origen: 'compra',
      origenId: compra._id,
    })
  }

  // El movimiento se conserva aunque se borre la cita o compra original;
  // solo se marca para poder identificarlo.
  async marcarOrigenEliminado(
    origen: OrigenMovimientoFinanciero,
    origenId: string,
  ): Promise<void> {
    if (!Types.ObjectId.isValid(origenId)) return

    await this.movimientoModel
      .updateMany(
        { origen, origenId: new Types.ObjectId(origenId) },
        { $set: { origenEliminado: true } },
      )
      .exec()
  }

  // Vuelca al libro los ingresos y gastos que ya existían antes de
  // empezar a usar esta colección. No borra movimientos históricos.
  async sincronizarHistorial(): Promise<void> {
    const [citas, compras] = await Promise.all([
      this.citaModel
        .find({
          estadoAtencion: EstadoAtencion.REALIZADA,
          estadoPago: EstadoPago.PAGADO,
        })
        .exec(),
      this.compraModel.find().populate('producto', 'nombre').exec(),
    ])

    for (const cita of citas) {
      await this.registrarIngresoDeCita(cita)
    }

    for (const compra of compras) {
      await this.registrarGastoDeCompra(
        compra as unknown as CompraParaFinanzas,
      )
    }
  }

  async findAll(): Promise<MovimientoFinanciero[]> {
    await this.sincronizarHistorial()

    return this.movimientoModel
      .find()
      .sort({ fecha: -1, createdAt: -1 })
      .exec()
  }
}
