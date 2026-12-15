const {test}=require('node:test')
const assert=require('node:assert/strict')
const {generateKeyPairSync,sign,createHash}=require('node:crypto')
const {createChatGPT,readResult}=require('../apps/desktop/chatgpt.cjs')

test('OAuth registration, PKCE, permission, refresh, response and sign out',async t=>{
  const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048})
  const incomingFetch=global.fetch
  t.after(()=>{global.fetch=incomingFetch})
  let stored,params,scope='openid email',exchangeCount=0,modelCalls=0,subject='user'
  const permission='chatgpt.tokens.use.direct'
  const call=createChatGPT({load:async()=>stored,save:async s=>{stored=s},hostId:async()=>'urn:uuid:test'})
  const json=data=>Response.json(data)
  global.fetch=async (url,options={})=>{
    if(url.endsWith('/.well-known/jwks.json'))return json({keys:[{...publicKey.export({format:'jwk'}),kid:'test'}]})
    if(url.endsWith('/oauth/token')){
      exchangeCount++
      const form=options.body
      if(form.get('grant_type')==='refresh_token'){assert.equal(form.get('refresh_token'),'refresh');return json({access_token:'fresh',refresh_token:'updated',expires_in:3600,scope})}
      assert.equal(form.get('client_id'),'oaiapp_test')
      assert.equal(params.get('code_challenge'),createHash('sha256').update(form.get('code_verifier')).digest('base64url'))
      assert.equal(form.get('redirect_uri'),params.get('redirect_uri'))
      const jwt=[{alg:'RS256',kid:'test'},{iss:'https://auth.openai.com',sub:subject,email:'tester@example.com',aud:'oaiapp_test',exp:Date.now()/1000+60,nonce:params.get('nonce')}].map(o=>Buffer.from(JSON.stringify(o)).toString('base64url')).join('.')
      return json({id_token:jwt+'.'+sign('sha256',Buffer.from(jwt),privateKey).toString('base64url'),access_token:'authorized',refresh_token:'refresh',expires_in:1,scope})
    }
    assert.equal(options.headers.authorization,'Bearer fresh')
    if(url.endsWith('/models')){modelCalls++;return json({models:[{visibility:'list',slug:'m',display_name:'Visible'},{visibility:'hidden',slug:'h'}]})}
    assert.ok(url.endsWith('/responses'))
    const body=JSON.parse(options.body);assert.equal(body.model,'m');assert.equal(body.store,false);assert.equal(body.stream,true)
    return new Response('data: {"type":"response.output_text.delta","delta":"[]"}\n\ndata: {"type":"response.completed"}\n')
  }
  async function finish(query){
    const url=new URL(params.get('redirect_uri'));for(const [k,v] of Object.entries(query))url.searchParams.set(k,v)
    return incomingFetch(url)
  }
  async function statusAfter(){
    for(let i=0;i<100;i++){const s=await call('status');if(!s.pending)return s;await new Promise(r=>setTimeout(r,5))}
    throw Error('pending')
  }
  params=new URL((await call('connect')).url).searchParams
  assert.equal(params.get('client_id'),'dynamic_agent_client')
  assert.equal((await finish({state:'bad',code:'x'})).status,404)
  await finish({state:params.get('state'),error:'access_denied'})
  assert.equal((await statusAfter()).connected,false);assert.equal(exchangeCount,0)
  params=new URL((await call('connect')).url).searchParams
  await finish({state:params.get('state'),code:'code',client_id:'oaiapp_test'})
  assert.equal((await statusAfter()).enabled,false);assert.equal((await call('status')).connected,true)
  await assert.rejects(call('models'));assert.equal(modelCalls,0)
  scope+=' '+permission
  params=new URL((await call('connect')).url).searchParams
  assert.equal(params.get('client_id'),'oaiapp_test');assert.equal(params.get('prompt'),'consent')
  await finish({state:params.get('state'),code:'ok'})
  assert.equal((await statusAfter()).enabled,true)
  assert.deepEqual(await call('models'),[{id:'m',name:'Visible'}]);assert.equal(stored.refresh,'updated')
  assert.equal(await call('design',{model:'m',prompt:'Thay tiêu đề'}),'[]')
  params=new URL((await call('connect')).url).searchParams;subject='different'
  await finish({state:params.get('state'),code:'changed'})
  assert.ok((await statusAfter()).error);assert.equal(stored.sub,'user')
  await call('disconnect');assert.equal(stored,null);await assert.rejects(call('models'))
})
test('incomplete stream and quota failure retain a recoverable error',async()=>{
  await assert.rejects(readResult(new Response('data: {"type":"response.output_text.delta","delta":"partial"}\n')),/gián đoạn/)
  await assert.rejects(readResult(new Response('',{status:429})),/Hết hạn mức/)
})

test('visual design requests send only a validated attached image and opt out of response storage',async t=>{
 const previous=global.fetch;t.after(()=>{global.fetch=previous})
 const call=createChatGPT({load:async()=>({access:'test-session',expires:Date.now()+900000,scopes:['chatgpt.tokens.use.direct']}),save:async()=>{},hostId:async()=>'local-test'})
 const pic='data:image/jpeg;base64,/9j/2Q=='
 let calls=0
 global.fetch=async(_url,options)=>{
   calls++;const body=JSON.parse(options.body);assert.equal(body.store,false)
   assert.deepEqual(body.input[0].content,[{type:'input_text',text:'Review page'},{type:'input_image',image_url:pic,detail:'high'}])
   return new Response('data: {"type":"response.output_text.delta","delta":"{}"}\n\ndata: {"type":"response.completed"}\n')
 }
 assert.equal(await call('design',{model:'test',prompt:'Review page',image:pic}),'{}')
 await assert.rejects(call('design',{model:'test',prompt:'Review page',image:'https://example.org/picture.jpg'}))
 assert.equal(calls,1)
})
