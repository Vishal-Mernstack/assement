import 'reflect-metadata';
import {Module,Controller,Get,ValidationPipe,Catch,ExceptionFilter,ArgumentsHost,HttpException} from '@nestjs/common';
import helmet from 'helmet';
import {ThrottlerModule,ThrottlerGuard} from '@nestjs/throttler';
import {APP_GUARD} from '@nestjs/core';
import {NestFactory} from '@nestjs/core';
import {Response,json} from 'express';
import {AuthModule} from './auth';
import {ChainModule} from './chains';
import {StrategyModule} from './strategies';
import {Database,DatabaseModule} from './database';
import * as bcrypt from 'bcryptjs';
@Controller() class HealthController{@Get('health') health(){return {status:'ok'};}}
@Module({imports:[ThrottlerModule.forRoot([{ttl:60000,limit:120}]),DatabaseModule,AuthModule,ChainModule,StrategyModule],controllers:[HealthController],providers:[{provide:APP_GUARD,useClass:ThrottlerGuard}]}) class AppModule{}
@Catch() class GlobalErrorFilter implements ExceptionFilter{
  catch(e:unknown,host:ArgumentsHost){const res=host.switchToHttp().getResponse<Response>();if(e instanceof HttpException){res.status(e.getStatus()).json(e.getResponse());}else{console.error(e);res.status(500).json({message:'Internal server error'});}}
}
async function bootstrap(){
  if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32)throw Error('JWT_SECRET must have at least 32 characters');
  if(!Number.isFinite(Number(process.env.RISK_FREE_RATE??.065))||Math.abs(Number(process.env.RISK_FREE_RATE??.065))>1)throw Error('Invalid risk free rate');
  const app=await NestFactory.create(AppModule,{bodyParser:false});
  app.use(helmet());app.use(json({limit:'2mb'}));app.enableCors({origin:process.env.WEB_ORIGIN||'http://localhost:3000'});
  app.useGlobalPipes(new ValidationPipe({transform:true,whitelist:true,forbidNonWhitelisted:true}));app.useGlobalFilters(new GlobalErrorFilter());app.enableShutdownHooks();
  await app.init();
  if(process.env.DEMO_EMAIL&&process.env.DEMO_PASSWORD){const db=app.get(Database);await db.user.upsert({where:{email:process.env.DEMO_EMAIL},update:{},create:{email:process.env.DEMO_EMAIL,passwordHash:await bcrypt.hash(process.env.DEMO_PASSWORD,12)}});}
  await app.listen(Number(process.env.PORT||4000),'0.0.0.0');
}
void bootstrap();
