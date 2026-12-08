import { useState } from "react";
import logo from "../../../public/images/icons/logo.svg";

const links = [
    { label: "HOME", href: "#home" },
    { label: "ABOUT", href: "#about" },
    { label: "MENU", href: "#menu" },
    { label: "LOCATION", href: "#location" },
    { label: "CONTACT", href: "#contact" },
    { label: "ANNOUNCEMENT", href: "#announcement" },
];

export default function Navbar() {
    const [menuOpen, setMenuOpen] = useState(false);

    function closeMenu() {
        setMenuOpen(false);
    }

    return (
        <header className="fixed inset-x-0 top-0 z-50 border-b border-[#f4ebd3]/20 bg-[#1e2b14]/75 text-[#f9f5e9] backdrop-blur-[5px]">
            <nav className="relative mx-auto flex min-h-[54px] max-w-[1440px] items-center justify-between gap-3 px-[4%] py-1 max-[900px]:px-[5%]">
                <a
                    href="#home"
                    onClick={closeMenu}
                    className="flex shrink-0 flex-col items-center text-center text-[#f8f2e6]"
                    aria-label="Eastteastique Cafe home"
                >
                    <div className="flex flex-row justify-center items-center gap-4">
                        <img
                            className="w-8 h-8"
                            src={logo}
                            alt="Eatsteatique Cafe"
                        />
                        <span className="mt-0.5 font-serif text-[10px] uppercase leading-none">
                            Eatsteatique
                            <br />
                            Cafe
                        </span>
                    </div>
                </a>

                <div className="hidden flex-1 items-center justify-end gap-[clamp(7px,1.4vw,17px)] whitespace-nowrap min-[901px]:flex">
                    {links.map((link) => (
                        <a
                            key={link.href}
                            href={link.href}
                            className="font-sans text-[9px] font-medium uppercase text-[#f9f5e9] transition-colors hover:text-[#e6c66b]"
                        >
                            {link.label}
                        </a>
                    ))}
                </div>

                <div className="ml-auto flex items-center gap-2 min-[901px]:ml-0">
                    <button
                        type="button"
                        onClick={() => setMenuOpen((open) => !open)}
                        className="grid h-9 w-9 shrink-0 place-items-center rounded border border-[#f4ebd3]/50 text-[#f9f5e9] transition-colors hover:bg-white/10 min-[901px]:hidden"
                        aria-label={
                            menuOpen
                                ? "Close navigation menu"
                                : "Open navigation menu"
                        }
                        aria-expanded={menuOpen}
                        aria-controls="mobile-navigation"
                    >
                        <svg
                            className="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            aria-hidden="true"
                        >
                            {menuOpen ? (
                                <path d="m6 6 12 12M18 6 6 18" />
                            ) : (
                                <path d="M4 7h16M4 12h16M4 17h16" />
                            )}
                        </svg>
                    </button>
                </div>
            </nav>

            {menuOpen && (
                <div className="absolute inset-x-0 top-full border-b border-[#f4ebd3]/20 bg-[#1e2b14]/75 px-3 py-3 shadow-[0_18px_35px_rgba(15,20,10,0.35)] backdrop-blur-[5px] min-[901px]:hidden sm:px-[5%]">
                    <nav
                        id="mobile-navigation"
                        aria-label="Mobile navigation"
                        className="mx-auto grid max-w-[1440px] grid-cols-2 gap-2"
                    >
                        {links.map((link) => (
                            <a
                                key={link.href}
                                href={link.href}
                                onClick={closeMenu}
                                className="flex min-h-12 items-center rounded-xl border border-[#f4ebd3]/15 bg-white/[0.06] px-3 py-2 font-sans text-[10px] font-semibold uppercase tracking-[0.08em] text-[#f9f5e9] transition duration-200 hover:border-[#e6c66b]/60 hover:bg-[#e6c66b]/10 hover:text-[#f5d984] focus:outline-none focus:ring-2 focus:ring-[#e6c66b]/70 active:scale-[0.98] sm:px-4 sm:text-xs"
                            >
                                {link.label}
                            </a>
                        ))}
                    </nav>
                </div>
            )}
        </header>
    );
}
