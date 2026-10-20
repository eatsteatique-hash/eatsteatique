import { useEffect, useState } from "react";
import { api } from "../../lib/api";

export default function AnnouncementsSection() {
    const [selectedAnnouncement, setSelectedAnnouncement] = useState(null);
    const [announcements, setAnnouncements] = useState([]);
    const [announcementError, setAnnouncementError] = useState("");

    useEffect(() => {
        api("/announcements").then(({ data }) => setAnnouncements((data || []).map((item) => ({
            ...item,
            date: new Date(item.published_at || item.created_at).toLocaleDateString(),
            category: item.type.replaceAll("_", " "),
            description: item.body.length > 150 ? `${item.body.slice(0, 147)}…` : item.body,
            details: item.body,
            image: item.image_url || "",
            imageAlt: item.title,
        })))).catch(() => setAnnouncementError("Announcements are temporarily unavailable."));
    }, []);

    useEffect(() => {
        if (!selectedAnnouncement) return undefined;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        function closeOnEscape(event) {
            if (event.key === "Escape") setSelectedAnnouncement(null);
        }

        window.addEventListener("keydown", closeOnEscape);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", closeOnEscape);
        };
    }, [selectedAnnouncement]);

    return (
        <section
            id="announcement"
            className="scroll-mt-14 bg-transparent px-5 py-16 sm:px-8 sm:py-20 lg:px-[7%]"
        >
            <div className="mx-auto max-w-[1240px]">
                <div className="mb-7 grid gap-5 border-b border-[#8b7d69]/35 pb-6 sm:grid-cols-[1fr_220px] sm:items-end">
                    <div>
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[2.5px] text-[#667650]">
                            Latest Updates
                        </p>
                        <h2 className="font-serif text-4xl font-normal leading-tight text-[#201a15] sm:text-5xl">
                            Announcements
                        </h2>
                        <p className="mt-3 max-w-xl font-serif text-base leading-6 text-[#756557] sm:text-lg">
                            Stay updated with our latest news, promotions, and
                            upcoming events. We can&apos;t wait to share more
                            moments with you.
                        </p>
                    </div>
                    <p className="hidden rotate-[-3deg] text-right font-serif text-xl italic leading-tight text-[#536044] sm:block">
                        Good food, good vibes,
                        <br />
                        and more to come.
                        <span className="mt-3 block text-2xl">────── ❧</span>
                    </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    {announcementError && <p role="alert" className="text-sm text-red-800">{announcementError}</p>}
                    {announcements.map((announcement) => (
                        <article
                        key={`${announcement.title}-${announcement.created_at}`}
                            className="group grid gap-4 border border-[#8b7d69]/35 bg-[#f5eddf]/65 p-3 transition-colors hover:border-[#667650]/70 sm:grid-cols-[158px_1fr] sm:gap-5 sm:p-4"
                        >
                            <div className="h-48 w-full overflow-hidden bg-[#e9decc] sm:h-full sm:min-h-[176px] sm:w-[158px]">
                                {announcement.image ? <img src={announcement.image} alt={announcement.imageAlt} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-[#756557]">Eats Teatique</div>}
                            </div>
                            <div className="flex min-w-0 flex-col py-1">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-[#756557]">
                                    <span className="inline-flex items-center gap-1.5">
                                        <svg className="h-3 w-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
                                            <rect x="2.5" y="3.5" width="11" height="10" rx="1" />
                                            <path d="M5 2v3M11 2v3M3 6.5h10" />
                                        </svg>
                                        {announcement.date}
                                    </span>
                                    <span className="rounded-full bg-[#536044] px-2.5 py-1 text-[8px] font-semibold uppercase tracking-[1px] text-white">
                                        {announcement.category}
                                    </span>
                                </div>
                                <h3 className="mt-3 font-serif text-xl leading-tight text-[#201a15] sm:text-2xl">
                                    {announcement.title}
                                </h3>
                                <p className="mt-2 flex-1 text-xs leading-5 text-[#756557] sm:text-[13px]">
                                    {announcement.description}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => setSelectedAnnouncement(announcement)}
                                    className="mt-3 inline-flex w-fit items-center gap-2 text-xs font-medium text-[#536044] transition-colors hover:text-[#35442d] focus:outline-none focus:underline focus:underline-offset-4"
                                >
                                    Read More <span aria-hidden="true">→</span>
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            </div>

            {selectedAnnouncement && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-[#17120f]/60 p-4 sm:p-6"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setSelectedAnnouncement(null);
                    }}
                >
                    <article
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="announcement-dialog-title"
                        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden border border-[#b9aa94] bg-[#fbf6ec] shadow-2xl"
                    >
                        <div className="relative min-h-[190px] shrink-0 sm:min-h-[280px]">
                            <div className="absolute inset-0 bg-[#536044]">{selectedAnnouncement.image && <img src={selectedAnnouncement.image} alt={selectedAnnouncement.imageAlt} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} className="h-full w-full object-cover" />}</div>
                            <div className="absolute inset-0 bg-gradient-to-t from-[#17170f]/70 via-[#17170f]/10 to-transparent" />
                            <button
                                type="button"
                                onClick={() => setSelectedAnnouncement(null)}
                                className="absolute top-3 right-3 grid h-10 w-10 place-items-center bg-[#fbf6ec]/95 text-2xl text-[#3f3028] transition-colors hover:bg-white"
                                aria-label="Close announcement"
                                autoFocus
                            >
                                ×
                            </button>
                            <div className="absolute right-5 bottom-5 left-5 text-white sm:right-8 sm:bottom-7 sm:left-8">
                                <p className="text-[10px] font-semibold uppercase tracking-[2px]">
                                    {selectedAnnouncement.category} · {selectedAnnouncement.date}
                                </p>
                                <h3 id="announcement-dialog-title" className="mt-2 max-w-2xl font-serif text-3xl leading-tight sm:text-4xl">
                                    {selectedAnnouncement.title}
                                </h3>
                            </div>
                        </div>
                        <div className="overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
                            <p className="font-serif text-lg leading-7 text-[#3f3028]">
                                {selectedAnnouncement.description}
                            </p>
                            <p className="mt-4 text-sm leading-7 text-[#756557]">
                                {selectedAnnouncement.details}
                            </p>
                            <button
                                type="button"
                                onClick={() => setSelectedAnnouncement(null)}
                                className="mt-7 border border-[#35442d] px-5 py-2.5 text-xs font-semibold uppercase tracking-[1px] text-[#35442d] transition-colors hover:bg-[#35442d] hover:text-white"
                            >
                                Back to announcements
                            </button>
                        </div>
                    </article>
                </div>
            )}
        </section>
    );
}
