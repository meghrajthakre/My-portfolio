import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { NavLink } from "react-router-dom";
import { ProjectsData } from "../../../data/ProjectsData";

const pad2 = (n) => String(n).padStart(2, "0");
const DEMO_VIDEO_URL = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";
const EASE = "cubic-bezier(.65,0,.35,1)";
const TEXT_EASE = "cubic-bezier(.22,1,.36,1)";
const DURATION = 850; // nayi image ki speed
const STRIP = 2; // patti ki motai (px)
const STRIP_GAP = 30; // ek patti ke baad doosri kitni der me (ms)
const WORD_GAP = 90; // ek word ke baad doosra word kitni der me
const SCROLL_STEP = 60; // har project ko kitna scroll milta hai (vh)
const END_HOLD = 1; // last project kitne extra step tak ruka rahe
const VIDEO_DELAY = 1200; // video se pehle image kitni der dikhe (ms)
const imageClass =
  "h-full w-full object-cover object-top transition-transform duration-[800ms] ease-[cubic-bezier(.2,.7,.2,1)] group-hover:scale-[1.03] motion-reduce:transition-none";

// image ka main color: chhoti copy banake, rangeen pixels ko zyada weight
const getColor = (src, onColor) => {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 24;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, 24, 24);
      const { data } = ctx.getImageData(0, 0, 24, 24);
      const sum = [0, 0, 0];
      let total = 0;
      for (let i = 0; i < data.length; i += 4) {
        const rgb = [data[i], data[i + 1], data[i + 2]];
        const weight = (data[i + 3] / 255) * (((Math.max(...rgb) - Math.min(...rgb)) / 255) ** 2 + 0.01);
        rgb.forEach((value, c) => (sum[c] += value * weight));
        total += weight;
      }
      if (total) onColor(`rgb(${sum.map((value) => Math.round(value / total)).join(", ")})`);
    } catch {
      // server color padhne na de (CORS) to fallback color lagega
    }
  };
  img.src = src;
};

// pehle image dikhti hai, VIDEO_DELAY ke baad video uske upar fade in hota hai
const ProjectVideo = ({ src }) => {
  const [load, setLoad] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = setTimeout(() => setLoad(true), VIDEO_DELAY);
    return () => clearTimeout(timer);
  }, []);

  if (!load) return null;

  return (
    <video
      src={src}
      autoPlay
      muted
      loop
      playsInline
      aria-hidden="true"
      onPlaying={() => setPlaying(true)}
      className={`absolute inset-0 ${imageClass}`}
      // video chalne se pehle ya file na mile to image hi dikhegi
      style={{ opacity: playing ? 1 : 0, transition: "opacity 600ms ease, transform 800ms ease" }}
    />
  );
};

