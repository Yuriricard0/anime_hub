import {useLayoutEffect,useEffect,useRef,useState} from 'react'
import {engine,atPage,type PdfDocument} from '../services/pdf'
import type {Volume} from '../services/library'
import {driveSource} from '../services/drive'

function Sheet({doc,n,zoom,fit}:{doc:PdfDocument;n:number;zoom:number;fit:boolean}){
  const ref=useRef<HTMLCanvasElement>(null)
  const [error,fail]=useState(false)
  useEffect(()=>{
    let active=true,cancel=()=>{}
    const canvas=ref.current!
    fail(false)
    doc.getPage(n).then(async page=>{
      if(!active)return
      const size=page.getViewport({scale:1})
      const scale=Math.min(2.5*zoom,Math.sqrt(7000000/(size.width*size.height)),8000/Math.max(size.width,size.height))
      const viewport=page.getViewport({scale})
      canvas.width=viewport.width;canvas.height=viewport.height
      const job=page.render({canvas,canvasContext:canvas.getContext('2d'),viewport})
      cancel=()=>job.cancel()
      await job.promise
      page.cleanup()
    }).catch(()=>{if(active)fail(true)})
    return ()=>{active=false;cancel();canvas.width=canvas.height=0}
  },[doc,n,zoom])
  return <div className={fit?'sheet fit':'sheet'} style={{width:100*zoom+'%'}}>
    <canvas ref={ref} aria-label={'Página '+n}/>{error&&<p>Não foi possível renderizar a página {n}.</p>}
  </div>
}

