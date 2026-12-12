import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const PROJECT_IMAGES = [
  {
    id: "before-renovation",
    src: "/images/gallery/before-renovation.webp",
    alt: "Two-storey house in Ejisu before renovation, showing exposed blockwork, concrete columns and unfinished openings",
    title: "Before renovation",
    phase: "Before",
    category: "Exterior",
    sequence: "01",
    description:
      "The original two-storey structure before renovation work began, with exposed blockwork, unfinished openings and incomplete external surfaces.",
    objectPosition: "center center",
  },
  {
    id: "exterior-renovation",
    src: "/images/gallery/plastering-kumasi.webp .jpeg",
    alt: "Two-storey house in Ejisu during exterior renovation with rendered walls, decorative columns, fitted windows and entrance steps",
    title: "Exterior renovation works",
    phase: "In progress",
    category: "Exterior",
    sequence: "02",
    description:
      "Exterior rendering, decorative column work, fitted windows and the main entrance steps taking shape during the renovation.",
    objectPosition: "center 40%",
  },
  {
    id: "semi-completed-exterior",
    src: "/images/gallery/semi-completed-home-kumasi.webp.jpeg",
    alt: "Renovated two-storey house in Ejisu with balcony railings, fitted windows, tiled entrance steps and paved forecourt",
    title: "Exterior nearing completion",
    phase: "Current stage",
    category: "Exterior",
    sequence: "03",
    description:
      "The renewed façade now includes fitted balcony railings, completed windows, tiled entrance steps and a paved forecourt, with final exterior finishing still under way.",
    objectPosition: "center 45%",
  },
  {
    id: "living-hall",
    src: "/images/gallery/livingHall-ejisu.webp.jpeg",
    alt: "Renovated living hall in Ejisu with blue painted walls, decorative cream archway, marble-effect floor tiles, ceiling fan and dark timber doors",
    title: "Refinished living hall",
    phase: "Interior finish",
    category: "Interior",
    sequence: "04",
    description:
      "The living hall features marble-effect floor tiles, fresh wall finishes, a decorative arched opening, fitted doors and a ceiling fan.",
    objectPosition: "center center",
  },
  {
    id: "fitted-kitchen",
    src: "/images/gallery/kitchen3.webp.jpeg",
    alt: "Renovated kitchen in Ejisu with grey fitted cabinets, marble-effect worktop, double sink, gas hob, tiled splashback and security-barred window",
    title: "Fitted modern kitchen",
    phase: "Interior finish",
    category: "Interior",
    sequence: "05",
    description:
      "The kitchen has been fitted with grey cabinetry, a marble-effect worktop, double sink, gas hob and a patterned tiled splashback.",
    objectPosition: "center center",
  },
];

const FILTERS = ["All", "Exterior", "Interior"];

const PROJECT_FACTS = [
  { value: "Ejisu", label: "Project location" },
  { value: "Renovation", label: "Project type" },
  { value: "5 views", label: "Documented here" },
];

