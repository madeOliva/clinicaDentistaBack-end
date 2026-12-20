import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'

import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'
import { Moneda } from '../moneda/schema/moneda.schema'
import { FinanzasService } from '../finanzas/finanzas.service'
import { Productos } from '../producto/schema/productos.schema'
import { CreateCompraDto } from './dto/create-compras.dto'
import { UpdateCompraDto } from './dto/update-compras.dto'
import { Compra, CompraDocument } from './schema/compras.schema'

@Injectable()
export class ComprasService {
  constructor(
    @InjectModel(Compra.name)
    private readonly comprasModel: Model<Compra>,

    @InjectModel(Productos.name)
    private readonly productosModel: Model<Productos>,

    @InjectModel(Moneda.name)
    private readonly monedaModel: Model<Moneda>,

    private readonly finanzasService: FinanzasService,
  ) {}

  private validarProductoId(productoId: string) {
    if (!Types.ObjectId.isValid(productoId)) {
      throw new BadRequestException('El ID del producto no es válido')
    }
  }

  private validarMonedaId(monedaId: string) {
    if (!Types.ObjectId.isValid(monedaId)) {
      throw new BadRequestException('El ID de la moneda no es válido')
    }
  }

  private validarCantidad(cantidad: number) {
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      throw new BadRequestException(
        'La cantidad debe ser un número entero mayor que cero',
      )
    }
  }

  private validarPrecioUnitario(precioUnitario: number) {
    if (!Number.isFinite(precioUnitario) || precioUnitario < 0) {
      throw new BadRequestException('El precio unitario no es válido')
    }
  }

  private obtenerObjectId(id: string | Types.ObjectId): string {
    if (id instanceof Types.ObjectId) return id.toString()
    if (typeof id === 'object' && id !== null && '_id' in (id as object)) {
      return String((id as { _id: unknown })._id)
    }
    return String(id)
  }

  private async obtenerProducto(productoId: string) {
    this.validarProductoId(productoId)

    const producto = await this.productosModel.findById(productoId).exec()

    if (!producto) {
      throw new NotFoundException('No se encontró el producto')
    }

    return producto
  }

  private async obtenerMoneda(monedaId: string) {
    this.validarMonedaId(monedaId)

    const moneda = await this.monedaModel.findById(monedaId).exec()

    if (!moneda) {
      throw new NotFoundException('No se encontró la moneda')
    }

    return moneda
  }

  private async ajustarStock(productoId: string, delta: number) {
    const productoActualizado = await this.productosModel
      .findByIdAndUpdate(
        productoId,
        { $inc: { stock: delta } },
        { new: true, runValidators: true },
      )
      .exec()

    if (!productoActualizado) {
      throw new NotFoundException(
        'No se pudo actualizar el stock del producto',
      )
    }

    if (productoActualizado.stock < 0) {
      await this.productosModel
        .findByIdAndUpdate(productoId, { $inc: { stock: -delta } })
        .exec()

      throw new BadRequestException(
        'La operación dejaría el stock del producto en negativo',
      )
    }

    return productoActualizado
  }

  // Registrar una compra e incrementar el stock
  async create(createCompraDto: CreateCompraDto): Promise<Compra> {
    const {
      productoId,
      cantidad,
      precioUnitario,
      monedaId,
      proveedor,
      fechaCompra,
      observaciones,
    } = createCompraDto

    this.validarCantidad(cantidad)
    this.validarPrecioUnitario(precioUnitario)

    const producto = await this.obtenerProducto(productoId)
    const moneda = await this.obtenerMoneda(monedaId)

    const total = cantidad * precioUnitario

    await this.ajustarStock(productoId, cantidad)

    let compraGuardada: CompraDocument

    try {
      const nuevaCompra = new this.comprasModel({
        producto: new Types.ObjectId(productoId),
        cantidad,
        precioUnitario,
        total,
        moneda: new Types.ObjectId(monedaId),
        monedaCodigo: moneda.tipoMoneda,
        proveedor: proveedor ?? '',
        fechaCompra: fechaCompra ? new Date(fechaCompra) : new Date(),
        observaciones: observaciones ?? '',
      })

      compraGuardada = await nuevaCompra.save()
    } catch (error) {
      // Si falla el registro de la compra, revertimos el stock.
      await this.productosModel
        .findByIdAndUpdate(productoId, { $inc: { stock: -cantidad } })
        .exec()

      throw error
    }

    await this.finanzasService.registrarGastoDeCompra(
      compraGuardada,
      producto.nombre,
    )

    return compraGuardada
  }

  // Obtener todas las compras
  async findAll(): Promise<Compra[]> {
    return this.comprasModel
      .find()
      .populate('producto')
      .populate('moneda')
      .sort({ fechaCompra: -1 })
      .exec()
  }

  // Buscar una compra por ID
  async findOne(id: string): Promise<Compra> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('El ID de la compra no es válido')
    }

    const compra = await this.comprasModel
      .findById(id)
      .populate('producto')
      .populate('moneda')
      .exec()

    if (!compra) {
      throw new NotFoundException('No se encontró la compra')
    }

    return compra
  }

  // Actualizar una compra y ajustar el stock según la diferencia
  async update(id: string, updateCompraDto: UpdateCompraDto): Promise<Compra> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('El ID de la compra no es válido')
    }

    const compraActual = await this.comprasModel.findById(id).exec()

    if (!compraActual) {
      throw new NotFoundException('No se encontró la compra')
    }

    const productoAnteriorId = this.obtenerObjectId(
      compraActual.producto as unknown as string | Types.ObjectId,
    )
    const productoNuevoId = updateCompraDto.productoId ?? productoAnteriorId

    const cantidadAnterior = compraActual.cantidad
    const cantidadNueva = updateCompraDto.cantidad ?? cantidadAnterior

    this.validarCantidad(cantidadNueva)

    const precioUnitarioNuevo =
      updateCompraDto.precioUnitario ?? compraActual.precioUnitario
    this.validarPrecioUnitario(precioUnitarioNuevo)

    const productoNuevo = await this.obtenerProducto(productoNuevoId)

    const monedaIdNueva =
      updateCompraDto.monedaId ??
      this.obtenerObjectId(
        compraActual.moneda as unknown as string | Types.ObjectId,
      )
    const moneda = await this.obtenerMoneda(monedaIdNueva)

    const totalNuevo = cantidadNueva * precioUnitarioNuevo
    const cambioProducto = productoAnteriorId !== productoNuevoId

    const stockAplicado: { productoId: string; delta: number }[] = []
    let compraActualizada: CompraDocument | null = null

    try {
      if (cambioProducto) {
        await this.ajustarStock(productoAnteriorId, -cantidadAnterior)
        stockAplicado.push({
          productoId: productoAnteriorId,
          delta: -cantidadAnterior,
        })

        await this.ajustarStock(productoNuevoId, cantidadNueva)
        stockAplicado.push({ productoId: productoNuevoId, delta: cantidadNueva })
      } else {
        const delta = cantidadNueva - cantidadAnterior
        if (delta !== 0) {
          await this.ajustarStock(productoAnteriorId, delta)
          stockAplicado.push({ productoId: productoAnteriorId, delta })
        }
      }

      compraActualizada = await this.comprasModel
        .findByIdAndUpdate(
          id,
          {
            producto: new Types.ObjectId(productoNuevoId),
            cantidad: cantidadNueva,
            precioUnitario: precioUnitarioNuevo,
            total: totalNuevo,
            moneda: new Types.ObjectId(monedaIdNueva),
            monedaCodigo: moneda.tipoMoneda,
            proveedor:
              updateCompraDto.proveedor ?? compraActual.proveedor ?? '',
            fechaCompra: updateCompraDto.fechaCompra
              ? new Date(updateCompraDto.fechaCompra)
              : compraActual.fechaCompra,
            observaciones:
              updateCompraDto.observaciones ??
              compraActual.observaciones ??
              '',
          },
          { new: true, runValidators: true },
        )
        .populate('producto')
        .populate('moneda')
        .exec()

      if (!compraActualizada) {
        throw new NotFoundException('No se pudo actualizar la compra')
      }
    } catch (error) {
      // Revertir ajustes de stock aplicados si falla la actualización.
      for (const ajuste of [...stockAplicado].reverse()) {
        await this.productosModel
          .findByIdAndUpdate(ajuste.productoId, {
            $inc: { stock: -ajuste.delta },
          })
          .exec()
      }

      throw error
    }

    await this.finanzasService.registrarGastoDeCompra(
      compraActualizada,
      productoNuevo.nombre,
    )

    return compraActualizada
  }

  // Eliminar una compra y revertir el stock asociado
  async remove(id: string): Promise<{ mensaje: string }> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('El ID de la compra no es válido')
    }

    const compra = await this.comprasModel.findById(id).exec()

    if (!compra) {
      throw new NotFoundException('No se encontró la compra')
    }

    const productoId = this.obtenerObjectId(
      compra.producto as unknown as string | Types.ObjectId,
    )

    await this.ajustarStock(productoId, -compra.cantidad)
    await this.comprasModel.findByIdAndDelete(id).exec()
    await this.finanzasService.marcarOrigenEliminado('compra', id)

    return { mensaje: 'Compra eliminada correctamente' }
  }
}
