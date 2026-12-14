import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Carrier } from "@/types/store";

export function trolley(carrier: Carrier, environment: T.Texture) {
  const basket = carrier === "Basket";
  const frame = new T.Group();
  const steel = new T.MeshPhongMaterial({color:0xbec4c8, specular:0xffffff,shininess:55,envMap:environment,combine:T.MixOperation,reflectivity:.54});
  const green = new T.MeshStandardMaterial({color:0x087343,roughness:.32});
  const groups = new Map<T.Material,T.BufferGeometry[]>();
  const point=(x:number,y:number,z:number)=>new T.Vector3(x*(1+y*.13+z*.056),y,z);
  function rod(a:T.Vector3,b:T.Vector3,r=.009,material:T.Material=basket ? green : steel) {
    const direction=b.clone().sub(a);
    const g = new T.CylinderGeometry(r,r,direction.length(),r>.02 ? 24 : 8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize()));
    const center=a.clone().lerp(b,.5);
    g.translate(center.x,center.y,center.z);
    if(!groups.has(material)) groups.set(material,[]);
    groups.get(material)!.push(g);
  }
  const back=-1.34, front=1.02, bottom=-.83;
  for(let i=0;i<=32;i++) {
    const x=i/16-1;
    rod(point(x,0,back),point(x,bottom,back),basket ? .019 : .008);
    rod(point(x,bottom,back),point(x,bottom,front),basket ? .018 : .008);
  }
  for(let j=0;j<=8;j++){
    const y=bottom*j/8;
    if (!basket || j%4===0) rod(point(-1,y,back),point(1,y,back),!j || j===8 ? basket ? .055 : .022 : .009);
    for(const x of [-1,1]){
      if(!basket || j%4===0) rod(point(x,y,back),point(x,y,front),!j || j===8 ? basket ? .055 : .023 : .009);
    }
  }
  for(let j=0;j<=34;j++){
    const z=back+(front-back)*j/34;
    rod(point(-1,bottom,z),point(1,bottom,z));
    for(const x of [-1,1]) rod(point(x,bottom,z),point(x,0,z),j===0 ? .023 : basket ? .019 : .008);
  }
  for (const x of [-1,1]) {
    rod(point(x,0,back-.02),point(x,0,back+.36),.042,green);
    rod(point(x,0,back),point(x*.81,0,back),.04,green);
    rod(point(x,0,back),point(x,-.18,back),.039,green);
    rod(point(x,0,front-.39),point(x,0,front),.064,green);
    rod(point(x,0,front),point(x,-.55,front),.06,green);
    if(basket) rod(point(x,0,-.4),point(x,.4,.89),.038,steel);
  }
  if(basket) rod(point(-1,.4,.89),point(1,.4,.89),.06,steel);
  rod(point(-1.04,0,front),point(1.04,0,front),basket ? .069 : .089,green);
  rod(point(-1,-.24,front),point(1,-.24,front),.022);
  for(const [material,geometries] of groups) frame.add(new T.Mesh(mergeGeometries(geometries),material));
  return frame;
}