export function Reader({file,volume,onSave,exit,choices,switchTo}:{choices:Volume[];switchTo:(v:Volume)=>void;file?:File;volume:Volume;onSave:(v:Volume)=>void;exit:()=>void}){
  const [doc,loaded]=useState<PdfDocument>()
  const [error,fail]=useState('')
  const [v,set]=useState(volume)
  const [zoom,resize]=useState(1)
  const [fit,adjust]=useState(true)
  const [rtl,reverse]=useState(false)
  const [double,pair]=useState(false)
  const [vertical,scrollMode]=useState(false)
  const [height,measure]=useState(0)
  const [hidden,hide]=useState(false)
  const start=useRef(0)
  const wrap=useRef<HTMLDivElement>(null)
  const view=useRef<HTMLDivElement>(null)
  function save(next:Volume){set(next);onSave(next)}
  useEffect(()=>{
    let active=true,dispose=()=>{}
    const previous=document.body.style.overflow
    document.body.style.overflow='hidden'
    async function load(){
      const pdf=await engine()
      const source=file?{data:new Uint8Array(await file.arrayBuffer())}:driveSource(volume.driveId!)
      if(!active)return
      const task=pdf.getDocument({...source,isEvalSupported:false,enableXfa:false,disableAutoFetch:true,disableStream:true,
        cMapUrl:'/pdf/cmaps/',cMapPacked:true,standardFontDataUrl:'/pdf/standard_fonts/',wasmUrl:'/pdf/wasm/'})
      dispose=()=>{void task.destroy().catch(()=>{})}
      const result=await task.promise
      if(active){loaded(result);save(atPage(volume,volume.page||1,result.numPages))}
    }
    load().catch(()=>{if(active)fail('Não foi possível abrir o PDF. Confira a autorização, a conexão e se o arquivo está íntegro e sem senha.')})
    return ()=>{active=false;dispose();document.body.style.overflow=previous}
  },[])
  useLayoutEffect(()=>{
    const root=view.current
    if(!vertical||!root||!doc)return
    let valid=true
    let observer:ResizeObserver|undefined
    doc.getPage(1).then(first=>{
      if(!valid)return
      const rect=first.getViewport({scale:1})
      const ratio=Math.min(3,Math.max(.5,rect.height/rect.width))
      function recalc(){
        const size=Math.round(root!.clientWidth*zoom*ratio)
        measure(Math.max(1,size))
      }
      recalc()
      observer=new ResizeObserver(recalc)
      observer.observe(root)
    }).catch(()=>fail('Falha ao calcular as dimensões da página.'))
    return ()=>{valid=false;observer?.disconnect()}
  },[vertical,doc,zoom])
  useLayoutEffect(()=>{
    if(view.current)view.current.scrollTop=vertical?(v.page-1)*height:0
  },[height,vertical])
  function go(n:number){
    if(!doc||n<1||n>doc.numPages)return
    save(atPage(v,n,doc.numPages))
    view.current?.scrollTo(0,vertical?(n-1)*height:0)
  }
  function advance(dir:number){go(v.page+dir*(double?2:1))}
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key==='Escape'){exit();return}
      if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement||!doc)return
      if(['ArrowRight','ArrowLeft'].includes(e.key))advance((e.key==='ArrowRight')!==rtl?1:-1)
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  useEffect(()=>{
    if(!doc||hidden||error)return
    let timer:number
    const schedule=()=>{
      clearTimeout(timer)
      timer=window.setTimeout(()=>{if(!wrap.current?.contains(document.activeElement))hide(true)},10000)
    }
    schedule()
    window.addEventListener('pointermove',schedule)
    return ()=>{clearTimeout(timer);window.removeEventListener('pointermove',schedule)}
  },[doc,hidden,error,v.page])
  const marked=v.marks.includes(v.page)
  return <div ref={wrap} className="reader" role="dialog" aria-label="Leitor de PDF">
    {!hidden && <div className="readerbar">
      <button onClick={exit}>← Voltar</button>{choices.length>1?<select aria-label="Volume" value={v.id} onChange={e=>switchTo(choices.find(it=>it.id===e.target.value)!)}>
        {choices.map(it=><option key={it.id} value={it.id}>{it.name}</option>)}</select>:<b>{v.name}</b>}
      {doc && <>
        <button onClick={()=>{scrollMode(false);adjust(!fit);resize(1)}}>{fit?'Largura':'Ajustar'}</button>
        <button onClick={()=>{adjust(false);resize(Math.max(.5,zoom-.25))}}>−</button>{Math.round(100*zoom)}%
        <button onClick={()=>{adjust(false);resize(Math.min(3,zoom+.25))}}>+</button>
        <button aria-pressed={double} onClick={()=>{scrollMode(false);pair(!double)}}>Dupla</button>
        <button aria-pressed={vertical} onClick={()=>{pair(false);adjust(vertical);scrollMode(!vertical)}}>Contínua</button>
        <button aria-pressed={rtl} onClick={()=>reverse(!rtl)}>Direita → esquerda</button>
        {document.fullscreenEnabled && <button onClick={()=>{void (document.fullscreenElement?document.exitFullscreen():wrap.current?.requestFullscreen())?.catch(()=>fail('Tela cheia indisponível.'))}}>Tela cheia</button>}
      </>}
    </div>}
    <div ref={view} className="pages" onScroll={e=>{
        if(!vertical||!height||!doc)return
        const root=e.currentTarget
        const n=Math.min(doc.numPages,Math.floor((root.scrollTop+Math.min(root.clientHeight*.35,height*.4))/height)+1)
        if(n!==v.page)save(atPage(v,n,doc.numPages))
      }} onClick={()=>hide(!hidden)}
      onTouchStart={e=>{start.current=e.touches[0].clientX}}
      onTouchEnd={e=>{const d=start.current-e.changedTouches[0].clientX;if(!vertical&&zoom===1&&Math.abs(d)>75)advance((d>0)!==rtl?1:-1)}}>
      {error&&<p role="alert">{error}</p>}
      {!doc&&!error&&<p>Abrindo PDF…</p>}
      {doc&&vertical&&height>0&&<div style={{position:'relative',height:height*doc.numPages,width:100*zoom+'%',paddingBottom:'60vh',boxSizing:'content-box'}}>
        {[-1,0,1,2].map(i=>v.page+i).filter(n=>n>0&&n<=doc.numPages).map(n=>
          <div key={n} style={{position:'absolute',top:(n-1)*height,width:'100%',height}}>
            <Sheet n={n} doc={doc} zoom={1} fit/>
          </div>)}
      </div>}
      {doc&&!vertical&&<div className="spread" style={{flexDirection:rtl?'row-reverse':'row',width:100*zoom+'%'}}>
        {[v.page,...(double&&v.page<v.pages?[v.page+1]:[])].map(n=><Sheet key={n} n={n} doc={doc} fit={fit} zoom={zoom}/>)}
      </div>}
    </div>
    {doc&&!hidden&&<div className="readerbar">
      <button onClick={()=>go(Math.max(1,v.page-(double?2:1)))} disabled={v.page===1}>Anterior</button>
      <input type="range" aria-label="Página" min="1" max={v.pages} value={v.page} onChange={e=>go(+e.target.value)}/>
      <span>{v.page} / {v.pages}</span>
      <button onClick={()=>advance(1)} disabled={v.page+(double?1:0)>=v.pages}>Próxima</button>
      <button aria-pressed={marked} onClick={()=>save({...v,marks:marked?v.marks.filter(n=>n!==v.page):[...v.marks,v.page].sort((a,b)=>a-b)})}>{marked?'★ Marcada':'☆ Marcar'}</button>
      {!!v.marks.length&&<select aria-label="Marcadores" value="" onChange={e=>go(+e.target.value)}><option value="">Marcadores</option>{v.marks.map(n=><option key={n}>{n}</option>)}</select>}
    </div>}
  </div>
}
