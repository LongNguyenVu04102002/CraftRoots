// Test HTTP trên Express thật, model và dịch vụ được mô phỏng, không kết nối DB.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { EventEmitter } = require('node:events');
const errorHandler = require('../middlewares/errorMiddleware');
const { validateRegister } = require('../middlewares/validateMiddleware');
const { parsePagination } = require('../utils/pagination');
const secret = 'INTERNAL_TEST_DETAIL_NOT_FOR_CLIENT';
const id = '507f1f77bcf86cd799439011';
let fault = null;
let calls = 0;
let tests = 0;
const model = new Proxy({}, {get(_, key){return (...args)=>{
  calls++;
  const injected = fault;
  const result = key==='countDocuments' ? 0 : key==='aggregate' ? [] : key==='find' ? [] : null;
  const promise = value=>injected ? Promise.reject(injected) : Promise.resolve(value);
  return {
    populate(){return this;}, select(){return this;}, sort(){return this;},
    skip(){return this;}, limit(){return this;}, session(){return this;},
    lean(){return this;}, distinct(){return {...this, then(resolve,reject){return promise([]).then(resolve,reject);}};},
    then(resolve,reject){return promise(result).then(resolve,reject);},
  };
};}});
const httpsMock = {get(url, options, callback){
  const req = new EventEmitter();
  req.destroy = ()=>{};
  queueMicrotask(()=>{
    if(url.endsWith('/')) {
      const response=new EventEmitter(); response.statusCode=200; response.setEncoding=()=>{}; response.resume=()=>{};
      callback(response);
      response.emit('data',JSON.stringify([{code:1,name:'Hà Nội',division_type:'thành phố trung ương'}]));
      response.emit('end');
    } else req.emit('error',new Error(secret));
  });
  return req;
}};
function load(name){
  const file=path.join(__dirname,'../controllers',name+'Controller.js');
  const module={exports:{}};
  const fakeRequire=(name)=>{
    if(name.startsWith('../models/')) return model;
    if(name==='mongoose') return mongoose;
    if(name==='bcryptjs') return bcrypt;
    if(name==='https') return httpsMock;
    if(name==='../utils/pagination') return {parsePagination};
    if(name==='../services/validationService') return {validateUpdateProfile:()=>null};
    if(name==='../services/artisanService') return {};
    if(name==='sharp') return ()=>{throw Error('Sharp not part of this test');};
    if(name.startsWith('../')) return require(path.resolve(path.dirname(file),name));
    return require(name);
  };
  vm.runInNewContext(fs.readFileSync(file,'utf8'),{require:fakeRequire,module,exports:module.exports,console,__dirname:path.dirname(file),Buffer,process}, {filename:file});
  return module.exports;
}
(async()=>{
  const app=express(); app.use(express.json());
  // Only this isolated test app receives these routes.
  app.use((req,res,next)=>{req.user={_id:id}; next();});
  const craft=load('craft'), village=load('village'), region=load('region'), directory=load('craftDirectory'), artifact=load('artifact'), contribution=load('contribution'), user=load('user'), location=load('location');
  const getRoutes={craft:craft.getPublicCrafts,adminCraft:craft.getAdminCrafts, village:village.getPublicVillages,adminVillage:village.getAllVillages, region:region.getPublicRegions,adminRegion:region.getAllRegions,directory:directory.getPublicCraftDirectories,adminDirectory:directory.getAdminCraftDirectories,artifact:artifact.getPublicArtifacts,contribution:contribution.getMine,user:user.getAllUsers,province:location.getProvinces,wards:location.getWards};
  for(const [name,handler] of Object.entries(getRoutes)) app.get('/'+name,async (req,res,next)=>handler(req,res,next));
  app.get('/craft-detail/:id',async (req,res,next)=>craft.getCraftDetail(req,res,next));
  app.get('/artifact-detail/:id',async (req,res,next)=>artifact.getAdminArtifact(req,res,next));
  app.post('/region',async (req,res,next)=>region.createRegion(req,res,next));
  app.put('/profile',async (req,res,next)=>user.updateProfile(req,res,next));
  app.post('/contribution',async (req,res,next)=>contribution.createContribution(req,res,next));
  app.post('/register',validateRegister,(req,res)=>res.json({success:true}));
  app.post('/json',(req,res)=>res.json({success:true}));
  app.get('/status/:status',(req,res,next)=>next(Object.assign(new Error(secret),{status:Number(req.params.status)})));
  app.get('/async',async()=>{throw new Error(secret);});
  app.use(errorHandler);
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const base=`http://127.0.0.1:${server.address().port}`;
  const originalEnv=process.env.NODE_ENV;
  const originalError=console.error; const logs=[];
  console.error=(...args)=>logs.push(args);
  try {
    async function check(url, status, options={}, expectedMessage){
      const response=await fetch(base+url,options); const body=await response.json();
      assert.equal(response.status,status,url+': '+JSON.stringify(body));
      assert(!JSON.stringify(body).includes(secret),url+' leaked internal data');
      assert(!('stack' in body)&&!('error' in body),url+' leaked error fields');
      if(expectedMessage) assert.equal(body.message,expectedMessage,url);
      if(status>=500) assert.equal(body.message,'Lỗi máy chủ. Vui lòng thử lại sau.',url);
      tests++; return body;
    }
    const json=(method,body)=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    for(const env of ['development','production']){
      process.env.NODE_ENV=env; fault=new Error(secret);
      for(const key of Object.keys(getRoutes).filter(k=>!['province','wards'].includes(k))) await check('/'+key,500);
      await check('/province?regionId='+id,500);
      // Mock province list succeeds, upstream ward lookup fails.
      const provinces=await check('/province',200);
      assert(provinces.data.length>0);
      await check('/wards?provinceCode='+provinces.data[0].code,500);
      await check('/profile',500,json('PUT',{fullName:'Test User'}));
      await check('/async',500);
      await check('/json',400,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"bad":'});
      for(const n of [400,401,403,404,409,413,429,503,200,999]) await check('/status/'+n,n>=400&&n<=599?n:500);
      assert.equal(logs.some(a=>a.some(x=>typeof x==='string'&&x.includes(secret))),env==='development');
      logs.length=0;
    }
    process.env.NODE_ENV='production'; fault=null;
    await check('/craft',200);
    await check('/village?limit=1000',200);
    await check('/user',200);
    await check('/directory',200);
    await check('/contribution',200);
    await check('/craft-detail/'+id,404);
    await check('/artifact-detail/no-id',400,{},'ID hiện vật không hợp lệ.');
    await check('/artifact-detail/'+id,404,{},'Không tìm thấy hiện vật.');
    await check('/contribution',400,json('POST',{type:'BAD'}),'Loại đề xuất hoặc dữ liệu không hợp lệ.');
    await check('/register',400,json('POST',{fullName:'Test User',email:'test@example.test',password:'password123',confirmPassword:'other123'}),'Mật khẩu xác nhận không khớp');
    await check('/register',200,json('POST',{fullName:'Test User',email:'test@example.test',password:'password123',confirmPassword:'password123'}));
    calls=0; await check('/village?page=0',400); assert.equal(calls,0);
    calls=0; await check('/user?role=WRONG',400,{},'Role không hợp lệ'); assert.equal(calls,0);
    calls=0; await check('/user?limit=21',400); assert.equal(calls,0);
    fault=Object.assign(new Error(secret),{code:11000});
    await check('/region',409,json('POST',{name:'Test Region'}),'Region slug already exists');
    await check('/directory',409,{},'Đường dẫn của nhóm nghề đã tồn tại');
    await check('/artifact',409,{},'Đường dẫn hiện vật đã tồn tại. Hãy chọn tên hoặc slug khác.');
    await check('/contribution',409,{},'Slug đã tồn tại hoặc bị trùng trong lúc duyệt.');
    fault=Object.assign(new Error(secret),{name:'ValidationError'});
    await check('/profile',400,json('PUT',{fullName:'Test User'}),'Dữ liệu hồ sơ không hợp lệ.');
    await check('/directory',400,{},'Dữ liệu nhóm nghề không hợp lệ.');
    await check('/artifact',400,{},'Dữ liệu hiện vật không hợp lệ.');
    await check('/contribution',400,{},'Dữ liệu đề xuất không hợp lệ.');
    fault=Object.assign(new Error(secret),{status:400});
    await check('/artifact',400,{},'Dữ liệu yêu cầu không hợp lệ.');
    await check('/contribution',400,{},'Dữ liệu yêu cầu không hợp lệ.');
    fault=Object.assign(new Error(secret),{status:503});
    await check('/artifact',503);
    await check('/contribution',503);
    let forwarded;
    const err=new Error(secret);
    errorHandler(err,{method:'GET'},{headersSent:true,status(){throw Error('must not send twice');}},e=>forwarded=e);
    assert.equal(forwarded,err); tests++;
    console.log(`PASS: ${tests} HTTP/middleware scenarios (Express ${require('express/package.json').version}; mocked models/upstream).`);
  } finally {console.error=originalError; if(originalEnv===undefined) delete process.env.NODE_ENV;else process.env.NODE_ENV=originalEnv; await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
