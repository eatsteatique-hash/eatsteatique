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

export default function Navbar({ cartCount = 0, onBasketClick = () => {} }) {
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
                        onClick={onBasketClick}
                        className="relative inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#f4ebd3]/50 px-2 py-1.5 font-sans text-[9px] font-medium uppercase text-[#f9f5e9] transition-colors hover:bg-white/10"
                        aria-label={`Open basket with ${cartCount} items`}
                    >
                        <svg
                            className="h-[14px] w-[14px] fill-none stroke-current stroke-[1.7]"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                        >
                            <path
                                d="M5 8h14l1 12H4L5 8Z"
                                strokeLinejoin="round"
                            />
                            <path
                                d="M9 9V6a3 3 0 0 1 6 0v3"
                                strokeLinecap="round"
                            />
                        </svg>
                        <span className="hidden min-[420px]:inline">
                            Basket
                        </span>
                        <span className="grid h-[17px] min-w-[17px] place-items-center rounded-full bg-[#e6c66b] px-1 text-[9px] font-semibold text-[#17190f]">
                            {cartCount}
                        </span>
                    </button>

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
                <div className="absolute inset-x-0 top-full border-b border-[#f4ebd3]/20 bg-[#1e2b14]/95 px-[5%] py-2 shadow-lg min-[901px]:hidden">
                    <nav
                        id="mobile-navigation"
                        aria-label="Mobile navigation"
                        className="mx-auto flex max-w-[1440px] flex-col"
                    >
                        {links.map((link) => (
                            <a
                                key={link.href}
                                href={link.href}
                                onClick={closeMenu}
                                className="border-b border-[#f4ebd3]/10 py-3 font-sans text-xs font-medium uppercase tracking-[1px] text-[#f9f5e9] transition-colors last:border-0 hover:text-[#e6c66b]"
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
