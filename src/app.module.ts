import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module';
import { ServiciosModule } from './modules/servicios/servicios.module';
import { CitaModule } from './modules/cita/cita.module';
import { ClienteModule } from './modules/cliente/cliente.module';
import { MonedaModule } from './modules/moneda/moneda.module';
import { ConfiguracionModule } from './modules/configuracion/configuracion.module';
import { DiasInhabilitadosModule } from './modules/dias-inhabilitados/dias-inhabilitados.module';
import { ProductosModule } from './modules/producto/productos.module';
import { CategoriasModule } from './modules/categoria/categoria.module';
import { MovimientosModule } from './modules/movimientos/movimientos.module';
import { ComprasModule } from './modules/compras/compras.module';
import { FinanzasModule } from './modules/finanzas/finanzas.module';


@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('MONGODB_URI'),
      }),
    }),
    AuthModule,
    ServiciosModule,
    CategoriasModule,
    CitaModule,
    ClienteModule,
    ComprasModule,
    MonedaModule,
    ConfiguracionModule,
    DiasInhabilitadosModule,
    ProductosModule,
    MovimientosModule,
    FinanzasModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
