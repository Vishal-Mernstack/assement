import {Type} from 'class-transformer';
import {IsEmail,IsString,MinLength,MaxLength,IsNumber,Min,IsInt,IsIn,IsArray,ArrayMinSize,ArrayMaxSize,ValidateNested,IsISO8601} from 'class-validator';
export class Credentials {@IsEmail() email!:string; @IsString() @MinLength(8) @MaxLength(72) password!:string;}
export class UploadDto {@IsString() @MaxLength(1000000) csv!:string; @IsNumber() @Min(.01) spot!:number; @IsInt() @Min(1) lotSize!:number; @IsISO8601({strict:true}) snapshotTime!:string;}
export class LegDto {@IsIn(['BUY','SELL']) side!:'BUY'|'SELL'; @IsIn(['CE','PE']) type!:'CE'|'PE'; @IsNumber() @Min(.01) strike!:number; @IsInt() @Min(1) lots!:number;}
export class StrategyDto {@IsString() @MinLength(1) @MaxLength(100) name!:string; @IsString() chainId!:string; @IsArray() @ArrayMinSize(1) @ArrayMaxSize(4) @ValidateNested({each:true}) @Type(()=>LegDto) legs!:LegDto[];}
