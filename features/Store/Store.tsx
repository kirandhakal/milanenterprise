"use client";

import { useEffect, useRef, useState } from "react";
import { Apple, ArrowRight, Check, ChevronRight, ChevronsUp, Clock3, Cookie, Croissant, CupSoda, Maximize, Milk, Minimize, Mouse, Move3d, Plus, Search, ShoppingBasket, ShoppingCart, Volume2, VolumeOff, X } from "lucide-react";
import dynamic from "next/dynamic";
import Clock from "@/components/Clock";
import Quantity from "@/components/Quantity";
import { aisleImage, catalog, localTime, money } from "@/lib/store";
import type { Carrier, Cart, Product } from "@/types/store";
import type { View } from "@/features/Store/Aisle";

const Aisle = dynamic(() => import("@/features/Store/Aisle"), { ssr: false });
const Viewer = dynamic(() => import("@/features/Store/Viewer"), { ssr: false });
const departments = [
  { id: "produce", label: "Produce", icon: Apple },
  { id: "bakery", label: "Bakery", icon: Croissant },
  { id: "dairy", label: "Dairy", icon: Milk },
  { id: "drinks", label: "Drinks", icon: CupSoda },
  { id: "snacks", label: "Snacks", icon: Cookie },
];
const carriers = { Trolley: ShoppingCart, Basket: ShoppingBasket };
type Panel = "search" | "product" | "cart" | "checkout" | "receipt" | null;

