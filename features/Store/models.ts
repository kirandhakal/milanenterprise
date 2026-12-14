import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Product } from "@/types/store";

export function dispose(root: T.Object3D) {
  root.traverse(obj => {
    if (obj instanceof T.Mesh) {
      obj.geometry.dispose();
      obj.material.map?.dispose();
      obj.material.dispose();
    }
  });
}

export function light(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff9ef,0xedd6c1,1.65));
  const sun = new T.DirectionalLight(0xfff4df,2.1);
  sun.position.set(-4,6,3);
  const rim = new T.DirectionalLight(0xffffff,2.6);
  rim.position.set(4,3,-4);
  scene.add(sun,rim);
}

function surface(draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = 512;
  draw(canvas.getContext("2d")!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = T.RepeatWrapping;
  return map;
}

function texture(p: Product) {
  return surface(ctx => {
    ctx.fillStyle = p.color;
    ctx.fillRect(0,0,1024,512);
    if (p.id === "melon") {
      for(let i=0;i<15;i++){
        ctx.beginPath();
        for(let y=0;y<=512;y+=3) ctx.lineTo(i*68+10*Math.sin(y*.05+i)+Math.random()*14,y);
        ctx.lineWidth=32; ctx.strokeStyle="#244520";ctx.stroke();
      }
    }
    if (p.id === "apple" || p.id === "green") {
      for(let i=0;i<1700;i++){
        ctx.fillStyle = Math.random()>.45 ? "#ffdc4721" : "#4d00001a";
        ctx.beginPath();
        ctx.ellipse(Math.random()*1024,Math.random()*512,Math.random()*8,15+Math.random()*80,0,0,7);
        ctx.fill();
      }
    }
    for(let i=0;i<32000;i++){
      ctx.fillStyle = i%2 ? "#ffecb557" : "#26090039";
      const r = Math.random() * (p.department === "bakery" ? 3.3 : 1.65);
      ctx.fillRect(Math.random()*1024,Math.random()*512,r,r);
    }
    if(p.department==="produce" || p.department==="bakery") return;
    ctx.fillStyle="#fffaeb";ctx.fillRect(0,112,1024,285);
    ctx.textAlign="center";
    ctx.font="bold 39px sans-serif";
    ctx.fillStyle="#135333";ctx.fillText("MILAN",512,174);
    ctx.fillStyle="#14241d";ctx.font="bold 64px sans-serif";ctx.fillText(p.name,512,272,415);
    ctx.font="32px sans-serif";ctx.fillText(p.unit,512,355);
    for(let i=0;i<60;i++) ctx.fillRect(851+3*i,202,Math.random()*3,103);
  });
}

export function model(p: Product) {
  const group = new T.Group();
  const skin = new T.MeshStandardMaterial({map:texture(p),roughness:p.department==="bakery" ? .77 : .34});
  const matte = (color:string) => new T.MeshStandardMaterial({color});
  function part(g:T.BufferGeometry, m=skin, x=0,y=0,z=0) {
    const mesh = new T.Mesh(g,m);
    mesh.position.set(x,y,z); group.add(mesh);return mesh;
  }
  function shape(points:number[][],m=skin) {
    const outline = new T.SplineCurve(points.map(([r,y])=>new T.Vector2(r,y)));
    return part(new T.LatheGeometry(outline.getPoints(80),72),m);
  }
  if (p.id==="apple" || p.id==="green") {
    const fruit = shape([[0,-.66],[.32,-.82],[.61,-.67],[.9,-.08],[.92,.47],[.71,.75],[.4,.81],[.18,.7],[0,.58]]);
    const v = fruit.geometry.attributes.position;
    for (let i=0;i<v.count;i++) {
      const wave=Math.sin(Math.atan2(v.getX(i),v.getZ(i))*5)*.022;
      v.setXYZ(i,v.getX(i)*(1+wave),v.getY(i)*(1+wave*2),v.getZ(i)*(1+wave));
    }
    fruit.geometry.computeVertexNormals();
    part(new T.CylinderGeometry(.035,.055,.52,12),matte("#53341a"),.05,.82).rotation.z=-.26;
    const leaf=part(new T.SphereGeometry(1,32,20),matte("#477c20"),.35,1,0);
    leaf.scale.set(.36,.04,.17);leaf.rotation.set(.73,0,.42);
  } else if (p.id==="banana" || p.id==="croissant") {
    const banana = p.id==="banana";
    const curve=new T.CatmullRomCurve3([new T.Vector3(-1,.45,0),new T.Vector3(-.58,-.15,0),new T.Vector3(.1,-.32,0),new T.Vector3(.73,-.06,0),new T.Vector3(1,.32,0)]);
    if (banana) {
      for(let i=-1;i<2;i++){
        const fruit=part(new T.TubeGeometry(curve,48,.19,10),skin,0,-.09*i*i,.38*i);
        fruit.rotation.z=i*.1;
        for(const t of [0,1]){
          const tip = new T.Mesh(new T.SphereGeometry(.19),skin);
          tip.position.copy(curve.getPoint(t));fruit.add(tip);
          const end=new T.Mesh(new T.CylinderGeometry(.06,.085,.21),matte("#684b21"));
          end.position.copy(tip.position);end.position.y+=.19;fruit.add(end);
        }
      }
    } else {
      for(let i=0;i<=10;i++) {
        const t=i/10, point=curve.getPoint(t), radius=.13+.31*Math.sin(t*Math.PI);
        const roll=part(new T.SphereGeometry(1,40,24),skin,point.x,-point.y);
        roll.scale.set(.19,radius,radius);roll.rotation.z= -Math.atan2(curve.getTangent(t).y,curve.getTangent(t).x);
      }
    }
  } else if (p.id==="donut") {
    part(new T.TorusGeometry(.68,.35,40,80),matte("#d58838"));
    part(new T.TorusGeometry(.68,.34,40,80),skin,0,0,.09);
    group.rotation.x=-.7;
  } else if(p.id==="muffin"){
    part(new T.CylinderGeometry(.72,.54,.94,36),matte("#714326"),0,-.28);
    part(new T.SphereGeometry(.91,48,30),skin,0,.29).scale.y=.74;
    for(let i=0;i<34;i++) {
      const y=Math.random(),r=Math.sqrt(1-y*y)*.88;
      part(new T.BoxGeometry(.13,.1,.13),matte("#472016"),Math.cos(i*3.8)*r,.29+y*.65,Math.sin(i*3.8)*r).rotation.y=i;
    }
  } else if (p.department==="drinks" || p.id==="milk") {
    const cap=matte(p.color);
    const body=shape([[0,-1.44],[.46,-1.44],[.54,-1.29],[.53,.66],[.47,.9],[.25,1.15],[.24,1.34],[0,1.34]],matte(({milk:"#fffce4",cola:"#341510",water:"#c5e2ed",lime:"#9fc944"} as Record<string,string>)[p.id] || "#ff9700"));
    body.material.roughness=.16;
    part(new T.CylinderGeometry(.562,.562,1.33,64,1,true),skin,0,-.28).rotation.y=Math.PI;
    part(new T.CylinderGeometry(.275,.275,.24,42),cap,0,1.39);
  } else if (p.id==="yogurt"){
    part(new T.CylinderGeometry(.9,.66,1.4,64),skin).rotation.y=Math.PI;
    part(new T.CylinderGeometry(.94,.94,.11,64),matte("#ffffff"),0,.75);
  } else if (p.department==="snacks" || p.department==="dairy"){
    const packet=p.department==="snacks";
    const box = new RoundedBoxGeometry(packet ? 1.7 : 2.3,packet ? 2.2 : 1.25,.75,5,.09);
    const uv = box.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setX(i,.26+.48*uv.getX(i));
    part(box);
  } else {
    const sphere=part(new T.SphereGeometry(1,64,48));
    if(p.id==="baguette") sphere.scale.set(1.65,.35,.38);
    if(p.id==="bread") sphere.scale.set(1.24,.77,.94);
    if(p.id==="melon") sphere.scale.set(1.1,.94,1);
  }
  const bounds=new T.Box3().setFromObject(group);
  group.scale.setScalar(2 / Math.max(...bounds.getSize(new T.Vector3()).toArray()));
  return group;
}