const HomeProjects = () => {
  const sectionRef = useRef(null);
  const stickyRef = useRef(null);
  const baseRef = useRef(null);
  const incomingRef = useRef(null);
  const stripsRef = useRef(null);
  const colorsRef = useRef({});
  const titleRef = useRef(null);
  const targetRef = useRef(0);
  const shownRef = useRef(0);
  const busyRef = useRef(false);
  const [target, setTarget] = useState(0); // scroll kis project par hai
  const [shown, setShown] = useState(0); // neeche wali (purani) image
  const [incoming, setIncoming] = useState(null); // upar khulne wali nayi image
  const [label, setLabel] = useState(0); // title, counter, progress
  const [inView, setInView] = useState(false); // section screen par hai ya nahi

  const count = ProjectsData.length;
  const labelProject = ProjectsData[label];
  const tickAt = (i) => (count > 1 ? (i / (count - 1)) * 100 : 0); // bar par position (%)

  // section screen se bahar ho to video band
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.5 });
    observer.observe(stickyRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    ProjectsData.forEach((project) => {
      new Image().src = project.image;
      getColor(project.image, (color) => {
        colorsRef.current[project.id] = color;
      });
    });
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return undefined;

    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const distance = section.offsetHeight - sticky.clientHeight;
        if (distance <= 0) return;
        const progress = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / distance));
        // har project ko barabar jagah, aakhri wale ko extra hold
        setTarget(Math.min(count - 1, Math.floor(progress * (count + END_HOLD))));
      });
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [count]);

  // scroll lock: jab tak agla project dikh na jaye, page usse aage nahi jayega
  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    if (!section || !sticky) return undefined;

    let touchY = 0;
    const hold = (event, delta) => {
      const distance = section.offsetHeight - sticky.clientHeight;
      if (distance <= 0 || !delta || !event.cancelable) return;
      const step = distance / (count + END_HOLD);
      const { top } = section.getBoundingClientRect();
      const scrolled = -top;
      const next = scrolled + delta;
      const shownNow = shownRef.current;
      let limit = null;

      if (delta > 0 && shownNow < count - 1 && scrolled < distance) {
        const max = (shownNow + 2) * step - 2;
        if (next > max) limit = Math.max(scrolled, max);
      } else if (delta < 0 && shownNow > 0 && scrolled > 0) {
        const min = (shownNow - 1) * step + 2;
        if (next < min && next < distance) limit = Math.min(scrolled, min);
      }

      if (limit === null) return;
      event.preventDefault();
      window.scrollTo({ top: window.scrollY + top + limit, behavior: "instant" });
    };

    const onWheel = (event) => {
      if (event.ctrlKey) return; // zoom ko mat roko
      hold(event, event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY);
    };
    const onTouchStart = (event) => {
      touchY = event.touches[0].clientY;
    };
    const onTouchMove = (event) => {
      const y = event.touches[0].clientY;
      hold(event, touchY - y);
      touchY = y;
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, [count]);

  useEffect(() => {
    targetRef.current = target;
    if (busyRef.current || shownRef.current === target) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shownRef.current = target;
      setShown(target);
      setLabel(target);
      return;
    }

    let rate = 1; // scroll aage nikal gaya ho to animation tez chalegi
    const play = (el, frames, options) => {
      const animation = el.animate(frames, { duration: DURATION, easing: EASE, fill: "both", ...options });
      animation.playbackRate = rate;
      return animation;
    };

    const finish = (animations) => Promise.all(animations.map((animation) => animation.finished));

    const animateWords = (from, to, options) =>
      Array.from(titleRef.current?.children ?? [], (word, i) =>
        play(
          word.firstChild,
          [
            { transform: `translateY(${from.y}%)`, opacity: from.opacity },
            { transform: `translateY(${to.y}%)`, opacity: to.opacity },
          ],
          { ...options, delay: i * WORD_GAP },
        ),
      );

    // purana title jaata hai, naya word by word aata hai
    const changeTitle = async (next, dir) => {
      const visible = { y: 0, opacity: 1 };
      const out = animateWords(visible, { y: dir * -100, opacity: 0 }, { duration: 250 });
      await finish(out);
      flushSync(() => setLabel(next));
      const inside = animateWords({ y: dir * 100, opacity: 0 }, visible, {
        duration: 500,
        easing: TEXT_EASE,
      });
      out.forEach((animation) => animation.cancel());
      await finish(inside);
      inside.forEach((animation) => animation.cancel());
    };

    const run = async () => {
      busyRef.current = true;
      // effect ke bahar aane do, warna flushSync turant render nahi karta
      await null;
      try {
        // fast scroll ho to bhi last wale project tak pahunchega
        while (shownRef.current !== targetRef.current) {
          // hamesha ek hi step, taaki koi project skip na ho
          const next = shownRef.current + Math.sign(targetRef.current - shownRef.current);
          rate = Math.abs(targetRef.current - shownRef.current) > 1 ? 1.8 : 1;
          // 1 = neeche scroll (neeche se upar), -1 = upar scroll (upar se neeche)
          const dir = next > shownRef.current ? 1 : -1;

          flushSync(() => setIncoming(next));
          const image = incomingRef.current;
          const strips = stripsRef.current;
          if (!image || !strips) break;
          await image.decode().catch(() => {});

          // patti ka color = aane wale project ka color
          const project = ProjectsData[next];
          const color = project.color || colorsRef.current[project.id] || "var(--color-accent)";
          Array.from(strips.children, (strip) => (strip.style.background = color));

          // nayi image scroll ki direction se khulti hai
          const wipe = [
            play(image, [
              { clipPath: dir > 0 ? "inset(100% 0 0 0)" : "inset(0 0 100% 0)" },
              { clipPath: "inset(0 0 0 0)" },
            ]),
            // 3 pattiyan ek ke peeche ek, parde ki tarah
            ...Array.from(strips.children, (strip, i) =>
              play(
                strip,
                [
                  { top: dir > 0 ? "100%" : `-${STRIP}px`, opacity: 1 },
                  { top: dir > 0 ? `-${STRIP}px` : "100%", opacity: 1 },
                ],
                { delay: i * STRIP_GAP },
              ),
            ),
          ];

          await Promise.all([finish(wipe), changeTitle(next, dir)]);

          shownRef.current = next;
          flushSync(() => setShown(next));
          await baseRef.current?.decode().catch(() => {});
          flushSync(() => setIncoming(null));
          wipe.forEach((animation) => animation.cancel());
        }
      } finally {
        busyRef.current = false;
      }
    };

    run();
  }, [target]);

  const cornerLine =
    "pointer-events-none absolute z-20 bg-[color-mix(in_srgb,var(--color-border)_78%,transparent)]";

  return (
    <section
      ref={sectionRef}
      className="relative ml-[calc(50%_-_50vw)] mt-4 mb-20 w-screen overflow-x-clip bg-transparent py-0 text-[var(--color-text)] max-[760px]:mt-12 max-[760px]:mb-12"
      style={{ height: `${100 + (count + END_HOLD) * SCROLL_STEP}vh` }}
      aria-label="Selected projects"
    >
      <div
        ref={stickyRef}
        className="sticky top-[60px] isolate flex h-[calc(100vh-60px)] min-h-0 items-center justify-center overflow-hidden"
      >
        <div className="relative z-[1] flex w-[min(60vw,90vh,860px)] flex-col max-[760px]:w-[calc(100%-40px)]">
          <div className="mb-[14px] flex items-center justify-between gap-3 font-mono text-sm font-semibold uppercase leading-[1.2] tracking-[.08em] max-[760px]:text-[10px]">
            <div className="flex items-center gap-[13px] max-[760px]:gap-[7px]">
              <svg className="size-[14px] text-[#ff542e]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M3 3h8v8H3zM13 13h8v8h-8z" />
                <path d="M13 3h8v8h-8zM3 13h8v8H3z" opacity=".35" />
              </svg>
              <span>Selected work</span>
            </div>
            <div className="text-[var(--color-secondary-text)]" aria-live="polite">
              <span className="text-[var(--color-accent)]">{pad2(label + 1)}</span>/{pad2(count)}
            </div>
          </div>

          {/* timeline bar */}
          <div className="mx-4 mb-[30px] font-mono text-[11px] max-[760px]:mb-[22px] max-[760px]:text-[9px]" aria-hidden="true">
            <div className="relative h-[7px]">
              <span className="absolute inset-x-0 top-[3px] h-px scale-y-50 bg-[color-mix(in_srgb,var(--color-text)_25%,transparent)]" />
              {ProjectsData.map((project, i) => (
                <span
                  key={project.id}
                  className="absolute top-[1.5px] h-[4px] w-px bg-[color-mix(in_srgb,var(--color-text)_25%,transparent)]"
                  style={{ left: `${tickAt(i)}%` }}
                />
              ))}
              <span
                className="absolute left-0 top-[3px] h-px bg-[var(--color-text)] transition-[width] duration-500 ease-[cubic-bezier(.65,0,.35,1)]"
                style={{ width: `${tickAt(label)}%` }}
              />
              <span
                className="absolute top-[1.5px] size-[4px] -translate-x-1/2 bg-[var(--color-text)] transition-[left] duration-500 ease-[cubic-bezier(.65,0,.35,1)]"
                style={{ left: `${tickAt(label)}%` }}
              />
            </div>
            <div className="relative mt-3 h-5">
              {ProjectsData.map((project, i) => (
                <span
                  key={project.id}
                  className={`absolute top-0 -translate-x-1/2 whitespace-nowrap underline-offset-[5px] transition-colors duration-300 ${
                    i === label ? "text-[var(--color-text)] underline" : "text-[var(--color-secondary-text)]"
                  }`}
                  style={{ left: `${tickAt(i)}%` }}
                >
                  {project.year ?? pad2(i + 1)}
                </span>
              ))}
            </div>
          </div>

          <NavLink
            to={`/projects/${labelProject.id}`}
            className="group block text-inherit no-underline"
            aria-label={`View details for ${labelProject.title}`}
          >
            <div className="relative aspect-[1.6/1] w-full overflow-hidden bg-[var(--color-preview-frame-bg)]">
              <img
                ref={baseRef}
                src={ProjectsData[shown].image}
                alt={`${ProjectsData[shown].title} project preview`}
                className={imageClass}
              />

              {inView && <ProjectVideo key={ProjectsData[shown].id} src={DEMO_VIDEO_URL} />}

              {incoming !== null && (
                <img
                  ref={incomingRef}
                  src={ProjectsData[incoming].image}
                  alt=""
                  className={`absolute inset-0 ${imageClass}`}
                  style={{ clipPath: "inset(100% 0 0 0)" }}
                />
              )}

              {/* 3 rangeen pattiyan */}
              <div ref={stripsRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="absolute inset-x-0 opacity-0" style={{ height: STRIP }} />
                ))}
              </div>

              <span aria-hidden="true" className={`${cornerLine} left-[10px] top-[10px] h-px w-[18px]`} />
              <span aria-hidden="true" className={`${cornerLine} left-[10px] top-[10px] h-[18px] w-px`} />
              <span aria-hidden="true" className={`${cornerLine} right-[10px] top-[10px] h-px w-[18px]`} />
              <span aria-hidden="true" className={`${cornerLine} right-[10px] top-[10px] h-[18px] w-px`} />
              <span aria-hidden="true" className={`${cornerLine} bottom-[10px] left-[10px] h-px w-[18px]`} />
              <span aria-hidden="true" className={`${cornerLine} bottom-[10px] left-[10px] h-[18px] w-px`} />
              <span aria-hidden="true" className={`${cornerLine} bottom-[10px] right-[10px] h-px w-[18px]`} />
              <span aria-hidden="true" className={`${cornerLine} bottom-[10px] right-[10px] h-[18px] w-px`} />
            </div>

            <h2
              ref={titleRef}
              className="mt-6 mb-0 flex flex-wrap justify-center gap-x-[.25em] text-center font-['Bebas_Neue',Oswald,Impact,sans-serif] text-[clamp(38px,min(6vw,12vh),112px)] font-normal uppercase leading-[.95] text-[var(--color-text)] max-[760px]:mt-[18px] max-[760px]:text-[clamp(40px,14vw,72px)]"
            >
              {labelProject.title.split(" ").map((word, i) => (
                <span key={`${labelProject.id}-${i}`} className="inline-block overflow-hidden">
                  <span className="inline-block">{word}</span>
                </span>
              ))}
            </h2>
          </NavLink>

          <NavLink
            to="/projects"
            className="mt-4 self-center text-[11px] uppercase tracking-[.1em] text-[var(--color-secondary-text)] no-underline hover:text-[var(--color-accent)]"
          >
            All projects <span aria-hidden="true">↗</span>
          </NavLink>
        </div>
      </div>
    </section>
  );
};

export default HomeProjects;
