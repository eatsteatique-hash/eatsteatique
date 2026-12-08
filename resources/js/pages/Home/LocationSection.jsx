
export default function LocationSection() {
    const latitude = 15.9776525;
    const longitude = 120.4480628;

    const mapUrl = `https://maps.google.com/maps?q=${latitude},${longitude}&z=17&output=embed`;

    const directionsUrl =
        "https://www.google.com/maps/dir/?api=1&destination=15.9776525,120.4480628";

    return (
        <section
            id="location"
            className="scroll-mt-14 bg-transparent px-5 py-16 sm:px-8 sm:py-20 lg:px-[7%]"
        >
            <div className="mx-auto max-w-[1240px]">
                <div className="mb-8 grid gap-4 border-b border-[#8b7d69]/35 pb-7 sm:mb-10 sm:grid-cols-[1fr_auto] sm:items-end">
                    <div>
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[2.5px] text-[#667650]">
                        Find Us
                        </p>

                        <h2 className="font-serif text-4xl font-normal leading-tight text-[#201a15] sm:text-5xl">
                            Visit Our Café
                        </h2>
                    </div>

                    <p className="max-w-md text-sm leading-6 text-[#756557] sm:pb-1">
                        Planning a visit? Explore our location and get
                        directions to find us.
                    </p>
                </div>

                <div className="grid gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-10">
                    <div className="flex min-h-[520px] flex-col overflow-hidden rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] p-5 shadow-sm sm:p-6">
                        <div className="pb-7">
                            <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                A place to pause
                            </p>
                            <h3 className="mt-2 font-serif text-3xl font-normal text-[#201a15]">
                                Eatsteatique Cafe
                            </h3>

                            <p className="mt-3 max-w-md text-sm leading-6 text-[#756557]">
                                Come visit us and enjoy a relaxing café
                                experience.
                            </p>

                            <a
                                href={directionsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-6 inline-flex min-h-11 w-fit items-center gap-3 rounded-xl bg-[#35442d] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2"
                            >
                                Get Directions
                                <span aria-hidden="true">↗</span>
                            </a>
                        </div>

                        <div
                            className="relative mt-auto min-h-[230px] flex-1 overflow-hidden rounded-xl bg-[#6c674d] bg-[url('/images/backgrounds/location_pic.webp')] bg-cover bg-[center_58%]"
                            role="img"
                            aria-label="Outdoor seating at the café at sunset"
                        >
                            <div className="absolute inset-0 bg-gradient-to-t from-[#17170f]/70 via-transparent to-transparent" />
                            <p className="absolute bottom-4 left-4 font-serif text-xl text-white">
                                A warm welcome awaits
                            </p>
                        </div>
                    </div>

                    <div className="flex min-h-[420px] flex-col overflow-hidden rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] shadow-sm lg:min-h-[520px]">
                        <div className="flex items-center justify-between gap-4 border-b border-[#d8c8ad] bg-[#fffaf1] px-4 py-3 sm:px-5">
                            <p className="text-[10px] font-semibold uppercase tracking-[1.8px] text-[#536044]">
                                Map &amp; surroundings
                            </p>
                            <p className="text-xs text-[#756557]">
                                {latitude.toFixed(4)}° N · {longitude.toFixed(4)}° E
                            </p>
                        </div>
                        <iframe
                            title="Eatsteatique Café location map"
                            src={mapUrl}
                            className="min-h-[380px] w-full flex-1 border-0 lg:min-h-0"
                            loading="lazy"
                            referrerPolicy="no-referrer-when-downgrade"
                            allowFullScreen
                        />
                    </div>
                </div>
            </div>
        </section>
    );
}