export default function ProjectGallery() {
  const [activeFilter, setActiveFilter] = useState("All");
  const [selectedId, setSelectedId] = useState(null);
  const closeButtonRef = useRef(null);

  const visibleImages = useMemo(
    () =>
      activeFilter === "All"
        ? PROJECT_IMAGES
        : PROJECT_IMAGES.filter((image) => image.category === activeFilter),
    [activeFilter]
  );

  const selectedIndex = useMemo(
    () => visibleImages.findIndex((image) => image.id === selectedId),
    [selectedId, visibleImages]
  );

  const selectedImage =
    selectedIndex >= 0 ? visibleImages[selectedIndex] : null;

  const closeLightbox = useCallback(() => {
    setSelectedId(null);
  }, []);

  const showPrevious = useCallback(() => {
    if (selectedIndex < 0 || !visibleImages.length) return;

    const previousIndex =
      selectedIndex === 0 ? visibleImages.length - 1 : selectedIndex - 1;

    setSelectedId(visibleImages[previousIndex].id);
  }, [selectedIndex, visibleImages]);

  const showNext = useCallback(() => {
    if (selectedIndex < 0 || !visibleImages.length) return;

    const nextIndex =
      selectedIndex === visibleImages.length - 1 ? 0 : selectedIndex + 1;

    setSelectedId(visibleImages[nextIndex].id);
  }, [selectedIndex, visibleImages]);

  useEffect(() => {
    if (!selectedImage) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") showPrevious();
      if (event.key === "ArrowRight") showNext();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [closeLightbox, selectedImage, showNext, showPrevious]);

  return (
    <section
      id="gallery"
      aria-labelledby="gallery-heading"
      className="relative overflow-hidden bg-slate-950 py-24 text-white"
    >
      <div
        aria-hidden="true"
        className="absolute -left-32 top-20 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -right-32 bottom-0 h-[420px] w-[420px] rounded-full bg-emerald-500/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.86fr_1.14fr] lg:items-end">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-400/10 px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Featured renovation
            </span>

            <h2
              id="gallery-heading"
              className="mt-6 text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl"
            >
              A renovation journey in{" "}
              <span className="text-amber-400">Kumasi–Ejisu</span>
            </h2>

            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
              Follow this two-storey residential renovation from the unfinished
              structure through the renewed exterior and into the completed
              living spaces.
            </p>
          </div>

          <dl className="grid gap-3 sm:grid-cols-3">
            {PROJECT_FACTS.map((fact) => (
              <div
                key={fact.label}
                className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur"
              >
                <dt className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                  {fact.label}
                </dt>
                <dd className="mt-2 text-xl font-black text-white">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div
          className="mt-10 flex flex-wrap gap-2"
          aria-label="Filter renovation photographs"
        >
          {FILTERS.map((filter) => {
            const isActive = activeFilter === filter;

            return (
              <button
                key={filter}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setActiveFilter(filter);
                  setSelectedId(null);
                }}
                className={`rounded-full px-4 py-2.5 text-sm font-bold transition focus:outline-none focus:ring-4 focus:ring-amber-300/30 ${
                  isActive
                    ? "bg-amber-400 text-slate-950 shadow-lg"
                    : "border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>

        {activeFilter === "All" ? (
          <div className="mt-10 grid auto-rows-[230px] gap-5 sm:grid-cols-2 lg:grid-cols-12">
            <GalleryCard
              image={PROJECT_IMAGES[0]}
              className="sm:row-span-2 lg:col-span-5 lg:row-span-3"
              onOpen={() => setSelectedId(PROJECT_IMAGES[0].id)}
              eager
            />

            <GalleryCard
              image={PROJECT_IMAGES[1]}
              className="lg:col-span-7 lg:row-span-2"
              onOpen={() => setSelectedId(PROJECT_IMAGES[1].id)}
            />

            <GalleryCard
              image={PROJECT_IMAGES[2]}
              className="lg:col-span-3 lg:row-span-2"
              onOpen={() => setSelectedId(PROJECT_IMAGES[2].id)}
            />

            <GalleryCard
              image={PROJECT_IMAGES[3]}
              className="lg:col-span-4 lg:row-span-2"
              onOpen={() => setSelectedId(PROJECT_IMAGES[3].id)}
            />

            <GalleryCard
              image={PROJECT_IMAGES[4]}
              className="sm:col-span-2 lg:col-span-7 lg:row-span-2"
              onOpen={() => setSelectedId(PROJECT_IMAGES[4].id)}
            />
          </div>
        ) : (
          <div className="mt-10 grid auto-rows-[300px] gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleImages.map((image, index) => (
              <GalleryCard
                key={image.id}
                image={image}
                className={index === 0 ? "md:col-span-2 lg:col-span-2" : ""}
                onOpen={() => setSelectedId(image.id)}
                eager={index === 0}
              />
            ))}
          </div>
        )}

        <div className="mt-8 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur sm:p-8">
          <div className="grid gap-6 lg:grid-cols-[auto_1fr_auto] lg:items-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-400 text-xl font-black text-slate-950">
              05
            </span>

            <div>
              <h3 className="text-xl font-black text-white">
                From unfinished shell to renewed interior spaces
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
                The photographs document visible changes to the façade,
                entrance, windows, columns, balcony, paving, living hall and
                fitted kitchen. Select any photograph for a full-screen view.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveFilter("All");
                setSelectedId(PROJECT_IMAGES[0].id);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 font-black text-slate-950 transition hover:-translate-y-0.5 hover:bg-amber-100 focus:outline-none focus:ring-4 focus:ring-amber-300/30"
            >
              View transformation
              <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs leading-5 text-slate-500">
          Project photographs are shown for portfolio purposes. Exact client
          and property details are not displayed.
        </p>
      </div>

      {selectedImage && (
        <Lightbox
          image={selectedImage}
          currentIndex={selectedIndex}
          total={visibleImages.length}
          closeButtonRef={closeButtonRef}
          onClose={closeLightbox}
          onPrevious={showPrevious}
          onNext={showNext}
        />
      )}
    </section>
  );
}

function GalleryCard({ image, className = "", onOpen, eager = false }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open ${image.title} photograph`}
      className={`group relative min-h-[280px] overflow-hidden rounded-[1.75rem] border border-white/10 bg-slate-900 text-left shadow-2xl focus:outline-none focus:ring-4 focus:ring-amber-300/40 ${className}`}
    >
      <img
        src={image.src}
        alt={image.alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        decoding="async"
        style={{ objectPosition: image.objectPosition }}
        className="absolute inset-0 h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.035]"
      />

      <span
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/10 to-transparent"
      />

      <span className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/65 px-3 py-1.5 text-xs font-black uppercase tracking-[0.12em] text-white backdrop-blur sm:left-6 sm:top-6">
        <span className="text-amber-400">{image.sequence}</span>
        {image.phase}
      </span>

      <span className="absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-slate-950/65 text-xl text-white backdrop-blur transition group-hover:bg-amber-400 group-hover:text-slate-950 sm:right-6 sm:top-6">
        ↗
      </span>

      <span className="absolute inset-x-0 bottom-0 block p-6 sm:p-7">
        <span className="inline-flex rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-200 backdrop-blur">
          {image.category}
        </span>
        <span className="mt-3 block text-xl font-black text-white sm:text-2xl">
          {image.title}
        </span>
        <span className="mt-2 block max-w-2xl text-sm leading-6 text-slate-200">
          {image.description}
        </span>
      </span>
    </button>
  );
}

function Lightbox({
  image,
  currentIndex,
  total,
  closeButtonRef,
  onClose,
  onPrevious,
  onNext,
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/95 p-3 backdrop-blur-md sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-lightbox-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onClose}
        aria-label="Close project image viewer"
        className="absolute right-4 top-4 z-20 flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/10 text-2xl text-white transition hover:bg-white/20 focus:outline-none focus:ring-4 focus:ring-white/20 sm:right-6 sm:top-6"
      >
        ×
      </button>

      {total > 1 && (
        <>
          <button
            type="button"
            onClick={onPrevious}
            aria-label="Show previous project photograph"
            className="absolute left-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-white/10 text-3xl text-white transition hover:bg-white/20 focus:outline-none focus:ring-4 focus:ring-white/20 sm:left-6"
          >
            ‹
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Show next project photograph"
            className="absolute right-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-white/10 text-3xl text-white transition hover:bg-white/20 focus:outline-none focus:ring-4 focus:ring-white/20 sm:right-6"
          >
            ›
          </button>
        </>
      )}

      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-900 shadow-2xl">
        <div className="min-h-0 flex-1 bg-black">
          <img
            src={image.src}
            alt={image.alt}
            className="h-full max-h-[72vh] w-full object-contain"
          />
        </div>

        <div className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-end sm:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-400 px-3 py-1 text-xs font-black uppercase tracking-wide text-slate-950">
                View {image.sequence}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-200">
                {image.phase}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-200">
                {image.category}
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-200">
                Kumasi–Ejisu
              </span>
            </div>

            <h3
              id="gallery-lightbox-title"
              className="mt-3 text-2xl font-black text-white"
            >
              {image.title}
            </h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">
              {image.description}
            </p>
          </div>

          <p className="text-sm font-bold text-slate-400">
            {currentIndex + 1} / {total}
          </p>
        </div>
      </div>
    </div>
  );
}