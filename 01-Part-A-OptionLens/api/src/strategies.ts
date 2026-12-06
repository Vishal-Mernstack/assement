import {Module,Controller,Get,Post,Delete,Body,Param,Req,UseGuards,Injectable,BadRequestException,NotFoundException} from '@nestjs/common';
import mongoose from 'mongoose';
import {Database,DatabaseModule,Results} from './database';
import {AuthModule,AuthGuard,AuthRequest} from './auth';
import {ChainModule,ChainService} from './chains';
import {StrategyDto,ScenarioDto,AssistantDto} from './dto';
import {analyze,timeToExpiry,Leg,scenario} from './engine';
import {ExplainModule,ExplainService} from './explain';
import {assistantIntent,buildPreset} from './assistant';
@Injectable() export class StrategyService{
  constructor(private db:Database,private chains:ChainService,private explainService:ExplainService){}
  async prepare(ownerId:string,dto:StrategyDto){
    const c=await this.chains.find(ownerId,dto.chainId);
    const legs:Leg[]=dto.legs.map(l=>{const option=c.options.find(o=>o.strike===l.strike&&o.type===l.type);if(!option||typeof option.ltp!=='number'||!Number.isFinite(option.ltp))throw new BadRequestException('Leg missing from chain');return {...l,premium:option.ltp};});
    return {c,legs};
  }
  async save(ownerId:string,dto:StrategyDto){const {legs}=await this.prepare(ownerId,dto);return this.db.strategy.create({data:{ownerId,name:dto.name,chainId:dto.chainId,legs:{create:legs}},include:{legs:true}});}
  list(ownerId:string){return this.db.strategy.findMany({where:{ownerId},include:{legs:true},orderBy:{createdAt:'desc'},take:100});}
  async remove(ownerId:string,id:string){const result=await this.db.strategy.deleteMany({where:{id,ownerId}});if(!result.count)throw new NotFoundException('Strategy not found');return {deleted:true};}
  results(ownerId:string){return Results.find({ownerId}).select('_id name chainId createdAt').sort({createdAt:-1}).limit(100).lean();}
  async calculate(ownerId:string,dto:StrategyDto){const {c,legs}=await this.prepare(ownerId,dto);const r=Number(process.env.RISK_FREE_RATE??.065);const t=timeToExpiry(c.expiry!,c.snapshotTime!);const data=analyze(legs,c.lotSize!,c.spot!,t,r);return Results.create({ownerId,chainId:dto.chainId,name:dto.name,data});}
  async result(ownerId:string,id:string){if(!mongoose.isValidObjectId(id))throw new NotFoundException();const result=await Results.findOne({_id:id,ownerId}).lean();if(!result)throw new NotFoundException();return result;}
  async scenario(ownerId:string,id:string,dto:ScenarioDto){const r=await this.result(ownerId,id);return {curve:scenario(r.data,dto.daysForward,dto.ivPoints)};}
  async assistant(ownerId:string,dto:AssistantDto){
    const intent=assistantIntent(dto.question);
    if(intent.kind==='education')return {provider:'local',reply:intent.reply};
    if(intent.kind==='result'){
      if(!dto.resultId)return {provider:'local',reply:'Analyze a strategy first, then ask me to explain your result.'};
      const result=await this.result(ownerId,dto.resultId);
      const explanation=await this.explainService.explain(result.data);
      return {provider:explanation.provider,reply:[explanation.direction,explanation.risk,explanation.sensitivities].join(' ')};
    }
    if(!dto.chainId)return {provider:'local',reply:'Upload or select an option chain snapshot before previewing a template.'};
    const c=await this.chains.find(ownerId,dto.chainId);
    const contracts=c.options.flatMap(o=>typeof o.strike==='number'&&Number.isFinite(o.strike)&&typeof o.ltp==='number'&&Number.isFinite(o.ltp)&&(o.type==='CE'||o.type==='PE')?[{strike:o.strike,ltp:o.ltp,type:o.type as Leg['type']}]:[]);
    const legs=buildPreset(intent.name,contracts,c.spot!);
    if(!legs.length)return {provider:'local',reply:'This snapshot does not contain the contracts needed for that template. No slots were generated.'};
    const data=analyze(legs,c.lotSize!,c.spot!,timeToExpiry(c.expiry!,c.snapshotTime!),Number(process.env.RISK_FREE_RATE??.065));
    const explanation=await this.explainService.explain(data);
    return {provider:explanation.provider,reply:[explanation.direction,explanation.risk,explanation.sensitivities].join(' '),suggestion:{chainId:dto.chainId,name:intent.name,legs,maxProfit:data.maxProfit,maxLoss:data.maxLoss,netPremium:data.netPremium,breakevens:data.breakevens}};
  }
  async explain(ownerId:string,id:string){return this.explainService.explain((await this.result(ownerId,id)).data);}
}
@Controller() @UseGuards(AuthGuard) export class StrategyController{
  constructor(private s:StrategyService){}
  @Get('strategies') list(@Req() req:AuthRequest){return this.s.list(req.userId);}
  @Delete('strategies/:id') remove(@Req() req:AuthRequest,@Param('id') id:string){return this.s.remove(req.userId,id);}
  @Get('results') results(@Req() req:AuthRequest){return this.s.results(req.userId);}
  @Post('strategies') save(@Req() req:AuthRequest,@Body() dto:StrategyDto){return this.s.save(req.userId,dto);}
  @Post('strategies/assistant') assistant(@Req() req:AuthRequest,@Body() dto:AssistantDto){return this.s.assistant(req.userId,dto);}
  @Post('strategies/analyze') analyze(@Req() req:AuthRequest,@Body() dto:StrategyDto){return this.s.calculate(req.userId,dto);}
  @Get('results/:id') result(@Req() req:AuthRequest,@Param('id') id:string){return this.s.result(req.userId,id);}
  @Post('results/:id/scenario') scenario(@Req() req:AuthRequest,@Param('id') id:string,@Body() dto:ScenarioDto){return this.s.scenario(req.userId,id,dto);}
  @Post('results/:id/explain') explain(@Req() req:AuthRequest,@Param('id') id:string){return this.s.explain(req.userId,id);}
}
@Module({imports:[AuthModule,ChainModule,DatabaseModule,ExplainModule],controllers:[StrategyController],providers:[StrategyService]}) export class StrategyModule{}
