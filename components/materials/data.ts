import type {AP} from "./payables";
import type {Jobs,Stock} from "./model";
import type {Line} from "../estimating/estimate";
export type Product=Pick<Line,"description"|"unit"|"sell"|"cost"|"kind">&{sku:string;brand:string;qf?:string[];heading?:boolean;dropped?:boolean;productType?:string;vendor?:string;color?:string;pack?:string;waste?:string;freight?:string;accessories?:string};
export type Work={site?:string;instructions?:string;materials?:string[];id:string;job:string;source:string;crew:string;phase:string;start:string;end:string;pickup:string;reference:string;lines:Line[]};
export type Directory={verifications?:{job:string;name:string;scope:string;reference:string}[];closures?:{completedOn?:string;order:string;status:"Cancelled"|"Completed";note:string}[];ap?:AP;products:Product[];vendors:string[];rates:{installer:string;sku:string;level:string;pay:string}[];work:Work[];accounts:Record<string,string>};
export type Data={jobs:Jobs;stock:Stock;directory:Directory};
export const empty:Data={jobs:{},stock:{reserved:{},orders:[]},directory:{products:[],vendors:[],rates:[],work:[],accounts:{}}};
