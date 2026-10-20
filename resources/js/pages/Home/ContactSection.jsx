const contactDetails = [
    {
        label: "Visit Us",
        text: "Cafe address to be added",
        icon: "location",
    },
    {
        label: "Get in Touch",
        text: "Email and social links to be added",
        icon: "phone",
    },
    {
        label: "Opening Hours",
        text: "Hours to be confirmed",
        icon: "clock",
    },
];

function ContactIcon({ name }) {
    const paths = {
        location: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
        phone: <path d="M7 3h3l2 5-2 2a14 14 0 0 0 4 4l2-2 5 2v3c0 1.1-.9 2-2 2C10.7 19 5 13.3 5 6c0-1.7.9-3 2-3Z" />,
        clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    };

    return (
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {paths[name]}
        </svg>
    );
}

export default function ContactSection() {
    return (
        <section
            id="contact"
            className="scroll-mt-14 bg-transparent px-5 py-16 sm:px-8 sm:py-20 lg:px-[7%]"
        >
            <div className="mx-auto max-w-[1240px]">
                <div className="mb-7 grid gap-4 border-b border-[#8b7d69]/35 pb-6 sm:grid-cols-[1fr_0.55fr] sm:items-end">
                    <div>
                        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[2.5px] text-[#536044]">
                            Let&apos;s Connect
                        </p>
                        <h2 className="font-serif text-4xl leading-[1.05] text-[#201a15] sm:text-5xl">
                            We&apos;d Love to Hear From You
                        </h2>
                    </div>
                    <p className="text-sm leading-6 text-[#756557]">
                        Have a question, suggestion, or just want to say hello?
                        We&apos;re always here and would love to connect with you.
                    </p>
                </div>

                <div className="grid gap-5 md:grid-cols-[1.18fr_0.92fr]">
                    <form
                        onSubmit={(event) => event.preventDefault()}
                        className="border border-[#8b7d69]/40 bg-[#f5eddf]/60 p-5 sm:p-6"
                    >
                        <label className="mb-5 block">
                            <span className="mb-2 block text-[9px] font-semibold uppercase tracking-[2px] text-[#756557]">
                                Your Name
                            </span>
                            <input
                                type="text"
                                name="name"
                                autoComplete="name"
                                placeholder="Enter your name"
                                className="h-10 w-full border border-[#8b7d69]/45 bg-transparent px-3 text-sm text-[#201a15] outline-none placeholder:text-[#887d6d]/70 focus:border-[#536044] focus:ring-1 focus:ring-[#536044]"
                            />
                        </label>

                        <label className="mb-5 block">
                            <span className="mb-2 block text-[9px] font-semibold uppercase tracking-[2px] text-[#756557]">
                                Email Address
                            </span>
                            <input
                                type="email"
                                name="email"
                                autoComplete="email"
                                placeholder="Enter your email"
                                className="h-10 w-full border border-[#8b7d69]/45 bg-transparent px-3 text-sm text-[#201a15] outline-none placeholder:text-[#887d6d]/70 focus:border-[#536044] focus:ring-1 focus:ring-[#536044]"
                            />
                        </label>

                        <label className="mb-5 block">
                            <span className="mb-2 block text-[9px] font-semibold uppercase tracking-[2px] text-[#756557]">
                                Subject
                            </span>
                            <select
                                name="subject"
                                defaultValue=""
                                className="h-10 w-full border border-[#8b7d69]/45 bg-transparent px-3 text-sm text-[#756557] outline-none focus:border-[#536044] focus:ring-1 focus:ring-[#536044]"
                            >
                                <option value="" disabled>Select a subject</option>
                                <option value="general">General question</option>
                                <option value="feedback">Feedback</option>
                                <option value="other">Other</option>
                            </select>
                        </label>

                        <label className="mb-5 block">
                            <span className="mb-2 block text-[9px] font-semibold uppercase tracking-[2px] text-[#756557]">
                                Your Message
                            </span>
                            <textarea
                                name="message"
                                rows="4"
                                placeholder="Write your message here"
                                className="w-full resize-y border border-[#8b7d69]/45 bg-transparent px-3 py-2 text-sm text-[#201a15] outline-none placeholder:text-[#887d6d]/70 focus:border-[#536044] focus:ring-1 focus:ring-[#536044]"
                            />
                        </label>

                        <button
                            type="button"
                            className="inline-flex min-h-10 items-center gap-2 bg-[#536044] px-6 py-2 font-serif text-sm font-semibold text-white transition-colors hover:bg-[#35442d] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2"
                        >
                            Send Message <span aria-hidden="true">↗</span>
                        </button>
                    </form>

                    <div className="flex flex-col gap-2.5">
                        {contactDetails.map((detail) => (
                            <div
                                key={detail.label}
                                className="flex min-h-[76px] items-center gap-4 border border-[#8b7d69]/40 bg-[#f5eddf]/60 px-4 py-3"
                            >
                                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#536044]/10 text-[#536044]">
                                    <ContactIcon name={detail.icon} />
                                </span>
                                <div>
                                    <h3 className="text-[9px] font-semibold uppercase tracking-[1.8px] text-[#756557]">
                                        {detail.label}
                                    </h3>
                                    <p className="mt-1 text-sm leading-5 text-[#756557]">
                                        {detail.text}
                                    </p>
                                </div>
                            </div>
                        ))}

                        <figure className="border border-[#8b7d69]/40 bg-[#f5eddf]/60 p-1">
                            <img
                                src="/images/backgrounds/location_pic.webp"
                                alt="Eaststeatique Cafe outdoor dining area"
                                className="h-[174px] w-full object-cover object-center"
                            />
                            <figcaption className="px-1 pt-1 font-serif text-xs italic text-[#756557]">
                                A warm welcome awaits
                            </figcaption>
                        </figure>
                    </div>
                </div>
            </div>
        </section>
    );
}
