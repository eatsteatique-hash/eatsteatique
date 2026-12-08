export default function AboutSection() {
    return (
        <section
            id="about"
            className="relative isolate flex min-h-[620px] scroll-mt-14 items-center bg-[#f4ead8] bg-[url('/images/backgrounds/botanical-paper.webp')] bg-cover bg-center max-[767px]:bg-none max-[767px]:bg-[#f2e5c9] max-[1023px]:min-h-0 max-[1023px]:flex-col"
        >
            <div className="about-content-panel relative z-10 w-full px-5 py-24 text-[#201a15] sm:px-8 lg:w-[49%] lg:py-28 lg:pr-8 lg:pl-[7vw]">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#71815a]/30 bg-[#fffaf1]/90 px-4 py-2 shadow-sm">
                    <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-[#71815a]"
                    />
                    <p className="font-serif text-xs font-semibold uppercase tracking-[0.22em] text-[#536137]">
                        Our story
                    </p>
                </div>

                <h1 className="font-serif text-5xl leading-tight sm:text-6xl">
                    About Us
                </h1>

                <h2 className="mt-1 font-serif text-xl font-semibold sm:text-2xl">
                    More than just a coffee shop.
                </h2>

                <p className="mt-4 max-w-[440px] font-serif text-base leading-[1.4] sm:text-lg">
                    Eatsteatique Cafe is a modern café inspired by nature, where
                    great coffee, good food, and a relaxing atmosphere come
                    together. We aim to create a space where everyone feels at
                    home.
                </p>

                <a
                    href="#menu"
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#71815a] px-5 py-2.5 font-serif text-sm text-white transition hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2"
                >
                    Explore Our Menu
                    <span aria-hidden="true">→</span>
                </a>
            </div>
        </section>
    );
}
