import { Controller, Get, Post, Body, Patch, Param, Delete, UseGuards } from '@nestjs/common';
import { ClienteService } from './cliente.service';
import { CreateClienteDto } from './dto/create-cliente.dto';
import { UpdateClienteDto } from './dto/update-cliente.dto';
import { CiParamDto } from './dto/ci-param.dto';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { RequireModule } from '../auth/decorators/module-permissions.decorator';
import { Modulo } from '../auth/enums/modulo.enum';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ModulePermissionsGuard } from '../auth/guards/module-permissions.guard';


@ApiTags('Cliente')
@Controller('cliente')
export class ClienteController {
  constructor(private readonly clienteService: ClienteService) { }

  @ApiOperation({ summary: 'Registrar un nuevo cliente' })
  @ApiResponse({ status: 201, description: 'Cliente registrado con exito' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @Post()
  create(@Body() createClienteDto: CreateClienteDto) {
    return this.clienteService.create(createClienteDto);
  }


  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, ModulePermissionsGuard)
  @RequireModule(Modulo.CLIENTES)
  @ApiOperation({ summary: 'Obtener todos los clientes' })
  @ApiResponse({ status: 201, description: 'Clientes obtenidos con exito' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @Get()
  findAll() {
    return this.clienteService.findAll();
  }

  @ApiOperation({ summary: 'Obtener un cliente por su CI' })
  @ApiResponse({ status: 200, description: 'Cliente obtenido con exito' })
  @ApiResponse({ status: 404, description: 'Cliente no encontrado' })
  @Get('ci/:ci')
  findByCi(@Param() params: CiParamDto) {
    return this.clienteService.findByCi(params.ci);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, ModulePermissionsGuard)
  @RequireModule(Modulo.CLIENTES)
  @ApiOperation({ summary: 'Obtener un cliente' })
  @ApiResponse({ status: 201, description: 'Cliente obtenido con exito' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.clienteService.findOne(id);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, ModulePermissionsGuard)
  @RequireModule(Modulo.CLIENTES)
  @ApiOperation({ summary: 'Modificar un cliente' })
  @ApiResponse({ status: 201, description: 'Cliente modificado con exito' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @Patch(':id')
  update(@Param('id') id: string, @Body() updateClienteDto: UpdateClienteDto) {
    return this.clienteService.update(id, updateClienteDto);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, ModulePermissionsGuard)
  @RequireModule(Modulo.CLIENTES)
  @ApiOperation({ summary: 'Eliminar un cliente' })
  @ApiResponse({ status: 201, description: 'Cliente eliminado con exito' })
  @ApiResponse({ status: 400, description: 'Bad request' })
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.clienteService.remove(id);
  }
}