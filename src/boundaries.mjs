// Copyright 2026 Gian Paolo Franceschini. All rights reserved.
const root='https://raw.githubusercontent.com/nvkelso/natural-earth-vector/f1890d9f152c896d250a77557a5751a93d494776/geojson/ne_50m_admin_0_boundary_lines_';
export const boundaryURLs=Object.freeze({land:root+'land.geojson',disputed:root+'disputed_areas.geojson'});
const maxBytes=16*1024*1024,maxVertices=500000;
export function lineCollection(data){
 if(data?.type!=='FeatureCollection'||!Array.isArray(data.features)||!data.features.length||data.features.length>10000)throw new Error('Invalid boundary collection');
 const invalid=()=>{throw new Error('Invalid boundary geometry');};
 let vertices=0;
 const line=coords=>{
  if(!Array.isArray(coords)||coords.length<2)invalid();
  vertices+=coords.length;if(vertices>maxVertices)throw new Error('Boundary too many vertices');
  return Array.from(coords,p=>{
   if(!Array.isArray(p)||![2,3].includes(p.length)||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90||p.length===3&&!Number.isFinite(p[2]))invalid();
   return [p[0],p[1]];
  });
 };
 const features=Array.from(data.features,f=>{
  const g=f?.geometry;
  if(f?.type!=='Feature')invalid();
  const coordinates=g?.type==='LineString'?line(g.coordinates):g?.type==='MultiLineString'&&Array.isArray(g.coordinates)&&g.coordinates.length>0&&g.coordinates.length<=maxVertices/2?Array.from(g.coordinates,line):invalid();
  // Strip descriptive properties and altitude; pass only validated two-dimensional coordinates to Cesium.
  return {type:'Feature',properties:{},geometry:{type:g.type,coordinates}};
 });
 return {type:'FeatureCollection',features};
}
async function boundedJSON(response){
 const length=response.headers.get('content-length');
 if(length!==null&&(!/^\d+$/.test(length)||Number(length)>maxBytes)){
  try{await response.body?.cancel();}catch{}throw new Error('Boundary payload too large');
 }
 if(!response.body)throw new Error('Boundary empty body');
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let bytes=0,text='';
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>maxBytes)throw new Error('Boundary payload too large');text+=decoder.decode(value,{stream:true});}
  return JSON.parse(text+decoder.decode());
 }catch(error){try{await reader.cancel();}catch{}throw error;}
 finally{reader.releaseLock();}
}
export async function fetchBoundaries(fetcher=fetch,signal){
 return Promise.all(Object.values(boundaryURLs).map(async url=>{
  const response=await fetcher(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if(!response.ok)throw new Error('Boundary service unavailable');
  return lineCollection(await boundedJSON(response));
 }));
}
