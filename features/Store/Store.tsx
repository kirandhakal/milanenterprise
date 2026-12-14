"use client";
import { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import {
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  ClipboardList,
  Footprints,
  History,
  LayoutGrid,
  ListPlus,
  Map as MapIcon,
  MapPin,
  Maximize,
  Minimize,
  Mouse,
  Navigation,
  Pause,
  Plus,
  Route,
  Search,
  Settings2,
  ShoppingBasket,
  ShoppingCart,
  SkipForward,
  Star,
  Timer,
  Volume2,
  VolumeOff,
  X,
} from "lucide-react";
import Clock from "@/components/Clock";
import Quantity from "@/components/Quantity";
import type { View, Destination } from "@/features/Store/Aisle";
import type { Cart, Mode, Product, StoreData, Pose, Options } from "@/types/store";
import { discount, duration, money, restore, search, summary } from "@/lib/store";
import { approach, distance } from "@/lib/navigation";
import { simulatePayment, type Receipt } from "@/lib/payment";
import { soundscape } from "@/lib/audio";
import { Invoice, Billing } from "@/features/Store/Billing";
import Map from "@/features/Store/Map";

const Aisle = dynamic(() => import("@/features/Store/Aisle"), { ssr: false });
const Viewer = dynamic(() => import("@/features/Store/Viewer"), { ssr: false });
const modes = {
  Trolley: ShoppingCart,
  Basket: ShoppingBasket,
  "Free Walk": Footprints,
  Guided: Route,
  "Quick Shop": LayoutGrid,
};
const initial: Options = {
  sensitivity: 1,
  quality: "Automatic",
  volume: 0,
  music: 0.24,
  effects: 0.68,
  reduced: false,
  demo: false,
  people: true,
};
type Panel =
  | "catalog"
  | "product"
  | "cart"
  | "list"
  | "settings"
  | "pause"
  | "billing"
  | "receipt"
  | "map"
  | "mode"
  | "history"
  | null;

function read<T>(key: string, base: T): T {
  try {
    return JSON.parse(localStorage.getItem("milan-" + key) || "null") ?? base;
  } catch {
    return base;
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem("milan-" + key, JSON.stringify(value));
  } catch {
    console.warn("Unable to save " + key);
  }
}
export default function Store({ data }: { data: StoreData }) {
  const { catalog, layout, settings, departments } = data;
  const fmt = (n: number) => money(n, settings.currency);
  const [audio] = useState(soundscape);
  const [panel, setPanel] = useState<Panel>(null),
    [back, setBack] = useState<Panel>(null);
  const [mode, setMode] = useState<Mode>("Trolley"),
    [inside, setInside] = useState(false);
  const [cart, setCart] = useState<Cart>({}),
    [list, setList] = useState<Cart>({}),
    [budget, setBudget] = useState("");
  const [history, setHistory] = useState<Receipt[]>([]),
    [receipt, setReceipt] = useState<Receipt>();
  const [item, setItem] = useState(catalog[0]),
    [quantity, setQuantity] = useState(1);
  const [query, setQuery] = useState(""),
    [filter, setFilter] = useState(""),
    [notice, setNotice] = useState("");
  const [options, setOptions] = useState(initial),
    [time, setTime] = useState<Date | null>(null),
    [seconds, setSeconds] = useState(0);
  const [pose, setPose] = useState<Pose>({ position: layout.entrance, yaw: 0, department: "Entrance" });
  const [focus, setFocus] = useState<Product | null>(null),
    [trip, setTrip] = useState(""),
    [counter, setCounter] = useState(0);
  const [progress, setProgress] = useState(0),
    [photo, setPhoto] = useState(false),
    [webgl, setWebgl] = useState(true);

  const [full, setFull] = useState(false),
    [intro, setIntro] = useState(true),
    [leaving, setLeaving] = useState(false);
  const ref = useRef<View | null>(null),
    dialog = useRef<HTMLDialogElement>(null),
    exterior = useRef<HTMLDivElement>(null);
  const visited = useRef<Cart>({}),
    area = useRef("Entrance"),
    timeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ready = progress === 4 && photo,
    bill = summary(data, cart),
    plan = summary(data, list);
  const maximum = Math.round(Number(budget) * 100),
    over = maximum > 0 && Math.max(plan.total, bill.total) > maximum;
  const basketOK = (s: typeof bill) => s.count <= settings.basket.capacity && s.kg <= settings.basket.kg;
  const remaining = plan.lines
    .filter((p) => cart[p.id] < list[p.id] || !cart[p.id])
    .sort(
      (a, b) => distance(pose.position, approach(a.shelf)) - distance(pose.position, approach(b.shelf)),
    );
  const results = search(data, query).filter((p) => !filter || p.department === filter);
  const Icon = modes[mode],
    billing = panel === "billing" || panel === "receipt";
  const now =
    time?.toLocaleString("en-GB", {
      timeZone: settings.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    }) || "";
  const hour = Number(
    time?.toLocaleTimeString("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: settings.timeZone,
    }) ?? 12,
  );
  area.current = pose.department;
  function message(msg: string) {
    setNotice(msg);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setNotice(""), 3000);
  }
  function configure(changes: Partial<Options>) {
    const opts = { ...options, ...changes };
    setOptions(opts);
    save("options", opts);
    if (changes.volume) audio.play(opts, 480);
  }
  useEffect(() => {
    setCart(restore(catalog, read("cart", {})));
    setList(restore(catalog, read("list", {})));
    setBudget(read("budget", ""));
    setHistory(read("history", []));
    setOptions({
      ...initial,
      reduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
      ...read("options", {}),
    });
    const changed = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", changed);
    const image = new Image();
    image.onload = image.onerror = () => setPhoto(true);
    image.src = matchMedia("(max-aspect-ratio:6/5)").matches
      ? "/images/exterior-portrait.webp"
      : "/images/exterior.webp";
    return () => {
      document.removeEventListener("fullscreenchange", changed);
      audio.close();
      clearTimeout(timeout.current);
    };
  }, [catalog, audio]);
  useEffect(() => {
    const start = Date.now();
    function tick() {
      setTime(new Date(Date.now() + (options.demo ? (Date.now() - start) * 119 : 0)));
    }
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [options.demo]);
  useEffect(() => {
    if (!inside) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - last) / 1000);
      last += elapsed * 1000;
      setSeconds((v) => v + elapsed);
      visited.current[area.current] = (visited.current[area.current] || 0) + elapsed;
    }, 1000);
    return () => clearInterval(timer);
  }, [inside]);
  useEffect(() => {
    if (!ready || inside) return;
    const tl = gsap.timeline({ onComplete: () => setIntro(false) });
    tl.fromTo(
      exterior.current,
      { scale: 0.95 },
      { scale: 1, duration: options.reduced ? 0 : 2.2, ease: "power2.out" },
    );
    return () => {
      tl.kill();
    };
  }, [ready, inside, options.reduced]);
  useEffect(() => {
    const modal = dialog.current!;
    if (panel) {
      modal.showModal();
      modal.scrollTop = 0;
      if (panel === "catalog") modal.querySelector("input")?.focus();
    } else modal.close();
    setNotice("");
  }, [panel, item]);
  function close() {
    if (panel === "product") {
      setPanel(back);
      audio.play(options, 320);
    } else setPanel(null);
  }
  function browse() {
    setFilter("");
    setQuery("");
    setPanel("catalog");
  }
  function inspect(p: Product) {
    if (panel !== "product")
      setBack(panel === "catalog" || panel === "list" || panel === "cart" ? panel : null);
    setItem(p);
    setQuantity(1);
    setPanel("product");
  }
  function change(p: Product, n: number) {
    if (n < 0 || n > p.stock) return;
    const next = { ...cart, [p.id]: n };
    if (mode === "Basket" && n > (cart[p.id] || 0) && !basketOK(summary(data, next))) {
      message("Basket limit reached. Switch to a trolley to add more.");
      return;
    }
    setCart(next);
    save("cart", next);
    audio.play(options, p.geometry === "bottle" ? 950 : 610);
    if (p.geometry === "pouch" || p.geometry === "sack") audio.rustle(options, 0.16);
    if (panel === "product") {
      close();
      setFocus(null);
    }
  }
  function updateList(p: Product, n: number) {
    const next = { ...list, [p.id]: Math.min(n, p.stock) };
    setList(next);
    save("list", next);
    if (panel !== "list") message(p.name + " added to your list");
  }
  function arrive(d: Destination) {
    setTrip("");
    if (typeof d === "number") {
      setCounter(d);
      setPanel(bill.count ? "billing" : "cart");
    } else if (d === "exit") {
      setLeaving(true);
      audio.play(options, 300, 0.36);
      setTimeout(
        () => {
          setInside(false);
          setLeaving(false);
          setPanel(null);
          setSeconds(0);
          visited.current = {};
          setFocus(null);
        },
        options.reduced ? 0 : 900,
      );
    } else if (d === "park") {
      ref.current?.park();
      setMode("Trolley");
      message("Trolley retrieved");
    } else {
      setFocus(d);
      message("Arrived at " + d.name);
    }
  }
  function enter(selected: Mode, after?: () => void) {
    if (!ready || leaving) return;
    setIntro(false);
    setLeaving(true);
    setPanel(null);
    setMode(selected);
    audio.play(options, 240, 0.48);
    const tl = gsap.timeline({
      onComplete: () => {
        setInside(true);
        setLeaving(false);
        ref.current?.enter();
        if (after) after();
        else if (selected === "Quick Shop" || selected === "Guided") browse();
      },
    });
    const d = options.reduced || selected === "Quick Shop" ? 0 : 1;
    tl.to(exterior.current, { scale: 1.72, duration: d * 0.65, ease: "power2.in" })
      .to(".door-left", { xPercent: -102, duration: d * 0.48 }, d * 0.25)
      .to(".door-right", { xPercent: 102, duration: d * 0.48 }, d * 0.25)
      .to(exterior.current, { scale: 3.4, opacity: 0, duration: d * 0.54 }, d * 0.59);
  }
  function guide(dest: Destination) {
    setPanel(null);
    setFocus(null);
    const go = () => {
      if (!webgl || !ref.current) {
        if (typeof dest === "object") inspect(dest);
        else arrive(dest);
        return;
      }
      if (mode === "Quick Shop" && typeof dest === "object") setMode("Guided");
      setTrip(
        typeof dest === "object"
          ? dest.name
          : typeof dest === "number"
            ? "Counter " + (dest + 1)
            : dest === "exit"
              ? "Exit"
              : "Parked trolley",
      );
      ref.current.guide(dest, mode === "Quick Shop" && typeof dest === "number");
    };
    if (!inside) enter(webgl && typeof dest === "object" ? "Guided" : mode, go);
    else go();
  }
  function choose(m: Mode) {
    if (pose.parked && m === "Trolley") {
      guide("park");
      return;
    }
    if (m === "Basket" && !basketOK(bill)) {
      message("Transfer fewer items to use the basket.");
      return;
    }
    setMode(m);
    if (inside) {
      setPanel(null);
      if (m === "Quick Shop" || m === "Guided") browse();
    }
  }
  function pay(method: string, amount: number) {
    const r = simulatePayment(data, cart, method, amount, counter, now, seconds);
    const receipts = [r, ...history].slice(0, 50);
    setHistory(receipts);
    save("history", receipts);
    setReceipt(r);
    setPanel("receipt");
    setCart({});
    save("cart", {});
    audio.play(options, 1047, 0.44);
    audio.rustle(options, 0.45);
    audio.play(options, method === "Cash" ? 146 : 700, 0.22, 0, 0.12, false, "triangle");
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.metaKey ||
        e.ctrlKey ||
        e.repeat
      )
        return;
      const k = e.key.toLowerCase();
      if (panel === "product") {
        if (k === "f") change(item, (cart[item.id] || 0) + quantity);
        if (k === "q") close();
      } else if (!panel) {
        if (k === "/") {
          e.preventDefault();
          browse();
        }
        if (k === "c") setPanel("cart");
        if (k === "m") setPanel("map");
        if (k === "escape" && inside) setPanel("pause");
        if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k))
          setTrip("");
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const controls = (
    <div className="modes">
      {(Object.keys(modes) as Mode[]).map((name) => {
        const Symbol = modes[name];
        return (
          <button
            key={name}
            disabled={!webgl && name !== "Quick Shop"}
            aria-pressed={mode === name}
            onClick={() => choose(name)}
          >
            <Symbol size={25} />
            {name}
          </button>
        );
      })}
    </div>
  );
  const marker = departments.find((d) => d.id === pose.department);
  function thumb(p: Product) {
    return (
      <span
        className="thumb"
        style={{
          backgroundImage: p.image ? "url(" + p.image + ")" : undefined,
          backgroundColor: p.image ? undefined : p.color,
        }}
      />
    );
  }
  function productRow(p: Product) {
    return (
      <div className="product-row" key={p.id}>
        <button className="product-summary" onClick={() => inspect(p)}>
          {thumb(p)}
          <span>
            {p.name}
            <small>
              {p.unit} · {fmt(p.price)}
              {p.sample ? " *" : ""}
            </small>
          </span>
        </button>
        {webgl && (
          <button
            className="small-button"
            aria-label={"Locate " + p.name}
            title="Guide me to the shelf"
            onClick={() => guide(p)}
          >
            <MapPin size={18} />
          </button>
        )}
        <button
          className="small-button"
          disabled={(list[p.id] || 0) >= p.stock}
          aria-label={"List " + p.name}
          title="Add to shopping list"
          onClick={() => updateList(p, (list[p.id] || 0) + 1)}
        >
          <ListPlus size={19} />
        </button>
        <button
          className="small-button add"
          disabled={(cart[p.id] || 0) >= p.stock}
          aria-label={"Add " + p.name}
          onClick={() => change(p, (cart[p.id] || 0) + 1)}
        >
          {cart[p.id] ? cart[p.id] : <Plus size={19} />}
        </button>
      </div>
    );
  }
  const cartList = (kind: "cart" | "list") => {
    const values = kind === "cart" ? cart : list,
      s = kind === "cart" ? bill : plan;
    return (
      <>
        <div className="my-3 max-h-[42dvh] overflow-y-auto">
          {s.lines.map((p) => (
            <div key={p.id} className="product-row">
              <button className="product-summary" onClick={() => inspect(p)}>
                {thumb(p)}
                <span>
                  {p.name}
                  <small>
                    {kind === "list" && cart[p.id] >= list[p.id]
                      ? "✓ Collected"
                      : fmt(p.price) + " / " + p.unit}
                  </small>
                </span>
              </button>
              <Quantity
                name={p.name}
                value={values[p.id]}
                max={p.stock}
                removable
                onChange={(n) => (kind === "cart" ? change(p, n) : updateList(p, n))}
              />
              <b>{fmt(values[p.id] * p.price)}</b>
            </div>
          ))}
          {!s.count && (
            <p>
              {kind === "cart"
                ? "Your cart is empty. Pick a product or search the catalog."
                : "Use the list icon beside a product to plan your shopping."}
            </p>
          )}
        </div>
        <div className="split my-3 font-bold">
          {kind === "cart" ? "Total" : "Estimate"} ({s.count} items)<b>{fmt(s.total)}</b>
        </div>
        {over && <p className="text-red-700!">Over your {fmt(maximum)} budget</p>}
      </>
    );
  };
  return (
    <>
      <h1 className="sr-only">Milan Enterprise virtual supermarket</h1>
      <Aisle
        data={data}
        view={ref}
        cart={cart}
        mode={mode}
        options={options}
        hour={hour}
        paused={!inside || !!panel || leaving}
        inside={inside}
        billing={billing}
        complete={panel === "receipt"}
        counter={counter}
        progress={setProgress}
        ready={(ok) => {
          setProgress(4);
          setWebgl(ok);
          if (!ok) setMode("Quick Shop");
        }}
        focus={setFocus}
        inspect={inspect}
        pose={setPose}
        arrive={arrive}
        cancel={() => setTrip("")}
        audio={audio}
      />
      {!inside && (
        <div className="outside">
          <div className="facade" ref={exterior}>
            <div className="building" />
            <div className="door-left" />
            <div className="door-right" />
          </div>
        </div>
      )}
      <header className="hud">
        {!inside ? (
          <div className="hours glass">
            <i />
            Daily &nbsp; {settings.opens} – {settings.closes}
          </div>
        ) : (
          <button className="brand" onClick={() => setPanel("pause")}>
            <img src="/icon.svg" width={42} height={42} alt="" />
            Milan <Pause size={15} />
          </button>
        )}
        {inside && (
          <button className="glass find" onClick={browse} aria-label="Search products">
            <Search size={19} />
            <span>Search products...</span>
            <kbd>/</kbd>
          </button>
        )}
        <div className="utilities">
          <Clock time={time} settings={settings} />
          <button
            className="round glass"
            aria-label={options.volume ? "Mute sounds" : "Enable sounds"}
            onClick={() => configure({ volume: options.volume ? 0 : 0.65 })}
          >
            {options.volume ? <Volume2 /> : <VolumeOff />}
          </button>
          <button
            className="round glass expand"
            aria-label="Toggle fullscreen"
            onClick={() =>
              full ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
            }
          >
            {full ? <Minimize /> : <Maximize />}
          </button>
          <button className="round glass" aria-label="Settings" onClick={() => setPanel("settings")}>
            <Settings2 />
          </button>
        </div>
      </header>
      {!inside && !leaving && (
        <>
          {intro && ready && (
            <button
              className="skip glass"
              onClick={() => {
                gsap.killTweensOf(exterior.current);
                gsap.set(exterior.current, { scale: 1 });
                setIntro(false);
              }}
            >
              Skip intro <SkipForward size={16} />
            </button>
          )}
          <section className="welcome glass">
            <div className="split">
              <h2>{webgl ? "Choose your shopping mode" : "Quick shopping · 2D mode"}</h2>
              <button className="list-link" onClick={() => setPanel("list")}>
                <ClipboardList size={17} />
                Shopping list{plan.count > 0 && " · " + plan.count}
              </button>
            </div>
            <div className="modebar">
              {controls}
              <button className="primary enter" onClick={() => enter(mode)}>
                Enter store <ArrowRight size={21} />
              </button>
            </div>
          </section>
        </>
      )}
      {!ready && (
        <div className="loading">
          <img src="/icon.svg" alt="" width={60} height={60} />
          Milan Enterprise
          <progress max={5} value={progress + Number(photo)} />
          <small>Preparing store · {(progress + Number(photo)) * 20}%</small>
        </div>
      )}
      {inside && !panel && (
        <>
          {webgl ? (
            <>
              <button
                className="map-button glass"
                aria-label="Store map"
                onClick={() => setPanel("map")}
              >
                <Map data={data} pose={pose} />
                <span>{marker?.name || pose.department}</span>
              </button>
              <div className="reticle" />
              {focus && !trip && (
                <button className="focus" onClick={() => inspect(focus)}>
                  {thumb(focus)}
                  <span>
                    {focus.name} · {fmt(focus.price)}
                    <small>
                      {focus.stock} in stock {discount(focus) > 0 && "· " + discount(focus) + "% off"} ·
                      Inspect (E)
                    </small>
                  </span>
                  <Plus size={18} />
                </button>
              )}
              <div
                className="joystick"
                aria-label="Movement joystick"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setTrip("");
                }}
                onPointerMove={(e) => {
                  if (!ref.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const x = (e.clientX - r.left - r.width / 2) / 34,
                    y = (e.clientY - r.top - r.height / 2) / 34,
                    m = Math.max(1, Math.hypot(x, y));
                  ref.current.stick[0] = x / m;
                  ref.current.stick[1] = y / m;
                  e.currentTarget.firstElementChild!.setAttribute(
                    "style",
                    "transform:translate(" + (34 * x) / m + "px," + (34 * y) / m + "px)",
                  );
                }}
                onLostPointerCapture={(e) => {
                  ref.current?.stick.fill(0);
                  e.currentTarget.firstElementChild!.removeAttribute("style");
                }}
              >
                <i />
              </div>
            </>
          ) : (
            <button className="primary absolute top-1/2 left-1/2 -translate-1/2" onClick={browse}>
              Browse products
            </button>
          )}
          <div className="tools glass">
            <button aria-label="Shopping list" onClick={() => setPanel("list")}>
              <ClipboardList size={22} />
              {maximum ? fmt(maximum) : "List"}
            </button>
            <button aria-label="Shopping history" onClick={() => setPanel("history")}>
              <History size={21} />
              History
            </button>
            {webgl && (
              <button aria-label="Departments" onClick={() => setPanel("map")}>
                <MapIcon size={21} />
                Map
              </button>
            )}
          </div>
          <footer className="hud">
            <button aria-label="Shopping mode" className="glass mode" onClick={() => setPanel("mode")}>
              <Icon size={22} />
              <span>{mode}</span>
              <ChevronRight size={18} />
            </button>
            <div className="hint glass">
              {trip ? (
                <button
                  onClick={() => {
                    ref.current?.stop();
                    setTrip("");
                  }}
                >
                  <Navigation size={16} />
                  {trip}
                  <X size={16} />
                </button>
              ) : (
                <>
                  <Timer size={16} />
                  {duration(seconds)}
                  <span>·</span>
                  <Mouse size={16} />
                  Drag to look
                </>
              )}
            </div>
            <div className="glass summary">
              <button aria-label="View cart" onClick={() => setPanel("cart")}>
                <span className="count">
                  <ShoppingCart size={24} />
                  <b>{bill.count}</b>
                </span>
                {fmt(bill.total)}
              </button>
              <button
                className="primary"
                onClick={() => (bill.count ? guide(counter) : setPanel("cart"))}
              >
                Checkout <ArrowRight size={18} />
              </button>
            </div>
          </footer>
        </>
      )}
      {leaving && inside && (
        <div className="loading">
          <ShoppingBasket />
          Thanks for shopping at Milan
        </div>
      )}
      <dialog
        ref={dialog}
        aria-label={panel || "Store"}
        className={panel || ""}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className="sheet">
          <button className="round close" aria-label="Close" onClick={close}>
            <X />
          </button>
          {panel === "catalog" && (
            <>
              <h2>{mode === "Guided" ? "Find a product" : "Shop products"}</h2>
              <input
                className="field"
                placeholder="Search or ask “Where can I find milk?”"
                aria-label="Search products"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <div className="flex gap-2">
                <select
                  className="field mt-0!"
                  aria-label="Department"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">All departments</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <button
                  className="secondary"
                  onClick={() => {
                    setFilter("");
                    setQuery("offers");
                  }}
                >
                  Offers
                </button>
              </div>
              <p>* Sample price · Select a name to inspect{webgl ? " or a pin for directions." : "."}</p>
              <div className="max-h-[48dvh] overflow-auto">
                {/billing|checkout/.test(query.toLowerCase()) ? (
                  <button className="secondary wide" onClick={() => guide(counter)}>
                    Go to counter {counter + 1}
                  </button>
                ) : results.length ? (
                  results.map(productRow)
                ) : (
                  <p>No products found. Try another name.</p>
                )}
              </div>
              <div className="split mt-4">
                <button className="secondary" onClick={() => setPanel("list")}>
                  List ({plan.count})
                </button>
                <button className="primary" onClick={() => setPanel("cart")}>
                  <ShoppingCart size={17} />
                  Cart · {fmt(bill.total)}
                </button>
              </div>
            </>
          )}
          {panel === "product" && (
            <>
              <div className="preview">
                <Viewer product={item} reduced={options.reduced} />
                <span>Drag to rotate · Scroll or pinch to zoom</span>
              </div>
              <div className="p-5">
                <small>
                  {item.brand} · {item.unit} · <Star className="inline" size={13} /> {item.rating}
                </small>
                <h2>{item.name}</h2>
                <p>{item.description}</p>
                <div className="split my-3">
                  <strong className="text-xl">
                    {fmt(item.price)} {item.sample ? "*" : ""}
                    {discount(item) > 0 && (
                      <small className="block text-red-700">
                        <s>{fmt(item.original)}</s> −{discount(item)}%
                      </small>
                    )}
                  </strong>
                  <Quantity
                    name={item.name}
                    value={quantity}
                    max={item.stock - (cart[item.id] || 0)}
                    onChange={setQuantity}
                  />
                </div>
                <p>
                  {item.stock} available · {cart[item.id] || 0} in cart
                  {item.sample ? " · * Sample price" : ""}
                </p>
                <button
                  disabled={quantity + (cart[item.id] || 0) > item.stock}
                  className="primary wide"
                  onClick={() => change(item, (cart[item.id] || 0) + quantity)}
                >
                  <ShoppingCart size={20} />
                  Add to {mode === "Basket" ? "basket" : "cart"} · {fmt(quantity * item.price)}
                </button>
                <div className="split mt-3">
                  <button onClick={close}>
                    <ArrowLeft size={15} />
                    Return to shelf
                  </button>
                  <button onClick={() => updateList(item, (list[item.id] || 0) + quantity)}>
                    <ListPlus size={18} />
                    List
                  </button>
                  {webgl && (
                    <button onClick={() => guide(item)}>
                      <Navigation size={15} />
                      Find
                    </button>
                  )}
                </div>
                <details>
                  <summary>Product details & similar items</summary>
                  <p>
                    Sample label · {item.origin} · {item.barcode}
                  </p>
                  <p>
                    Made {item.manufactured || "N/A"} · Expires {item.expires || "N/A"}
                  </p>
                  <p>
                    Ingredients · {item.ingredients || "N/A"}
                    <br />
                    Nutrition · {item.nutrition || "N/A"}
                  </p>
                  {catalog
                    .filter((p) => p.department === item.department && p !== item)
                    .sort((a, b) => a.price - b.price)
                    .slice(0, 2)
                    .map(productRow)}
                </details>
              </div>
            </>
          )}
          {panel === "cart" && (
            <>
              <h2>Your cart</h2>
              {cartList("cart")}
              <p>
                {bill.kg.toFixed(2)} kg · You save {fmt(bill.discount)}
              </p>
              <select
                className="field"
                aria-label="Billing counter"
                value={counter}
                onChange={(e) => setCounter(Number(e.target.value))}
              >
                {layout.counters.map((_, i) => (
                  <option value={i} key={i}>
                    Billing counter {i + 1}
                  </option>
                ))}
              </select>
              <button className="primary wide" onClick={() => (bill.count ? guide(counter) : browse)}>
                {bill.count ? "Go to checkout" : "Shop products"}
                <ArrowRight />
              </button>
              <button className="mx-auto mt-4" onClick={browse}>
                Continue shopping
              </button>
            </>
          )}
          {panel === "list" && (
            <>
              <h2>Shopping list</h2>
              <label>
                Budget ({settings.currency})
                <input
                  className="field"
                  type="number"
                  min="0"
                  placeholder="Optional"
                  value={budget}
                  onChange={(e) => {
                    setBudget(e.target.value);
                    save("budget", e.target.value);
                  }}
                />
              </label>
              {cartList("list")}
              {over && (
                <button
                  className="secondary wide mb-2"
                  onClick={() => {
                    browse();
                    setQuery("cheapest under " + Math.max(0, Number(budget) - bill.total / 100));
                  }}
                >
                  Find lower-priced products
                </button>
              )}
              {remaining.length > 0 && (
                <p>
                  {remaining.length} left · Next stop {remaining[0].name}
                </p>
              )}
              <button className="primary wide" onClick={browse}>
                <ListPlus />
                Add products
              </button>
              {remaining.length > 0 && webgl && (
                <button className="secondary wide mt-2" onClick={() => guide(remaining[0])}>
                  Guide me to {remaining[0].name}
                </button>
              )}
              <button className="mx-auto mt-4" onClick={() => setPanel("history")}>
                Reuse a previous purchase
              </button>
            </>
          )}
          {panel === "map" && (
            <>
              <h2>Store map</h2>
              <p>Select a department to walk there.</p>
              <Map data={data} pose={pose} guide={guide} />
              <div className="mt-4 flex gap-2">
                {layout.counters.map((_, i) => (
                  <button className="secondary grow" key={i} onClick={() => guide(i)}>
                    Counter {i + 1}
                  </button>
                ))}
              </div>
            </>
          )}
          {panel === "mode" && (
            <>
              <h2>Shopping mode</h2>
              <p>
                Basket limit · {settings.basket.capacity} items / {settings.basket.kg} kg
              </p>
              {controls}
              {webgl && (
                <button
                  className="secondary wide mt-3"
                  onClick={() => {
                    if (pose.parked) guide("park");
                    else {
                      ref.current?.park();
                      choose("Free Walk");
                    }
                  }}
                >
                  {pose.parked ? "Retrieve trolley" : "Park trolley here"}
                </button>
              )}
            </>
          )}
          {panel === "history" && (
            <>
              <h2>Shopping history</h2>
              {!history.length && <p>Your completed purchases will appear here.</p>}
              {history.map((r) => (
                <div className="my-3 border-b border-stone-200 pb-3" key={r.id}>
                  <b>
                    {r.id} · {money(r.total, r.currency)}
                  </b>
                  <p>
                    {r.date} · {r.count} items
                  </p>
                  <div className="split">
                    <button
                      onClick={() => {
                        setReceipt(r);
                        setPanel("receipt");
                      }}
                    >
                      Receipt
                    </button>
                    <button
                      onClick={() => {
                        const next = restore(
                          catalog,
                          Object.fromEntries(r.lines.map((v) => [v.id, v.qty])),
                        );
                        setList(next);
                        save("list", next);
                        setPanel("list");
                      }}
                    >
                      Reuse list
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
          {panel === "billing" && (
            <Billing
              data={data}
              cart={cart}
              counter={counter}
              seconds={seconds}
              reduced={options.reduced}
              scan={(p, total) => {
                audio.play(options, 1230);
                ref.current?.scan(p, total);
              }}
              pay={pay}
            />
          )}
          {panel === "receipt" && receipt && <Invoice receipt={receipt} exit={() => guide("exit")} />}
          {(panel === "settings" || panel === "pause") && (
            <>
              <h2>{panel === "pause" ? "Paused" : "Settings"}</h2>
              <p>
                {now} · {settings.timeZone}
                <br />
                Shopping time {duration(seconds)}
              </p>
              <label>
                Graphics
                <select
                  className="field"
                  value={options.quality}
                  onChange={(e) => configure({ quality: e.target.value })}
                >
                  {["Automatic", "Low", "Medium", "High", "Ultra"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              {(["sensitivity", "volume", "music", "effects"] as const).map((k) => (
                <label className="split my-3 capitalize" key={k}>
                  {k}
                  <input
                    aria-label={k}
                    type="range"
                    min={k === "sensitivity" ? 0.2 : 0}
                    max={k === "sensitivity" ? 2 : 1}
                    step={0.05}
                    value={options[k]}
                    onChange={(e) => configure({ [k]: +e.target.value })}
                  />
                </label>
              ))}
              {(["reduced", "demo", "people"] as const).map((k, i) => (
                <label className="split my-3" key={k}>
                  {["Reduced motion", "Demo clock (120×)", "Other shoppers"][i]}
                  <input
                    type="checkbox"
                    checked={options[k]}
                    onChange={(e) => configure({ [k]: e.target.checked })}
                  />
                </label>
              ))}
              <details>
                <summary>Controls & department times</summary>
                <p>
                  WASD to walk · Shift to hurry · Drag to look · E or click to inspect · R rotate · F add
                  · Q return · M map · C cart · Esc pause
                </p>
                {Object.entries(visited.current).map(([k, v]) => (
                  <div className="split capitalize" key={k}>
                    {k} <b>{duration(v)}</b>
                  </div>
                ))}
              </details>
              <button className="primary wide mt-4" onClick={close}>
                {inside ? "Resume shopping" : "Done"}
              </button>
              {inside && (
                <button className="mx-auto mt-4" onClick={() => guide("exit")}>
                  Leave store
                </button>
              )}
            </>
          )}
          {notice && (
            <div className="notice" role="status">
              {notice}
            </div>
          )}
        </div>
      </dialog>
      {!panel && notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
    </>
  );
}
