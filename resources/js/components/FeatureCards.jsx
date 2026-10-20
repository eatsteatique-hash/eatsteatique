
const features = [
    {
        title: "Fresh Ingredients Locally",
        subtitle: "Sourced",
        icon: "leaf",
        colorClass: "text-[#8c9c5f]",
    },
    {
        title: "Premium Coffee Expertly",
        subtitle: "Brewed",
        icon: "coffee",
        colorClass: "text-[#66534a]",
    },
    {
        title: "Great Food Made with",
        subtitle: "Love",
        icon: "food",
        colorClass: "text-[#344b88]",
    },
];

function FeatureIcon({ type, colorClass }) {
    const iconClass = `h-[46px] w-[46px] ${colorClass}`;

    if (type === "leaf") {
        return (
            <svg className={iconClass} viewBox="0 0 64 64" aria-hidden="true">
                <path d="M32 55C11 44 9 23 22 7C42 17 47 36 32 55Z" fill="currentColor" />
                <path d="M31 53L26 24" fill="none" stroke="#F5EBDD" strokeWidth="2" strokeLinecap="round" />
                <path d="M36 53C37 37 48 29 59 32C56 45 47 53 36 53Z" fill="currentColor" />
            </svg>
        );
    }

    if (type === "coffee") {
        return (
            <svg className={iconClass} viewBox="0 0 64 64" aria-hidden="true">
                <path d="M28 21C17 14 30 9 26 3C39 13 25 15 28 21Z" fill="currentColor" />
                <path d="M12 25H49V37C49 46 41 51 30 51S12 46 12 37V25Z" fill="currentColor" />
                <path d="M49 29H54C63 29 59 41 48 41" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                <path d="M7 43C11 55 22 59 31 59C41 59 51 54 55 43" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
        );
    }

    return (
        <svg className={iconClass} viewBox="0 0 64 64" aria-hidden="true">
            <path d="M8 36A26 26 0 0 1 52 15L32 36Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M8 36L32 36L52 15A26 26 0 0 1 8 36Z" fill="currentColor" opacity=".12" />
            <path d="M32 36L52 15L58 23L40 43Z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
            <path d="M8 36A26 26 0 0 0 40 57" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="21" cy="28" r="2" fill="currentColor" />
            <circle cx="30" cy="17" r="2" fill="currentColor" />
            <circle cx="18" cy="40" r="2" fill="currentColor" />
            <circle cx="32" cy="47" r="2" fill="currentColor" />
            <circle cx="43" cy="30" r="2" fill="currentColor" />
        </svg>
    );
}

export default function FeatureCards() {
    return (
        <section
            aria-label="What makes our cafe special"
            className="relative isolate overflow-hidden px-[3.6%] pt-[54px] pb-[46px] max-[520px]:px-[7%] max-[520px]:py-[34px]"
        >
            <div className="relative z-10 mx-auto grid max-w-[1440px] grid-cols-3 gap-7 max-[520px]:grid-cols-1 max-[520px]:gap-[14px]">
                {features.map((feature) => (
                    <article
                        key={feature.icon}
                        className="relative flex min-h-[119px] flex-col items-center justify-center rounded-[7px] border border-[#2d4920]/[0.92] px-5 py-4 text-center transition-colors hover:bg-[#2d4920]/[0.92] max-[520px]:min-h-[120px]"
                    >
                        <FeatureIcon
                            type={feature.icon}
                            colorClass={feature.colorClass}
                        />

                        <h2 className="mt-[5px] font-serif text-[15px] font-medium leading-[1.35] text-white">
                            {feature.title}
                        </h2>
                        <p className="mt-0.5 font-serif text-[15px] font-medium leading-[1.35] text-white">
                            {feature.subtitle}
                        </p>
                    </article>
                ))}
            </div>
        </section>
    );
}
