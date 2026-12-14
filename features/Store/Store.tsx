"use client";

import { useEffect, useRef, useState } from "react";
import {
  Apple,
  ArrowRight,
  Check,
  ChevronRight,
  ChevronsUp,
  Clock3,
  Cookie,
  Croissant,
  CupSoda,
  Maximize,
  Milk,
  Minimize,
  Mouse,
  Move3d,
  Plus,
  Search,
  ShoppingBasket,
  ShoppingCart,
  Volume2,
  VolumeOff,
  X,
} from "lucide-react";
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
  const [receipt, setReceipt] = useState<{ time: string; total: number; items: Cart } | null>(null);
  const [portrait, setPortrait] = useState(false);
  const [step, setStep] = useState(0);
  const [focus, setFocus] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const scene = useRef<View>(null);
  const audio = useRef<AudioContext | null>(null);
  const pins = useRef<HTMLDivElement>(null);
  const Icon = carriers[carrier];
  const checkout = panel === "checkout" || panel === "receipt";
  const location = (checkout ? "checkout" : department) + (portrait ? "-portrait" : "");
  const products = catalog.filter((p) => p.department === department);
  const lines = catalog.filter((p) => cart[p.id]);
  const count = lines.reduce((n, p) => n + cart[p.id], 0);
  const total = lines.reduce((n, p) => n + cart[p.id] * p.price, 0);
  const results = catalog.filter((p) =>
    (p.name + " " + p.department).toLowerCase().includes(query.toLowerCase().trim()),
  );

  useEffect(() => {
    const media = matchMedia("(max-aspect-ratio: 9/10)");
    const resize = () => setPortrait(media.matches);
    resize();
    media.addEventListener("change", resize);
    const stored = localStorage.getItem("milan-cart");
    if (stored) {
      try {
        const saved = JSON.parse(stored);
        setCart(
          Object.fromEntries(
            catalog
              .filter((p) => Number.isSafeInteger(saved?.[p.id]) && saved[p.id] > 0)
              .map((p) => [p.id, saved[p.id]]),
          ),
        );
      } catch {
        localStorage.removeItem("milan-cart");
      }
    }
    const update = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => {
      media.removeEventListener("change", resize);
      document.removeEventListener("fullscreenchange", update);
    };
  }, []);

  function beep(frequency = 700) {
    if (!audio.current) return;
    const ctx = audio.current;
    const tone = ctx.createOscillator(),
      gain = ctx.createGain();
    tone.frequency.value = frequency;
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.17);
    tone.connect(gain).connect(ctx.destination);
    tone.start();
    tone.stop(ctx.currentTime + 0.18);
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
      visit(
        departments[
          (departments.findIndex((d) => d.id === department) + direction + departments.length) %
            departments.length
        ].id,
      );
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
        case "/":
          e.preventDefault();
          setQuery("");
          setPanel("search");
          break;
        case "arrowup":
        case "w":
          if (!e.repeat) move(1);
          break;
        case "arrowdown":
        case "s":
          if (!e.repeat) move(-1);
          break;
        case "arrowleft":
        case "a":
          scene.current?.turn(-1);
          break;
        case "arrowright":
        case "d":
          scene.current?.turn(1);
          break;
        case "escape":
          scene.current?.reset();
          setStep(0);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  function close() {
    setPanel(null);
  }
  const highlighted = focus ?? (step === 0 ? products[0].id : "");
  return (
    <>
      <h1 className="sr-only">Milan Enterprise virtual supermarket</h1>
      <div
        data-checkout={checkout}
        className="world absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: 'url("' + aisleImage(location) + '")' }}
      >
        <Aisle
          view={scene}
          pins={pins}
          location={location}
          step={checkout ? 0 : step}
          carrier={carrier}
          cart={cart}
          onDrag={() => setFocus("")}
        />
        {!checkout && (
          <div className="pins pointer-events-none absolute inset-0 z-1" ref={pins}>
            {products.map((p) => (
              <button
                key={p.id}
                className="pin pointer-events-auto absolute size-12 -translate-1/2 rounded-full"
                data-active={highlighted === p.id}
                style={{ left: p.x + "%", top: p.y + "%" }}
                data-x={portrait ? (p.portrait?.[0] ?? p.x) : p.x}
                data-y={portrait ? (p.portrait?.[1] ?? p.y) : p.y}
                aria-label={"Inspect " + p.name + ", " + money(p.price) + " per " + p.unit}
                onClick={() => inspect(p)}
                onMouseEnter={() => setFocus(p.id)}
                onMouseLeave={() => setFocus(null)}
                onFocus={() => setFocus(p.id)}
                onBlur={() => setFocus(null)}
              >
                <span className="pin-label">
                  <b>{p.name}</b>
                  <span>
                    {money(p.price)} <small>/ {p.unit}</small>
                  </span>
                </span>
                <span className="dot">
                  <Plus size={19} strokeWidth={3} />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
      <header className="hud top-[clamp(20px,3.25vh,38px)]">
        <div className="brand flex items-center gap-2.5 font-[850] leading-none">
          <svg viewBox="0 0 48 51" aria-hidden="true">
            <path d="M14 17v-4C14 0 34 0 34 13v4" stroke="currentColor" strokeWidth="4.2" fill="none" />
            <path fill="currentColor" d="M4 17q.3-4 5-4h30q4.6 0 5 4l2.8 25q.4 6-6 6H7q-6 0-5.7-6Z" />
            <path
              d="m12 38 3-15 9 13 9-13 3 15"
              stroke="#142219"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
          <div>
            Milan<span>ENTERPRISE</span>
          </div>
        </div>
        <button
          className="glass search absolute h-[50px] justify-start! gap-3! rounded-full"
          onClick={() => {
            setQuery("");
            setPanel("search");
          }}
          aria-label="Search products"
        >
          <Search size={20} />
          <span>Search products...</span>
          <kbd>/</kbd>
        </button>
        <div className="utilities flex items-center gap-3">
          <Clock />
          <button
            className="glass round"
            aria-label={sound ? "Mute sounds" : "Enable sounds"}
            onClick={() => {
              if (!sound) {
                audio.current ??= new AudioContext();
                beep();
              }
              setSound(!sound);
            }}
          >
            {sound ? <Volume2 /> : <VolumeOff />}
          </button>
          <button
            className="glass round expand"
            aria-label={full ? "Exit fullscreen" : "Enter fullscreen"}
            onClick={() => {
              if (full) document.exitFullscreen();
              else document.documentElement.requestFullscreen?.();
            }}
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </header>
      {!checkout && (
        <>
          <nav
            aria-label="Departments"
            className="glass absolute top-1/2 left-[var(--edge)] z-2 flex -translate-y-1/2 flex-col gap-[3px] rounded-[26px] p-[7px]"
          >
            {departments.map(({ id, label, icon: Symbol }) => (
              <button key={id} aria-pressed={id === department} onClick={() => visit(id)}>
                <Symbol size={25} strokeWidth={1.85} />
                {label}
              </button>
            ))}
          </nav>
          <button
            className={"walk step" + step}
            aria-label={step === 2 ? "Next department" : "Move forward"}
            onClick={() => move(1)}
          >
            <ChevronsUp size={45} strokeWidth={2.6} />
          </button>
          {step > 0 && (
            <button className="walk back" aria-label="Step back" onClick={() => move(-1)}>
              <ChevronsUp size={32} />
            </button>
          )}
          <footer className="hud bottom-[var(--edge)]">
            <div className="glass carriers flex items-center gap-[3px] rounded-full p-[7px]">
              {(Object.keys(carriers) as Carrier[]).map((name) => {
                const Symbol = carriers[name];
                return (
                  <button key={name} aria-pressed={carrier === name} onClick={() => setCarrier(name)}>
                    <Symbol size={21} />
                    {name}
                  </button>
                );
              })}
            </div>
            <div className="hint pointer-events-none! absolute left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[13px]">
              <Mouse size={16} />
              Drag to look around
            </div>
            <div className="glass summary flex items-center gap-[21px] rounded-full p-[7px]">
              <button onClick={() => setPanel("cart")} aria-label={"View " + carrier}>
                <span className="count relative flex">
                  <Icon size={25} />
                  <b>{count}</b>
                </span>
                <strong aria-live="polite">{money(total)}</strong>
              </button>
              <button className="primary" onClick={() => setPanel("checkout")}>
                Checkout <ArrowRight size={19} />
              </button>
            </div>
          </footer>
        </>
      )}
      <dialog
        ref={dialog}
        className={panel ?? ""}
        aria-label={panel ?? "Store"}
        onCancel={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="sheet p-7">
          <button className="close round" aria-label="Close" onClick={close}>
            <X />
          </button>
          {panel === "search" && (
            <>
              <h2>Search products</h2>
              <label className="field mt-[22px] mb-2.5 flex items-center gap-3 rounded-[14px] border border-[#b6c3b2] p-3">
                <Search size={20} />
                <input
                  aria-label="Search products"
                  placeholder="Product or department"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="mt-3.5 max-h-[50dvh] overflow-y-auto [scrollbar-width:thin]">
                {results.map((p) => (
                  <button
                    className="row flex w-full items-center gap-3 border-b border-[#e1e8df] py-3 text-left text-sm"
                    key={p.id}
                    onClick={() => inspect(p)}
                  >
                    <Thumbnail product={p} />
                    <span>
                      {p.name}
                      <small>{p.unit}</small>
                    </span>
                    <b>{money(p.price)}</b>
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!results.length && <p>No products found. Try another name.</p>}
              </div>
            </>
          )}
          {panel === "product" && (
            <>
              <div className="preview relative h-[min(40dvh,330px)]">
                <Viewer product={item} />
                <span>
                  <Move3d size={16} />
                  Drag to rotate
                </span>
              </div>
              <div className="details p-6">
                <small>{departments.find((d) => d.id === item.department)?.label}</small>
                <h2>{item.name}</h2>
                <div className="price my-5 flex items-center justify-between gap-3 text-[17px]">
                  <strong>
                    {money(item.price)} <small>/ {item.unit}</small>
                  </strong>
                  <Quantity name={item.name} value={quantity} onChange={setQuantity} />
                </div>
                <button
                  className="primary wide"
                  onClick={() => {
                    updateCart({ ...cart, [item.id]: (cart[item.id] || 0) + quantity });
                    setFocus("");
                    close();
                  }}
                >
                  <Icon size={21} />
                  Add to {carrier.toLowerCase()} <b>{money(item.price * quantity)}</b>
                </button>
              </div>
            </>
          )}
          {(panel === "cart" || panel === "checkout") && (
            <>
              <h2>{checkout ? "Billing counter" : "Your " + carrier.toLowerCase()}</h2>
              {checkout && (
                <div className="counter-time flex items-center">
                  <Clock3 size={16} />
                  {localTime(new Date())} · Kathmandu
                </div>
              )}
              {!count ? (
                <div className="empty mt-6 text-center">
                  <Icon size={46} />
                  <h3>Your {carrier.toLowerCase()} is empty</h3>
                  <p>Select a + in the aisle to inspect a product.</p>
                </div>
              ) : (
                <div className="mt-3.5 max-h-[50dvh] overflow-y-auto [scrollbar-width:thin]">
                  {lines.map((p) => (
                    <div
                      className="row flex w-full items-center gap-3 border-b border-[#e1e8df] py-3 text-left text-sm"
                      key={p.id}
                    >
                      <Thumbnail product={p} />
                      <span>
                        {p.name}
                        <small>
                          {money(p.price)} / {p.unit}
                        </small>
                      </span>
                      <Quantity
                        name={p.name}
                        value={cart[p.id]}
                        removable
                        onChange={(v) => updateCart({ ...cart, [p.id]: v })}
                      />
                      <b>{money(p.price * cart[p.id])}</b>
                    </div>
                  ))}
                </div>
              )}
              <div className="total my-5 flex items-center justify-between gap-3 text-[17px]">
                Total ({count} {count === 1 ? "item" : "items"}) <strong>{money(total)}</strong>
              </div>
              {checkout && count > 0 && <p>Simulated checkout. No payment will be taken.</p>}
              <button
                className="primary wide"
                onClick={() => {
                  if (!count) return close();
                  if (!checkout) return setPanel("checkout");
                  setReceipt({ time: localTime(new Date()), total, items: cart });
                  updateCart({});
                  setPanel("receipt");
                }}
              >
                {!count ? "Start shopping" : checkout ? "Complete purchase" : "Go to checkout"}
                <ArrowRight size={20} />
              </button>
              {!!count && (
                <button className="mx-auto mt-3.5 p-1.5 text-sm font-bold" onClick={close}>
                  Continue shopping
                </button>
              )}
            </>
          )}
          {panel === "receipt" && receipt && (
            <div className="done mt-6 text-center">
              <Check size={44} />
              <h2>Thank you!</h2>
              <p>Milan Enterprise · {receipt.time}</p>
              <div className="my-5 border-y border-dashed border-gray-300 py-3">
                {catalog
                  .filter((p) => receipt.items[p.id])
                  .map((p) => (
                    <div key={p.id} className="flex justify-between py-1 text-sm">
                      <span>
                        {receipt.items[p.id]} × {p.name}
                      </span>
                      <b>{money(receipt.items[p.id] * p.price)}</b>
                    </div>
                  ))}
              </div>
              <div className="total my-5 flex items-center justify-between gap-3 text-[17px]">
                Simulated total <strong>{money(receipt.total)}</strong>
              </div>
              <button
                className="primary wide"
                onClick={() => {
                  visit("produce");
                  close();
                }}
              >
                Shop again <ArrowRight size={20} />
              </button>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}

function Thumbnail({ product: p }: { product: Product }) {
  return (
    <span
      className="thumb size-[46px] flex-none rounded-xl bg-[length:850%_auto]"
      style={{
        backgroundImage: "url(" + aisleImage(p.department) + ")",
        backgroundPosition: p.x + "% " + p.y + "%",
      }}
    />
  );
}
