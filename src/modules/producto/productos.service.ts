
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { InjectModel } from '@nestjs/mongoose'
import { Model, Types } from 'mongoose'

import { Productos } from './schema/productos.schema'
import { CreateProductoDto } from './dto/create-producto.dto'
import { UpdateProductoDto } from './dto/update-producto.dto'
import { ComprasService } from '../compras/compras.service'

@Injectable()
export class ProductosService {
  constructor(
    @InjectModel(Productos.name)
    private readonly productosModel: Model<Productos>,
    private readonly comprasService: ComprasService,
  ) {}

  // Registrar un producto. Si se indica un stock inicial mayor que cero,
  // ese stock se ingresa mediante una compra para que quede registrado
  // en el módulo de compras y en el resumen financiero.
  async create(createProductoDto: CreateProductoDto): Promise<Productos> {
    const codigo = createProductoDto.codigo.trim().toUpperCase()

    const existente = await this.productosModel.findOne({ codigo }).exec()

    if (existente) {
      throw new BadRequestException(
        'Ya existe un producto con ese código',
      )
    }

    const {
      stock: stockInicial = 0,
      monedaId,
      ...datosProducto
    } = createProductoDto

    if (stockInicial > 0 && !monedaId) {
      throw new BadRequestException(
        'Debes indicar la moneda de compra para el stock inicial',
      )
    }

    const nuevoProducto = new this.productosModel({
      ...datosProducto,
      codigo,
      stock: 0,
      descripcion: createProductoDto.descripcion ?? '',
      activo: createProductoDto.activo ?? true,
    })

    const guardado = await nuevoProducto.save()

    if (stockInicial > 0) {
      try {
        await this.comprasService.create({
          productoId: guardado._id.toString(),
          cantidad: stockInicial,
          precioUnitario: createProductoDto.precioCompra,
          monedaId: monedaId as string,
          fechaCompra: new Date().toISOString(),
          observaciones:
            'Compra registrada automáticamente por el stock inicial del producto',
        })

        const actualizado = await this.productosModel
          .findById(guardado._id)
          .exec()

        return actualizado ?? guardado
      } catch (error) {
        // Si la compra no se pudo registrar, no dejamos un producto huérfano.
        await this.productosModel.findByIdAndDelete(guardado._id).exec()
        throw error
      }
    }

    return guardado
  }

  // Obtener todos los productos
  async findAll(): Promise<Productos[]> {
    return this.productosModel
      .find()
      .sort({ createdAt: -1 })
      .exec()
  }

  // Buscar un producto por ID
  async findOne(id: string): Promise<Productos> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('El ID del producto no es válido')
    }

    const producto = await this.productosModel.findById(id).exec()

    if (!producto) {
      throw new NotFoundException('No se encontró el producto')
    }

    return producto
  }

  // Actualizar un producto sin modificar el stock
  async update(
    id: string,
    updateProductoDto: UpdateProductoDto,
  ): Promise<Productos> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('El ID del producto no es válido')
    }

    const actualizado = await this.productosModel
      .findByIdAndUpdate(
        id,
        {
          $set: {
            ...updateProductoDto,
            codigo: updateProductoDto.codigo
              ?.trim()
              .toUpperCase(),
          },
        },
        { new: true, runValidators: true },
      )
      .exec()

    if (!actualizado) {
      throw new NotFoundException('No se encontró el producto')
    }

    return actualizado
  }

  // Eliminar un producto
  async remove(id: string): Promise<void> {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('El ID del producto no es válido')
    }

    const eliminado = await this.productosModel
      .findByIdAndDelete(id)
      .exec()

    if (!eliminado) {
      throw new NotFoundException('No se encontró el producto')
    }
  }
}
