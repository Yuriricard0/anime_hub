import type {Account} from './account'
import type {Volume} from './library'
import {validate} from './pdf'

const client=import.meta.env.VITE_GOOGLE_CLIENT_ID
const key=import.meta.env.VITE_GOOGLE_PICKER_API_KEY
const number=import.meta.env.VITE_GOOGLE_PROJECT_NUMBER
const root='https://www.googleapis.com/drive/v3/'
export const canPick=!!key&&!!number
export const canConnect=!!client
let token='',expiry=0
export const connected=()=>!!token&&expiry>Date.now()+10000
function auth(){
  if(!connected())throw Error('Reconecte o Google Drive.')
  return {Authorization:'Bearer '+token}
}
type GoogleResponse={access_token:string;expires_in:number;error?:string}
type DriveFile={id:string;name:string;size:string;mimeType:string;trashed?:boolean}
type PickerData={action:string;docs?:DriveFile[]}
interface DocsView {
  setMimeTypes(t:string):DocsView
  setIncludeFolders(value:boolean):DocsView
  setSelectFolderEnabled(value:boolean):DocsView
}
interface Builder{
  addView(v:unknown):Builder;setOAuthToken(t:string):Builder;setDeveloperKey(k:string):Builder
  setAppId(id:string):Builder;enableFeature(f:unknown):Builder
  setCallback(cb:(data:PickerData)=>void):Builder;build():{setVisible(v:boolean):void}
}
const host=window as unknown as {
  google:{accounts:{oauth2:{initTokenClient(opts:object):{requestAccessToken():void}}}
    picker:{PickerBuilder:new()=>Builder;DocsView:new()=>DocsView;Feature:{MULTISELECT_ENABLED:string}}}
  gapi:{load(name:string,opts:object):void}
}
const scripts=new Map<string,Promise<void>>()
function script(url:string){
  if(!scripts.has(url))scripts.set(url,new Promise<void>((resolve,reject)=>{
    const el=document.createElement('script')
    el.src=url
    el.onload=()=>resolve()
    el.onerror=()=>{scripts.delete(url);reject(Error('Falha ao iniciar o Google. Verifique a conexão.'))}
    document.head.append(el)
  }))
  return scripts.get(url)!
}
export const prepareDrive=()=>script('https://accounts.google.com/gsi/client')
export async function connect(user:Account){
  const result=await new Promise<GoogleResponse>((resolve,reject)=>{
    host.google.accounts.oauth2.initTokenClient({
      client_id:client,scope:'openid https://www.googleapis.com/auth/drive.file',login_hint:user.sub,
      include_granted_scopes:false,callback:resolve,error_callback:()=>reject(Error('Autorização cancelada.'))
    }).requestAccessToken()
  })
  if(result.error||!result.access_token)throw Error('Acesso ao Drive não autorizado.')
  const profile=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:'Bearer '+result.access_token},cache:'no-store'})
  if(!profile.ok||(await profile.json()).sub!==user.sub)throw Error('Selecione a mesma conta Google usada no Yomi.')
  token=result.access_token;expiry=Date.now()+Number(result.expires_in)*1000
}
async function api(path:string,body?:object){
  const res=await fetch(root+path,{headers:{...auth(),'Content-Type':'application/json'},cache:'no-store',method:body?'POST':'GET',
    signal:AbortSignal.timeout(20000),body:body?JSON.stringify(body):undefined})
  if(!res.ok)throw Error(res.status===401?'Reconecte o Drive.':'Google Drive indisponível ou sem permissão para este arquivo.')
  return res.json()
}
export function driveSource(id:string){
  return {url:root+'files/'+encodeURIComponent(id)+'?alt=media',httpHeaders:auth()}
}
export async function quota(){
  const {storageQuota:q}=await api('about?fields=storageQuota')
  const gb=(n:number)=>(n/1e9).toLocaleString('pt-BR',{maximumFractionDigits:2})+' GB'
  return gb(q.usage)+' em uso'+(q.limit?' de '+gb(q.limit):'')+' · Inclui Gmail e Fotos'
}
const folder='application/vnd.google-apps.folder'
export async function directory(name:string,tag:string,parent='root'):Promise<string>{
  if(!/^[\w-]+$/.test(parent+tag))throw Error('Identificador inválido.')
  const q="'"+parent+"' in parents and trashed=false and mimeType='"+folder+"' and appProperties has { key='yomi' and value='"+tag+"' }"
  const match=await api('files?q='+encodeURIComponent(q)+'&fields=files(id)')
  if(match.files.length)return match.files[0].id
  return (await api('files',{name,mimeType:folder,parents:[parent],appProperties:{yomi:tag}})).id
}
function volume(f:DriveFile):Volume{
  if(f.mimeType!=='application/pdf'||f.trashed)throw Error('O arquivo não é um PDF disponível.')
  return {name:f.name,size:Number(f.size)||0,id:'drive-'+f.id,driveId:f.id,page:0,pages:0,marks:[],updated:0}
}
export async function listFolder(id:string){
  const q="'"+id+"' in parents and trashed=false and mimeType='application/pdf'"
  const files:Volume[]=[]
  let page=''
  do{
    const data=await api('files?fields=nextPageToken,files(id,name,size,mimeType)&q='+encodeURIComponent(q)+(page?'&pageToken='+encodeURIComponent(page):''))
    files.push(...data.files.map(volume))
    page=data.nextPageToken
  }while(page)
  return files
}
async function selectDrive(selectFolder:boolean){
  await script('https://apis.google.com/js/api.js')
  await new Promise<void>((callback,reject)=>host.gapi.load('picker',{callback,onerror:()=>reject(Error('Seletor indisponível.'))}))
  const p=host.google.picker
  const docs=await new Promise<DriveFile[]>(resolve=>{
    const view=new p.DocsView()
    if(selectFolder)view.setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes(folder)
    else view.setMimeTypes('application/pdf')
    const builder=new p.PickerBuilder().addView(view)
      .setOAuthToken(auth().Authorization.slice(7)).setDeveloperKey(key).setAppId(number)
    if(!selectFolder)builder.enableFeature(p.Feature.MULTISELECT_ENABLED)
    builder.setCallback(data=>{
        if(data.action==='cancel')resolve([])
        if(data.action==='picked')resolve(data.docs||[])
      }).build().setVisible(true)
  })
  return docs
}
export async function pickFolder(){
  const docs=await selectDrive(true)
  if(!docs[0])return
  const f=await api('files/'+encodeURIComponent(docs[0].id)+'?fields=id,mimeType,trashed,shared')
  if(f.mimeType!==folder||f.trashed||f.shared)throw Error('Escolha uma pasta privada do seu Drive.')
  return String(f.id)
}
export async function pick(){
  const docs=await selectDrive(false)
  return Promise.all(docs.map(async d=>volume(await api('files/'+encodeURIComponent(d.id)+'?fields=id,name,size,mimeType,trashed'))))
}
export async function upload(file:File,parent:string,progress:(n:number)=>void,signal:AbortSignal){
  await validate(file)
  const target=await api('files/'+encodeURIComponent(parent)+'?fields=id,shared,trashed,mimeType')
  if(target.trashed||target.shared||target.mimeType!==folder)throw Error('O destino precisa ser uma pasta privada.')
  const init=await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size',{
    method:'POST',signal,headers:{...auth(),'Content-Type':'application/json','X-Upload-Content-Type':'application/pdf','X-Upload-Content-Length':String(file.size)},
    body:JSON.stringify({name:file.name,parents:[parent],mimeType:'application/pdf'})})
  const url=init.headers.get('Location')
  if(!init.ok||!url||new URL(url).origin!=='https://www.googleapis.com')throw Error('Não foi possível iniciar o envio.')
  let offset=0,retries=0,probe=false
  while(offset<file.size){
    const end=Math.min(offset+4*1024*1024,file.size)
    const range=probe?'*':offset+'-'+(end-1)
    const res=await fetch(url,{method:'PUT',signal:AbortSignal.any([signal,AbortSignal.timeout(90000)]),
      headers:{...auth(),'Content-Range':'bytes '+range+'/'+file.size},body:probe?new Blob():file.slice(offset,end,'application/pdf')}).catch(()=>null)
    signal.throwIfAborted()
    if(res?.ok){progress(100);return volume(await res.json())}
    if(res?.status===308){
      const acknowledged=Number(res.headers.get('Range')?.split('-')[1]??-1)+1
      if(acknowledged>offset)retries=0
      else if(++retries>3)break
      offset=acknowledged;probe=false;progress(Math.floor(offset/file.size*100));continue
    }
    if(++retries>3||(res&&res.status<500&&res.status!==429))break
    probe=true
    await new Promise(r=>setTimeout(r,500*2**retries))
  }
  throw Error('Envio interrompido. Atualize a pasta antes de tentar novamente.')
}
