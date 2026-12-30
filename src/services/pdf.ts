import type {Volume} from './library'
export async function validate(file:File){
  if(!/\.pdf$/i.test(file.name)||!file.size||!((await file.slice(0,1024).text()).includes('%PDF-')))
    throw Error('PDF inválido: '+file.name)
}
export async function identify(file:File):Promise<Volume>{
  await validate(file)
  const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
  return {id:Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join(''),name:file.name,size:file.size,page:0,pages:0,marks:[],updated:0}
}
export function sorted(files:Volume[]){
  return [...files].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR',{numeric:true}))
}
export function atPage(file:Volume,page:number,pages:number){
  if(!Number.isSafeInteger(pages)||pages<=0||!Number.isSafeInteger(page))throw Error('Página inválida.')
  return {...file,page:Math.min(pages,Math.max(1,page)),pages,updated:Date.now()}
}
export interface PdfPage{
  getViewport(options:{scale:number}):{height:number;width:number}
  render(opts:object):{promise:Promise<void>;cancel():void}
  cleanup():void
}
export interface PdfDocument{numPages:number;getPage(n:number):Promise<PdfPage>}
export async function engine(){
  const path='/pdf/pdf.min.mjs'
  const pdf=await import(/* @vite-ignore */path)
  pdf.GlobalWorkerOptions.workerSrc='/pdf/pdf.worker.min.mjs'
  return pdf as {getDocument(opts:object):{promise:Promise<PdfDocument>;destroy():Promise<void>}}
}
