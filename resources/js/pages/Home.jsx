import { useState } from "react";
import MainLayout from "../layouts/MainLayout";
import FeatureCards from "../components/FeatureCards";
import MenuSection from "../components/MenuSection";
import AboutSection from "./Home/AboutSection";
import LocationSection from "./Home/LocationSection";
import ContactSection from "./Home/ContactSection";
import AnnouncementsSection from "./Home/AnnouncementsSection";

export default function Home() {
    const [cart, setCart] = useState({});
    const [menuView, setMenuView] = useState("menu");
    const cartCount = Object.values(cart).reduce(
        (count, quantity) => count + quantity,
        0,
    );

    function openBasket() {
        setMenuView("basket");
    }

    return (
        <MainLayout cartCount={cartCount} onBasketClick={openBasket}>
            <div id="home" className="scroll-mt-14">
                <section
                    id="home-hero"
                    className="relative flex flex-col min-h-[clamp(380px,63.5svh,620px)] scroll-mt-14 items-left overflow-hidden bg-[#c9b49b] bg-[url('/images/backgrounds/homeBg.webp')] bg-cover bg-center max-[640px]:bg-[position:60%_center]"
                >
                    <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(20,22,10,0.63),rgba(20,22,10,0.35)_58%,rgba(20,22,10,0.18))] after:absolute after:inset-0 after:bg-[linear-gradient(0deg,rgba(17,21,11,0.23),transparent_40%)] after:content-['']" />
                    <div className="relative z-10 max-w-[700px] px-[7%] pt-[100px] pb-[36px] text-[#fffaf0]">
                        <p className="mb-2.5 font-serif text-[clamp(17px,2.6vw,21px)] font-semibold leading-[1.8]">
                            Good Coffee <span className="px-[3px]">•</span>{" "}
                            Great Food <span className="px-[3px]">•</span>{" "}
                            Better Days
                        </p>
                        <h1 className="m-0 font-serif text-[clamp(38px,7vw,52px)] font-normal leading-[0.94]">
                            Welcome to
                            <br />
                            <span className="whitespace-nowrap text-[#fffaf0]">
                                Eatsteatique Café
                            </span>
                        </h1>
                        <p className="mt-[7px] mb-4 max-w-[430px] font-sans text-base leading-[1.65] text-[#fffaf0]/[0.96] max-[640px]:text-[15px]">
                            A cozy space where great coffee, delicious food, and
                            nature meet.
                        </p>
                        <div className="flex flex-wrap items-center gap-[26px]">
                            <a
                                href="#menu"
                                className="inline-flex items-center justify-center gap-[9px] rounded-[26px] border border-[#2d4920]/[0.92] bg-[#2d4920]/[0.92] px-[19px] py-[9px] font-serif text-[17px] font-semibold text-[#fffaf0] transition-colors hover:bg-[#385b2a] max-[640px]:px-[17px]"
                            >
                                Explore Our Menu{" "}
                                <span aria-hidden="true">›</span>
                            </a>
                        </div>
                    </div>
                    <FeatureCards />
                </section>
            </div>

            <AboutSection />

            <div className="bg-[#f5eddf] bg-[url('/images/backgrounds/bg.webp')] bg-cover bg-center bg-fixed bg-no-repeat max-[640px]:bg-scroll">
                <MenuSection
                    cart={cart}
                    onCartChange={setCart}
                    view={menuView}
                    onViewChange={setMenuView}
                />

                <LocationSection />

                <ContactSection />

                <AnnouncementsSection />
            </div>

            <footer className="bg-[#35442d] px-6 py-8 text-center text-sm text-white">
                <p className="font-serif text-lg">Eastteastique Café</p>
                <p className="mt-2 text-white/70">
                    © {new Date().getFullYear()} Eastteastique Café
                </p>
            </footer>
        </MainLayout>
    );
}
