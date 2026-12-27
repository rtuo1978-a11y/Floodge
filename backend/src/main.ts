import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { configurer } from './configurer.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  configurer(app);

  const swagger = new DocumentBuilder()
    .setTitle('FlowManage API')
    .setDescription("API de prévention et de gestion des inondations en Côte d'Ivoire")
    .setVersion('0.2.0')
    .addBearerAuth()
    .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'interne')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, swagger));

  const port = process.env.PORT ?? 3000;
  // 0.0.0.0 : accessible depuis le téléphone sur le même réseau Wi-Fi
  await app.listen(port, '0.0.0.0');
  console.log(`FlowManage API : http://localhost:${port}/api/v1 — documentation : http://localhost:${port}/docs`);
}
await bootstrap();
