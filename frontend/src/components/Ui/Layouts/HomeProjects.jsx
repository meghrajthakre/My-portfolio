import React, { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { NavLink } from "react-router-dom";
import { ProjectsData } from "../../../data/ProjectsData";

const pad2 = (n) => String(n).padStart(2, "0");
const EASE = "cubic-bezier(.65,0,.35,1)";
const TEXT_EASE = "cubic-bezier(.22,1,.36,1)";
const DURATION = 850; // nayi image ki speed
const WORD_GAP = 90; // ek word ke baad doosra word kitni der me
const imageClass =
  "h-full w-full object-cover object-top transition-transform duration-[800ms] ease-[cubic-bezier(.2,.7,.2,1)] group-hover:scale-[1.03] motion-reduce:transition-none";

const HomeProjects = () => {
  const sectionRef = useRef(null);
  const stickyRef = useRef(null);
  const baseRef = useRef(null);
  const incomingRef = useRef(null);
  const titleRef = useRef(null);
  const targetRef = useRef(0);
  const shownRef = useRef(0);
  const busyRef = useRef(false);
  const [target, setTarget] = useState(0); // scroll kis project par hai
  const [shown, setShown] = useState(0); // neeche wali (purani) image
  const [incoming, setIncoming] = useState(null); // upar khulne wali nayi image
  const [label, setLabel] = useState(0); // title, counter, progress

  const count = ProjectsData.length;
  const labelProject = ProjectsData[label];

  useEffect(() => {
    ProjectsData.forEach((project) => {
      new Image().src = project.image;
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
        setTarget(Math.round(progress * (count - 1)));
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

  useEffect(() => {
    targetRef.current = target;
    if (busyRef.current || shownRef.current === target) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      shownRef.current = target;
      setShown(target);
      setLabel(target);
      return;
    }

    const play = (el, frames, options) =>
      el.animate(frames, { duration: DURATION, easing: EASE, fill: "both", ...options });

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
      try {
        // fast scroll ho to bhi last wale project tak pahunchega
        while (shownRef.current !== targetRef.current) {
          const next = targetRef.current;
          // 1 = neeche scroll (neeche se upar), -1 = upar scroll (upar se neeche)
          const dir = next > shownRef.current ? 1 : -1;

          flushSync(() => setIncoming(next));
          const image = incomingRef.current;
          if (!image) break;
          await image.decode().catch(() => {});

          // nayi image scroll ki direction se khulti hai
          const wipe = [
            play(image, [
              { clipPath: dir > 0 ? "inset(100% 0 0 0)" : "inset(0 0 100% 0)" },
              { clipPath: "inset(0 0 0 0)" },
            ]),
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
      style={{ height: `${100 + (count - 1) * 60}vh` }}
      aria-label="Selected projects"
    >
      <div
        ref={stickyRef}
        className="sticky top-[60px] isolate flex h-[calc(100vh-60px)] min-h-0 items-center justify-center overflow-hidden"
      >
        <div className="relative z-[1] flex w-[min(60vw,90vh,860px)] flex-col max-[760px]:w-[calc(100%-40px)]">
          <div className="mb-[14px] flex items-center justify-between gap-3 font-mono text-sm font-semibold uppercase leading-[1.2] tracking-[.08em] max-[760px]:text-[10px]">
            <div className="flex items-center gap-[13px] max-[760px]:gap-[7px]">
              <span className="text-[23px] leading-[.7] text-[var(--color-accent)]" aria-hidden="true">✳</span>
              <span className="text-[var(--color-secondary-text)]">({pad2(count)})</span>
              <span>Selected work</span>
            </div>
            <div className="text-[var(--color-secondary-text)]" aria-live="polite">
              <span className="text-[var(--color-accent)]">{pad2(label + 1)}</span>/{pad2(count)}
            </div>
          </div>

          <div className="mb-[30px] flex gap-1 max-[760px]:mb-[22px] max-[760px]:gap-0.5" aria-hidden="true">
            {ProjectsData.map((project, i) => (
              <span
                key={project.id}
                className={`h-[3px] flex-1 transition-colors duration-[250ms] ${
                  i === label
                    ? "bg-[var(--color-accent)]"
                    : i < label
                      ? "bg-[color-mix(in_srgb,var(--color-text)_48%,transparent)]"
                      : "bg-[color-mix(in_srgb,var(--color-border)_70%,transparent)]"
                }`}
              />
            ))}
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

              {incoming !== null && (
                <img
                  ref={incomingRef}
                  src={ProjectsData[incoming].image}
                  alt=""
                  className={`absolute inset-0 ${imageClass}`}
                  style={{ clipPath: "inset(100% 0 0 0)" }}
                />
              )}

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