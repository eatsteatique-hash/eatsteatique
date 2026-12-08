const facebookPageUrl = import.meta.env.VITE_FACEBOOK_PAGE_URL || "https://www.facebook.com/profile.php?id=61564957995486";

const contactDetails = [
    { label: "Visit Us", text: "Eatsteatique Cafe, 28 Carusocan Sta.Barbara, dagupan, 2419 Pangasinan", icon: "location" },
    { label: "Get in Touch", text: "jeremyolarte0@gmail.com", icon: "phone" },
    { label: "Opening Hours", text: "2PM - 9PM", icon: "clock" },
];

function ContactIcon({ name }) {
    const paths = {
        location: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
        phone: <path d="M7 3h3l2 5-2 2a14 14 0 0 0 4 4l2-2 5 2v3c0 1.1-.9 2-2 2C10.7 19 5 13.3 5 6c0-1.7.9-3 2-3Z" />,
        clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    };
    return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function ContactSection() {
    return (
        <section id="contact" className="scroll-mt-14 bg-transparent px-5 py-16 sm:px-8 sm:py-20 lg:px-[7%]">
            <div className="mx-auto max-w-[1240px]">
                <div className="mb-7 grid gap-4 border-b border-[#8b7d69]/35 pb-6 sm:grid-cols-[1fr_0.55fr] sm:items-end">
                    <div>
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[2.5px] text-[#536044]">Let&apos;s Connect</p>
                        <h2 className="font-serif text-4xl leading-[1.05] text-[#201a15] sm:text-5xl">We&apos;d Love to Hear From You</h2>
                    </div>
                    <p className="text-sm leading-6 text-[#756557]">Have a question, suggestion, or just want to say hello? We&apos;re always here and would love to connect with you.</p>
                </div>
                <div className="grid gap-5 md:grid-cols-[1.18fr_0.92fr]">
                    <div className="flex min-h-[280px] flex-col items-start justify-center rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] p-5 shadow-sm sm:p-8">
                        <p className="font-serif text-2xl text-[#201a15]">We&apos;re happy to help.</p>
                        <p className="mt-2 max-w-md text-sm leading-6 text-[#756557]">Send us a message and we&apos;ll get back to you as soon as we can.</p>
                        <a href={facebookPageUrl} target="_blank" rel="noopener noreferrer" aria-label="Message Eats Teatique Cafe on Messenger (opens in a new tab)" className="mt-6 inline-flex min-h-12 items-center gap-3 bg-[#536044] px-6 py-3 font-serif text-sm font-semibold text-white transition-colors hover:bg-[#35442d] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2">
                            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2C6.48 2 2 6.15 2 11.27c0 2.91 1.47 5.5 3.77 7.19V22l3.44-1.89c.89.25 1.82.38 2.79.38 5.52 0 10-4.15 10-9.27S17.52 2 12 2Zm1.04 12.48-2.55-2.72-4.98 2.72 5.48-5.82 2.61 2.72 4.92-2.72-5.48 5.82Z" /></svg>
                            Message us on Messenger
                        </a>
                    </div>
                    <div className="flex flex-col gap-2.5">
                        {contactDetails.map((detail) => <div key={detail.label} className="flex min-h-[76px] items-center gap-4 rounded-xl border border-[#dfd1ba] bg-[#fffaf1] px-4 py-3 shadow-sm"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#536044]/10 text-[#536044]"><ContactIcon name={detail.icon} /></span><div className="min-w-0"><h3 className="text-[9px] font-semibold uppercase tracking-[1.8px] text-[#756557]">{detail.label}</h3><p className="mt-1 break-words text-sm leading-5 text-[#5f5448]">{detail.text}</p></div></div>)}
                        <figure className="overflow-hidden rounded-xl border border-[#d8c8ad] bg-[#fffaf1] p-1 shadow-sm"><img src="/images/backgrounds/location_pic.webp" alt="Eaststeatique Cafe outdoor dining area" className="h-[174px] w-full rounded-lg object-cover object-center" /><figcaption className="px-2 pt-2 pb-1 font-serif text-xs italic text-[#756557]">A warm welcome awaits</figcaption></figure>
                    </div>
                </div>
            </div>
        </section>
    );
}