export default function Store() {
  const [department, setDepartment] = useState("produce");
  const [carrier, setCarrier] = useState<Carrier>("Trolley");
  const [cart, setCart] = useState<Cart>({});
  const [panel, setPanel] = useState<Panel>(null);
  const [item, setItem] = useState(catalog[0]);
  const [quantity, setQuantity] = useState(1);
  const [query, setQuery] = useState("");
  const [sound, setSound] = useState(false);
  const [full, setFull] = useState(false);
  const [purchased, setPurchased] = useState("");
  const [step, setStep] = useState(0);
  const [focus, setFocus] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<View>(null);
  const audio = useRef<AudioContext | null>(null);
  const pins = useRef<HTMLDivElement>(null);
  const Icon = carriers[carrier];
  const checkout = panel === "checkout" || panel === "receipt";
  const location = checkout ? "checkout" : department;
  const products = catalog.filter(p => p.department === department);
  const lines = catalog.filter(p => cart[p.id]);
  const count = lines.reduce((n,p) => n + cart[p.id], 0);
  const total = lines.reduce((n,p) => n + cart[p.id] * p.price, 0);
  const results = catalog.filter(p => (p.name + " " + p.department).toLowerCase().includes(query.toLowerCase().trim()));

  useEffect(() => {
    const stored = localStorage.getItem("milan-cart");
    if (stored) {
      try {
        const saved = JSON.parse(stored);
        setCart(Object.fromEntries(catalog.filter(p => Number.isSafeInteger(saved?.[p.id]) && saved[p.id] > 0).map(p => [p.id, saved[p.id]])));
      } catch { localStorage.removeItem("milan-cart"); }
    }
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  function beep(frequency = 700) {
    if (!audio.current) return;
    const ctx = audio.current;
    const tone = ctx.createOscillator(), gain = ctx.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .17);
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + .18);
  }

  function updateCart(next: Cart) {
    localStorage.setItem("milan-cart", JSON.stringify(next));
    setCart(next);
    if (sound) beep(990);
  }
  function inspect(p: Product) {
    setItem(p);
    setQuantity(1);
    setPanel("product");
  }
  function visit(id: string) {
    setDepartment(id);
    setFocus(null);
    setStep(0);
    scene.current?.reset();
    if (sound) beep(370);
  }
  function move(direction: number) {
    setFocus(null);
    const next = step + direction;
    if (next > 2 || next < 0) {
      visit(departments[(departments.findIndex(d => d.id === department) + direction + departments.length) % departments.length].id);
    } else setStep(next);
  }

  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
    if (panel === "search") dialog.current?.querySelector("input")?.focus();
  }, [panel]);

  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (panel || e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key.toLowerCase()) {
        case "/": e.preventDefault(); setQuery(""); setPanel("search"); break;
        case "arrowup": case "w": if (!e.repeat) move(1); break;
        case "arrowdown": case "s": if (!e.repeat) move(-1); break;
        case "arrowleft": case "a": scene.current?.turn(-1); break;
        case "arrowright": case "d": scene.current?.turn(1); break;
        case "escape": scene.current?.reset(); setStep(0);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  function close() { setPanel(null); }
  const highlighted = focus ?? (step === 0 ? products[0].id : "");
  return <>
    <h1 className="sr">Milan Enterprise virtual supermarket</h1>
    <div className="world" style={{ backgroundImage: 'url("' + aisleImage(location) + '")' }}>
      <Aisle view={scene} pins={pins} location={location} step={checkout ? 0 : step} carrier={carrier} cart={cart} onDrag={() => setFocus("")} />
      {!checkout && <div className="pins" ref={pins}>
        {products.map(p => <button key={p.id} className="pin" data-active={highlighted === p.id}
          style={{left:p.x + "%",top:p.y + "%"}} data-x={p.x} data-y={p.y}
          aria-label={"Inspect " + p.name + ", " + money(p.price) + " per " + p.unit}
          onClick={() => inspect(p)} onMouseEnter={() => setFocus(p.id)} onMouseLeave={() => setFocus(null)}
          onFocus={() => setFocus(p.id)} onBlur={() => setFocus(null)}>
          <span className="pin-label"><b>{p.name}</b><span>{money(p.price)} <small>/ {p.unit}</small></span></span>
          <span className="dot"><Plus size={19} strokeWidth={3}/></span>
        </button>)}
      </div>}
    </div>
    <header>
      <div className="brand"><svg viewBox="0 0 48 51" aria-hidden="true">
        <path d="M14 17v-4C14 0 34 0 34 13v4" stroke="currentColor" strokeWidth="4.2" fill="none"/>
        <path fill="currentColor" d="M4 17q.3-4 5-4h30q4.6 0 5 4l2.8 25q.4 6-6 6H7q-6 0-5.7-6Z"/>
        <path d="m12 38 3-15 9 13 9-13 3 15" stroke="#142219" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      </svg><div>Milan<span>ENTERPRISE</span></div></div>
      <button className="glass search" onClick={() => { setQuery(""); setPanel("search"); }} aria-label="Search products">
        <Search size={20}/><span>Search products...</span><kbd>/</kbd>
      </button>
      <div className="utilities"><Clock/>
        <button className="glass round" aria-label={sound ? "Mute sounds" : "Enable sounds"} onClick={() => {
          if (!sound) { audio.current ??= new AudioContext(); beep(); }
          setSound(!sound);
        }}>{sound ? <Volume2/> : <VolumeOff/>}</button>
        <button className="glass round expand" aria-label={full ? "Exit fullscreen" : "Enter fullscreen"} onClick={() => {
          if (full) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
        }}>{full ? <Minimize/> : <Maximize/>}</button>
      </div>
    </header>
    {!checkout && <>
      <nav aria-label="Departments" className="glass">
        {departments.map(({id,label,icon:Symbol}) => <button key={id} aria-pressed={id===department} onClick={() => visit(id)}>
          <Symbol size={25} strokeWidth={1.85}/>{label}
        </button>)}
      </nav>
      <button className={"walk step" + step} aria-label={step === 2 ? "Next department" : "Move forward"} onClick={() => move(1)}><ChevronsUp size={45} strokeWidth={2.6}/></button>
      {step > 0 && <button className="walk back" aria-label="Step back" onClick={() => move(-1)}><ChevronsUp size={32}/></button>}
      <footer>
        <div className="glass carriers">{(Object.keys(carriers) as Carrier[]).map(name => {
          const Symbol = carriers[name];
          return <button key={name} aria-pressed={carrier===name} onClick={() => setCarrier(name)}><Symbol size={21}/>{name}</button>;
        })}</div>
        <div className="hint"><Mouse size={16}/>Drag to look around</div>
        <div className="glass summary">
          <button onClick={() => setPanel("cart")} aria-label={"View " + carrier}>
            <span className="count"><Icon size={25}/><b>{count}</b></span><strong aria-live="polite">{money(total)}</strong>
          </button>
          <button className="primary" onClick={() => setPanel("checkout")}>Checkout <ArrowRight size={19}/></button>
        </div>
      </footer>
    </>}
    <dialog ref={dialog} className={panel ?? ""} aria-label={panel ?? "Store"}
      onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheet">
        <button className="close round" aria-label="Close" onClick={close}><X/></button>
        {panel === "search" && <>
          <h2>Search products</h2>
          <label className="field"><Search size={20}/><input aria-label="Search products" placeholder="Product or department" value={query} onChange={e => setQuery(e.target.value)} /></label>
          <div className="list">{results.map(p => <button className="row" key={p.id} onClick={() => inspect(p)}>
            <Thumbnail product={p}/><span>{p.name}<small>{p.unit}</small></span><b>{money(p.price)}</b><ChevronRight size={16}/>
          </button>)}{!results.length && <p>No products found. Try another name.</p>}</div>
        </>}
        {panel === "product" && <>
          <div className="preview"><Viewer product={item}/><span><Move3d size={16}/>Drag to rotate</span></div>
          <div className="details">
            <small>{departments.find(d => d.id === item.department)?.label}</small>
            <h2>{item.name}</h2>
            <div className="price"><strong>{money(item.price)} <small>/ {item.unit}</small></strong>
              <Quantity name={item.name} value={quantity} onChange={setQuantity}/></div>
            <button className="primary wide" onClick={() => {
              updateCart({...cart,[item.id]:(cart[item.id] || 0) + quantity});
              setFocus(""); close();
            }}><Icon size={21}/>Add to {carrier.toLowerCase()} <b>{money(item.price * quantity)}</b></button>
          </div>
        </>}
        {(panel === "cart" || panel === "checkout") && <>
          <h2>{checkout ? "Billing counter" : "Your " + carrier.toLowerCase()}</h2>
          {checkout && <div className="counter-time"><Clock3 size={16}/>{localTime(new Date())} · Kathmandu</div>}
          {!count ? <div className="empty"><Icon size={46}/><h3>Your {carrier.toLowerCase()} is empty</h3><p>Select a + in the aisle to inspect a product.</p></div> :
          <div className="list">{lines.map(p => <div className="row" key={p.id}>
            <Thumbnail product={p}/><span>{p.name}<small>{money(p.price)} / {p.unit}</small></span>
            <Quantity name={p.name} value={cart[p.id]} removable onChange={v => updateCart({...cart,[p.id]:v})}/>
            <b>{money(p.price * cart[p.id])}</b>
          </div>)}</div>}
          <div className="total">Total ({count} {count === 1 ? "item" : "items"}) <strong>{money(total)}</strong></div>
          {checkout && count > 0 && <p>Simulated checkout. No payment will be taken.</p>}
          <button className="primary wide" onClick={() => {
            if (!count) return close();
            if (!checkout) return setPanel("checkout");
            setPurchased(money(total));
            updateCart({});
            setPanel("receipt");
          }}>{!count ? "Start shopping" : checkout ? "Complete purchase" : "Go to checkout"}<ArrowRight size={20}/></button>
          {!!count && <button className="continue" onClick={close}>Continue shopping</button>}
        </>}
        {panel === "receipt" && <div className="done">
          <Check size={44}/><h2>Thank you!</h2>
          <p>Milan Enterprise · {localTime(new Date())}</p>
          <div className="total">Simulated total <strong>{purchased}</strong></div>
          <button className="primary wide" onClick={() => {visit("produce"); close();}}>Shop again <ArrowRight size={20}/></button>
        </div>}
      </div>
    </dialog>
  </>;
}

function Thumbnail({ product: p }: { product: Product }) {
  return <span className="thumb" style={{ backgroundImage: "url(" + aisleImage(p.department) + ")",backgroundPosition:p.x+"% "+p.y+"%" }}/>;
}
