// Each request uses its own worker. Termination releases the WASM heap and cancels inference.
import {env, InferenceSession, Tensor} from 'onnxruntime-web/wasm'
import binary from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'

async function bytes(url:string) {
  const result=await fetch(url)
  if(!result.ok) throw Error('Missing local resource')
  return result.arrayBuffer()
}
self.onmessage=async ({data}:{data:{rgba:Uint8ClampedArray,model:string}})=>{
  try{
    const [wasm,weights]=await Promise.all([bytes(binary),bytes(data.model)])
    const digest=await crypto.subtle.digest('SHA-256',weights)
    if(Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')!==
      '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8') throw Error('Invalid weights')
    env.wasm.numThreads=1
    env.wasm.wasmBinary=wasm
    env.logLevel='error'
    const model=await InferenceSession.create(weights,{executionProviders:['wasm']})
    const mean=[.485,.456,.406],std=[.229,.224,.225]
    const n=320*320, rgb=new Float32Array(3*n)
    let max=1
    for(let i=0;i<n;i++)max=Math.max(max,data.rgba[i*4],data.rgba[i*4+1],data.rgba[i*4+2])
    for(let i=0;i<n;i++)for(let c=0;c<3;c++)
      rgb[c*n+i]=(data.rgba[4*i+c]/max-mean[c])/std[c]
    const input=new Tensor('float32',rgb,[1,3,320,320])
    const outputs=await model.run({[model.inputNames[0]]:input},[model.outputNames[0]])
    const mask=outputs[model.outputNames[0]].data as Float32Array
    let low=Infinity,high=-Infinity
    for(const v of mask){low=Math.min(low,v);high=Math.max(high,v)}
    if(!(high-low>1e-5) || mask.length!==n)throw Error('Empty prediction')
    const alpha=Uint8ClampedArray.from(mask,v=>255*(v-low)/(high-low))
    self.postMessage({alpha})
  }catch(error){
    console.error('Local segmentation',error)
    self.postMessage({error:true})
  }
}
